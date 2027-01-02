import test from 'node:test';import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {draftPreview,preflight} from '../src/preflight.mjs';
import {service} from '../src/service.mjs';
import {memoryStore} from '../src/store.mjs';
const list=env=>JSON.parse(execFileSync('python3',['scripts/catalog.py'],{encoding:'utf8',maxBuffer:8e6,env:{...process.env,...env}}));
test('draft preview is refused outside a local memory-mode review',()=>{
 assert.equal(draftPreview({}),false);assert.equal(draftPreview({PREVIEW_DRAFT_CASES:'true'}),true);
 for(const bad of [{NODE_ENV:'production'},{RELEASE_PROFILE:'preview'},{STORAGE_MODE:'firebase'},{STORAGE_MODE:'file'},{CATALOG_MODE:'snapshot'},{APPROVED_CASES_ONLY:'true'}])assert.throws(()=>draftPreview({PREVIEW_DRAFT_CASES:'true',...bad}));
 assert.throws(()=>draftPreview({PREVIEW_DRAFT_CASES:'1'}));
 assert.ok(preflight({PREVIEW_DRAFT_CASES:'true',STORAGE_MODE:'firebase'}).errors.some(x=>x.includes('PREVIEW_DRAFT_CASES')));
});
test('real-event drafts appear only when asked for, keep their sources and never count as approved',async()=>{
 const normal=list({PREVIEW_DRAFT_CASES:''}),all=list({PREVIEW_DRAFT_CASES:'true'}),drafts=all.filter(c=>c.contentType==='public_event');
 assert.ok(normal.every(c=>c.contentType==='fictional_demo'));assert.equal(all.length,normal.length+drafts.length);assert.ok(drafts.length>=10);
 for(const c of drafts){
  assert.equal(c.status,'draft');assert.ok(c.sources.every(s=>s.officialUrl.startsWith('https://opis.kins.re.kr/')));
  // Every question says which part happened and which part is made up.
  for(const q of c.questions)assert.match(q.scenario,/^\[실제 사건\] .+ \[가상 장면\] /);
 }
 const g=service({key:'teacher-key-123456',store:memoryStore(),catalog:()=>all,minGroup:3});
 const room=await g.create({key:'teacher-key-123456',caseIds:[normal[0].caseId,drafts[0].caseId]});
 const guide=(await g.room('guide',room.token)).questions;assert.deepEqual([...new Set(guide.map(q=>q.contentType))],['fictional_demo','public_event']);assert.ok(guide.at(-1).sources.length);
});
