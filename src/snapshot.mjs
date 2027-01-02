// Validate persisted game state before reconstructing Maps/Sets. Never expose contents in errors.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const text=x=>typeof x==='string'&&x.length>0;
const reasonKinds=['evidence','procedure','team','time','experience'];
const choices=['A','B','C'];
const invalid=()=>{throw Error('Invalid session snapshot');};
export function validateSnapshot(s,code){
 const r=s?.room;
 if(!record(s)||!record(r)||r.code!==code||!/^\d{6}$/.test(code)||!integer(r.expires,0,8640000000000000)||!Array.isArray(r.members)||r.members.length>100||!r.members.every(hash)||new Set(r.members).size!==r.members.length||!Array.isArray(s.auth)||s.auth.length>111||!Array.isArray(r.votes)||r.votes.length!==2||!Array.isArray(r.history)||!record(r.content)||!Array.isArray(r.content.questions)||!integer(r.questionIndex,0,r.content.questions.length-1)||![1,2].includes(r.cycle)||!['lobby','open','closed','results','explain','ended'].includes(r.phase))invalid();
 if(r.revision!==undefined&&!integer(r.revision,0,Number.MAX_SAFE_INTEGER))invalid();
 if(r.minGroup!==undefined&&!integer(r.minGroup,3,20))invalid();
 if(r.timeLimitSec!==undefined&&r.timeLimitSec!==null&&!integer(r.timeLimitSec,10,3600))invalid();
 if(r.deadline!==undefined&&r.deadline!==null&&(!integer(r.deadline,0,8640000000000000)||r.phase!=='open'))invalid();
 if(r.joinClosed!==undefined&&typeof r.joinClosed!=='boolean')invalid();
 if(r.endedEarly!==undefined&&(r.endedEarly!==true||r.phase!=='ended'||r.cycle!==1||r.votes[0].length))invalid();
 if(r.lessonTitle!==undefined&&r.lessonTitle!==null&&(!text(r.lessonTitle)||r.lessonTitle.length>160))invalid();
 if(r.repeatEnabled!==undefined&&typeof r.repeatEnabled!=='boolean')invalid();
 // An older server does not clear a pause when the step changes.
 if(r.paused&&r.phase!=='open')r.paused=null;
 if(r.paused&&(!record(r.paused)||!integer(r.paused.at,0,8640000000000000)||r.deadline||r.paused.left!==null&&!integer(r.paused.left,1,3600000)))invalid();
 const min=r.minGroup??3;
 if(r.signals!==undefined){if(!record(r.signals)||Object.keys(r.signals).sort().join()!=='more_time,question,understood')invalid();for(const list of Object.values(r.signals)){if(!Array.isArray(list)||list.length>100||new Set(list).size!==list.length||!list.every(h=>r.members.includes(h)))invalid();}}
 if(r.archiveId!==undefined&&(typeof r.archiveId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(r.archiveId)))invalid();
 const members=new Set(r.members), seen=new Set(),uids=new Set(),seats=new Set();let teachers=0,guests=0,projectors=0;
 for(const entry of s.auth){if(!Array.isArray(entry)||entry.length!==2)invalid();const [id,a]=entry;if(!hash(id)||seen.has(id)||!record(a)||![null,undefined].includes(a.uid)&&!text(a.uid))invalid();seen.add(id);if(a.role==='teacher'){teachers++;if(members.has(id))invalid();}else if(a.role==='guest'){guests++;if(!members.has(id))invalid();if(a.uid!=null){if(uids.has(a.uid))invalid();uids.add(a.uid);}if(a.seat!==undefined){if(!hash(a.seat)||seats.has(a.seat))invalid();seats.add(a.seat);}}else if(a.role==='projector'){projectors++;if(members.has(id)||a.uid!=null)invalid();}else invalid();}
 if(teachers!==1||guests!==members.size||projectors>10)invalid();
 for(const votes of r.votes){if(!Array.isArray(votes)||votes.length>members.size)invalid();const ids=new Set();for(const entry of votes){if(!Array.isArray(entry)||entry.length!==2||!members.has(entry[0])||ids.has(entry[0])||!choices.includes(entry[1]))invalid();ids.add(entry[0]);}}
 if(r.reasons!==undefined&&(!Array.isArray(r.reasons)||r.reasons.length!==2||!r.reasons.every(m=>record(m)&&Object.entries(m).every(([id,k])=>hash(id)&&reasonKinds.includes(k)))))invalid();
 // An older server keeps reasons it does not know when it moves to the next question; drop those instead of losing the room.
 for(const [i,m] of (r.reasons??[]).entries()){const voted=new Set(r.votes[i].map(v=>v[0]));for(const id of Object.keys(m))if(!voted.has(id))delete m[id];}
 if((r.cycle===1&&r.votes[1].length)||(r.phase==='lobby'&&(r.cycle!==1||r.votes[0].length)))invalid();
 if(r.history.length!==r.questionIndex)invalid();
 for(const [i,h] of r.history.entries()){if(!record(h)||h.questionIndex!==i||!Array.isArray(h.results)||h.results.length<1||h.results.length>2)invalid();for(const v of h.results){if(!record(v)||!integer(v.total,0,members.size))invalid();if(v.total<min){if(v.counts!==null)invalid();}else if(!record(v.counts)||Object.keys(v.counts).length!==3||!choices.every(k=>integer(v.counts[k],0,v.total))||choices.reduce((n,k)=>n+v.counts[k],0)!==v.total)invalid();}}
 const c=r.content;if(!text(c.caseId)||!integer(c.version,1,Number.MAX_SAFE_INTEGER)||!text(c.event?.title)||!Array.isArray(c.sources)||!record(c.practiceTasks)&&!Array.isArray(c.practiceTasks))invalid();
 if(c.sessionCases!==undefined){if(!Array.isArray(c.sessionCases)||c.sessionCases.length<2||c.sessionCases.length>10||c.questions.length>50||!c.sessionCases.every(x=>record(x)&&text(x.caseId)&&integer(x.version,1,Number.MAX_SAFE_INTEGER)&&text(x.title)&&Array.isArray(x.sources))||!c.questions.every(q=>integer(q?.caseRef,0,c.sessionCases.length-1)))invalid();}
 for(const q of c.questions){if(!record(q)||!text(q.scenario)||!text(q.prompt)||!Array.isArray(q.options)||q.options.length!==3||!choices.every(k=>q.options.filter(o=>o?.id===k&&text(o.text)).length===1))invalid();}
 return s;
}
