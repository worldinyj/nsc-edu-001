// Lesson name, question choice, repeat vote on/off and pause. In-process engine and service level.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {game} from '../src/game.mjs';
import {service} from '../src/service.mjs';
import {memoryStore} from '../src/store.mjs';
import {validateSnapshot} from '../src/snapshot.mjs';
import {reportText} from '../src/report-export.mjs';

const key = 'local-test-key-123456';
const demo = JSON.parse(readFileSync(new URL('../content/samples/DEMO-0001_v1.json', import.meta.url)));
const three = {...structuredClone(demo), caseId: 'THREE', questions: [1, 2, 3].map(n => ({...structuredClone(demo.questions[0]), questionId: 'Q' + n, prompt: 'P' + n}))};
const status = n => e => e.status === n;
const room = (settings, catalog = [demo, three]) => {
  let now = 1_000_000;
  const g = game(key, () => now, catalog);
  const t = g.create(key, 'DEMO-0001', null, settings).token;
  return {g, t, code: t.slice(0, 6), advance: ms => { now += ms; }, now: () => now};
};

test('lesson name is cleaned, limited, shown before joining and printed in the report', async () => {
  const {g, t} = room({title: '  3월\n안전문화   교육 '});
  assert.equal(g.state(t).lessonTitle, '3월 안전문화 교육');
  assert.match(reportText(g.analytics(t)), /수업명: 3월 안전문화 교육/);
  const plain = room({});
  assert.equal(plain.g.state(plain.t).lessonTitle, null);
  for (const title of ['가'.repeat(41), 5, {}]) assert.throws(() => room({title}), status(400));
  const s = service({key, store: memoryStore(), catalog: [demo]});
  const made = await s.create({key, title: 'A반'});
  assert.deepEqual(await s.lookup({code: made.code}), {lessonTitle: 'A반', joinClosed: false});
  for (const code of ['000000', '', null, undefined, {}]) await assert.rejects(s.lookup({code}), status(404));
});

test('the teacher runs only the chosen questions; repeat vote can be switched off', () => {
  const {g, t} = room({caseIds: ['THREE', 'DEMO-0001'], questions: {THREE: ['Q3', 'Q1']}, repeatEnabled: false});
  assert.equal(g.state(t).questionCount, 3);
  assert.deepEqual(g.guide(t).questions.map(q => q.prompt), ['P1', 'P3', demo.questions[0].prompt], 'case order is kept');
  for (const a of ['open', 'close', 'results', 'explain']) g.action(t, a);
  assert.throws(() => g.action(t, 'repeat'), status(409));
  assert.equal(g.action(t, 'next').questionIndex, 1);
  for (const questions of [{THREE: []}, {THREE: ['Q9']}, {THREE: ['Q1', 'Q1']}, {THREE: 'Q1'}, {OTHER: ['Q1']}, [], 'x']) assert.throws(() => room({caseIds: ['THREE'], questions}), status(400), JSON.stringify(questions));
  assert.throws(() => room({repeatEnabled: 'no'}), status(400));
  assert.ok(!JSON.stringify(g.cases()).includes(demo.questions[0].prompt), 'the public list does not reveal questions');
});

test('pause stops the clock and new answers; time continues from where it was', () => {
  const {g, t, code, advance, now} = room({timeLimitSec: 30});
  const p = g.join(code).token, late = g.join(code).token;
  assert.throws(() => g.action(t, 'pause'), status(409));
  g.action(t, 'open');
  advance(10_000);
  const arrived = now() - 1;
  const paused = g.action(t, 'pause');
  assert.deepEqual([paused.phase, paused.paused, paused.pausedLeftMs, paused.deadline], ['open', true, 20_000, null]);
  assert.throws(() => g.action(t, 'pause'), status(409));
  assert.throws(() => g.action(t, 'extend'), status(409));
  assert.throws(() => g.vote(p, 1, 'A'), status(409));
  assert.equal(g.vote(late, 1, 'B', 0, arrived).mine, 'B', 'an answer that arrived before the pause counts');
  advance(600_000);
  const again = game(key, now, [demo], validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(code))), code));
  assert.equal(again.action(t, 'unpause').deadline, now() + 20_000);
  assert.equal(again.vote(p, 1, 'A').mine, 'A');
  assert.throws(() => again.action(p, 'pause'), status(403));
  advance(20_000);
  assert.throws(() => again.action(t, 'pause'), status(409), 'nothing left to pause');
  assert.equal(g.action(t, 'close').paused, false, 'a paused vote can be closed');
  const open = room({});
  open.g.action(open.t, 'open');
  assert.equal(open.g.action(open.t, 'pause').pausedLeftMs, null);
  assert.equal(open.g.action(open.t, 'unpause').deadline, null);
  const stale = JSON.parse(JSON.stringify(g.exportRoom(code)));
  stale.room.paused = {at: 1, left: null};
  assert.equal(validateSnapshot(stale, code).room.paused, null, 'left over by an older server');
});
