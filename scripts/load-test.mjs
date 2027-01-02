// Local sustained load and recovery check for SAFE CHOICE (development only).
// Spawns the real Node server on loopback, drives N virtual participants with 1 s polling,
// runs repeated two-round sessions, restarts the server once (file store) to check recovery,
// and prints latency percentiles, error counts and duplicate/missing vote counts.
// Usage: node scripts/load-test.mjs --guests 100 --minutes 30 [--storage file|memory] [--restart-at 0.5]
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import net from 'node:net';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const GUESTS = Number(arg('guests', 100));
const MINUTES = Number(arg('minutes', 30));
const STORAGE = arg('storage', 'file');
const RESTART_AT = Number(arg('restart-at', 0.5));
if (!Number.isInteger(GUESTS) || GUESTS < 1 || GUESTS > 100) throw Error('--guests must be 1-100 (engine limit)');

const key = 'local-load-test-key-123456';
const dataDir = mkdtempSync(join(tmpdir(), 'sc-load-'));
async function freePort() { const s = net.createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening'); const p = s.address().port; await new Promise(r => s.close(r)); return p; }
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
let child;
async function startServer() {
  child = spawn(process.execPath, ['src/server.mjs'], {env: {...process.env, PORT: String(port), STORAGE_MODE: STORAGE, DATA_DIR: dataDir, CATALOG_MODE: 'snapshot', ENABLE_CONTENT_ADMIN: 'false', TEACHER_KEY: key, PUBLIC_ORIGIN: base}, stdio: ['ignore', 'ignore', 'ignore']});
  for (let i = 0; i < 200; i++) { try { if ((await fetch(base + '/healthz', {signal: AbortSignal.timeout(500)})).ok) return; } catch {} await delay(50); }
  throw Error('server did not start');
}
async function stopServer() { child.kill('SIGTERM'); await once(child, 'exit'); }

const lat = {state: [], vote: [], reason: [], join: [], action: []};
const errors = {};
const countErr = k => { errors[k] = (errors[k] || 0) + 1; };
async function call(kind, path, body, token) {
  const t0 = performance.now();
  try {
    const r = await fetch(base + '/api/' + path, {method: body ? 'POST' : 'GET', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || '')}, ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(10000)});
    const j = await r.json();
    if (!r.ok) { countErr(`${kind}:${r.status}`); return {error: r.status, body: j}; }
    return j;
  } catch (e) { countErr(`${kind}:${e.name}`); return {error: e.name}; }
  finally { lat[kind].push(performance.now() - t0); }
}
const pct = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)] * 10) / 10; };

await startServer();
const endAt = Date.now() + MINUTES * 60000;
const restartAt = Date.now() + MINUTES * 60000 * RESTART_AT;
let restarted = false, recovery = null;
let expectedReasons = 0, storedReasons = 0;
let sessions = 0, expectedVotes = 0, storedVotes = 0, duplicates = 0, missing = 0, wrongCounts = 0, wrongOwn = 0, requests = 0;
let polling = true;
let current = {guests: [], teacher: null};
// Background polling: every guest and the teacher poll state once per second, like the real client.
const pollLoop = (async () => {
  while (polling) {
    const tick = Date.now();
    const all = [...current.guests.map(g => g.token), ...(current.teacher ? [current.teacher] : [])];
    await Promise.all(all.map(t => call('state', 'state', null, t)));
    requests += all.length;
    await delay(Math.max(0, 1000 - (Date.now() - tick)));
  }
})();

while (Date.now() < endAt) {
  const sessionStart = Date.now();
  const t = await call('action', 'create', {key});
  if (t.error) { await delay(1000); continue; }
  const joined = await Promise.all(Array.from({length: GUESTS}, () => call('join', 'join', {code: t.code, device: randomBytes(16).toString('hex')})));
  const guests = joined.filter(g => !g.error);
  current = {guests, teacher: t.token};
  sessions++;
  for (const cycle of [1, 2]) {
    const s = await call('state', 'state', null, t.token);
    await call('action', 'action', {action: cycle === 1 ? 'open' : 'repeat', expectedRevision: s.revision}, t.token);
    // Votes arrive spread over ~3 s; 5 % of clients retransmit the same answer.
    await Promise.all(guests.map(async (g, i) => {
      await delay(Math.random() * 3000);
      const option = ['A', 'B', 'C'][(i + cycle) % 3];
      const r = await call('vote', 'vote', {cycle, option, questionIndex: 0}, g.token);
      if (Math.random() < 0.05) await call('vote', 'vote', {cycle, option, questionIndex: 0}, g.token);
      // Two of three participants also leave an anonymous reason.
      if (i % 3 && !r.error) { expectedReasons++; await call('reason', 'reason', {cycle, questionIndex: 0, kind: 'team'}, g.token); }
      return r;
    }));
    expectedVotes += guests.length;
    if (!restarted && STORAGE === 'file' && Date.now() >= restartAt) {
      // Recovery check: restart the server between accepting votes and closing.
      const before = (await call('state', 'state', null, t.token)).submitted;
      const t0 = Date.now();
      await stopServer(); await startServer();
      const after = await call('state', 'state', null, t.token);
      const guestView = await call('state', 'state', null, guests[0].token);
      recovery = {restartMs: Date.now() - t0, submittedBefore: before, submittedAfter: after.submitted, guestRecoveredOwnVote: guestView.mine !== null && guestView.mine !== undefined};
      // The instructor also continues from another computer after the restart.
      const moved = await call('action', 'resume', {key, code: t.code});
      if (!moved.error) current.teacher = t.token = moved.token;
      recovery.teacherResumed = !moved.error;
      restarted = true;
    }
    await call('action', 'action', {action: 'close'}, t.token);
    const res = await call('action', 'action', {action: 'results'}, t.token);
    const stored = res.results?.[cycle - 1]?.total ?? 0;
    storedVotes += stored;
    // Totals alone could hide one lost and one doubled vote, so compare each option and each person's own answer.
    const want = {A: 0, B: 0, C: 0};
    guests.forEach((g, i) => { want['ABC'[(i + cycle) % 3]]++; });
    wrongCounts += ['A', 'B', 'C'].reduce((n, k) => n + Math.abs(want[k] - (res.results?.[cycle - 1]?.counts?.[k] ?? 0)), 0);
    const own = await Promise.all(guests.map(g => call('state', 'state', null, g.token)));
    wrongOwn += own.filter((s, i) => s.mine !== 'ABC'[(i + cycle) % 3]).length;
    storedReasons += res.reasons?.[cycle - 1]?.total ?? 0;
    if (stored > guests.length) duplicates += stored - guests.length;
    if (stored < guests.length) missing += guests.length - stored;
    await call('action', 'action', {action: 'explain'}, t.token);
    await delay(5000); // discussion time, guests keep polling
  }
  await call('action', 'action', {action: 'end'}, t.token);
  // Classroom pacing: at most two sessions per minute keeps joins under the per-IP join limit (240/min).
  await delay(Math.max(0, 30000 - (Date.now() - sessionStart)));
  current = {guests: [], teacher: null};
}
polling = false;
await pollLoop;
await stopServer();
rmSync(dataDir, {recursive: true, force: true});
const total = Object.values(lat).reduce((n, xs) => n + xs.length, 0);
const errorCount = Object.values(errors).reduce((n, x) => n + x, 0);
console.log(JSON.stringify({
  event: 'safe_choice_load_result', storage: STORAGE, guestsPerSession: GUESTS, minutes: MINUTES, sessions,
  requests: total, errorCount, errorRatePct: Math.round(errorCount / total * 10000) / 100, errors,
  latencyMs: Object.fromEntries(Object.entries(lat).map(([k, xs]) => [k, {n: xs.length, p50: pct(xs, 0.5), p95: pct(xs, 0.95), p99: pct(xs, 0.99)}])),
  expectedVotes, storedVotes, duplicateVotes: duplicates, missingVotes: missing, wrongOptionCounts: wrongCounts, wrongOwnAnswers: wrongOwn, expectedReasons, storedReasons, recovery,
}, null, 1));
