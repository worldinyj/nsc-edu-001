import {browserAuth,authHeaders} from './auth.js';
let auth=null,contentAdmin=false;
const app=document.querySelector('#app'),notice=document.querySelector('#notice');const projection=location.pathname==='/projector';let lastQuestion=null, failures=0, nextPoll=0;let token=projection?location.hash.slice(1):localStorage.getItem('sc-token'),selected=null,signature='';
// RC17: ignore out-of-order state (lower revision), server-clock countdown.
let lastRevision=-1,lastCode=null,clockOffset=0,deadlineAt=0,countdownEl=null;
const SIGNAL_LABELS={question:'질문 있어요',more_time:'시간이 더 필요해요',understood:'이해했어요'};
const REASON_LABELS={evidence:'사실·근거 확인',procedure:'절차·권한',team:'팀과의 소통',time:'일정·시간',experience:'이전 경험'};
const PHASE_LABELS={lobby:'대기 중',open:'투표 중',closed:'투표 마감',results:'결과 공개',explain:'해설 및 토론',ended:'종료'};
// Screen readers: one persistent live region outside #app, updated only when the step or own answer changes.
const announcer=document.querySelector('#announce');let announced='',announcedDeadline=0;
function announce(s){const key=[s.code,s.questionIndex,s.cycle,s.phase,s.mine,s.paused].join(':');if(key===announced){if(s.phase==='open'&&s.deadline>announcedDeadline)announcer.textContent='투표 시간이 연장되었습니다.';announcedDeadline=s.deadline??0;return;}announcedDeadline=s.deadline??0;const entering=!announced;announced=key;const guest=s.role==='guest';const detail={lobby:guest?(entering?'입장했습니다. ':'다음 질문으로 넘어왔습니다. ')+'강사가 질문을 열 때까지 기다려 주세요.':'대기 중입니다.',open:s.paused?'강사가 투표를 잠시 멈췄습니다.':s.mine?`응답 ${s.mine} 접수를 완료했습니다.`:guest?'투표가 시작되었습니다. 보기를 고르고 제출해 주세요.':'투표가 시작되었습니다.',closed:'투표가 마감되었습니다.',results:'결과가 공개되었습니다.',explain:'해설이 공개되었습니다.',ended:'교육이 종료되었습니다.'}[s.phase]??'';announcer.textContent=`질문 ${s.questionIndex+1}, ${s.cycle}차. ${detail}`;}
// navigator.clipboard exists only on HTTPS/localhost; plain-HTTP classroom addresses need the selection fallback.
async function copyText(text){if(navigator.clipboard){try{await navigator.clipboard.writeText(text);return;}catch{}}const box=document.createElement('textarea'),previous=document.activeElement;box.value=text;box.readOnly=true;box.className='sr-only';box.setAttribute('aria-hidden','true');document.body.append(box);box.focus({preventScroll:true});box.select();box.setSelectionRange(0,text.length);let done=false;try{done=document.execCommand('copy');}catch{}box.remove();previous?.focus?.({preventScroll:true});if(!done)throw Error('이 브라우저에서는 자동 복사를 할 수 없어요. 화면의 문구를 길게 눌러 직접 복사해 주세요.');}
const spaced=c=>String(c).replace(/^(\d{3})(\d{3})$/,'$1 $2');
const joinUrl=c=>location.origin+'/?code='+c;
function tick(){if(!countdownEl||!countdownEl.isConnected)return;const left=Math.max(0,Math.ceil((deadlineAt-(Date.now()+clockOffset))/1000));countdownEl.textContent=left>0?`남은 시간 ${left}초`:'제한시간 종료 · 서버가 접수를 마감했습니다';if(left===0)for(const b of app.querySelectorAll('.option,.submit-vote'))b.disabled=true;}setInterval(tick,1000);
const el=(tag,text,parent=app)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
const button=(text,fn,parent=app)=>{const b=el('button',text,parent);b.onclick=()=>{b.focus({preventScroll:true});/* Safari does not focus a tapped button. */actionKey=text;try{fn();}finally{actionKey='';}};return b;};
// RC17: user actions never compete with background polling. Actions run one after another; a repeat of
// the same pending action is ignored. Poll responses that overlap an action are discarded as stale.
let actionKey='',actionChain=Promise.resolve(),actionEpoch=0,polling=false;const pendingActions=new Set();
// A re-render between press and release would swallow the tap, so polling waits for the release.
let pressUntil=0;for(const [type,ms] of [['pointerdown',2000],['pointerup',300],['pointercancel',0]])document.addEventListener(type,()=>{pressUntil=Date.now()+ms;},true);
// Action messages and connection status are separate: a successful poll clears only the latter.
let actionMessage='',connectionMessage='',messageTimer=0,projectorHref='';
function showNotice(){const text=[actionMessage,connectionMessage].filter(Boolean).join(' / ');if(notice.textContent!==text)notice.textContent=text;}
function say(text){clearTimeout(messageTimer);actionMessage=text;if(text&&token)messageTimer=setTimeout(()=>say(''),15000);showNotice();}
function connection(text){connectionMessage=text;showNotice();}
// A whole class can tap at once and overflow the server's connection queue. Joining and voting are safe to repeat, so try once more.
const REPEATABLE=['join','vote','reason','lookup'];
async function api(path,data){let r,j;const send=async()=>fetch('/api/'+path,{signal:AbortSignal.timeout(10000),method:data?'POST':'GET',headers:{'Content-Type':'application/json',...await authHeaders(token,auth)},...(data?{body:JSON.stringify(data)}:{})});try{try{r=await send();}catch(e){if(e.name!=='TypeError'||!REPEATABLE.includes(path))throw e;await new Promise(x=>setTimeout(x,300+Math.random()*700));r=await send();}j=await r.json();}catch(e){throw Object.assign(Error('서버에 연결하지 못했어요. 네트워크를 확인해 주세요.'),{status:r?.ok===false?r.status:undefined});}if(!r.ok)throw Object.assign(Error(j.error),{status:r.status});return j;}
function run(fn,key=actionKey){if(pendingActions.has(key))return;pendingActions.add(key);const startToken=token;const job=actionChain.then(async()=>{if(token!==startToken)return;actionEpoch++;say('');try{await fn();}catch(e){say(e.message+' · 다시 시도해 주세요.');}finally{actionEpoch++;}}).finally(()=>pendingActions.delete(key));actionChain=job;return job;}
async function apply(request){const t=token,s=await request;if(token===t)render(s);}
function login(){document.title='SAFE CHOICE';app.replaceChildren();delete app.dataset.phase;delete app.dataset.role;el('h1','안전 판단의 순간');el('p','실명·소속을 수집하지 않습니다. 시연 중 기술적 참가 토큰과 응답이 서버에 저장됩니다. 개인 평가에 사용하지 않습니다.');const code=el('input','');code.placeholder='6자리 참가 코드';code.inputMode='numeric';code.autocomplete='off';code.setAttribute('enterkeyhint','go');code.setAttribute('aria-label','참가 코드');const clean=v=>String(v||'').replace(/\D/g,'').slice(0,6);code.value=clean(new URLSearchParams(location.search).get('code'));code.oninput=()=>{code.value=clean(code.value);};const joinNow=()=>run(async()=>{const c=clean(code.value);if(c.length!==6)throw Error('강사 화면에 보이는 6자리 숫자 코드를 입력해 주세요.');if(auth)await auth.guest();try{await enter(await api('join',{code:c,device:deviceKey(c)}));}catch(e){if(e.status===404)throw Error('참가 코드를 찾을 수 없어요. 코드를 다시 확인하거나, 세션이 끝났는지 강사에게 물어보세요.');throw e;}},'join');code.onkeydown=e=>{if(e.key==='Enter')joinNow();};const joinBtn=button('안내에 동의하고 입장',joinNow);if(code.value.length===6){const hint=el('p',`QR로 들어왔어요. 코드 ${spaced(code.value)} · 아래 버튼만 누르면 입장합니다.`);code.before(hint);setTimeout(()=>joinBtn.focus(),0);}joinBtn.className='primary';
 const lesson=el('p','');lesson.className='lesson-name';lesson.setAttribute('aria-live','polite');joinBtn.before(lesson);let asked='';
 const showLesson=async()=>{const c=code.value;if(c===asked)return;asked=c;lesson.textContent='';if(c.length!==6)return;try{const r=await api('lookup',{code:c});if(code.value===c&&lesson.isConnected)lesson.textContent=(r.lessonTitle?`수업명: ${r.lessonTitle}`:'진행 중인 수업을 찾았어요.')+(r.joinClosed?' · 강사가 새 입장을 마감했습니다.':'');}catch{if(asked===c)asked='';}};
 code.addEventListener('input',showLesson);showLesson();
 if(previousToken){const back=previousToken;button(`이전 수업(${spaced(back.slice(0,6))})으로 돌아가기`,()=>run(()=>enter({token:back}))).className='secondary';}const info=el('details','');el('summary','무엇이 저장되나요?',info);const facts=el('ul','',info);for(const x of ['저장하는 것: 무작위 참가 표식, 고른 보기와 이유, 강사에게 보낸 익명 신호.','묻지 않는 것: 이름, 소속, 연락처, 위치.','강사와 투사 화면에는 사람별 답이 아니라 인원수만 보입니다.','수업은 만든 지 4시간이 지나면 만료되어 더 이상 볼 수 없습니다.','이 기기에는 다시 들어오기 위한 표식이 남으며, “이 기기에서 나가기”를 누르면 지워집니다.','접속 주소(IP)는 과도한 요청을 막는 데만 잠시 쓰고 수업 기록에는 남기지 않습니다.',...(auth?['참가할 때 Google Firebase의 익명 계정이 만들어집니다.']:[])])el('li',x,facts);
// Trainees arriving by QR see only the join form; the teacher form stays one tap away.
const desk=box('teacher-entry',app,'details');desk.open=code.value.length!==6;el('h2','강사용 · 세션 만들기',el('summary','',desk));embedNote(desk);const picked=[];const pickBox=el('fieldset','',desk);el('legend','교육 사례 선택(1~10개, 고른 순서대로 진행)',pickBox);const catalogInfo=el('p','',desk);catalogInfo.setAttribute('aria-live','polite');const filter=el('input','',desk);filter.placeholder='사례 제목, 시설, 연도, 속성 검색';filter.setAttribute('aria-label',filter.placeholder);pickBox.before(filter);const kind=el('select','',desk),topic=el('select','',desk),stage=el('select','',desk);for(const [x,l] of [[kind,'모든 자료'],[topic,'모든 속성'],[stage,'모든 생애주기']]){x.setAttribute('aria-label',l+'에서 고르기');el('option',l,x).value='';pickBox.before(x);}const choices={};const recentBox=box('recent',desk);filter.before(recentBox);const listInfo=el('p','',pickBox);listInfo.className='hint';const list=el('div','',pickBox);list.className='case-list';const order=el('ol','',desk);order.className='picked';order.setAttribute('aria-label','진행 순서');api('cases').then(items=>{const named=Object.assign({},...items.map(c=>c.attributeNames??{}));items=[...items].sort((a,b)=>(a.contentType==='public_event')-(b.contentType==='public_event')||(a.contentType==='public_event'?b.caseId.localeCompare(a.caseId):0));const codes=[...new Set(items.flatMap(c=>c.attributeCodes))].sort(),stages=[...new Set(items.map(c=>c.lifecycle??'unspecified'))].sort();for(const x of codes)el('option',`${named[x]??'속성'} (${x})`,topic).value=x;for(const x of stages)el('option',LIFECYCLE_LABELS[x]??x,stage).value=x;stage.hidden=stages.length<2;for(const [v,l] of [['fictional_demo','가상 시연'],['public_event','실제 사건 바탕']])el('option',l,kind).value=v;kind.hidden=new Set(items.map(c=>c.contentType)).size<2;const describe=()=>{const chosen=picked.map(id=>items.find(x=>x.caseId===id)).filter(Boolean);catalogInfo.textContent=chosen.length?`선택 ${chosen.length}개 · 질문 총 ${chosen.reduce((n,c)=>n+(choices[c.caseId]?.length??c.questionCount),0)}개${chosen.some(c=>!['approved','published'].includes(c.status))?' · 전문가 검토 전 사례가 있어 시연·검토용으로만 쓰세요.':''}`:(items.length?'진행할 사례를 골라 주세요.':'사용 가능한 사례 없음');order.replaceChildren();for(const [i,c] of chosen.entries()){const li=el('li',c.title+' ',order);if(!i)continue;const up=el('button','위로',li);up.type='button';up.className='secondary';up.setAttribute('aria-label',`${c.title} 순서 위로`);up.onclick=()=>{[picked[i-1],picked[i]]=[picked[i],picked[i-1]];describe();(order.children[i-1].querySelector('button')??order.children[i]?.querySelector('button'))?.focus();};}};const populate=()=>{list.replaceChildren();const term=filter.value.trim().toLowerCase();const shown=items.filter(c=>[c.title,c.caseId,...c.attributeCodes,...c.attributeCodes.map(x=>named[x]??'')].join(' ').toLowerCase().includes(term)&&(!kind.value||c.contentType===kind.value)&&(!topic.value||c.attributeCodes.includes(topic.value))&&(!stage.value||(c.lifecycle??'unspecified')===stage.value));listInfo.textContent=shown.length?`사례 ${shown.length}건${shown.length>10?' · 목록을 아래로 밀면 더 나옵니다':''}`:'조건에 맞는 사례가 없어요.';for(const c of shown){const row=el('label','',list);row.className='case-pick';const box=document.createElement('input');box.type='checkbox';box.value=c.caseId;box.checked=picked.includes(c.caseId);box.onchange=()=>{const k=picked.indexOf(c.caseId);if(box.checked&&k<0){if(picked.length>=10){box.checked=false;say('사례는 최대 10개까지 고를 수 있어요.');return;}picked.push(c.caseId);}if(!box.checked&&k>=0){picked.splice(k,1);delete choices[c.caseId];}populate();list.querySelector(`input[value="${CSS.escape(c.caseId)}"]`)?.focus();};row.append(box,` ${c.title} · 질문 ${c.questionCount}개 · ${c.contentType==='fictional_demo'?'가상 시연':'실제 사건 바탕'} · ${({draft:'승인 전(초안)',review:'검토 중',in_review:'검토 중',approved:'승인됨',published:'승인됨',owner_approved:'소유자 승인(전문가 검토 전)',retired:'사용 중지',archived:'사용 중지'})[c.status]??'상태 미표기'}${c.weakSource?' · 근거 약함':''}`);if(box.checked&&c.questions?.length>1){const set=el('fieldset','',list);set.className='question-pick';el('legend',`${c.title} · 진행할 질문`,set);for(const [i,q] of c.questions.entries()){const l=el('label','',set);l.className='check-row';const b=document.createElement('input');b.type='checkbox';b.checked=choices[c.caseId]?.includes(q.questionId)??true;b.onchange=()=>{const now=choices[c.caseId]??c.questions.map(x=>x.questionId);const next=c.questions.map(x=>x.questionId).filter(x=>x===q.questionId?b.checked:now.includes(x));if(!next.length){b.checked=true;say('질문을 하나 이상 남겨 주세요.');return;}if(next.length===c.questions.length)delete choices[c.caseId];else choices[c.caseId]=next;describe();};l.append(b,` 질문 ${i+1} · ${q.attributeCodes.join(', ')}`);}}}describe();};const reuse=recentLessons().filter(x=>x.caseIds.every(id=>items.some(c=>c.caseId===id)));if(reuse.length){el('h3','최근 수업',recentBox);for(const x of reuse)button(`${x.title||items.find(c=>c.caseId===x.caseIds[0]).title}${x.caseIds.length>1?` 외 ${x.caseIds.length-1}개 사례`:''} 구성 불러오기`,()=>{picked.splice(0,picked.length,...x.caseIds);for(const k of Object.keys(choices))delete choices[k];for(const [id,q] of Object.entries(x.questions??{}))if(q.every(y=>items.find(c=>c.caseId===id)?.questions.some(z=>z.questionId===y)))choices[id]=q;name.value=x.title??'';limit.value=x.timeLimit??'';repeat.checked=x.repeat!==false;filter.value=kind.value=topic.value=stage.value='';populate();say('최근 수업 구성을 불러왔어요. 강사 인증 정보를 넣고 시작하세요.');},recentBox).className='secondary';}kind.onchange=topic.onchange=stage.onchange=populate;if(items.length===1)picked.push(items[0].caseId);filter.oninput=populate;populate();}).catch(e=>say(e.message));const email=auth?el('input','',desk):null;if(email){email.type='email';email.placeholder='강사 이메일';email.setAttribute('aria-label','강사 이메일');}const key=el('input','',desk);key.type='password';key.placeholder=auth?'비밀번호':'강사 키';key.setAttribute('aria-label',key.placeholder);const limit=el('select','',desk);limit.setAttribute('aria-label','투표 제한시간');for(const [v,l] of [['','제한시간 없음(토론형)'],['30','제한시간 30초'],['60','제한시간 60초'],['90','제한시간 90초'],['120','제한시간 120초'],['180','제한시간 180초']]){const o=el('option',l,limit);o.value=v;}const name=el('input','',desk);name.maxLength=40;name.placeholder='수업명(선택, 교육생에게 보임)';name.setAttribute('aria-label',name.placeholder);name.autocomplete='off';const repeatRow=el('label','',desk);repeatRow.className='check-row';const repeat=document.createElement('input');repeat.type='checkbox';repeat.checked=true;repeatRow.append(repeat,' 토론 뒤 재투표 사용');button(auth?'세션 만들기':'시연 세션 만들기',()=>run(async()=>{if(!picked.length)throw Error('교육 사례를 하나 이상 선택하세요.');if(auth)await auth.teacher(email.value,key.value);const room=await api('create',{key:auth?undefined:key.value,caseId:picked[0],caseIds:[...picked],questions:{...choices},title:name.value,repeatEnabled:repeat.checked,timeLimitSec:limit.value?Number(limit.value):undefined});rememberLesson({caseIds:[...picked],questions:{...choices},title:name.value.trim(),timeLimit:limit.value,repeat:repeat.checked});await enter(room);}),desk).className='primary';const again=el('details','',desk);el('summary','다른 기기에서 하던 수업 이어가기',again);el('p','노트북을 바꾸거나 강사 화면을 닫았을 때 쓰세요. 위에 강사 인증 정보를 넣고 수업의 참가 코드를 입력하면 이 기기로 옮겨 옵니다. 이전 기기의 강사 화면은 더 이상 조작할 수 없습니다.',again).className='hint';const resumeCode=el('input','',again);resumeCode.inputMode='numeric';resumeCode.autocomplete='off';resumeCode.placeholder='이어갈 수업의 6자리 코드';resumeCode.setAttribute('aria-label',resumeCode.placeholder);resumeCode.oninput=()=>{resumeCode.value=clean(resumeCode.value);};button('수업 이어가기',()=>run(async()=>{const c=clean(resumeCode.value);if(c.length!==6)throw Error('진행 중인 수업의 6자리 참가 코드를 입력해 주세요.');if(auth)await auth.teacher(email.value,key.value);await enter(await api('resume',{key:auth?undefined:key.value,code:c}));}),again).className='secondary';const more=el('p','',desk);more.className='links';const pages=[['누적 교육 현황 보기','/coverage'],...(contentAdmin?[['교육 사례 관리','/admin']]:[])];for(const [text,href] of pages){const a=el('a',text,more);a.href=href;a.className='link-button';}if(auth)button('계정 로그아웃',()=>run(async()=>{await auth.signOut();localStorage.removeItem('sc-token');token=null;login();}),desk).className='secondary';}
// Never erase a token that another tab of this browser has stored since.
function forget(old){if(localStorage.getItem('sc-token')===old)localStorage.removeItem('sc-token');}
// A random key per class lets this browser take its own seat again if the join reply was lost. It differs for every class.
function deviceKey(code){let d=null;try{d=JSON.parse(localStorage.getItem('sc-device'));}catch{}if(d?.code!==code||!/^[a-f0-9]{32}$/.test(d.key)){d={code,key:[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('')};localStorage.setItem('sc-device',JSON.stringify(d));}return d.key;}
const LIFECYCLE_LABELS={unspecified:'생애주기 미지정',design:'설계',construction:'건설',commissioning:'시운전',operation:'운영',decommissioning:'해체'};
// Lesson set-ups stay on the instructor's device only: case ids and options, never keys, codes or results.
function recentLessons(){try{const x=JSON.parse(localStorage.getItem('sc-recent'));return Array.isArray(x)?x.filter(r=>Array.isArray(r?.caseIds)&&r.caseIds.length).slice(0,5):[];}catch{return [];}}
function rememberLesson(x){const same=JSON.stringify([x.caseIds,x.title]);localStorage.setItem('sc-recent',JSON.stringify([x,...recentLessons().filter(r=>JSON.stringify([r.caseIds,r.title])!==same)].slice(0,5)));}
// Scanning the QR of another class must not reopen the previous one.
let previousToken=null;
async function enter(r){previousToken=null;if(location.search)history.replaceState(null,'',location.pathname);token=r.token;projectorHref='';lastRevision=-1;lastCode=null;localStorage.setItem('sc-token',token);signature='';await refresh();}
// One QR element per session is reused across renders, so votes and signals cause neither flicker nor repeated /api/qr calls.
let qrEl=null,qrCode=null,qrRetryAt=0;
function qrImage(code,parent){if(qrEl&&qrCode===code){parent.append(qrEl);return;}if(Date.now()<qrRetryAt)return;const img=document.createElement('img');img.alt='참가 QR 코드';img.className='join-qr';img.onload=fitStage;qrEl=img;qrCode=code;parent.append(img);authHeaders(token,auth).then(headers=>fetch('/api/qr',{method:'POST',signal:AbortSignal.timeout(10000),headers:{...headers,'Content-Type':'application/json'},body:'{}'})).then(async r=>{if(!r.ok)throw Error();img.src=URL.createObjectURL(await r.blob());}).catch(()=>{if(qrEl!==img)return;qrEl=null;qrCode=null;qrRetryAt=Date.now()+10000;const shown=img.isConnected;img.remove();if(shown){say('QR을 표시할 수 없어요. 큰 참가 코드로 안내해 주세요.');setTimeout(()=>{signature='';},10100);}});}
// Inside an embedded preview (e.g. AI Studio) new tabs can lose the #token part of the projector link.
const embedded=window.self!==window.top;
function embedNote(parent=app){if(!embedded)return;const box=el('div','',parent);box.className='embed-note';el('p','미리보기 창 안에서 열려 있어요. 이 상태에서는 투사 화면이 연결되지 않을 수 있으니, 새 탭에서 앱을 연 뒤 세션을 만들어 주세요.',box);const a=el('a','새 탭에서 앱 열기',box);a.href='/';a.target='_blank';a.rel='noopener';a.className='link-button';}
// Projector text grows to the largest size at which the whole step fits without scrolling.
function fitStage(){const stage=app.querySelector('.stage');if(!projection||!stage)return;stage.style.fontSize='';if(!matchMedia('(min-width:801px)').matches)return;let low=14,high=Math.round(innerHeight*.056);const fits=()=>stage.scrollHeight<=stage.clientHeight+1&&stage.scrollWidth<=stage.clientWidth+1;stage.style.fontSize=high+'px';if(fits())return;while(high-low>.5){const mid=(low+high)/2;stage.style.fontSize=mid+'px';if(fits())low=mid;else high=mid;}stage.style.fontSize=low+'px';}
if(projection){window.addEventListener('resize',fitStage);document.fonts?.ready.then(fitStage);window.addEventListener('hashchange',()=>location.reload());}
// Irreversible steps need a second press within 6 seconds (a double tap counts once); the question survives background re-renders.
let armed='',armedUntil=0,armedAt=0;
// The next step's button appears under the same finger, so step buttons ignore presses right after a change.
let stepKey='',stepAt=0;const STEP_GUARD=700;
function confirmButton(label,ask,fn,parent){const waiting=()=>armed===label&&Date.now()<armedUntil;const b=button(waiting()?ask:label,()=>{if(waiting()){if(Date.now()-armedAt<500)return;armed='';actionKey=label;fn();return;}armed=label;armedAt=Date.now();armedUntil=armedAt+6000;b.textContent=ask;say(ask);setTimeout(()=>{if(waiting())return;if(armed===label)armed='';for(const x of app.querySelectorAll('button'))if(x.textContent===ask)x.textContent=label;if(actionMessage===ask)say('');},6100);},parent);return b;}
const box=(name,parent=app,tag='div')=>{const d=el(tag,'',parent);d.className=name;return d;};
const optionText=(parent,id,text)=>{parent.textContent='';const letter=el('span',id,parent);letter.className='letter';parent.append(' ');el('span',text,parent).className='option-text';};
async function save(path,name,json){let blob;if(json)blob=new Blob([JSON.stringify(await api(path),null,2)],{type:'application/json'});else{const r=await fetch('/api/'+path,{headers:await authHeaders(token,auth),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(path==='report'?'리포트 저장 실패':'결과 저장 실패');blob=await r.blob();}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

function renderHead(s){
 const band=box('band');
 const pill=el('p',PHASE_LABELS[s.phase]??s.phase,band);pill.className='phase-pill';
 const titles=box('titles',band);if(s.lessonTitle)el('p',s.lessonTitle,titles).className='meta lesson';if(s.endedEarly){el('h1',s.history.length?'오늘의 수업을 마쳤습니다':'수업이 취소되었습니다',titles);el('p',`진행한 질문 ${s.history.length}개`,titles).className='meta';return band;}el('h1',s.title,titles);
 el('p',`${s.caseCount>1?`사례 ${s.caseIndex+1}/${s.caseCount} · `:''}질문 ${s.questionIndex+1}/${s.questionCount} · ${s.cycle}차 투표 · ${s.contentType==='fictional_demo'?'가상 사례':`실제 사건 바탕${({published:'',owner_approved:'(소유자 승인 · 전문가 검토 전)'})[s.caseStatus]??'(승인 전 초안)'}`} ${s.caseId} v${s.version}`,titles).className='meta';
 return band;
}
function renderCounts(s,parent){
 const p=el('p','',parent);p.className='counts';
 for(const x of [...(s.role==='projector'?[]:[`참가 코드 ${s.code}`]),`참여 ${s.participants}명`,...(s.phase==='lobby'?[]:[`제출 ${s.submitted}명`,`미응답 ${Math.max(0,s.participants-s.submitted)}명`])]){el('span',x,p);p.append(' ');}
}
function renderTimer(s,parent){
 countdownEl=null;if(s.phase!=='open')return;
 if(s.paused){el('p',`투표를 잠시 멈췄습니다${s.pausedLeftMs?` · 남은 시간 ${Math.ceil(s.pausedLeftMs/1000)}초`:''}`,parent).className='countdown paused';return;}
 if(s.deadline){countdownEl=el('p','',parent);countdownEl.className='countdown';countdownEl.setAttribute('role','timer');tick();}
 else if(s.role!=='guest')el('p','제한시간 없음 · 강사가 마감합니다',parent).className='hint';
}
function joinCode(s,parent){el('p','참가 코드',parent).className='join-label';const big=el('p',spaced(s.code),parent);big.className='join-code';big.setAttribute('aria-hidden','true');/* Read digit by digit, not as a number. */el('p',String(s.code).split('').join(' '),parent).className='sr-only';el('p',location.host,parent).className='join-host';}
function renderJoinBox(s,parent){
 const join=box('join-box',parent,'section');const words=box('join-words',join);
 if(s.joinClosed){join.classList.add('locked');el('p','새 입장을 마감했습니다',words).className='join-label';el('p','이미 들어온 분은 그대로 참여할 수 있어요.',words);return;}
 el('p','휴대폰 카메라로 QR을 찍거나, 주소에 들어가 코드를 입력하세요.',words);joinCode(s,words);
 if(s.role==='teacher')button('참가 안내 문구 복사',()=>run(async()=>{await copyText(`SAFE CHOICE 교육 참가\n${joinUrl(s.code)}\n참가 코드: ${s.code}`);say('참가 안내 문구를 복사했어요. 메신저나 화면에 붙여 넣으세요.');}),words).className='secondary';
 qrImage(s.code,join);
}
function renderTeacherLinks(s){
 embedNote();const row=box('links');
 if(projectorHref){const link=el('a','전용 투사 화면 열기',row);link.className='projector-link link-button';link.href=projectorHref;link.target='_blank';link.rel='noopener';
  button('투사 주소 복사',()=>run(async()=>{await copyText(location.origin+projectorHref);say('투사 주소를 복사했어요. 투사용 브라우저의 주소창에 붙여 넣으세요. 교육생에게는 보내지 마세요.');}),row).className='secondary';}
 else button('투사 화면 열기',()=>run(async()=>{const t=token,p=await api('projector',{});if(token!==t)return;projectorHref='/projector#'+p.token;signature='';await refresh();app.querySelector('.projector-link')?.focus({preventScroll:true});}),row).className='secondary';
 const g=el('a','진행안 보기·인쇄(해설 포함)',row);g.className='link-button';g.href='/guide';g.target='_blank';g.rel='noopener';
 const a=el('a','참가 링크 열기',row);a.className='link-button';a.href=joinUrl(s.code);a.target='_blank';a.rel='noopener';
}
function renderQuestion(s,parent){
 const q=box('question-box',parent),voting=s.role==='guest'&&s.phase==='open'&&!s.mine&&!s.paused;
 renderScenario(s.question.scenario,q);el('h2',s.question.prompt,q);
 if(voting&&s.firstChoice)el('p',`1차에서는 ${s.firstChoice}를 골랐어요. 그대로 유지해도, 바꿔도 좋습니다.`,q).className='hint';
 const list=box('options',q);let submit;
 for(const o of s.question.options){
  if(!voting){const p=el('p','',list);p.className='option-row'+(s.mine===o.id?' mine':'');optionText(p,o.id,o.text);continue;}
  const b=button(o.id+' '+o.text,()=>{selected=o.id;for(const x of app.querySelectorAll('.option'))x.setAttribute('aria-pressed',String(x===b));submit.disabled=false;},list);
  optionText(b,o.id,o.text);b.className='option';b.setAttribute('aria-pressed',String(selected===o.id));
 }
 if(voting){submit=button('선택 제출',()=>{const option=selected;run(async()=>{await apply(api('vote',{cycle:s.cycle,option,questionIndex:s.questionIndex}));selected=null;});},q);submit.disabled=!selected;submit.className='submit-vote';}
 if(s.mine)el('p','접수 완료: '+s.mine,q).className='received';
}
function renderReasonPicker(s){
 const panel=box('signals',app,'section');el('h2','왜 그렇게 골랐나요? (선택 사항)',panel);el('p','가장 가까운 이유 하나를 익명으로 남길 수 있어요. 결과가 공개되기 전까지 바꿀 수 있습니다.',panel).className='hint';const row=box('signal-row',panel);
 for(const [k,label] of Object.entries(REASON_LABELS)){const on=s.myReason===k;const b=button(label,()=>run(()=>apply(api('reason',{cycle:s.cycle,questionIndex:s.questionIndex,kind:on?null:k}))),row);b.className='signal';b.setAttribute('aria-pressed',String(on));}
}
function renderGuestSignals(s){
 const panel=box('signals',app,'section');el('h2','강사에게 익명으로 알리기',panel);el('p','누가 보냈는지는 표시되지 않아요. 다시 누르면 취소됩니다.',panel).className='hint';const row=box('signal-row',panel);
 for(const [k,label] of Object.entries(SIGNAL_LABELS)){const on=s.mySignals.includes(k);const b=button(label,()=>run(()=>apply(api('signal',{kind:k,on:!on}))),row);b.className='signal';b.setAttribute('aria-pressed',String(on));}
}
function renderSignalSummary(s,parent){
 el('p','교육생 신호(익명) · '+Object.entries(SIGNAL_LABELS).map(([k,l])=>`${l} ${s.signals[k]??0}명`).join(' · '),parent).className='signal-summary';
 if(s.role==='teacher'&&(s.signals.question>0||s.signals.more_time>0))el('p','질문이나 시간 요청이 있어요. 마감 전에 잠시 확인해 보세요.',parent);
}
function renderOwn(s){
 const mine=s.mine??'미제출';let text=`내 선택: ${mine}`;
 if(s.cycle===2){const first=s.firstChoice??'미제출';text=`내 선택: 1차 ${first} → 2차 ${mine}`;if(s.firstChoice&&s.mine)text+=s.firstChoice===s.mine?' · 생각을 다시 확인했어요.':' · 새로운 관점을 반영했어요.';}
 el('p',text,app).className='received';
}
function renderHistory(s){
 const h2=box('history');el('h2','이전 질문 결과',h2);
 for(const h of s.history)for(const [i,r] of h.results.entries())el('p',`질문 ${h.questionIndex+1}${s.caseCount>1?` (${h.title})`:''} / ${i+1}차: ${r.total}명 · ${r.counts?Object.entries(r.counts).map(([k,v])=>k+' '+v+'명').join(' / '):'분포 비공개'}`,h2);
}
function renderResults(s,parent){
 const r0=box('results-box',parent);
 for(const [i,r] of s.results.entries()){const round=box('round',r0);el('h2',`${i+1}차 결과 · ${r.total}명`,round);
  if(!r.counts){el('p',r.total===0?'응답 없음':'소수 응답 보호를 위해 분포 비공개',round);continue;}
  for(const [o,n] of Object.entries(r.counts)){const row=box('bar',round);el('p',`${o} · ${n}명 · ${Math.round(n/r.total*100)}%`,row);const p=el('progress','',row);p.max=r.total;p.value=n;p.setAttribute('aria-label',o+' 응답 수');}
  renderReasons(s.reasons?.[i],round);}
}
function renderReasons(r,parent){
 if(!r?.total)return;
 el('p',`선택 이유(익명) ${r.total}명 · ${r.counts?Object.entries(r.counts).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${REASON_LABELS[k]??k} ${n}명`).join(' · '):'소수 응답 보호를 위해 비공개'}`,parent).className='reasons';
}
function renderExplanation(s,parent){
 const x=s.explanation,e=box('explain-box',parent);el('h2','해설 및 토론',e);
 for(const o of x.options){const p=el('p','',e);p.className='option-row';const letter=el('span',o.id,p);letter.className='letter';p.append(' ');const words=el('span','',p);words.className='option-text';if(projection){el('strong',o.text,words);words.append(' ');}el('span',o.feedback,words);}
 el('p',x.rationale,e);
 const t=box('practice-box',projection?parent:e);el('p',x.discussion,t).className='discussion';el('h2','실천 메시지',t);el('p',x.takeaway,t).className='takeaway';
 for(const [who,list] of [['개인',x.practice.individual],['팀',x.practice.team]])for(const y of list)el('p',`${who} · ${y}`,t);
 renderSources(s,t);
 if(s.role==='guest'&&s.phase==='ended'&&!s.lessonSummary)button('실천 과제 확인 및 복사',()=>run(async()=>{await copyText([...x.practice.individual.map(y=>'개인: '+y),...x.practice.team.map(y=>'팀: '+y)].join('\n'));say('실천 과제를 복사했습니다. 개인 기기에서 활용하세요.');}),t);
}
// Real-event questions mark what happened and what is made up; show the two apart.
function renderScenario(text,parent){for(const part of text.split(/(?=\[(?:실제 사건|가상 장면)\])/)){const m=/^\[(실제 사건|가상 장면)\]\s*/.exec(part),p=el('p','',parent);p.className='scenario';if(m){const tag=el('strong',m[1],p);tag.className='scenario-tag';p.append(' ');}p.append(part.slice(m?m[0].length:0).trim());}}
function renderSources(s,parent){
 if(s.contentType==='fictional_demo'){el('p','가상 시연 자료: 실제 OPIS 출처 없음',parent).className='hint';return;}
 const sources=s.explanation.sources??[];if(!sources.length)return;
 // The projector keeps one line so long report titles never push the explanation off the screen; phones list every link.
 if(projection){const x=sources.find(x=>x.publishedAt!=='unknown')??sources[0];el('p',`출처 · ${x.title} · ${x.publisher}${sources.length>1?` 외 ${sources.length-1}건`:''}${s.explanation.weakSource?' · 근거가 약한 자료':''}`,parent).className='sources-line';return;}
 el('h3','출처',parent);if(s.explanation.weakSource)el('p',s.explanation.weakSource,parent).className='hint';const list=el('ul','',parent);list.className='sources';
 for(const x of sources){const li=el('li','',list),text=[x.title,x.publisher,x.publishedAt==='unknown'?null:x.publishedAt].filter(Boolean).join(' · ');
  if(/^https:\/\//.test(x.officialUrl??'')){const a=el('a',text,li);a.href=x.officialUrl;a.target='_blank';a.rel='noopener noreferrer';}else li.textContent=text;}
}
function renderLessonSummary(s,parent){
 const all=box('explain-box summary-box',parent);el('h2','오늘의 실천 메시지',all);const lines=[],grid=box('summary-cases',all);
 for(const c of s.lessonSummary){const one=box('summary-case',grid);el('h3',c.title,one);lines.push(c.title);
  for(const x of c.takeaways){el('p',x,one).className='takeaway';lines.push(x);}
  if(!projection||s.lessonSummary.length<4)for(const [who,list] of [['개인',c.practice?.individual??[]],['팀',c.practice?.team??[]]])for(const y of list){el('p',`${who} · ${y}`,one);lines.push(`${who}: ${y}`);}}
 if(s.role==='guest')button('실천 과제 확인 및 복사',()=>run(async()=>{await copyText(lines.join('\n'));say('실천 과제를 복사했습니다. 개인 기기에서 활용하세요.');}),all);
}
function renderAnalysis(r){
 app.querySelector('#analysis-report')?.remove();const panel=document.createElement('section');panel.id='analysis-report';app.querySelector('.tools').after(panel);
 el('h2','집단 판단 변화',panel);el('p',r.note,panel);
 for(const q of r.questions){el('h3',`질문 ${q.questionIndex+1}${r.cases?.length>1?` · ${q.caseTitle}`:''} · ${q.attributes.map(x=>x.code+' '+x.label).join(', ')}`,panel);
  for(const [i,round] of q.rounds.entries())el('p',`${i+1}차 (${round.total}명): ${round.percent?Object.entries(round.percent).map(([k,v])=>k+' '+v+'%').join(' / '):'분포 비공개'}`,panel);
  if(q.deltaPercentagePoints)el('p',Object.entries(q.deltaPercentagePoints).map(([k,v])=>k+' '+(v>0?'+':'')+v+'%p').join(' / '),panel);}
 panel.scrollIntoView({block:'nearest'});
}
function renderTeacherControls(s){
 const actions={lobby:[['open','질문 열기'],['end',s.history.length?'여기서 수업 마치기':'수업 취소','secondary danger']],open:[...(s.paused?[['unpause','투표 계속하기'],['close','투표 마감','secondary']]:[['close','투표 마감'],['pause','일시정지','secondary']]),...(s.deadline?[['extend','30초 연장','secondary']]:[])],closed:[['results','결과 공개']],results:[['explain','해설 공개']],explain:[...(s.questionIndex+1<s.questionCount?[['next','다음 질문']]:[]),...(s.cycle===1&&s.repeatEnabled?[['repeat','재투표','secondary']]:[]),['end','세션 종료','secondary danger']]}[s.phase]||[];
 if(actions.length){const bar=box('controls');const settling=()=>Date.now()<stepAt+STEP_GUARD;bar.addEventListener('click',e=>{if(settling())e.stopPropagation();},true);if(s.phase!=='explain')actions.splice(s.phase==='lobby'?1:actions.length,0,s.joinClosed?['unlock','새 입장 다시 열기','secondary']:['lock','새 입장 마감','secondary']);for(const [a,label,kind] of actions){const go=()=>run(async()=>{selected=null;await apply(api('action',{action:a,expectedRevision:s.revision}));});(a==='end'?confirmButton(label,'한 번 더 누르면 종료합니다',go,bar):button(label,go,bar)).className=kind??'primary';}if(settling()){for(const b of bar.children)b.setAttribute('aria-disabled','true');setTimeout(()=>{for(const b of bar.children)b.removeAttribute('aria-disabled');},stepAt+STEP_GUARD-Date.now());}}
 if(!s.results&&!s.history?.length)return;
 const tools=box('tools');
 button('집단 판단 변화 분석',()=>run(async()=>renderAnalysis(await api('analytics'))),tools);
 button('교육 결과 리포트 저장',()=>run(()=>save('report','safe-choice-report.txt')),tools);
 if(s.phase==='ended')button('익명 집계 JSON 보관',()=>run(()=>save('archive','safe-choice-aggregate.json',true)),tools);
 button('익명 결과 CSV 저장',()=>run(()=>save('export','safe-choice-results.csv')),tools);
 for(const b of tools.children)b.className='secondary';
}
function renderProjector(s){
 renderHead(s);const body=box('projector-body');
 if(s.phase==='lobby'){const stage=box('stage',body);renderJoinBox(s,stage);renderCounts(s,stage);return;}
 const stage=box('stage',body);
 if(s.phase==='ended'&&(s.lessonSummary||s.endedEarly)){if(s.lessonSummary)renderLessonSummary(s,stage);else el('p','수업이 종료되었습니다.',stage);return;}
 if(!s.explanation)renderQuestion(s,stage);
 else renderExplanation(s,stage);
 if(s.results)renderResults(s,stage);
 if(s.phase==='ended')return;
 const rail=box('rail',body);renderTimer(s,rail);if(s.joinClosed)el('p','새 입장 마감',rail).className='join-label';else{qrImage(s.code,rail);joinCode(s,rail);}
 renderCounts(s,rail);if(s.signals)renderSignalSummary(s,app);
}
function render(s){
 if(s.code===lastCode&&typeof s.revision==='number'&&s.revision<lastRevision)return;
 lastCode=s.code;lastRevision=typeof s.revision==='number'?s.revision:-1;
 if(s.deadline&&typeof s.serverNow==='number'){clockOffset=s.serverNow-Date.now();deadlineAt=s.deadline;}
 const sig=JSON.stringify({...s,serverNow:undefined});if(sig===signature)return;signature=sig;
 const focused=document.activeElement,hadFocus=app.contains(focused),focusedText=['BUTTON','A'].includes(focused?.tagName)?focused.textContent:null;
 const step=[s.code,s.phase,s.questionIndex,s.cycle,s.paused].join();if(stepKey!==step){stepKey=step;stepAt=Date.now();}
 const qkey=s.questionIndex+":"+s.cycle;if(lastQuestion!==qkey){selected=null;lastQuestion=qkey;}
 app.classList.toggle('step-in',app.dataset.phase!==s.phase);app.replaceChildren();app.dataset.phase=s.phase;app.dataset.role=s.role;countdownEl=null;
 if(projection)renderProjector(s);
 else{
  renderHead(s);renderCounts(s,app);renderTimer(s,app);
  if(s.role==='teacher'){renderTeacherLinks(s);if(s.phase==='lobby')renderJoinBox(s,app);}
  else if(s.phase==='lobby')el('p','입장했습니다. 강사가 질문을 열면 이 화면이 자동으로 바뀝니다.',app).className='waiting';
  if(s.question)renderQuestion(s,app);
  if(s.role==='guest'&&s.results)renderOwn(s);
  if(s.results)renderResults(s,app);
  if(s.explanation)renderExplanation(s,app);
  if(s.lessonSummary)renderLessonSummary(s,app);
  if(s.role==='guest'&&s.mine&&['open','closed'].includes(s.phase))renderReasonPicker(s);
  if(s.role==='guest'&&Array.isArray(s.mySignals)&&!['lobby','ended'].includes(s.phase))renderGuestSignals(s);
  if(s.signals&&s.phase!=='lobby')renderSignalSummary(s,app);
  if(s.history?.length)renderHistory(s);
  if(s.role==='guest'&&s.phase==='ended')el('p','함께해 주셔서 고맙습니다. 오늘 고른 실천 하나를 다음 업무에서 떠올려 보세요. 이 QR은 이번 수업에서만 쓸 수 있습니다.',app).className='waiting';
  if(s.role==='teacher')renderTeacherControls(s);
  const leave=()=>{forget(token);if(s.role==='guest'){localStorage.removeItem('sc-device');auth?.signOut().catch(()=>{});}token=null;projectorHref='';signature='';selected=null;say('');connection('');offerRetry(false);announced='';announcer.textContent='';login();};const exit=box('leave');(s.phase==='ended'?button('이 기기에서 나가기',leave,exit):confirmButton('이 기기에서 나가기',s.role==='teacher'?'한 번 더 누르면 나갑니다(다시 오려면 코드 필요)':'한 번 더 누르면 나갑니다',leave,exit)).className='quiet';
 }
 document.title=`${PHASE_LABELS[s.phase]??'수업'} · 질문 ${s.questionIndex+1} · SAFE CHOICE`;
 tick();fitStage();announce(s);
 const same=focusedText&&[...app.querySelectorAll('button,a')].find(b=>b.textContent===focusedText);if(same)same.focus({preventScroll:true});
 // The pressed button is gone: continue from the receipt or the heading, not from the top of the page.
 else if(hadFocus){const to=(s.role==='guest'&&s.phase==='open'&&app.querySelector('.received'))||app.querySelector('h1');if(to){to.tabIndex=-1;to.focus({preventScroll:true});}}
}
// Automatic retries back off to 30 seconds; this lets a person skip the wait.
const retryButton=document.querySelector('#retry');
function offerRetry(on){retryButton.hidden=!on;}
retryButton.onclick=()=>{nextPoll=0;poll();};
async function refresh(background=false){if(token){const t=token,epoch=actionEpoch;const s=await api('state');if(token===t&&epoch===actionEpoch&&!(background&&Date.now()<pressUntil))render(s);}}if(projection){document.body.classList.add('projection');if(!token){el('h1','투사 화면');el('p','강사 화면에서 투사 링크를 열어 주세요.');el('p','링크로 열었는데도 이 안내가 보이면 주소의 연결 정보가 빠진 것입니다. 강사 화면의 “투사 주소 복사”를 누르고, 이 창의 주소창에 붙여 넣어 주세요.');}}async function boot(){if(!projection){const c=await api('config');contentAdmin=c.contentAdmin===true;if(c.mode==='firebase')auth=await browserAuth(c.firebase);if(auth&&!auth.user){localStorage.removeItem('sc-token');token=null;}const link=(new URLSearchParams(location.search).get('code')??'').replace(/\D/g,'');if(token&&link.length===6&&link!==token.slice(0,6)){previousToken=token;token=null;}}if(token)await run(refresh);else if(!projection)login();}let ready=false;boot().then(()=>{ready=true;}).catch(e=>{app.replaceChildren();el('h1','초기화 실패');say(e.message);button('다시 시도',()=>location.reload());});async function poll(){if(!ready||!token||polling||pendingActions.size||Date.now()<nextPoll||document.hidden)return;polling=true;const t=token;try{await refresh(true);failures=0;connection('');offerRetry(false);}catch(e){if(token!==t)return;failures++;nextPoll=Date.now()+Math.min(30000,1000*2**Math.min(failures,5));connection(e.message+' · 연결 복구 중');offerRetry(![401,403,410].includes(e.status));if(projection&&failures>=2&&![401,403,410].includes(e.status)){app.replaceChildren();delete app.dataset.phase;el('h1','연결이 불안정합니다');el('p','연결이 불안정해 최신 결과를 확인할 수 없습니다. 오래된 결과는 숨겼습니다.');signature='';}if([401,403,410].includes(e.status)){if(!projection)forget(token);token=null;signature='';if(!projection)login();else{app.replaceChildren();delete app.dataset.phase;el('h1','투사 세션이 만료되었습니다');el('p','강사 화면에서 투사 링크를 다시 열어 주세요.');}}}finally{polling=false;}}setInterval(poll,1000);window.addEventListener('online',()=>{nextPoll=0;poll();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){nextPoll=0;poll();}});
