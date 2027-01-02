import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual,createHash} from 'node:crypto';
import {firestoreCases} from './case-registry.mjs';
const fail=(message,status)=>Object.assign(Error(message),{status});
const roles={reference:['author','reviewer','admin'],list:['author','reviewer','admin'],validate:['author','reviewer','admin'],submit:['author'],approve:['reviewer'],archive:['admin']};
const digest=x=>createHash('sha256').update(x).digest();
export function adminService({env=process.env,verify=null,registry=null,bridge=registry?.run??callBridge}={}){
 const enabled=env.ENABLE_CONTENT_ADMIN==='true',shared=firestoreCases(env);
 if(shared&&!registry)throw Error('Firestore case registry is not connected');
 if(enabled&&env.CATALOG_MODE==='snapshot')throw Error('Content admin requires Python catalog mode');
 if(enabled&&verify&&!shared&&env.ALLOW_FIREBASE_CLOUD==='true')throw Error('Local registry admin not supported in cloud');
 const keys=['author','reviewer','admin'].map(role=>[role,env['CONTENT_'+role.toUpperCase()+'_KEY']]);
 if(enabled&&!verify&&(keys.some(([,k])=>!k||k.length<24)||new Set(keys.map(([,k])=>k)).size!==3||keys.some(([,k])=>k===env.TEACHER_KEY)))throw Error('Three distinct content keys of at least 24 characters required');
 return {enabled,async run(action,body,token,idToken){
  if(!enabled)throw fail('관리 기능 비활성화',404);
  if(!Object.hasOwn(roles,action))throw fail('경로 없음',404);
  let identity;
  if(verify){try{identity=await verify(idToken);}catch{throw fail('인증 실패',401);}if(!identity?.uid)throw fail('인증 필요',401);}
  else {const match=keys.find(([,k])=>typeof token==='string'&&timingSafeEqual(digest(k),digest(token)));if(!match)throw fail('인증 실패',401);identity={uid:'local:'+match[0],contentRole:match[0]};}
  if(!roles[action].includes(identity.contentRole))throw fail('권한 없음',403);
  if(!['list','validate','reference'].includes(action)&&(typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>500))throw fail('사유 입력 필요 (500자 이하)',400);
  const result=await bridge({action,content:body.content,reason:body.reason,actor:identity.uid});
  // The page shows only the actions this role may use; the server still checks every call.
  return action==='reference'?{...result,role:identity.contentRole}:result;
 }};
}
// Bound queue residence separately from execution. Never start an expired mutation.
export function createBridgeQueue(worker,{maxPending=8,maxWaitMs=3000}={}){
 let tail=Promise.resolve(),pending=0,closed=false;
 const busy=()=>fail('콘텐츠 처리 대기열 초과 또는 종료 중',503);
 return {close(){closed=true;},run(input){
  if(closed||pending>=maxPending)return Promise.reject(busy());
  pending++;
  let expired=false,timer;
  const waiting=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(busy());},maxWaitMs);});
  const job=tail.then(()=>{clearTimeout(timer);if(expired||closed)throw busy();return worker(input);});
  tail=job.catch(()=>{}).finally(()=>{pending--;});
  return Promise.race([waiting,job]);
 }};
}
const queue=createBridgeQueue(runPython);
export const callBridge=input=>queue.run(input);
export const closeAdminQueue=()=>queue.close();
function runPython(input){return new Promise((resolve,reject)=>{
 const child=spawn('python3',[fileURLToPath(new URL('../scripts/admin.py',import.meta.url))],{stdio:['pipe','pipe','ignore']});
 let chunks=[],size=0,bad=false;
 const timer=setTimeout(()=>{bad=true;child.kill('SIGKILL');},20000);
 child.stdout.on('data',chunk=>{size+=chunk.length;if(size>4*1024*1024){bad=true;child.kill('SIGKILL');}else chunks.push(chunk);});
 child.stdin.on('error',()=>{});
 child.on('error',()=>{bad=true;});
 child.on('close',code=>{clearTimeout(timer);try{if(bad||code!==0)throw Error();const response=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(response.error)return reject(fail(response.error,400));resolve(response.result);}catch{reject(fail('콘텐츠 처리 실패',503));}});
 child.stdin.end(JSON.stringify(input));
});}
