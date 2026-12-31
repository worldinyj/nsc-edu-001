import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectDependencyState} from '../scripts/dependency-readiness.mjs';

function fixture(lock=true, ranged=false) {
  const dir=mkdtempSync(join(tmpdir(),'safe-choice-deps-'));
  const manifest={name:'safe-choice',version:'1.0.0-rc.15',packageManager:'npm@10.9.2',dependencies:{firebase:ranged?'^11.0.0':'11.0.0'},optionalDependencies:{'firebase-admin':'13.0.0'},devDependencies:{esbuild:'0.25.0'}};
  writeFileSync(join(dir,'package.json'),JSON.stringify(manifest));
  if(lock)writeFileSync(join(dir,'package-lock.json'),JSON.stringify({name:manifest.name,version:manifest.version,lockfileVersion:3,packages:{'':{name:manifest.name,version:manifest.version,dependencies:manifest.dependencies,optionalDependencies:manifest.optionalDependencies,devDependencies:manifest.devDependencies},'node_modules/firebase':{version:'11.0.0',integrity:'sha512-test'},'node_modules/firebase-admin':{version:'13.0.0',integrity:'sha512-test'},'node_modules/esbuild':{version:'0.25.0',integrity:'sha512-test'}}}));
  return dir;
}

test('dependency readiness blocks absent lockfile without inventing one',()=>{const dir=fixture(false);try{const r=inspectDependencyState(dir);assert.equal(r.ok,false);assert.equal(r.lockfile,false);assert.ok(r.errors.includes('reviewed package-lock.json missing'));}finally{rmSync(dir,{recursive:true,force:true});}});
test('dependency readiness rejects ranged direct versions',()=>{const dir=fixture(true,true);try{const r=inspectDependencyState(dir);assert.equal(r.ok,false);assert.ok(r.errors.some(x=>x.includes('exact direct version')));}finally{rmSync(dir,{recursive:true,force:true});}});
test('dependency readiness accepts exact manifest with matching v3 lockfile',()=>{const dir=fixture(true,false);try{const r=inspectDependencyState(dir);assert.equal(r.ok,true);assert.equal(r.lockfile,true);}finally{rmSync(dir,{recursive:true,force:true});}});
