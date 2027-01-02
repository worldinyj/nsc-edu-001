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
export function memoryStore(){const data=new Map();return {purgeExpired(now=Date.now()){let count=0;for(const [code,snapshot] of data)if(snapshot.room.expires<=now){data.delete(code);count++;}return count;},async run(code,fn){check(code);const {next,result}=fn(structuredClone(data.get(code)??null));if(next)data.set(code,structuredClone(next));return result;}};}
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
export function firestoreStore(db){
 const rooms=db.collection('safeChoiceRooms');
 return {
  // Read-only path (state/analytics polling): a plain document read, no transaction lock on the room.
  async read(code,fn){check(code);let doc;try{doc=await rooms.doc(code).get();}catch(e){if([4,8,10,14,'DEADLINE_EXCEEDED','RESOURCE_EXHAUSTED','ABORTED','UNAVAILABLE'].includes(e.code))throw Object.assign(Error('저장소 일시 오류: 상태를 확인한 후 다시 시도하세요.'),{status:503});throw e;}const {next,result}=fn(doc.exists?parseCloudSnapshot(doc.data(),code):null);if(next)throw Error('read must not write');return result;},
  async run(code,fn){
  check(code);const ref=rooms.doc(code);
  try{return await db.runTransaction(async tx=>{
   const doc=await tx.get(ref);const {next,result}=fn(doc.exists?parseCloudSnapshot(doc.data(),code):null);
   if(next){const snapshot=JSON.stringify(next);if(Buffer.byteLength(snapshot)>800000)throw Object.assign(Error('세션 저장 용량 초과'),{status:409});try{validateSnapshot(next,code);}catch{throw unavailable();}tx.set(ref,{snapshot,expiresAt:new Date(next.room.expires)});}return result;
  });}catch(e){if([4,8,10,14,'DEADLINE_EXCEEDED','RESOURCE_EXHAUSTED','ABORTED','UNAVAILABLE'].includes(e.code))throw Object.assign(Error('저장소 일시 오류: 상태를 확인한 후 다시 시도하세요.'),{status:503});throw e;}
 }};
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
