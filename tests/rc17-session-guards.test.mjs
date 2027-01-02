// RC17 session guards: SC-02 / SC-03 / SC-04 / SC-05.
// Unit level only (in-process engine). These are not HTTP, emulator or browser evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {game, normalizeMinGroup} from '../src/game.mjs';
import {service} from '../src/service.mjs';
import {memoryStore} from '../src/store.mjs';
import {validateSnapshot} from '../src/snapshot.mjs';

const key = 'local-test-key-123456';
const clock = () => { let t = 1_000_000; return {now: () => t, advance: ms => { t += ms; }}; };

test('SC-05 time limit is judged by server receive time; late votes rejected, early retry idempotent', () => {
  const c = clock();
  const g = game(key, c.now);
  const t = g.create(key, undefined, null, {timeLimitSec: 30});
  const guests = Array.from({length: 4}, () => g.join(t.code));
  assert.equal(g.state(t.token).timeLimitSec, 30);
  assert.equal(g.state(t.token).deadline, null, 'no deadline before the question opens');
  const opened = g.action(t.token, 'open');
  assert.equal(opened.deadline, c.now() + 30_000);
  c.advance(29_999);
  g.vote(guests[0].token, 1, 'A');
  c.advance(1);
  assert.throws(() => g.vote(guests[1].token, 1, 'B'), e => e.status === 409);
  // The same answer already accepted before the deadline returns the same state (retransmission).
  assert.equal(g.vote(guests[0].token, 1, 'A').mine, 'A');
  assert.equal(g.state(t.token).submitted, 1);
  g.action(t.token, 'close');
  assert.equal(g.state(t.token).deadline, null, 'deadline cleared after closing');
});

test('SC-02 unlimited (discussion) mode has no deadline; invalid limits rejected', () => {
  const c = clock();
  const g = game(key, c.now);
  const t = g.create(key);
  const p = g.join(t.code);
  g.action(t.token, 'open');
  assert.equal(g.state(t.token).deadline, null);
  c.advance(3_600_000);
  assert.equal(g.vote(p.token, 1, 'C').mine, 'C');
  for (const bad of [5, 3601, 1.5, '30', -1]) {
    assert.throws(() => g.create(key, undefined, null, {timeLimitSec: bad}), e => e.status === 400, String(bad));
  }
});

test('SC-05 repeat round gets a fresh deadline; stale previous-round votes cannot land', () => {
  const c = clock();
  const g = game(key, c.now);
  const t = g.create(key, undefined, null, {timeLimitSec: 10});
  const p = Array.from({length: 3}, () => g.join(t.code));
  g.action(t.token, 'open');
  p.forEach(x => g.vote(x.token, 1, 'A'));
  for (const a of ['close', 'results', 'explain']) g.action(t.token, a);
  c.advance(60_000);
  const reopened = g.action(t.token, 'repeat');
  assert.equal(reopened.cycle, 2);
  assert.equal(reopened.deadline, c.now() + 10_000);
  assert.throws(() => g.vote(p[0].token, 1, 'B'), 'round 1 vote after repeat is rejected');
  assert.equal(g.vote(p[0].token, 2, 'B').mine, 'B');
});

test('SC-03 revision increases on every transition; stale teacher command is rejected', () => {
  const g = game(key);
  const t = g.create(key);
  const r0 = g.state(t.token).revision;
  assert.equal(r0, 1);
  const s1 = g.action(t.token, 'open', r0);
  assert.equal(s1.revision, 2);
  // A double click (or a second teacher tab) still holding revision 1 must not close the vote.
  assert.throws(() => g.action(t.token, 'close', r0), e => e.status === 409);
  assert.equal(g.state(t.token).phase, 'open');
  // Commands without a revision keep the RC16 behaviour.
  assert.equal(g.action(t.token, 'close').revision, 3);
});

test('SC-04 small-group suppression threshold is configurable and persisted per room', () => {
  assert.equal(normalizeMinGroup(undefined), 3);
  assert.equal(normalizeMinGroup('5'), 5);
  for (const bad of ['2', '21', 'x', '4.5']) assert.throws(() => normalizeMinGroup(bad));
  const g = game(key, Date.now, undefined, null, null, {minGroup: 5});
  const t = g.create(key);
  const p = Array.from({length: 4}, () => g.join(t.code));
  g.action(t.token, 'open');
  p.forEach((x, i) => g.vote(x.token, 1, ['A', 'B', 'C', 'A'][i]));
  g.action(t.token, 'close');
  const s = g.action(t.token, 'results');
  assert.equal(s.minGroup, 5);
  assert.equal(s.results[0].total, 4);
  assert.equal(s.results[0].counts, null, '4 responses are hidden when the minimum is 5');
  const exported = g.exportRoom(t.code);
  assert.equal(exported.room.minGroup, 5);
  assert.doesNotThrow(() => validateSnapshot(JSON.parse(JSON.stringify(exported)), t.code));
});

test('snapshot validation rejects tampered RC17 fields and accepts RC16 snapshots', () => {
  const g = game(key);
  const t = g.create(key, undefined, null, {timeLimitSec: 20});
  const base = JSON.parse(JSON.stringify(g.exportRoom(t.code)));
  const legacy = structuredClone(base);
  for (const k of ['revision', 'minGroup', 'timeLimitSec', 'deadline']) delete legacy.room[k];
  assert.doesNotThrow(() => validateSnapshot(legacy, t.code), 'RC16 snapshot without new fields');
  const cases = [
    s => { s.room.minGroup = 2; },
    s => { s.room.timeLimitSec = 5; },
    s => { s.room.deadline = 123; }, // deadline while phase is lobby
    s => { s.room.revision = -1; },
  ];
  for (const mutate of cases) {
    const s = structuredClone(base);
    mutate(s);
    assert.throws(() => validateSnapshot(s, t.code));
  }
});

test('service passes time limit and expected revision through the persisted store', async () => {
  let now = 5_000_000;
  const svc = service({store: memoryStore(), key, catalog: undefined, now: () => now, minGroup: 3});
  const t = await svc.create({key, timeLimitSec: 15});
  const p = await svc.join({code: t.code});
  const s0 = await svc.room('state', t.token);
  const s1 = await svc.room('action', t.token, {action: 'open', expectedRevision: s0.revision});
  assert.equal(s1.deadline, now + 15_000);
  await assert.rejects(svc.room('action', t.token, {action: 'close', expectedRevision: s0.revision}), e => e.status === 409);
  now += 15_000;
  await assert.rejects(svc.room('vote', p.token, {cycle: 1, option: 'A', questionIndex: 0}), e => e.status === 409);
});

test('interaction: anonymous participant signals are counts only, toggle idempotently, reset on next question', () => {
  const g = game(key);
  const t = g.create(key);
  const p = Array.from({length: 3}, () => g.join(t.code));
  assert.throws(() => g.signal(p[0].token, 'question', true), e => e.status === 409, 'no signals in lobby');
  g.action(t.token, 'open');
  g.signal(p[0].token, 'question', true);
  g.signal(p[0].token, 'question', true); // retransmission does not double count
  g.signal(p[1].token, 'more_time', true);
  assert.throws(() => g.signal(p[2].token, 'rude', true));
  assert.throws(() => g.signal(t.token, 'question', true), e => e.status === 403, 'teacher cannot send participant signals');
  const teacherView = g.state(t.token);
  assert.deepEqual(teacherView.signals, {question: 1, more_time: 1, understood: 0});
  assert.equal(teacherView.mySignals, undefined);
  const mine = g.state(p[0].token);
  assert.deepEqual(mine.mySignals, ['question']);
  assert.equal(mine.signals, undefined, 'participants do not see other participants\' signals');
  assert.ok(!JSON.stringify(teacherView).includes(p[0].token.slice(7)), 'no participant identifiers exposed');
  g.signal(p[0].token, 'question', false);
  assert.equal(g.state(t.token).signals.question, 0);
  const snap = JSON.parse(JSON.stringify(g.exportRoom(t.code)));
  assert.doesNotThrow(() => validateSnapshot(snap, t.code));
  snap.room.signals.question.push('f'.repeat(64));
  assert.throws(() => validateSnapshot(snap, t.code), 'signal from a non-member is rejected');
});

test('interaction: signals reset when the teacher moves to the next question', () => {
  const base = game(key).cases();
  assert.ok(base.length >= 1);
  // Build a two-question case from the bundled demo.
  const g0 = game(key);
  const t0 = g0.create(key);
  const demo = g0.exportRoom(t0.code).room.content;
  const twoQ = {...demo, caseId: 'TEST-2Q', questions: [demo.questions[0], {...demo.questions[0], questionId: 'q2'}]};
  const g = game(key, Date.now, [twoQ]);
  const t = g.create(key, 'TEST-2Q');
  const p = g.join(t.code);
  g.action(t.token, 'open');
  g.signal(p.token, 'understood', true);
  for (const a of ['close', 'results', 'explain', 'next']) g.action(t.token, a);
  assert.deepEqual(g.state(t.token).signals, {question: 0, more_time: 0, understood: 0});
});

test('SC-05 deadline uses the time the request was received, not when a queued transaction runs', async () => {
  let now = 9_000_000;
  let release;
  const gate = new Promise(r => { release = r; });
  const inner = memoryStore();
  // A store whose next transaction waits, as under Firestore single-document contention.
  let hold = false;
  const store = {...inner, run: async (code, fn) => { if (hold) { hold = false; await gate; } return inner.run(code, fn); }};
  const svc = service({store, key, catalog: undefined, now: () => now});
  const t = await svc.create({key, timeLimitSec: 10});
  const p = await svc.join({code: t.code});
  await svc.room('action', t.token, {action: 'open'});
  now += 9_000; // received 1 s before the deadline
  hold = true;
  const pending = svc.room('vote', p.token, {cycle: 1, option: 'B', questionIndex: 0});
  now += 5_000; // the transaction only runs after the deadline
  release();
  assert.equal((await pending).mine, 'B');
});

test('SC-02 one session runs 1-10 cases in the chosen order with per-case metadata', () => {
  const base = game(key);
  const demo = base.exportRoom(base.create(key).code).room.content;
  const mk = (id, title, n) => ({...structuredClone(demo), caseId: id, version: 2, event: {...demo.event, title}, sources: [{id: 'S-' + id}], questions: Array.from({length: n}, (_, i) => ({...structuredClone(demo.questions[0]), questionId: `${id}-q${i + 1}`}))});
  const catalog = [mk('C1', '사례 하나', 2), mk('C2', '사례 둘', 1), mk('C3', '사례 셋', 1)];
  const g = game(key, Date.now, catalog);
  assert.throws(() => g.create(key, undefined, null, {caseIds: []}));
  assert.throws(() => g.create(key, undefined, null, {caseIds: ['C1', 'C1']}));
  assert.throws(() => g.create(key, undefined, null, {caseIds: Array.from({length: 11}, (_, i) => 'C' + i)}));
  assert.throws(() => g.create(key, undefined, null, {caseIds: ['C1', 'NOPE']}), e => e.status === 404);
  const t = g.create(key, undefined, null, {caseIds: ['C3', 'C1']});
  const p = Array.from({length: 3}, () => g.join(t.code));
  let s = g.state(t.token);
  assert.equal(s.caseCount, 2);
  assert.equal(s.questionCount, 3);
  assert.deepEqual(s.cases.map(c => c.caseId), ['C3', 'C1']);
  assert.equal(s.caseId, 'C3');
  const seen = [];
  for (let qi = 0; qi < 3; qi++) {
    g.action(t.token, 'open');
    p.forEach(x => g.vote(x.token, 1, 'A', qi));
    for (const a of ['close', 'results', 'explain']) s = g.action(t.token, a);
    seen.push([s.caseId, s.title, s.explanation.sources[0].id, s.caseIndex]);
    assert.doesNotThrow(() => validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(t.code))), t.code));
    if (qi < 2) g.action(t.token, 'next');
  }
  assert.deepEqual(seen, [['C3', '사례 셋', 'S-C3', 0], ['C1', '사례 하나', 'S-C1', 1], ['C1', '사례 하나', 'S-C1', 1]]);
  assert.deepEqual(g.state(t.token).history.map(h => h.caseId), ['C3', 'C1']);
  const snap = JSON.parse(JSON.stringify(g.exportRoom(t.code)));
  snap.room.content.questions[0].caseRef = 7;
  assert.throws(() => validateSnapshot(snap, t.code), 'question pointing at a missing case is rejected');
});
