// RC17 classroom tools: time extension, optional anonymous reasons, teacher guide. In-process engine level.
import test from 'node:test';
import assert from 'node:assert/strict';
import {game, REASONS} from '../src/game.mjs';
import {validateSnapshot} from '../src/snapshot.mjs';
import {reportText} from '../src/report-export.mjs';
import {service} from '../src/service.mjs';
import {memoryStore} from '../src/store.mjs';
import {archiveReport} from '../src/archive.mjs';

const key = 'local-test-key-123456';
function room(settings, guests = 4) {
  let now = 1_000_000;
  const g = game(key, () => now);
  const t = g.create(key, undefined, null, settings).token;
  const code = t.slice(0, 6);
  return {g, t, code, p: Array.from({length: guests}, () => g.join(code).token), advance: ms => { now += ms; }, now: () => now};
}

test('extend adds 30 seconds, also after the limit ran out, and never in other states', () => {
  const {g, t, p, advance, now} = room({timeLimitSec: 10});
  assert.throws(() => g.action(t, 'extend'), e => e.status === 409);
  const opened = g.action(t, 'open');
  const first = g.action(t, 'extend', opened.revision);
  assert.equal(first.deadline, now() + 40_000);
  assert.equal(first.revision, opened.revision + 1);
  assert.throws(() => g.action(t, 'extend', opened.revision), e => e.status === 409, 'double tap on a stale screen adds time once');
  advance(50_000);
  assert.throws(() => g.vote(p[0], 1, 'A'), e => e.status === 409);
  assert.equal(g.action(t, 'extend').deadline, now() + 30_000);
  assert.equal(g.vote(p[0], 1, 'A').mine, 'A');
  for (let i = 0; i < 200; i++) g.action(t, 'extend');
  assert.ok(g.state(t).deadline <= now() + 3_600_000);
  assert.throws(() => g.action(p[0], 'extend'), e => e.status === 403);
  g.action(t, 'close');
  assert.throws(() => g.action(t, 'extend'), e => e.status === 409);
  const open = room({});
  open.g.action(open.t, 'open');
  assert.throws(() => open.g.action(open.t, 'extend'), e => e.status === 409);
});

test('reasons need an own vote, can change until results, and stay hidden before results', () => {
  const {g, t, p, code} = room({});
  g.action(t, 'open');
  assert.throws(() => g.reason(p[0], 1, 'team'), e => e.status === 409);
  p.forEach(x => g.vote(x, 1, 'B'));
  for (const bad of ['toString', '', undefined, 1]) assert.throws(() => g.reason(p[0], 1, bad), e => e.status === 400);
  assert.throws(() => g.reason(t, 1, 'team'), e => e.status === 403);
  assert.throws(() => g.reason(p[0], 2, 'team'), e => e.status === 400);
  assert.equal(g.reason(p[0], 1, 'team').myReason, 'team');
  assert.equal(g.reason(p[0], 1, 'time').myReason, 'time');
  assert.equal(g.reason(p[0], 1, null).myReason, null);
  p.slice(0, 2).forEach(x => g.reason(x, 1, 'evidence'));
  assert.equal(g.state(t).reasons, undefined);
  assert.equal(g.state(p[3]).reasons, undefined);
  g.action(t, 'close');
  g.reason(p[2], 1, 'team');
  validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(code))), code);
  const shown = g.action(t, 'results');
  assert.deepEqual(shown.reasons, [{total: 3, counts: {...Object.fromEntries(REASONS.map(k => [k, 0])), evidence: 2, team: 1}}]);
  assert.throws(() => g.reason(p[3], 1, 'team'), e => e.status === 409);
});

test('few reasons are suppressed; second round keeps the first choice private to its owner', () => {
  const {g, t, p} = room({});
  g.action(t, 'open');
  p.forEach((x, i) => g.vote(x, 1, 'ABCA'[i]));
  g.reason(p[0], 1, 'time');
  for (const a of ['close', 'results', 'explain']) g.action(t, a);
  assert.deepEqual(g.state(p[1]).reasons, [{total: 1, counts: null}]);
  assert.equal(g.state(p[0]).firstChoice, undefined);
  g.action(t, 'repeat');
  assert.equal(g.state(p[1]).firstChoice, 'B');
  assert.equal(g.state(p[1]).myReason, null);
  assert.equal(g.state(t).firstChoice, undefined);
  p.forEach(x => { g.vote(x, 2, 'B'); g.reason(x, 2, 'evidence'); });
  for (const a of ['close', 'results', 'explain', 'end']) g.action(t, a);
  const report = g.analytics(t);
  assert.match(reportText(report), /1차 선택 이유 \(1명\): 분포 비공개/);
  assert.match(reportText(report), /2차 선택 이유 \(4명\): 사실·근거 확인 4명/);
  assert.ok(!JSON.stringify(archiveReport(report)).includes('reason'), 'shared archive format is unchanged');
});

test('snapshot drops reasons without a vote, rejects unknown ones; rooms saved before this change still load', () => {
  const {g, t, p, code} = room({});
  g.action(t, 'open');
  g.vote(p[0], 1, 'A');
  const snap = JSON.parse(JSON.stringify(g.exportRoom(code)));
  const bad = structuredClone(snap);
  bad.room.reasons[0][snap.room.members[1]] = 'team';
  assert.deepEqual(Object.values(validateSnapshot(bad, code).room.reasons[0]), []);
  const unknown = structuredClone(snap);
  unknown.room.reasons[0][snap.room.votes[0][0][0]] = 'guilt';
  assert.throws(() => validateSnapshot(unknown, code));
  delete snap.room.reasons;
  const old = game(key, () => 1_000_000, undefined, validateSnapshot(snap, code));
  assert.equal(old.reason(p[0], 1, 'team').myReason, 'team');
});

test('guide with answers is for the teacher only', () => {
  const {g, t, p} = room({});
  const q = g.guide(t).questions;
  assert.equal(q.length, 1);
  assert.equal(q[0].options.length, 3);
  assert.ok(q[0].options.every(o => o.feedback) && q[0].discussion);
  assert.throws(() => g.guide(p[0]), e => e.status === 403);
  assert.throws(() => g.guide(g.projector(t).token), e => e.status === 403);
});

test('teacher resumes on another device; the old token stops, trainees and votes stay', () => {
  const {g, t, p, code} = room({timeLimitSec: 60});
  g.action(t, 'open');
  g.vote(p[0], 1, 'A');
  const show = g.projector(t).token;
  assert.throws(() => g.resume('wrong-test-key-123456', code), e => e.status === 403);
  assert.throws(() => g.resume(key, '000000'), e => e.status === 404);
  const next = g.resume(key, code).token;
  assert.throws(() => g.state(t), e => e.status === 401);
  assert.equal(g.state(next).submitted, 1);
  assert.equal(g.state(show).role, 'projector');
  assert.equal(g.state(p[0]).mine, 'A');
  validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(code))), code);
});

test('resume over the service: key is checked before the code; another instructor account is refused', async () => {
  const local = service({store: memoryStore(), key, catalog: undefined});
  const made = await local.create({key});
  await assert.rejects(local.resume({key: 'x'.repeat(21), code: '000000'}), {status: 403});
  await assert.rejects(local.resume({key, code: made.code === '999999' ? '999998' : '999999'}), {status: 404});
  const moved = await local.resume({key, code: made.code});
  await assert.rejects(local.room('state', made.token), {status: 401});
  assert.equal((await local.room('state', moved.token)).role, 'teacher');
  const cloud = service({store: memoryStore(), key, catalog: undefined, verify: async id => ({uid: id, teacher: id !== 'trainee'})});
  const own = await cloud.create({}, 'teacher-1');
  await assert.rejects(cloud.resume({code: own.code}, 'teacher-2'), {status: 403});
  await assert.rejects(cloud.resume({code: own.code}, 'trainee'), {status: 403});
  await assert.rejects(cloud.resume({code: own.code}), {status: 401});
  const again = await cloud.resume({code: own.code}, 'teacher-1');
  assert.equal((await cloud.room('state', again.token, {}, 'teacher-1')).role, 'teacher');
});
