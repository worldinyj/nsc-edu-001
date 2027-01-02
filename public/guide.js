// Teacher-only printable guide. Lets the class continue by show of hands when phones or the network fail.
import {browserAuth,authHeaders} from './auth.js';
const root=document.querySelector('#guide'),status=document.querySelector('#status');
const el=(tag,text,parent=root,name='')=>{const e=document.createElement(tag);e.textContent=text;if(name)e.className=name;parent.append(e);return e;};
async function load(){
 const token=localStorage.getItem('sc-token');
 if(!token)throw Error('이 브라우저에서 강사로 세션을 만든 뒤 다시 열어 주세요.');
 const config=await (await fetch('/api/config')).json();
 const auth=config.mode==='firebase'?await browserAuth(config.firebase):null;
 const r=await fetch('/api/guide',{headers:await authHeaders(token,auth),signal:AbortSignal.timeout(10000)});
 const body=await r.json();
 if(!r.ok)throw Error(r.status===403?'강사 화면에서만 볼 수 있어요.':body.error);
 return body;
}
function tally(parent,q){
 const table=el('table','',parent,'tally'),head=el('tr','',el('thead','',table));
 el('caption','손들기 기록(인원수만)',table);
 for(const t of ['보기','1차','2차'])el('th',t,head).scope='col';
 const body=el('tbody','',table);
 for(const o of q.options){const row=el('tr','',body);el('th',o.id,row).scope='row';el('td','',row);el('td','',row);}
}
function render({questions}){
 const how=el('section','');
 el('h2','휴대폰이나 네트워크를 쓸 수 없을 때',how);
 const steps=el('ol','',how);
 for(const t of ['상황과 질문을 읽고, 혼자 생각할 시간을 20~40초 줍니다.','눈을 감거나 고개를 숙인 채 A, B, C 순서로 손을 들게 하고 인원수만 적습니다. 누가 골랐는지는 적지 않습니다.','결과를 알려 주고 각 보기를 고른 이유를 나눕니다. 많이 나온 보기를 정답으로 부르지 않습니다.','보기별 해설과 토론 질문으로 이야기한 뒤, 원하면 한 번 더 손을 듭니다.','실천 메시지를 읽고 각자 하나를 고르게 합니다.'])el('li',t,steps);
 const print=el('button','인쇄 또는 PDF로 저장',how,'primary no-print');print.type='button';print.onclick=()=>window.print();
 for(const q of questions){
  const card=el('section','',root,'guide-question');
  el('h2',`질문 ${q.index+1}/${questions.length} · ${q.title}`,card);
  el('p',`${q.contentType==='fictional_demo'?'가상 사례':'실제 사건 바탕'} ${q.caseId} v${q.version}`,card,'hint');
  if(q.contentType!=='fictional_demo'&&q.status!=='published')el('p',q.status==='owner_approved'?'소유자 승인 · 전문가 검토 전':'승인 전 초안',card,'hint');
  if(q.weakSource)el('p',q.weakSource,card,'hint');
  el('p',q.scenario,card,'scenario');el('h3',q.prompt,card);
  for(const o of q.options){const p=el('p','',card,'option-row');el('span',o.id,p,'letter');p.append(' ');el('span',o.text,p,'option-text');}
  tally(card,q);
  const notes=el('div','',card,'guide-notes');el('h3','강사용 해설(결과 공개 뒤에 읽기)',notes);
  for(const o of q.options)el('p',`${o.id} · ${o.feedback}`,notes);
  el('p',q.recommendedOptionId?`교육 목표에 가까운 선택: ${q.recommendedOptionId}. ${q.rationale}`:`정해진 권장 선택이 없는 토론형 질문입니다. ${q.rationale??''}`,notes);
  el('h3','토론 질문',card);el('p',q.discussion,card,'discussion');
  el('h3','실천 메시지',card);el('p',q.takeaway,card,'takeaway');
  const list=el('ul','',card);for(const [who,items] of [['개인',q.practice?.individual],['팀',q.practice?.team]])for(const x of items??[])el('li',`${who} · ${x}`,list);
 }
}
load().then(render).catch(e=>{status.textContent=e.message;});
