// Local content review: sign in -> pick or load a case -> check and preview -> role-specific step.
import {evidenceRows,changedSections} from './content-inspect.js';
import {browserAuth,authHeaders} from './auth.js';
const root=document.querySelector('#admin'),status=document.querySelector('#status');
const STATUS={in_review:'검토 대기',published:'발행됨',archived:'보관됨'},ROLES={author:'작성자',reviewer:'검토자',admin:'관리자'};
const ACTIONS={submit:'검토 요청',approve:'승인 및 발행',archive:'보관'},ROLE_ACTION={author:'submit',reviewer:'approve',admin:'archive'};
const SECTIONS={version:'버전',event:'사례 정보',sources:'출처',facts:'확인된 사실',unknowns:'미확인 사항',learningTags:'연결 속성',questions:'질문',analysisReport:'분석보고서',causes:'원인',cultureAnalysis:'안전문화 분석',applicationQuestions:'적용 질문',teamScenarios:'팀 시나리오',practiceTasks:'실천 과제'};
let auth=null,key='',role='',records=[],reference=null,busy=false,details=null;
const el=(tag,text,parent=root,name='')=>{const e=document.createElement(tag);e.textContent=text;if(name)e.className=name;parent.append(e);return e;};
const field=(label,parent,tag='input')=>{const l=el('label',label,parent);return el(tag,'',l);};
const say=text=>{status.textContent=text;};
// One problem fits in the status line; several are listed next to the editor, in the order the checker found them.
function explain(e){
 const lines=e.message.split('\n');if(lines.length<2||!details)return say(e.message);
 details.replaceChildren();el('h3','고칠 곳',details);const ul=el('ul','',details,'problems');for(const line of lines)el('li',line,ul);
 say('고칠 곳이 여러 군데 있습니다. 3번 아래 목록을 확인하세요.');
}
function button(text,fn,parent,name='secondary'){
 const b=el('button',text,parent,name);b.type='button';
 b.onclick=async()=>{if(busy)return;busy=true;root.setAttribute('aria-busy','true');say('처리 중…');if(details?.querySelector('.problems'))details.replaceChildren();
  try{say(await fn()??'');}catch(e){explain(e);}finally{busy=false;root.removeAttribute('aria-busy');}};
 return b;
}
async function api(action,body={}){
 let r,j;
 try{r=await fetch('/api/admin/'+action,{method:'POST',headers:{'Content-Type':'application/json',...await authHeaders(key,auth)},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});j=await r.json();}
 catch{throw Error('연결 또는 응답 확인 실패. 목록을 다시 조회해 변경 여부를 확인하세요.');}
 if(!r.ok)throw Error(r.status===503?'처리가 지연되었거나 결과를 확인할 수 없습니다. 목록을 다시 조회해 상태를 확인한 뒤 필요한 경우에만 재시도하세요.':j.error);
 return j;
}
function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

async function main(){
 const config=await (await fetch('/api/config')).json();
 if(!config.contentAdmin){say('관리 기능이 꺼져 있습니다. 로컬 서버를 콘텐츠 관리 설정으로 실행한 경우에만 쓸 수 있습니다.');return;}
 if(config.mode==='firebase')auth=await browserAuth(config.firebase);

 const login=el('section','');el('h2','1. 로그인',login);
 const form=el('form','',login);
 const email=auth?field('이메일',form):null;if(email){email.type='email';email.autocomplete='username';}
 const password=field(auth?'비밀번호':'역할별 관리 키',form);password.type='password';password.autocomplete='off';
 const enter=button('로그인',signIn,form,'primary');enter.type='submit';form.onsubmit=e=>e.preventDefault();
 const who=el('p','',login);const out=button('로그아웃',signOut,login);

 const work=el('div','');
 const pick=el('section','',work);el('h2','2. 사례 고르기',pick);
 const search=field('사례 ID 또는 제목 검색',pick);const list=el('div','',pick,'record-list');
 const fileLabel=field('내 컴퓨터의 JSON 파일 불러오기',pick);fileLabel.type='file';fileLabel.accept='.json,application/json';

 const edit=el('section','',work);el('h2','3. 내용 확인',edit);
 const editor=field('사례 내용(JSON)',edit,'textarea');editor.rows=12;editor.spellcheck=false;
 const tools=el('div','',edit,'tools');details=el('div','',edit);details.setAttribute('aria-live','off');

 const finish=el('section','',work);el('h2','4. 처리',finish);
 const stepNote=el('p','',finish,'hint');const reason=field('사유(500자 이하, 기록에 남음)',finish);reason.maxLength=500;
 const act=button('',async()=>{const c=current();const done=await api(ROLE_ACTION[role],{content:c,reason:reason.value});reason.value='';await refresh();return `${c.caseId} v${c.version} · ${ACTIONS[ROLE_ACTION[role]]} 완료${role==='author'?'. 다른 사람이 검토해야 발행됩니다.':done.applied?'. 새로 만드는 수업부터 바로 적용됩니다.':'. 저장했지만 사례 목록을 새로 읽지 못했습니다. 서버를 다시 시작해 주세요.'}`;},finish,'primary');

 function show(signedIn){form.hidden=signedIn;who.hidden=out.hidden=work.hidden=!signedIn;}
 async function signIn(){
  if(auth)await auth.login(email.value,password.value);else key=password.value;password.value='';
  try{reference=await api('reference');role=reference.role;records=await api('list');}catch(e){key='';throw e;}
  who.textContent=`로그인 역할: ${ROLES[role]??role}`;
  act.textContent=ACTIONS[ROLE_ACTION[role]];
  stepNote.textContent={author:'작성자는 검토를 요청합니다. 자신이 올린 사례는 승인할 수 없습니다.',reviewer:'원문과 근거를 직접 확인한 뒤 승인하세요. 승인하면 바로 발행 상태가 됩니다.',admin:'발행된 사례를 보관하면 새 세션에서 고를 수 없게 됩니다.'}[role]??'';
  show(true);renderList();return `로그인했습니다. 등록된 사례 ${records.length}개, 기본 제공 사례 ${reference.builtins.length}개`;
 }
 async function signOut(){if(auth)await auth.signOut();key='';role='';records=[];reference=null;details.replaceChildren();editor.value='';reason.value='';search.value='';show(false);return '로그아웃했습니다.';}
 async function refresh(){records=await api('list');renderList();}
 function current(){if(!editor.value.trim())throw Error('먼저 사례를 고르거나 JSON을 불러오세요.');try{return JSON.parse(editor.value);}catch(e){throw Error('JSON 형식이 올바르지 않습니다: '+e.message);}}
 function load(c,message){editor.value=JSON.stringify(c,null,2);details.replaceChildren();preview(c);say(message);}
 // Candidates only: nothing is refused or merged. Each box belongs to the content shown with it, so a late answer cannot appear under another case.
 function candidates(rows,box){
  if(!rows)return el('p','중복 후보를 확인하지 못했습니다. 잠시 후 다시 검증하세요.',box,'hint');if(!rows.length)return;
  el('h3','중복 후보',box);el('p','비슷한 사례가 있습니다. 같은 내용인지 확인하세요. 처리를 막지는 않습니다.',box,'hint');
  const ul=el('ul','',box);for(const r of rows)el('li',`${r.title} (${r.caseId} v${r.version}) · ${r.reasons.join(', ')}`,ul);
 }
 async function checked(c){const {duplicates}=await api('validate',{content:c});details.replaceChildren();return duplicates;}
 function renderList(){
  list.replaceChildren();const term=search.value.trim().toLowerCase();
  const rows=[...records.map(r=>({c:r.content,label:STATUS[r.status]??r.status,audit:r.audit,waiting:r.status==='in_review'})),...(reference?.builtins??[]).map(c=>({c,label:'기본 제공',audit:[]}))].filter(({c})=>`${c.caseId} ${c.event.title}`.toLowerCase().includes(term));
  if(!rows.length)el('p','찾는 사례가 없습니다.',list);
  for(const {c,label,audit,waiting} of rows){
   const b=el('button','',list,'secondary record');b.type='button';el('strong',c.event.title,b);el('span',`${c.caseId} v${c.version}`,b);el('span',label,b,'tag');
   b.onclick=()=>{load(c,`${c.caseId} v${c.version}을 불러왔습니다.`);if(audit.length){el('h3','처리 기록',details);const ol=el('ol','',details);for(const a of audit)el('li',`${new Date(a.at).toLocaleString('ko-KR')} · ${ACTIONS[a.action]??a.action} · ${a.actor} · ${a.reason}`,ol);}
    if(role==='reviewer'&&waiting){const box=el('div','');details.prepend(box);api('validate',{content:c}).then(r=>candidates(r.duplicates,box),()=>candidates(null,box));}};
  }
 }
 function preview(c){
  el('h3','미리보기 · '+(c.event?.title??''),details);
  el('p',c.contentType==='fictional_demo'?'가상 시연 사례':'공개 사건 기반 사례(발행 불가)',details,'hint');
  for(const q of c.questions??[]){
   const box=el('div','',details,'preview');el('p',q.scenario,box,'scenario');el('h4',q.prompt,box);
   for(const o of q.options??[]){const p=el('p','',box,'option-row');el('span',o.id,p,'letter');p.append(' ');const w=el('span','',p,'option-text');el('strong',o.text,w);w.append(' ');el('span',o.feedback,w);}
   el('p',q.recommendedOptionId?`권장 보기 ${q.recommendedOptionId} · ${q.recommendationRationale}`:`토론형(권장 보기 없음) · ${q.recommendationRationale??''}`,box);
   el('p',q.discussionPrompt,box,'discussion');el('p',q.takeaway,box,'takeaway');
  }
 }
 search.oninput=renderList;
 fileLabel.onchange=async()=>{const f=fileLabel.files[0];fileLabel.value='';if(!f)return;if(f.size>262144){say('파일이 너무 큽니다(최대 256KB).');return;}editor.value=await f.text();details.replaceChildren();try{const c=current();editor.value=JSON.stringify(c,null,2);preview(c);say(`${f.name}을 불러왔습니다. 검증을 눌러 확인하세요.`);}catch(e){say(e.message);}};
 button('검증 및 미리보기',async()=>{const c=current(),rows=await checked(c);candidates(rows,el('div','',details));preview(c);return rows?.length?`검증을 통과했습니다. 중복 후보 ${rows.length}건을 확인하세요.`:'검증을 통과했습니다.';},tools);
 button('출처와 근거 보기',async()=>{const c=current();await checked(c);el('h3','출처와 근거',details);const rows=evidenceRows(c);if(!rows.length)el('p','등록된 근거가 없습니다. 가상 사례는 실제 사건이 아닙니다.',details);for(const r of rows){el('h4',`${SECTIONS[r.group]??r.group} · ${r.item}`,details);el('p',[r.source?.title??'등록되지 않은 출처',r.source?.publisher,r.ref.page&&`${r.ref.page}쪽`,r.ref.section].filter(Boolean).join(' · '),details);if(r.source){const u=new URL(r.source.officialUrl);if(u.protocol==='https:'){const a=el('a','원문 열기',details);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';}}}el('p','등록된 근거를 보여 줄 뿐, 원문 확인을 대신하지 않습니다.',details,'hint');return '근거를 표시했습니다.';},tools);
 button('이전 버전과 비교',async()=>{const c=current();await checked(c);const previous=[...reference.builtins,...records.map(r=>r.content)].filter(x=>x.caseId===c.caseId&&x.version<c.version).sort((a,b)=>b.version-a.version)[0];if(!previous)return '비교할 이전 버전이 없습니다.';el('h3',`v${previous.version} → v${c.version}에서 바뀐 항목`,details);for(const k of changedSections(previous,c)){el('h4',SECTIONS[k]??k,details);const pair=el('div','',details,'compare');for(const [name,x] of [['이전',previous[k]],['현재',c[k]]]){const side=el('div','',pair);el('p',name,side,'hint');const pre=el('pre',JSON.stringify(x,null,2)??'없음',side);pre.tabIndex=0;pre.setAttribute('role','region');pre.setAttribute('aria-label',`${SECTIONS[k]??k} ${name}`);}}return '비교 결과를 표시했습니다.';},tools);
 button('10원칙·40속성 보기',async()=>{details.replaceChildren();for(const g of reference.principles){el('h3',`${g.number}. ${g.label}`,details);el('p',g.attributes.map(a=>`${a.code} ${a.label}`).join(' · '),details);}return '분류표를 표시했습니다.';},tools);
 button('JSON 내려받기',async()=>{const c=current();download(`${String(c.caseId).replace(/[^A-Z0-9-]/g,'')||'case'}_v${Number(c.version)||0}.json`,JSON.stringify(c,null,2)+'\n');return 'JSON 파일을 저장했습니다.';},tools);
 show(false);
}
main().catch(e=>say(e.message));
