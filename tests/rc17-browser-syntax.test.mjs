import test from 'node:test';import assert from 'node:assert/strict';import {readdirSync} from 'node:fs';import {spawnSync} from 'node:child_process';
const dir=new URL('../public/',import.meta.url);
test('browser scripts parse', () => {
  const files = readdirSync(dir).filter(f => /\.m?js$/.test(f) && f !== 'firebase-client.js');
  assert.ok(files.includes('app.js'));
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', new URL(f, dir).pathname], {encoding: 'utf8'});
    assert.equal(r.status, 0, `${f}: ${r.stderr.slice(-300)}`);
  }
});
