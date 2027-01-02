// Headers, static delivery, error pages and hostile input over a real local HTTP server.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {get} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {clientAddress, proxyHops, securityHeaders} from '../src/security.mjs';

const key = 'local-quality-test-key-rc17';
async function serve(extra, fn) {
  const s = net.createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening');
  const port = s.address().port; await new Promise(r => s.close(r));
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['src/server.mjs'], {env: {...process.env, PORT: String(port), STORAGE_MODE: 'memory', CATALOG_MODE: 'snapshot', ENABLE_CONTENT_ADMIN: 'false', TEACHER_KEY: key, PUBLIC_ORIGIN: base, ...extra}, stdio: ['ignore', 'ignore', 'inherit']});
  try {
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++) { try { ready = (await fetch(base + '/healthz')).ok; } catch {} if (!ready) await delay(50); }
    assert.ok(ready);
    await fn(base, port);
  } finally { const gone = once(child, 'exit'); child.kill('SIGKILL'); await gone; }
}
const rawGet = (base, path, headers) => new Promise((resolve, reject) => get(base + path, {headers}, res => { const parts = []; res.on('data', d => parts.push(d)); res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(parts)})); }).on('error', reject));

test('client address trusts only entries added by our own proxies', () => {
  const req = xff => ({socket: {remoteAddress: '10.0.0.1'}, headers: xff === undefined ? {} : {'x-forwarded-for': xff}});
  assert.equal(clientAddress(req('1.1.1.1, 2.2.2.2')), '10.0.0.1', 'ignored by default');
  assert.equal(clientAddress(req('9.9.9.9, 2.2.2.2'), 1), '2.2.2.2', 'a forged left entry is not used');
  assert.equal(clientAddress(req('1.1.1.1, 2.2.2.2'), 2), '1.1.1.1');
  for (const bad of [undefined, '', 'x'.repeat(200), 'evil<script>']) assert.equal(clientAddress(req(bad), 1), '10.0.0.1');
  for (const bad of ['-1', '6', '1.5', 'yes']) assert.throws(() => proxyHops(bad));
  assert.equal(proxyHops(undefined), 0);
  assert.ok(securityHeaders('', {PUBLIC_ORIGIN: 'https://a.example'})['Strict-Transport-Security']);
  assert.equal(securityHeaders('', {PUBLIC_ORIGIN: 'http://127.0.0.1'})['Strict-Transport-Security'], undefined);
});

test('static files: compressed, revalidated, never outside public; API is never cached', {timeout: 30000}, () => serve({}, async (base, port) => {
  const plain = await rawGet(base, '/app.js', {});
  const zipped = await rawGet(base, '/app.js', {'Accept-Encoding': 'gzip, br'});
  assert.equal(plain.headers['content-encoding'], undefined);
  assert.equal(zipped.headers['content-encoding'], 'gzip');
  assert.ok(zipped.body.length < plain.body.length / 2);
  assert.deepEqual(gunzipSync(zipped.body), plain.body);
  assert.equal((await rawGet(base, '/app.js', {'Accept-Encoding': 'gzip;q=0'})).headers['content-encoding'], undefined);
  const again = await rawGet(base, '/app.js', {'If-None-Match': 'W/' + plain.headers.etag});
  assert.deepEqual([again.status, again.body.length], [304, 0]);
  const page = await fetch(base + '/');
  for (const part of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "script-src 'self'"]) assert.ok(page.headers.get('content-security-policy').includes(part), part);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.match(page.headers.get('permissions-policy'), /camera=\(\)/);
  assert.equal((await fetch(base + '/api/config')).headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(base + '/', {method: 'HEAD'})).status, 200);
  assert.equal((await fetch(base + '/', {method: 'DELETE'})).status, 405);
  const missing = await fetch(base + '/nothing', {headers: {Accept: 'text/html'}});
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /페이지를 찾을 수 없어요/);
  for (const path of ['/%2e%2e/package.json', '/src/server.mjs', '/.env', '/constructor', '/404.html']) assert.equal((await fetch(base + path)).status, 404, path);
  // A request line no browser sends must not become a server error.
  const socket = net.connect(port, '127.0.0.1');
  socket.end('GET //[ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
  const answer = []; for await (const d of socket) answer.push(d);
  assert.match(Buffer.concat(answer).toString(), /^HTTP\/1\.1 400/);
}));

test('hostile values in every field are refused without a server error and without changing the room', {timeout: 60000}, () => serve({}, async base => {
  const post = (path, body, token = '') => fetch(base + '/api/' + path, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token}, body: typeof body === 'string' ? body : JSON.stringify(body)});
  const room = await (await post('create', {key})).json();
  const guest = await (await post('join', {code: room.code})).json();
  await post('action', {action: 'open'}, room.token);
  const values = [null, -1, 1e308, '', 'x', [], {}, [null], '__proto__', 'constructor', '가'.repeat(100)];
  const fields = {join: ['code'], action: ['action'], vote: ['cycle', 'option', 'questionIndex'], reason: ['cycle', 'questionIndex'], signal: ['kind', 'on']};
  for (const [path, names] of Object.entries(fields)) for (const token of ['', 'bad', room.token, guest.token]) {
    for (const body of ['', 'null', '[]', '{"a":']) assert.equal((await post(path, body, token)).status, 400, path + body);
    for (const name of names) for (const value of values) {
      const r = await post(path, {cycle: 1, option: 'A', questionIndex: 0, kind: 'team', on: true, [name]: value}, token);
      assert.ok(r.status >= 400 && r.status < 500, `${path}.${name}=${JSON.stringify(value)} -> ${r.status}`);
    }
  }
  const state = await (await fetch(base + '/api/state', {headers: {Authorization: 'Bearer ' + room.token}})).json();
  assert.deepEqual([state.phase, state.participants, state.submitted], ['open', 1, 0]);
}));

test('behind one proxy, one abusive client does not lock out the others', {timeout: 30000}, () => serve({TRUST_PROXY_HOPS: '1'}, async base => {
  const attempt = ip => fetch(base + '/api/create', {method: 'POST', headers: {'X-Forwarded-For': '203.0.113.9, ' + ip}, body: JSON.stringify({key: 'wrong'})});
  for (let i = 0; i < 20; i++) assert.equal((await attempt('198.51.100.1')).status, 403);
  const blocked = await attempt('198.51.100.1');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await attempt('198.51.100.2')).status, 403);
}));
