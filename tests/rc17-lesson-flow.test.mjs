// Several cases in one lesson: results stay labelled by case; joining can be closed; a lesson can stop between questions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {game} from '../src/game.mjs';
import {validateSnapshot} from '../src/snapshot.mjs';
import {reportText} from '../src/report-export.mjs';
import {archiveReport} from '../src/archive.mjs';
import {exportCsv} from '../src/quality.mjs';
import {service} from '../src/service.mjs';
import {memoryStore} from '../src/store.mjs';
import {clientNetwork} from '../src/security.mjs';
import {summarize} from '../public/aggregate-core.mjs';

const key = 'local-test-key-123456';
const catalog = JSON.parse(readFileSync(new URL('../content/catalog.snapshot.json', import.meta.url)));
const attributes = JSON.parse(readFileSync(new URL('../content/attributes.json', import.meta.url)));
const conflict = e => e.status === 409;
function lesson(caseIds, guests = 3) {
  const g = game(key, Date.now, catalog);
  const t = g.create(key, undefined, null, {caseIds}).token, code = t.slice(0, 6);
  const p = Array.from({length: guests}, () => g.join(code).token);
  const ask = option => { g.action(t, 'open'); const i = g.state(t).questionIndex; for (const x of p) g.vote(x, 1, option, i); for (const a of ['close', 'results', 'explain']) g.action(t, a); };
  return {g, t, code, p, ask};
}
const reload = ({g, code}) => game(key, Date.now, catalog, validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(code))), code));

test('report, CSV and archive name the case of every question; the end shows every practice message', () => {
  const r = lesson(['DEMO-0001', 'DEMO-0002']);
  r.ask('A'); r.g.action(r.t, 'next'); r.ask('B');
  assert.equal(r.g.state(r.p[0]).lessonSummary, undefined);
  r.g.action(r.t, 'end');
  const report = r.g.analytics(r.t);
  assert.deepEqual(report.questions.map(q => q.caseId), ['DEMO-0001', 'DEMO-0002']);
  const text = reportText(report);
  for (const c of report.cases) assert.ok(text.includes(`${c.title} (${c.caseId} v${c.version})`));
  assert.match(text, /질문 1 \(DEMO-0001 v1/);
  assert.match(exportCsv(r.g.state(r.t)), /1,1,3,3,0,0,DEMO-0001,1\r\n2,1,3,0,3,0,DEMO-0002,1/);
  const saved = JSON.parse(JSON.stringify(archiveReport(report)));
  assert.deepEqual(saved.questions.map(q => q.caseId), ['DEMO-0001', 'DEMO-0002']);
  // A file saved by the previous version of the same lesson still counts as the same lesson.
  const older = structuredClone(saved);
  for (const q of older.questions) { delete q.caseId; delete q.version; }
  assert.equal(summarize([saved, older], attributes).duplicates, 1);
  const end = reload(r).state(r.p[0]);
  assert.deepEqual(end.lessonSummary.map(c => c.caseId), ['DEMO-0001', 'DEMO-0002']);
  assert.ok(end.lessonSummary.every(c => c.takeaways.length && c.practice.individual.length));
});

test('a lesson can stop before the next question without showing that question', () => {
  const r = lesson(['DEMO-0001', 'DEMO-0002']);
  r.ask('A'); r.g.action(r.t, 'next');
  assert.throws(() => r.g.action(r.p[0], 'end'), e => e.status === 403);
  r.g.action(r.t, 'end');
  for (const token of [r.t, r.p[0]]) {
    const s = reload(r).state(token);
    assert.deepEqual([s.phase, s.question, s.explanation, s.results], ['ended', undefined, undefined, undefined]);
    assert.deepEqual(s.lessonSummary.map(c => c.caseId), ['DEMO-0001']);
  }
  assert.equal(r.g.analytics(r.t).questions.length, 1);
  assert.equal(exportCsv(r.g.state(r.t)).trim().split('\r\n').length, 2);
  for (const phase of ['open', 'closed', 'results']) {
    const x = lesson(['DEMO-0001']);
    for (const [a, to] of [['open', 'open'], ['close', 'closed'], ['results', 'results']]) { x.g.action(x.t, a); if (to === phase) break; }
    assert.throws(() => x.g.action(x.t, 'end'), conflict, phase);
  }
  const cancelled = lesson(['DEMO-0001']);
  assert.equal(cancelled.g.action(cancelled.t, 'end').lessonSummary, undefined);
  assert.throws(() => exportCsv(cancelled.g.state(cancelled.t)), conflict);
});

test('closing admission stops new people only, survives a restart and can be undone', () => {
  const r = lesson(['DEMO-0001']);
  assert.throws(() => r.g.action(r.p[0], 'lock'), e => e.status === 403);
  const before = r.g.state(r.t).revision;
  const locked = r.g.action(r.t, 'lock', before);
  assert.deepEqual([locked.joinClosed, locked.revision], [true, before + 1]);
  assert.throws(() => r.g.action(r.t, 'lock'), conflict);
  const g = reload(r);
  assert.throws(() => g.join(r.code), e => e.status === 409 && /마감/.test(e.message));
  g.action(r.t, 'open');
  assert.equal(g.vote(r.p[0], 1, 'A').mine, 'A');
  g.action(r.t, 'unlock');
  assert.ok(g.join(r.code).token);
  for (const change of [x => { x.room.joinClosed = 'yes'; }, x => { x.room.endedEarly = true; }]) {
    const s = JSON.parse(JSON.stringify(r.g.exportRoom(r.code)));
    change(s);
    assert.throws(() => validateSnapshot(s, r.code));
  }
});

const device = n => String(n).repeat(32);
test('joining again keeps the seat with its answers; nobody is locked out or counted twice', () => {
  const g = game(key), t = g.create(key).token, code = t.slice(0, 6);
  const first = g.join(code, null, device(1)).token;
  const other = g.join(code, null, device(2)).token;
  g.action(t, 'open');
  g.vote(first, 1, 'B'); g.reason(first, 1, 'team'); g.signal(first, 'question', true);
  g.action(t, 'lock');
  const second = g.join(code, null, device(1)).token;
  assert.throws(() => g.state(first), e => e.status === 401);
  const s = g.state(second);
  assert.deepEqual([s.participants, s.submitted, s.mine, s.myReason, s.mySignals], [2, 1, 'B', 'team', ['question']]);
  assert.throws(() => g.vote(second, 1, 'A'), conflict, 'the answer cannot be changed by joining again');
  assert.equal(g.state(other).mine, null);
  assert.throws(() => g.join(code, null, device(3)), conflict);
  for (const bad of ['', 'x', {}, 5]) assert.throws(() => g.join(code, null, bad), e => e.status === 400);
  const saved = validateSnapshot(JSON.parse(JSON.stringify(g.exportRoom(code))), code);
  assert.ok(!JSON.stringify(saved).includes(device(1)), 'the device key itself is never stored');
  const later = game(key, Date.now, undefined, saved);
  assert.equal(later.state(later.join(code, null, device(1)).token).mine, 'B');
});

test('a sign-in outage is temporary: 503, and the same account gets its seat back', async () => {
  let failure = null;
  const s = service({key, store: memoryStore(), verify: async id => { if (failure) throw Object.assign(Error('x'), {code: failure}); return {uid: id, teacher: id === 'boss'}; }});
  const room = await s.create({}, 'boss');
  const a = await s.join({code: room.code}, 'anna');
  await s.room('action', room.token, {action: 'open'}, 'boss');
  await s.room('vote', a.token, {cycle: 1, option: 'C', questionIndex: 0}, 'anna');
  for (const [code, status] of [['auth/internal-error', 503], ['ECONNRESET', 503], ['auth/id-token-expired', 401]]) {
    failure = code;
    await assert.rejects(s.room('state', a.token, {}, 'anna'), {status});
  }
  failure = null;
  const again = await s.join({code: room.code}, 'anna');
  const seen = await s.room('state', again.token, {}, 'anna');
  assert.deepEqual([seen.mine, seen.participants], ['C', 1]);
  await assert.rejects(s.room('state', again.token, {}, 'bob'), {status: 403});
});

test('a room touched by the previous release opens again after an update', () => {
  const r = lesson(['DEMO-0001', 'DEMO-0002'], 1);
  r.g.action(r.t, 'open'); r.g.vote(r.p[0], 1, 'A', 0); r.g.reason(r.p[0], 1, 'team');
  for (const a of ['close', 'results', 'explain', 'next']) r.g.action(r.t, a);
  const s = JSON.parse(JSON.stringify(r.g.exportRoom(r.code)));
  s.room.reasons[0][s.room.members[0]] = 'team'; // the older release did not clear this
  assert.equal(game(key, Date.now, catalog, validateSnapshot(s, r.code)).state(r.p[0]).myReason, null);
});

test('IPv6 clients are limited per /64 network, IPv4 per address', () => {
  assert.equal(clientNetwork('2001:db8:1:2:aaaa::1'), clientNetwork('2001:0DB8:1:2::9'));
  assert.notEqual(clientNetwork('2001:db8:1:2::1'), clientNetwork('2001:db8:1:3::1'));
  assert.equal(clientNetwork('::1'), '0:0:0:0::/64');
  for (const ip of ['203.0.113.9', '::ffff:203.0.113.9', 'unknown']) assert.equal(clientNetwork(ip), ip);
});
