import test from 'node:test';
import assert from 'node:assert/strict';
import {startupPolicy} from '../src/preflight.mjs';
import {fileStore,memoryStore} from '../src/store.mjs';
import {service} from '../src/service.mjs';
import {mkdtempSync,mkdirSync,symlinkSync,linkSync,writeFileSync,readFileSync,rmSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('production runtime requires explicit restricted preview',()=>{
 const base={NODE_ENV:'production',TEACHER_KEY:'x'.repeat(24),PUBLIC_ORIGIN:'https://example.org',CATALOG_MODE:'snapshot'};
 for(const RELEASE_PROFILE of [undefined,'','local','production'])assert.throws(()=>startupPolicy({...base,RELEASE_PROFILE}));
 assert.doesNotThrow(()=>startupPolicy({...base,RELEASE_PROFILE:'preview'}));
 assert.throws(()=>startupPolicy({...base,RELEASE_PROFILE:'preview',STORAGE_MODE:'file'}));
});
test('file store rejects nonprivate directories and directory symlinks',()=>{
 const root=mkdtempSync(join(tmpdir(),'rc8-'));try{const dir=join(root,'data');mkdirSync(dir,{mode:0o755});assert.throws(()=>fileStore(dir));chmodSync(dir,0o700);assert.doesNotThrow(()=>fileStore(dir));symlinkSync(dir,join(root,'alias'));assert.throws(()=>fileStore(join(root,'alias')));}finally{rmSync(root,{recursive:true,force:true});}
});
test('file store rejects symlink, hardlink, public file and oversized data',async()=>{
 const root=mkdtempSync(join(tmpdir(),'rc8-'));try{const dir=join(root,'data');const store=fileStore(dir);const outside=join(root,'outside');const data=JSON.stringify({room:{expires:0}});writeFileSync(outside,data,{mode:0o600});
 for(const make of [p=>symlinkSync(outside,p),p=>linkSync(outside,p),p=>writeFileSync(p,data,{mode:0o644}),p=>writeFileSync(p,'x'.repeat(800001),{mode:0o600})]){const path=join(dir,'123456.json');make(path);await assert.rejects(store.run('123456',()=>{assert.fail('unsafe file read')}));assert.throws(()=>store.purgeExpired(1));rmSync(path);}
 assert.equal(readFileSync(outside,'utf8'),data);await assert.rejects(store.run('123456',()=>({next:{text:'x'.repeat(800001)},result:1})),{status:409});
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('repeated sessions expire without accepting stale capabilities',async()=>{
 let now=1000;const key='rc8-repeated-session-key';const store=memoryStore();const s=service({store,key,now:()=>now});
 for(let i=0;i<20;i++){const a=await s.create({key});const p=await s.join({code:a.code});await s.room('action',a.token,{action:'open'});await s.room('vote',p.token,{cycle:1,option:'B'});assert.equal((await s.room('state',a.token)).submitted,1);now+=14400000;assert.equal(store.purgeExpired(now),1);await assert.rejects(s.room('state',p.token),{status:401});}
});
