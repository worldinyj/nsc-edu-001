// Shared case registry on the real local Firestore emulator (demo project, loopback only). Needs python3 with jsonschema.
// The client-access check needs the emulator to run with this repository's firestore.rules, as `npm run test:firebase:emulator` does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {initializeApp, deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {callBridge} from '../src/admin.mjs';
import {caseRegistry, CASES} from '../src/case-registry.mjs';

const projectId = process.env.FIREBASE_PROJECT_ID, host = process.env.FIRESTORE_EMULATOR_HOST ?? '';
if (!projectId?.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) throw Error('Local demo emulator required');

test('two servers share one case registry; decisions are made once and clients are denied', {timeout: 120000}, async () => {
  const apps = ['registry-1', 'registry-2'].map(name => initializeApp({projectId}, name));
  const dbs = apps.map(app => getFirestore(app)), servers = dbs.map(db => caseRegistry(db, callBridge));
  const caseId = 'EMU-' + Date.now();
  const make = (version, change = () => {}) => { const c = JSON.parse(readFileSync(new URL('../content/samples/DEMO-0001_v1.json', import.meta.url), 'utf8')); Object.assign(c, {caseId, version}); change(c); return c; };
  const act = (i, action, content, actor) => servers[i].run({action, content, actor, reason: '에뮬레이터 시험'});
  const won = results => results.filter(r => r.status === 'fulfilled').length;
  const catalogs = [];
  try {
    for (const s of servers) catalogs.push(await s.catalog({refreshMs: 200}));
    const shown = i => catalogs[i].current().find(c => c.caseId === caseId);
    const until = async fn => { for (let i = 0; i < 200 && !fn(); i++) await delay(50); assert.ok(fn()); };
    // Nested lists are legal JSON but not legal Firestore values.
    const v1 = make(1, c => { c.unknowns = [['확인 중', ['세부']]]; }), v2 = make(2);
    assert.equal(won(await Promise.allSettled([0, 1, 0, 1].map(i => act(i, 'submit', v1, 'author')))), 1, 'one submission is kept');
    await assert.rejects(act(1, 'approve', v1, 'author'), {status: 400});
    await assert.rejects(act(1, 'approve', make(1), 'reviewer'), {status: 400});
    assert.equal(won(await Promise.allSettled([0, 1].map(i => act(i, 'approve', v1, 'reviewer')))), 1, 'one approval is kept');
    await until(() => shown(0) && shown(1));
    assert.deepEqual(shown(1), {...v1, status: 'published'});
    await act(0, 'submit', v2, 'author');
    await act(0, 'approve', v2, 'reviewer');
    await until(() => shown(1).version === 2);
    await act(1, 'archive', v2, 'admin');
    await until(() => shown(0).version === 1);
    const record = (await servers[0].run({action: 'list'})).find(r => r.content.caseId === caseId && r.content.version === 2);
    assert.deepEqual([record.status, record.audit.map(a => a.action)], ['archived', ['submit', 'approve', 'archive']]);
    const url = `http://${host}/v1/projects/${projectId}/databases/(default)/documents/${CASES}`;
    assert.equal((await fetch(`${url}/${caseId}_v1`)).status, 403, 'no direct client read');
    assert.equal((await fetch(`${url}?documentId=${caseId}_v9`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"fields":{}}'})).status, 403, 'no direct client write');
  } finally {
    for (const c of catalogs) c.close();
    await Promise.all([1, 2, 9].map(v => dbs[0].collection(CASES).doc(`${caseId}_v${v}`).delete()));
    await Promise.all(apps.map(deleteApp));
  }
});
