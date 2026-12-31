import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileStore,memoryStore} from '../src/store.mjs';
import {service} from '../src/service.mjs';
const key='local-rc9-test-key-123456';
test('corrupt file is preserved and cannot block cleanup of unrelated expired sessions',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'rc9-'));try{
 let now=1000;const store=fileStore(dir),s=service({key,store,now:()=>now});
 const a=await s.create({key}),b=await s.create({key});const path=join(dir,a.code+'.json');
 writeFileSync(path,'{private broken data');
 await assert.rejects(store.run(a.code,()=>assert.fail('callback invoked')),e=>e.status===503&&!e.message.includes('private broken'));
 now+=14400000;assert.throws(()=>store.purgeExpired(now),e=>e.status===503&&e.failed===1&&e.deleted===1);
 assert.equal(readFileSync(path,'utf8'),'{private broken data');assert.equal(existsSync(join(dir,b.code+'.json')),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('mismatched session code and invalid UTF8 fail closed without deletion',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'rc9-'));try{const store=fileStore(dir),s=service({key,store});const a=await s.create({key});const path=join(dir,a.code+'.json');const raw=JSON.parse(readFileSync(path,'utf8'));raw.room.code='000000';for(const bad of [JSON.stringify(raw),Buffer.from([0xff])]){writeFileSync(path,bad);await assert.rejects(store.run(a.code,()=>assert.fail()),{status:503});assert.throws(()=>store.purgeExpired(),{status:503});assert.ok(existsSync(path));}}finally{rmSync(dir,{recursive:true,force:true});}
});
test('four concurrent sessions with 50 guests each preserve separate votes and capabilities',async()=>{
 const s=service({key,store:memoryStore()});const rooms=await Promise.all(Array.from({length:4},()=>s.create({key})));assert.equal(new Set(rooms.map(r=>r.code)).size,4);
 await Promise.all(rooms.map(async(r,i)=>{const guests=await Promise.all(Array.from({length:50},()=>s.join({code:r.code})));await s.room('action',r.token,{action:'open'});const option=['A','B','C','A'][i];await Promise.all(guests.map(g=>s.room('vote',g.token,{cycle:1,option})));await s.room('action',r.token,{action:'close'});const state=await s.room('action',r.token,{action:'results'});assert.equal(state.results[0].counts[option],50);assert.equal(state.submitted,50);await assert.rejects(s.room('state',r.code+guests[0].token.slice(6).replace(/.$/,x=>x==='a'?'b':'a')),{status:401});}));
});
