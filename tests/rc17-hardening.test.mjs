import test from 'node:test';import assert from 'node:assert/strict';import {Readable} from 'node:stream';import {gunzipSync} from 'node:zlib';
import {sendJson} from '../src/static.mjs';import {readJson} from '../src/request.mjs';import {memoryStore} from '../src/store.mjs';import {service} from '../src/service.mjs';
const reply=(method,value,accept='gzip, br')=>{const h={};let body;sendJson({method,headers:{'accept-encoding':accept}},{setHeader:(k,v)=>{h[k]=v;},end:b=>{body=b;}},value);return {h,body};};
test('large GET answers are compressed; POST answers, small ones and clients without gzip are not',()=>{
 const big={text:'안전'.repeat(2000)},z=reply('GET',big);
 assert.equal(z.h['Content-Encoding'],'gzip');assert.equal(z.h['Content-Length'],z.body.length);assert.deepEqual(JSON.parse(gunzipSync(z.body)),big);
 for(const r of [reply('POST',big),reply('GET',big,''),reply('GET',big,'gzip;q=0'),reply('GET',{ok:true})]){assert.equal(r.h['Content-Encoding'],undefined);JSON.parse(r.body);}
});
test('a request cut off by the phone is a client error, and the size limit still answers 413',async()=>{
 const cut=new Readable({read(){this.push('{"a"');this.destroy(Object.assign(Error('aborted'),{code:'ECONNRESET'}));}});
 await assert.rejects(readJson(cut,100),e=>e.status===400);await assert.rejects(readJson(Readable.from(['x'.repeat(200)]),100),e=>e.status===413);
});
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);Object.values(x).forEach(freeze);}return x;};
test('reading a lesson from memory never changes it, in every phase and for every role',async()=>{
 const inner=memoryStore(),key='teacher-key-123456';
 // Hand the frozen stored value to the reader: any write would throw.
 const g=service({key,store:{...inner,read:(code,fn)=>inner.read(code,s=>fn(freeze(s)))}});
 const t=await g.create({key}),p=await g.join({code:t.code}),pj=await g.room('projector',t.token);
 const look=async()=>{for(const x of [t,p,pj])await g.room('state',x.token);for(const m of ['guide','analytics'])await g.room(m,t.token);await g.lookup({code:t.code});};
 await look();await g.room('action',t.token,{action:'open'});await g.room('vote',p.token,{cycle:1,option:'A',questionIndex:0});
 for(const action of ['close','results','explain','repeat','close','results','explain','end']){if(action==='end')await look();await g.room('action',t.token,{action});if(action!=='end')await look();}
 const s=await g.room('state',p.token).catch(e=>e);assert.ok(s.phase==='ended');
 // The caller gets its own copy.
 s.history.push('x');assert.equal((await g.room('state',p.token)).history.length,0);
});
test('the preview entry point never falls back to a fixed teacher key',async()=>{
 const {previewEnv}=await import('../src/preview-start.mjs'),{preflight}=await import('../src/preflight.mjs');
 const url='https://ais-dev-x.run.app/some/path?a=1',a=previewEnv({APP_URL:url}),b=previewEnv({APP_URL:url});
 assert.notEqual(a.env.TEACHER_KEY,b.env.TEACHER_KEY);assert.ok(a.env.TEACHER_KEY.length>=32&&a.temporary);assert.equal(a.env.PUBLIC_ORIGIN,'https://ais-dev-x.run.app');assert.ok(preflight(a.env).ok);
 const own=previewEnv({TEACHER_KEY:'k'.repeat(24),PUBLIC_ORIGIN:'https://a.example',APP_URL:url});assert.equal(own.temporary,false);assert.ok(!('TEACHER_KEY' in own.env)&&!('PUBLIC_ORIGIN' in own.env));
 assert.ok(!('PUBLIC_ORIGIN' in previewEnv({APP_URL:'http://a.example'}).env));
});
