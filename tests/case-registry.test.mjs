// Firestore case registry against a small fake database; rules and validation run in the real Python scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {adminService, callBridge} from '../src/admin.mjs';
import {caseRegistry, firestoreCases} from '../src/case-registry.mjs';
import {firebaseBackend} from '../src/firebase.mjs';
import {preflight} from '../src/preflight.mjs';

// Optimistic transactions: a commit whose document changed since it was read runs again, as in the SDK.
function fakeDb() {
  const docs = new Map(), snap = (id, d) => ({id, exists: !!d, data: () => structuredClone(d)});
  const db = {docs, down: false, beforeCommit: null, collection(name) {
    assert.equal(name, 'safeChoiceCases');
    const query = keep => ({async get() { if (db.down) throw Object.assign(Error('secret detail'), {code: 14}); return {docs: [...docs].filter(([, d]) => keep(d)).map(([id, d]) => snap(id, d))}; }});
    return {...query(() => true), where: (field, op, value) => { assert.equal(op, '=='); return query(d => d[field] === value); }, doc: id => ({id, async get() { return snap(id, docs.get(id)); }})};
  }, async runTransaction(fn) {
    for (let i = 0; i < 5; i++) {
      let read, write;
      const result = await fn({async get(ref) { read = {id: ref.id, was: docs.get(ref.id)}; return snap(ref.id, read.was); }, set(ref, data) { write = [ref.id, structuredClone(data)]; }});
      await db.beforeCommit?.();
      if (docs.get(read.id) !== read.was) continue;
      if (write) docs.set(...write);
      return result;
    }
    throw Error('retry exhausted');
  }};
  return db;
}
const sample = n => JSON.parse(readFileSync(new URL(`../content/samples/DEMO-000${n}_v1.json`, import.meta.url), 'utf8'));
const next = (version, change = () => {}) => { const c = sample(1); c.version = version; change(c); return c; };
const as = registry => (action, content, actor) => registry.run({action, content, actor, reason: '확인'});

test('firestore registry is opt-in and refuses half-configured servers', async () => {
  for (const env of [{}, {CASE_REGISTRY: ''}, {CASE_REGISTRY: 'local'}]) assert.equal(firestoreCases(env), false);
  assert.equal(firestoreCases({CASE_REGISTRY: 'firestore', STORAGE_MODE: 'firebase'}), true);
  for (const env of [{CASE_REGISTRY: 'yes', STORAGE_MODE: 'firebase'}, {CASE_REGISTRY: 'firestore'}, {CASE_REGISTRY: 'firestore', STORAGE_MODE: 'file'}]) {
    assert.throws(() => firestoreCases(env), /CASE_REGISTRY/);
    assert.throws(() => adminService({env}), /CASE_REGISTRY/);
    assert.ok(preflight(env).errors.some(e => e.includes('CASE_REGISTRY')));
  }
  // The registry does not open the cloud: the connection guard still decides.
  await assert.rejects(firebaseBackend({CASE_REGISTRY: 'firestore', STORAGE_MODE: 'firebase', FIREBASE_PROJECT_ID: 'real-project'}), /Cloud connection disabled/);
  const cloud = {ENABLE_CONTENT_ADMIN: 'true', STORAGE_MODE: 'firebase', ALLOW_FIREBASE_CLOUD: 'true'}, verify = async () => ({uid: 'u', contentRole: 'author'});
  assert.throws(() => adminService({env: cloud, verify}), /not supported in cloud/);
  assert.throws(() => adminService({env: {...cloud, CASE_REGISTRY: 'firestore'}, verify}), /not connected/);
  assert.equal(adminService({env: {...cloud, CASE_REGISTRY: 'firestore'}, verify, registry: caseRegistry(fakeDb(), callBridge)}).enabled, true);
});

test('status rules match the local registry', {timeout: 60000}, async () => {
  const db = fakeDb(), act = as(caseRegistry(db, callBridge)), c = next(2, x => { x.unknowns = [['중첩', ['목록']]]; });
  await assert.rejects(act('approve', c, 'reviewer'), {status: 400, message: /검토 요청된 사례가 아닙니다/});
  await assert.rejects(act('submit', sample(1), 'author'), /기본 제공 사례/);
  await assert.rejects(act('submit', next(2, x => { x.questions[0].prompt = ''; x.learningTags[0].label = '다름'; }), 'author'), e => e.status === 400 && e.message.split('\n').length === 2 && /\$\.questions\[0\]\.prompt/.test(e.message));
  await assert.rejects(act('submit', {...c, caseId: '../x'}, 'author'), {status: 400});
  await assert.rejects(act('submit', {...c, caseId: 'DEMO-0001\n'}, 'author'), {status: 400});
  await assert.rejects(act('submit', undefined, 'author'), {status: 400});
  assert.equal(db.docs.size, 0, 'nothing is stored for a refused case');
  const made = await act('submit', c, 'author');
  assert.deepEqual([made.status, made.content, made.audit.length], ['in_review', c, 1]);
  const stored = db.docs.get('DEMO-0001_v2');
  assert.deepEqual(Object.keys(stored).sort(), ['audit', 'caseId', 'content', 'hash', 'status', 'version']);
  await assert.rejects(act('submit', c, 'author'), /지금 상태에서는/);
  await assert.rejects(act('archive', c, 'admin'), /지금 상태에서는/);
  await assert.rejects(act('approve', c, 'author'), /자신이 올린/);
  await assert.rejects(act('approve', next(2), 'reviewer'), /버전 번호를 올려/);
  assert.equal(db.docs.get('DEMO-0001_v2'), stored);
  assert.equal((await act('approve', c, 'reviewer')).status, 'published');
  const archived = await act('archive', c, 'admin');
  assert.deepEqual(archived.audit.map(a => [a.action, a.actor]), [['submit', 'author'], ['approve', 'reviewer'], ['archive', 'admin']]);
  assert.deepEqual(await caseRegistry(db, callBridge).run({action: 'list'}), [archived]);
  const event = next(1, x => {
    Object.assign(x, {caseId: 'SC-2026-0001', contentType: 'public_event', analysisReport: {version: 1, status: 'reviewed', fileId: 'md-1'}, applicationQuestions: ['1', '2', '3'], teamScenarios: ['1', '2'],
      sources: [{sourceId: 'S1', documentType: 'report', title: '시험용', publisher: '시험용', officialUrl: 'https://example.invalid/1', publishedAt: '2026-01', accessedAt: '2026-02-01', rights: 'public'}],
      facts: [{factId: 'F1', summary: '시험용', evidenceRefs: [{sourceId: 'S1', page: '1'}]}]});
    x.questions[0].evidenceRefs = [{sourceId: 'S1', page: '1'}];
  });
  await act('submit', event, 'author');
  await assert.rejects(act('approve', event, 'reviewer'), /실제 사건 사례의 발행은 아직 막혀/);
});

test('a decision based on an outdated record is made again, never written over', {timeout: 60000}, async () => {
  const db = fakeDb(), act = as(caseRegistry(db, callBridge)), c = next(2);
  const first = await Promise.allSettled([act('submit', c, 'author-1'), act('submit', c, 'author-2')]);
  assert.deepEqual(first.map(x => x.status).sort(), ['fulfilled', 'rejected']);
  await act('approve', c, 'reviewer');
  const both = await Promise.allSettled([act('archive', c, 'admin-1'), act('archive', c, 'admin-2')]);
  assert.deepEqual(both.map(x => x.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(db.docs.get('DEMO-0001_v2').audit.length, 3);
  // Changed between the transaction's read and its commit.
  const late = next(3);
  db.beforeCommit = async () => { db.beforeCommit = null; await act('submit', late, 'author-1'); };
  await assert.rejects(act('submit', late, 'author-2'), /지금 상태에서는/);
  assert.deepEqual(db.docs.get('DEMO-0001_v3').audit.map(a => a.actor), ['author-1']);
});

test('duplicate candidates include cases on other servers and never stop validation', {timeout: 60000}, async () => {
  const db = fakeDb(), registry = caseRegistry(db, callBridge), act = as(registry);
  const copy = next(1, x => { x.caseId = 'COPY-1'; });
  assert.deepEqual((await act('validate', copy, 'a')).duplicates.map(d => [d.caseId, d.reasons]), [['DEMO-0001', ['제목 같음', '상황 설명 같음']]]);
  await act('submit', copy, 'author');
  assert.deepEqual((await act('validate', {...copy, caseId: 'COPY-2'}, 'a')).duplicates.map(d => d.caseId), ['COPY-1', 'DEMO-0001']);
  assert.deepEqual((await act('validate', copy, 'a')).duplicates.map(d => d.caseId), ['DEMO-0001'], 'not its own earlier copy');
  db.down = true;
  assert.deepEqual(await act('validate', copy, 'a'), {valid: true, duplicates: null});
  await assert.rejects(registry.run({action: 'list'}), e => e.status === 503 && !e.message.includes('secret'));
});

test('catalog: latest published version, follows other servers, keeps the last good list', {timeout: 60000}, async () => {
  const db = fakeDb(), act = as(caseRegistry(db, callBridge)), logs = [];
  let verified = 0;
  const other = caseRegistry(db, input => { verified++; return callBridge(input); });
  const catalog = await other.catalog({refreshMs: 20, log: line => logs.push(line)});
  const version = () => catalog.current().find(c => c.caseId === 'DEMO-0001');
  const until = async fn => { for (let i = 0; i < 400 && !fn(); i++) await delay(25); assert.ok(fn()); };
  try {
    assert.equal(catalog.current().length, 12);
    for (const v of [2, 3]) await act('submit', next(v), 'author');
    await act('approve', next(3), 'reviewer');
    await until(() => version().version === 3);
    assert.equal(version().status, 'published');
    await act('approve', next(2), 'reviewer');
    await catalog.reload();
    assert.equal(version().version, 3, 'approving an older version later does not replace the newer one');
    const count = verified; await catalog.reload();
    assert.equal(verified, count, 'unchanged cases are not checked again');
    db.down = true;
    await until(() => logs.length);
    assert.deepEqual(JSON.parse(logs[0]), {event: 'case_registry_refresh_failed', kind: '14'});
    assert.equal(version().version, 3);
    db.down = false;
    await act('archive', next(3), 'admin');
    await until(() => version().version === 2);
    // A record edited outside the app no longer matches its approved hash.
    db.docs.set('DEMO-0001_v2', {...db.docs.get('DEMO-0001_v2'), content: JSON.stringify(next(2, c => { c.event.title = '몰래 바꾼 제목'; }))});
    await assert.rejects(catalog.reload());
    assert.equal(version().event.title, sample(1).event.title);
    assert.ok(logs.every(l => !l.includes('몰래') && !l.includes('\n')));
  } finally { catalog.close(); }
});

test('an unreachable database is answered in bounded time', async () => {
  const never = {get: () => new Promise(() => {})}, db = {collection: () => ({...never, where: () => never, doc: () => never})};
  await assert.rejects(caseRegistry(db, callBridge, {timeoutMs: 20}).run({action: 'list'}), {status: 503});
});
