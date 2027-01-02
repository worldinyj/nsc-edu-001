import {loadCatalog,liveCatalog} from './catalog.mjs';
const fail=(message,status)=>Object.assign(Error(message),{status});
export const CASES='safeChoiceCases';
// Opt-in, and only next to Firestore sessions: a half-configured server must not quietly use the local files instead.
export function firestoreCases(env=process.env){
 const mode=env.CASE_REGISTRY;if(mode===undefined||mode===''||mode==='local')return false;
 if(mode!=='firestore')throw Error('CASE_REGISTRY must be local or firestore');
 if(env.STORAGE_MODE!=='firebase')throw Error('CASE_REGISTRY=firestore requires STORAGE_MODE=firebase');
 return true;
}
// Content is kept as JSON text: Firestore refuses nested lists and reorders keys, and the approved hash must keep matching.
function parse(doc){
 const d=doc.data();
 try{const content=JSON.parse(d.content);if(`${content.caseId}_v${content.version}`!==doc.id||typeof d.hash!=='string'||!['in_review','published','archived'].includes(d.status)||!Array.isArray(d.audit)||!d.audit.length)throw Error();return {content,hash:d.hash,status:d.status,audit:d.audit};}
 catch{throw fail('사례 저장소의 기록이 올바르지 않습니다. 운영자에게 알려 주세요.',503);}
}
const same=(a,b)=>a===b||!!a&&!!b&&a.hash===b.hash&&a.status===b.status&&a.audit.length===b.audit.length;
const order=(a,b)=>a.caseId<b.caseId?-1:a.caseId>b.caseId?1:a.version-b.version;
// bridge: scripts/admin.py. It validates and decides every status change; this module only stores the answer.
export function caseRegistry(db,bridge,{timeoutMs=10000}={}){
 const cases=db.collection(CASES);
 // Firestore retries an unreachable server for minutes, longer than anyone waits. A late write is still found by listing again.
 async function cloud(work){let timer;try{return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),timeoutMs);})]);}catch(e){throw e.status?e:Object.assign(fail('사례 저장소를 확인할 수 없습니다. 목록을 다시 조회하세요.',503),{code:e.code});}finally{clearTimeout(timer);}}
 const all=async query=>(await cloud(()=>query.get())).docs.map(parse).sort((a,b)=>order(a.content,b.content));
 async function change({action,content,actor,reason}){
  const {caseId,version}=content??{};
  const ref=typeof caseId==='string'&&/^[A-Z0-9][A-Z0-9-]{0,63}$/.test(caseId)&&!caseId.includes('\n')&&Number.isSafeInteger(version)&&version>0?cases.doc(`${caseId}_v${version}`):null;
  // The decision is made outside the transaction (it starts Python) and saved only if the record it was based on is still there.
  for(let i=0;i<3;i++){
   const stored=ref?await cloud(async()=>{const doc=await ref.get();return doc.exists?parse(doc):null;}):null;
   const next=await bridge({action,content,actor,reason,stored});
   if(!ref)throw fail('사례 ID 또는 버전이 올바르지 않습니다.',400);
   const saved=await cloud(()=>db.runTransaction(async tx=>{
    const doc=await tx.get(ref);if(!same(doc.exists?parse(doc):null,stored))return false;
    tx.set(ref,{caseId,version,status:next.status,hash:next.hash,content:JSON.stringify(next.content),audit:next.audit});return true;
   }));
   if(saved)return next;
  }
  throw fail('다른 사람이 같은 사례를 처리하고 있습니다. 목록을 다시 조회하세요.',409);
 }
 return {
  async run(input){
   if(input.action==='list')return all(cases);
   if(input.action==='validate'){const others=await all(cases).then(rs=>rs.map(r=>r.content),()=>null),result=await bridge({...input,others:others??[]});return others?result:{...result,duplicates:null};}
   if(['submit','approve','archive'].includes(input.action))return change(input);
   return bridge(input);
  },
  // Same shape as the local catalog, plus a timer so that servers which did not handle the approval follow within a minute.
  async catalog({builtins=loadCatalog(['--builtins']),refreshMs=60000,log=console.error}={}){
   let checked=new Set();
   async function read(){
    const records=(await all(cases.where('status','==','published'))).filter(r=>r.content.contentType==='fictional_demo');
    const key=r=>r.hash+JSON.stringify(r.content),fresh=records.filter(r=>!checked.has(key(r)));
    if(fresh.length)await bridge({action:'verify',records:fresh.map(({content,hash})=>({content,hash}))});
    checked=new Set(records.map(key));
    const latest=new Map();
    for(const c of [...builtins,...records.map(r=>({...r.content,status:'published'}))].sort(order))latest.set(c.caseId,c);
    return [...latest.values()];
   }
   // The list may start empty under APPROVED_CASES_ONLY: the first approval happens through this very server.
   const live=liveCatalog(read,[]);await live.reload();
   let refreshing=false;
   const timer=setInterval(async()=>{if(refreshing)return;refreshing=true;try{await live.reload();}catch(e){log(JSON.stringify({event:'case_registry_refresh_failed',kind:String(e.code??e.status??e.name).slice(0,40)}));}finally{refreshing=false;}},refreshMs);timer.unref();
   return {...live,close(){clearInterval(timer);}};
  },
 };
}
