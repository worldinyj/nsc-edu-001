// RC17 on the real local Firestore + Auth emulators (demo-* project only, loopback only).
// Run through `npm run test:firebase:emulator`. Measures single-document transaction contention.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {firebaseBackend} from '../src/firebase.mjs';
import {service} from '../src/service.mjs';
import {firestoreStore} from '../src/store.mjs';

const project = process.env.FIREBASE_PROJECT_ID;
const loopback = h => ['127.0.0.1', 'localhost'].includes(String(h).split(':')[0]);
if (!project?.startsWith('demo-') || !loopback(process.env.FIREBASE_AUTH_EMULATOR_HOST) || !loopback(process.env.FIRESTORE_EMULATOR_HOST)) throw Error('Local demo emulators required');

const authBase = 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/identitytoolkit.googleapis.com/v1/accounts:';
async function authCall(action, body) {
  const r = await fetch(authBase + action + '?key=fake-api-key', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  assert.ok(r.ok, await r.clone().text());
  return r.json();
}
const p95 = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]; };

test('Firestore emulator: RC17 deadline, revision, signals and concurrent votes in transactions', {timeout: 240000}, async () => {
  const backend = await firebaseBackend();
  const {getAuth} = await import('firebase-admin/auth');
  const {getFirestore} = await import('firebase-admin/firestore');
  const {getApp, deleteApp} = await import('firebase-admin/app');
  let room;
  try {
    const email = randomUUID() + '@example.test', password = randomUUID();
    const t = await authCall('signUp', {email, password, returnSecureToken: true});
    await getAuth().setCustomUserClaims(t.localId, {teacher: true});
    const teacher = await authCall('signInWithPassword', {email, password, returnSecureToken: true});
    const s = service({...backend, minGroup: 5});
    // A second server instance on the same database, as Cloud Run may run more than one.
    const s2 = service({...backend, store: firestoreStore(getFirestore()), minGroup: 5});
    const INSTANCES = Number(process.env.RC17_EMULATOR_INSTANCES || 2);
    const pick = i => (INSTANCES > 1 && i % 2 ? s2 : s);
    room = await s.create({timeLimitSec: 30}, teacher.idToken);
    const N = Number(process.env.RC17_EMULATOR_GUESTS || 50);
    const guestIds = await Promise.all(Array.from({length: N}, () => authCall('signUp', {returnSecureToken: true})));
    const joinStart = Date.now();
    const joined = await Promise.allSettled(guestIds.map((g, i) => pick(i).join({code: room.code}, g.idToken)));
    const joinMs = Date.now() - joinStart;
    const guests = joined.filter(x => x.status === 'fulfilled').map((x, i) => ({...x.value, id: guestIds[joined.indexOf(x)].idToken}));
    const joinErrors = joined.filter(x => x.status === 'rejected').map(x => x.reason?.status ?? 'err');
    const s0 = await s.room('state', room.token, {}, teacher.idToken);
    assert.equal(s0.minGroup, 5);
    const opened = await s.room('action', room.token, {action: 'open', expectedRevision: s0.revision}, teacher.idToken);
    await assert.rejects(s.room('action', room.token, {action: 'close', expectedRevision: s0.revision}, teacher.idToken), {status: 409});
    assert.ok(opened.deadline > Date.now());
    // Signals persisted through a transaction.
    await s.room('signal', guests[0].token, {kind: 'question', on: true}, guests[0].id);
    const lat = [];
    // Every guest keeps polling state once per second while votes arrive, as the real client does.
    let polling = true; const pollLat = []; let pollErrors = 0;
    const poller = (async () => { while (polling) { const t0 = Date.now(); const r = await Promise.allSettled(guests.map(g => s.room('state', g.token, {}, g.id))); pollErrors += r.filter(x => x.status === 'rejected').length; pollLat.push(Date.now() - t0); await new Promise(res => setTimeout(res, Math.max(0, 1000 - (Date.now() - t0)))); } })();
    const voteStart = Date.now();
    const votes = await Promise.allSettled(guests.map(async (g, i) => { const t0 = Date.now(); try { return await pick(i).room('vote', g.token, {cycle: 1, option: ['A', 'B', 'C'][i % 3], questionIndex: 0}, g.id); } finally { lat.push(Date.now() - t0); } }));
    const voteMs = Date.now() - voteStart;
    polling = false; await poller;
    const voteErrors = votes.filter(x => x.status === 'rejected').map(x => x.reason?.status ?? 'err');
    // Clients retry after a transient 503; emulate one retry round for the failures.
    const retried = await Promise.allSettled(votes.map((v, i) => v.status === 'rejected' ? s.room('vote', guests[i].token, {cycle: 1, option: ['A', 'B', 'C'][i % 3], questionIndex: 0}, guests[i].id) : null).filter(Boolean));
    const retryErrors = retried.filter(x => x.status === 'rejected').length;
    const after = await s.room('state', room.token, {}, teacher.idToken);
    console.log(JSON.stringify({event: 'rc17_emulator_metrics', instances: INSTANCES, guests: N, joined: guests.length, joinErrors, joinMs, voteMs, voteP95Ms: p95(lat), voteErrorsFirstTry: voteErrors, retryErrors, pollRounds: pollLat.length, pollRoundP95Ms: p95(pollLat), pollErrors, stored: after.submitted, signals: after.signals}));
    assert.equal(after.signals.question, 1);
    assert.equal(after.submitted, guests.length - retryErrors, 'no duplicate or lost stored votes beyond reported failures');
    assert.equal(retryErrors, 0, 'every vote stored after at most one client retry');
  } finally {
    if (room) await getFirestore().collection('safeChoiceRooms').doc(room.code).delete();
    await deleteApp(getApp());
  }
});
