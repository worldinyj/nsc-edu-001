import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync,readdirSync,lstatSync,openSync,closeSync,fstatSync,constants} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const unavailable=()=>Object.assign(Error('Session storage unavailable; contact the operator.'),{status:503});
import {validateSnapshot} from './snapshot.mjs';
function parseFileSnapshot(raw,code){return validateSnapshot(JSON.parse(raw),code);}
function parseCloudSnapshot(data,code){
 try{if(typeof data?.snapshot!=='string'||Buffer.byteLength(data.snapshot)>800000)throw Error();const s=parseFileSnapshot(data.snapshot,code);const indexed=data.expiresAt instanceof Date?data.expiresAt.getTime():data.expiresAt?.toMillis?.();if(indexed!==s.room.expires)throw Error();return s;}catch{throw unavailable();}
}
const check=code=>{if(typeof code!=="string"||!/^\d{6}$/.test(code))throw Object.assign(Error('잘못된 참가 코드'),{status:400});};
export function memoryStore(){const data=new Map();return {purgeExpired(now=Date.now()){let count=0;for(const [code,snapshot] of data)if(snapshot.room.expires<=now){data.delete(code);count++;}return count;},async run(code,fn){check(code);const {next,result}=fn(structuredClone(data.get(code)??null));if(next)data.set(code,structuredClone(next));return result;},
 // Polling only looks at the lesson (tests read a frozen one), so only the answer is copied.
 async read(code,fn){check(code);const {next,result}=fn(data.get(code)??null);if(next)throw Error('read must not write');return structuredClone(result);}};}
// Single process only. Atomic rename protects against partial writes, not power-loss durability.
export function fileStore(dir){
 mkdirSync(dir,{recursive:true,mode:0o700});
 function assertDirectory(){const st=lstatSync(dir);if(!st.isDirectory()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))throw Error('Session directory must be private and owned by server user');}
 assertDirectory();
 function readSnapshot(path,code){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{const st=fstatSync(fd);if(!st.isFile()||st.nlink!==1||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid())||st.size>800000)throw Error('Unsafe session file');
   return parseFileSnapshot(new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(fd)),code);
  }finally{closeSync(fd);}
 }
 return {purgeExpired(now=Date.now()){assertDirectory();let count=0,failed=0;for(const name of readdirSync(dir)){if(!/^\d{6}\.json$/.test(name))continue;const path=join(dir,name);try{const snapshot=readSnapshot(path,name.slice(0,6));if(snapshot.room.expires<=now){unlinkSync(path);count++;}}catch(e){if(e.code!=='ENOENT')failed++;}}if(failed)throw Object.assign(unavailable(),{failed,deleted:count});return count;},async run(code,fn){check(code);assertDirectory();const path=join(dir,code+'.json');let prior=null;try{prior=readSnapshot(path,code);}catch(e){if(e.code!=='ENOENT')throw unavailable();}const {next,result}=fn(prior);if(next){const data=JSON.stringify(next);if(Buffer.byteLength(data)>800000)throw Object.assign(Error('Session capacity exceeded'),{status:409});validateSnapshot(next,code);const tmp=path+'.'+randomUUID();try{writeFileSync(tmp,data,{mode:0o600,flag:'wx'});renameSync(tmp,path);}finally{try{unlinkSync(tmp);}catch(e){if(e.code!=='ENOENT')throw e;}}}return result;}};
}
// Firestore SDK owns transaction retries. Do not replay ambiguous commits here.
// RC17 group commit: writes for the same room that arrive while a commit is in flight are applied
// in arrival order inside ONE transaction, so 100 near-simultaneous votes no longer queue as
// 100 contending transactions on the room document. Each caller still gets only its own result
// or error, and is answered only after the transaction that contains its write has committed.
const transient=e=>[4,8,10,14,'DEADLINE_EXCEEDED','RESOURCE_EXHAUSTED','ABORTED','UNAVAILABLE'].includes(e?.code);
const storageBusy=()=>Object.assign(Error('저장소 일시 오류: 상태를 확인한 후 다시 시도하세요.'),{status:503});
export function firestoreStore(db,{maxBatch=200,gatherMs=5}={}){
 const rooms=db.collection('safeChoiceRooms');
 const queues=new Map();
 async function commit(code,batch){
  const ref=rooms.doc(code);let outcomes=[];
  try{await db.runTransaction(async tx=>{
   outcomes=[];const doc=await tx.get(ref);let snap=doc.exists?parseCloudSnapshot(doc.data(),code):null;let changed=false;
   for(const item of batch){try{const {next,result}=item.fn(snap?structuredClone(snap):null);if(next){const data=JSON.stringify(next);if(Buffer.byteLength(data)>800000)throw Object.assign(Error('세션 저장 용량 초과'),{status:409});try{validateSnapshot(next,code);}catch{throw unavailable();}snap=JSON.parse(data);changed=true;}outcomes.push({ok:true,result});}catch(error){outcomes.push({ok:false,error});}}
   if(changed)tx.set(ref,{snapshot:JSON.stringify(snap),expiresAt:new Date(snap.room.expires)});
  });}catch(e){const err=transient(e)?storageBusy():e;for(const item of batch)item.reject(err);return;}
  outcomes.forEach((o,i)=>o.ok?batch[i].resolve(o.result):batch[i].reject(o.error));
 }
 async function drain(code,q){
  if(gatherMs>0)await new Promise(r=>setTimeout(r,gatherMs));
  while(q.items.length){const batch=q.items.splice(0,maxBatch);await commit(code,batch);}
  q.running=false;if(!q.items.length)queues.delete(code);else{q.running=true;drain(code,q);}
 }
 return {
  // Read-only path (state/analytics polling): a plain document read, no transaction lock on the room.
  async read(code,fn){check(code);let doc;try{doc=await rooms.doc(code).get();}catch(e){if(transient(e))throw storageBusy();throw e;}const {next,result}=fn(doc.exists?parseCloudSnapshot(doc.data(),code):null);if(next)throw Error('read must not write');return result;},
  run(code,fn){check(code);return new Promise((resolve,reject)=>{let q=queues.get(code);if(!q){q={items:[],running:false};queues.set(code,q);}q.items.push({fn,resolve,reject});if(!q.running){q.running=true;drain(code,q);}});},
 };
}
// Explicit maintenance operation; no automatic cloud deletion or new billing.
export async function purgeFirestoreExpired(db,now=Date.now(),limit=100){
 if(!Number.isSafeInteger(now)||!Number.isFinite(new Date(now).getTime())||!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid cleanup bounds');
 const candidates=await db.collection('safeChoiceRooms').where('expiresAt','<=',new Date(now)).limit(limit).get();
 let deleted=0,invalid=0;
 for(const candidate of candidates.docs){
  const removed=await db.runTransaction(async tx=>{
   const current=await tx.get(candidate.ref);if(!current.exists)return false;
   let snapshot;try{check(candidate.id);snapshot=parseCloudSnapshot(current.data(),candidate.id);}catch{return "invalid";}
   if(snapshot.room.expires>now)return false;
   tx.delete(candidate.ref);return true;
  });if(removed===true)deleted++;else if(removed==="invalid")invalid++;
 }return {scanned:candidates.docs.length,deleted,invalid};
}
