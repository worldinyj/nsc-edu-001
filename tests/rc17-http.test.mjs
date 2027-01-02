// RC17 real local HTTP check (spawned Node server, memory store). Not emulator/browser evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

async function freePort() {
  const s = net.createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening');
  const port = s.address().port; await new Promise(r => s.close(r)); return port;
}

test('RC17 HTTP: server deadline, revision guard, duplicate retransmission, 60 parallel guests', {timeout: 60000}, async () => {
  const port = await freePort();
  const key = 'local-http-test-key-rc17';
  const child = spawn(process.execPath, ['src/server.mjs'], {env: {...process.env, PORT: String(port), STORAGE_MODE: 'memory', CATALOG_MODE: 'snapshot', ENABLE_CONTENT_ADMIN: 'false', TEACHER_KEY: key, PUBLIC_ORIGIN: `http://127.0.0.1:${port}`, MIN_GROUP_SIZE: '5'}, stdio: ['ignore', 'ignore', 'inherit']});
  const base = `http://127.0.0.1:${port}`;
  const raw = (path, body, token) => fetch(base + '/api/' + path, {method: body ? 'POST' : 'GET', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || '')}, ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(20000)});
  const call = async (path, body, token, status = 200) => { const r = await raw(path, body, token); const j = await r.json(); assert.equal(r.status, status, JSON.stringify(j)); return j; };
  try {
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++) { try { ready = (await fetch(base + '/healthz', {signal: AbortSignal.timeout(500)})).ok; } catch {} if (!ready) await delay(50); }
    assert.ok(ready, 'server ready');
    await call('create', {key, timeLimitSec: 5}, null, 400);
    // SC-02 multi-case session over HTTP with the bundled fictional catalog.
    const multi = await call('create', {key, caseIds: ['DEMO-0003', 'DEMO-0001']});
    const ms = await call('state', null, multi.token);
    assert.equal(ms.caseCount, 2);
    assert.deepEqual(ms.cases.map(c => c.caseId), ['DEMO-0003', 'DEMO-0001']);
    assert.equal(ms.questionCount, 2);
    // Classroom tools: teacher-only guide, time extension only with a limit, reasons only after an own vote.
    const trainee = await call('join', {code: multi.code});
    assert.equal((await call('guide', null, multi.token)).questions.length, 2);
    await call('guide', null, trainee.token, 403);
    await call('guide', null, '', 401);
    await call('action', {action: 'open'}, multi.token);
    await call('action', {action: 'extend'}, multi.token, 409);
    await call('reason', {cycle: 1, questionIndex: 0, kind: 'team'}, trainee.token, 409);
    await call('vote', {cycle: 1, questionIndex: 0, option: 'A'}, trainee.token);
    assert.equal((await call('reason', {cycle: 1, questionIndex: 0, kind: 'team'}, trainee.token)).myReason, 'team');
    await call('reason', {cycle: 1, questionIndex: 0, kind: 'other'}, trainee.token, 400);
    for (const page of ['/guide', '/guide.js', '/coverage', '/admin']) assert.equal((await fetch(base + page)).status, 200, page);
    await call('create', {key, caseIds: ['DEMO-0001', 'DEMO-0001']}, null, 400);
    const t = await call('create', {key, timeLimitSec: 10});
    const guests = await Promise.all(Array.from({length: 60}, () => call('join', {code: t.code})));
    const s0 = await call('state', null, t.token);
    assert.equal(s0.minGroup, 5);
    const opened = await call('action', {action: 'open', expectedRevision: s0.revision}, t.token);
    // Stale double-click from the old screen state.
    await call('action', {action: 'close', expectedRevision: s0.revision}, t.token, 409);
    assert.ok(opened.deadline - opened.serverNow <= 10000 && opened.deadline - opened.serverNow > 9000);
    // Anonymous interaction signals over HTTP: parallel duplicates count once; teacher and projector see counts only.
    await Promise.all([1, 2].map(() => call('signal', {kind: 'question', on: true}, guests[1].token)));
    await call('signal', {kind: 'more_time', on: true}, guests[2].token);
    await call('signal', {kind: 'question', on: true}, t.token, 403);
    const proj = await call('projector', {}, t.token);
    assert.deepEqual((await call('state', null, proj.token)).signals, {question: 1, more_time: 1, understood: 0});
    assert.deepEqual((await call('state', null, guests[1].token)).mySignals, ['question']);
    // Duplicate retransmission of the same vote in parallel: one stored answer.
    const first = guests[0];
    const dup = await Promise.all([1, 2, 3].map(() => call('vote', {cycle: 1, option: 'A', questionIndex: 0}, first.token)));
    assert.ok(dup.every(s => s.mine === 'A'));
    const started = Date.now();
    const votes = await Promise.all(guests.slice(1, 50).map((g, i) => raw('vote', {cycle: 1, option: ['A', 'B', 'C'][i % 3], questionIndex: 0}, g.token)));
    const elapsed = Date.now() - started;
    assert.ok(votes.every(r => r.status === 200), 'all in-time votes accepted');
    assert.equal((await call('state', null, t.token)).submitted, 50);
    const waitMs = opened.deadline - Date.now() + 300;
    if (waitMs > 0) await delay(waitMs);
    const late = await Promise.all(guests.slice(50).map(g => raw('vote', {cycle: 1, option: 'B', questionIndex: 0}, g.token)));
    assert.ok(late.every(r => r.status === 409), 'late votes rejected by server time');
    const after = await call('state', null, t.token);
    assert.equal(after.submitted, 50);
    assert.equal(after.participants - after.submitted, 10, 'non-respondents reported separately');
    console.log(JSON.stringify({event: 'rc17_http_metrics', guests: 60, inTimeVotes: 50, lateRejected: late.length, duplicateSubmissions: 0, parallelVoteMs: elapsed}));
  } finally {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
});
