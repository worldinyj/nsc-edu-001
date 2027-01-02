// Time extension, reasons, resume and expiry cleanup on the real local Firestore emulator (demo project, loopback only).
// Needs only the Firestore emulator; account checks are covered by rc17-firestore.emulator.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp, deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {service} from '../src/service.mjs';
import {firestoreStore, purgeFirestoreExpired} from '../src/store.mjs';

const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId?.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? '')) throw Error('Local demo emulator required');
const p95 = xs => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1];

test('classroom tools keep every write under concurrency, and only expired rooms are deleted', {timeout: 180000}, async () => {
  const app = initializeApp({projectId}, 'classroom');
  const db = getFirestore(app), rooms = db.collection('safeChoiceRooms');
  const key = 'emulator-only-key-123456';
  const INSTANCES = Number(process.env.RC17_EMULATOR_INSTANCES || 1);
  const servers = Array.from({length: INSTANCES}, () => service({key, store: firestoreStore(db)}));
  const on = i => servers[i % INSTANCES];
  const codes = [];
  try {
    const made = await on(0).create({key, timeLimitSec: 60});
    codes.push(made.code);
    const device = i => i.toString(16).padStart(32, '0');
    const guests = await Promise.all(Array.from({length: 100}, (_, i) => on(i).join({code: made.code, device: device(i)})));
    // Ten replies are lost and those people join again at the same moment, through another server.
    await Promise.all(Array.from({length: 10}, async (_, i) => { guests[i] = await on(i + 1).join({code: made.code, device: device(i)}); }));
    assert.equal((await on(0).room('state', made.token)).participants, 100);
    await on(1).room('action', made.token, {action: 'lock'});
    await assert.rejects(on(0).join({code: made.code, device: device(500)}), {status: 409});
    const opened = await on(0).room('action', made.token, {action: 'open'});
    const taps = await Promise.allSettled([1, 2, 3].map(i => on(i).room('action', made.token, {action: 'extend', expectedRevision: opened.revision})));
    assert.equal(taps.filter(x => x.status === 'fulfilled').length, 1, 'simultaneous taps add time once');
    const times = [];
    let teacher = made.token;
    const work = guests.map(async (g, i) => {
      const t0 = Date.now();
      await on(i).room('vote', g.token, {cycle: 1, questionIndex: 0, option: 'ABC'[i % 3]});
      times.push(Date.now() - t0);
      if (i % 2) await on(i + 1).room('reason', g.token, {cycle: 1, questionIndex: 0, kind: i % 4 === 1 ? 'team' : 'evidence'});
    });
    // The instructor changes computers while answers are arriving.
    teacher = (await on(1).resume({key, code: made.code})).token;
    await Promise.all(work);
    await assert.rejects(on(0).room('state', made.token), {status: 401});
    await on(0).room('action', teacher, {action: 'close'});
    const s = await on(1).room('action', teacher, {action: 'results'});
    assert.deepEqual(s.results[0], {total: 100, counts: {A: 34, B: 33, C: 33}});
    assert.deepEqual([s.reasons[0].total, s.reasons[0].counts.team, s.reasons[0].counts.evidence], [50, 25, 25]);
    console.log(JSON.stringify({event: 'rc17_classroom_emulator', instances: INSTANCES, guests: 100, voteP95Ms: p95(times)}));

    const old = service({key, store: firestoreStore(db), now: () => Date.now() - 5 * 3600 * 1000});
    const expired = await old.create({key});
    codes.push(expired.code);
    const cleaned = await purgeFirestoreExpired(db);
    assert.ok(cleaned.deleted >= 1);
    assert.equal((await rooms.doc(expired.code).get()).exists, false);
    assert.equal((await rooms.doc(made.code).get()).exists, true);
  } finally {
    await Promise.all(codes.map(c => rooms.doc(c).delete()));
    await deleteApp(app);
  }
});
