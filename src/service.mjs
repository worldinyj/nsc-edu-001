import {randomInt} from 'node:crypto';
import {game} from './game.mjs';
const error=(message,status)=>Object.assign(Error(message),{status});
// Only these mean the sign-in itself is bad. Anything else (network, quota) is temporary: clients keep their place and retry.
const badToken=new Set(['auth/argument-error','auth/invalid-id-token','auth/id-token-expired','auth/id-token-revoked','auth/user-disabled','auth/user-not-found']);
export function service({store,key,catalog,verify=null,now=Date.now,minGroup}){
 const fresh=(snapshot=null,code=null)=>game(key,now,typeof catalog==='function'?catalog():catalog,snapshot,code,{minGroup});
 async function identity(idToken){if(!verify)return {uid:null,teacher:false};if(!idToken)throw error('Firebase 인증 필요',401);let i;try{i=await verify(idToken);}catch(e){throw badToken.has(e?.code)?error('Firebase 인증 실패',401):error('인증 서버에 잠시 연결할 수 없습니다',503);}if(typeof i?.uid!=='string'||!i.uid)throw error('Firebase 인증 실패',401);return i;}
 async function create(body,idToken){const i=await identity(idToken);if(verify&&!i.teacher)throw error('강사 권한 필요',403);for(let n=0;n<20;n++){const code=String(randomInt(100000,1000000));const r=await store.run(code,snapshot=>{if(snapshot&&snapshot.room.expires>now())return {result:null};const g=fresh(null,code);const result=g.create(verify?key:body.key,body.caseId,i.uid,{timeLimitSec:body.timeLimitSec,caseIds:body.caseIds,title:body.title,repeatEnabled:body.repeatEnabled,questions:body.questions});return {result,next:g.exportRoom(code)};});if(r)return r;}throw error('세션 코드 할당 실패',503);}
 async function resume(body,idToken){const i=await identity(idToken);if(verify&&!i.teacher)throw error('강사 권한 필요',403);if(!verify)fresh().checkKey(body.key);return store.run(body.code,snapshot=>{if(!snapshot)throw error('이어갈 수업을 찾을 수 없습니다',404);const g=fresh(snapshot);const result=g.resume(verify?key:body.key,body.code,i.uid);return {result,next:g.exportRoom(body.code)};});}
 async function join(body,idToken){const i=await identity(idToken);return store.run(body.code,snapshot=>{if(!snapshot)throw error('입장 불가',404);const g=fresh(snapshot);const result=g.join(body.code,i.uid,body.device??null);return {result,next:g.exportRoom(body.code)};});}
 async function lookup(body){if(typeof body.code!=='string'||!/^\d{6}$/.test(body.code))throw error('입장 불가',404);return (store.read?store.read.bind(store):store.run.bind(store))(body.code,snapshot=>{if(!snapshot)throw error('입장 불가',404);return {result:fresh(snapshot).lookup(body.code)};});}
 async function room(method,t,body={},idToken){const receivedAt=now();if(typeof t!=='string'||!/^\d{6}\.[a-f0-9]{64}$/.test(t))throw error('인증 필요',401);const code=t.slice(0,6);
 // Projection is deliberately read-only bearer capability, independent of Firebase identity.
 const i=verify&&idToken?await identity(idToken):{uid:null,teacher:false};
 const readOnly=['state','analytics','guide'].includes(method);
 return (readOnly&&store.read?store.read.bind(store):store.run.bind(store))(code,snapshot=>{if(!snapshot)throw error('인증 필요',401);const g=fresh(snapshot);g.authorize(t,i.uid,!verify||i.teacher);let result;switch(method){case 'state':return {result:g.state(t)};case 'analytics':return {result:g.analytics(t)};case 'guide':return {result:g.guide(t)};case 'projector':result=g.projector(t);break;case 'action':result=g.action(t,body.action,body.expectedRevision);break;case 'vote':result=g.vote(t,body.cycle,body.option,body.questionIndex,receivedAt);break;case 'reason':result=g.reason(t,body.cycle,body.kind,body.questionIndex);break;case 'signal':result=g.signal(t,body.kind,body.on);break;default:throw error('경로 없음',404);}return {result,next:g.exportRoom(code)};});}
 return {create,resume,join,lookup,room,cases:()=>fresh().cases()};
}
