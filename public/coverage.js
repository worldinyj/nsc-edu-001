import {summarize} from './aggregate-core.mjs';
const $=id=>document.getElementById(id);
$('analyze').addEventListener('click',async()=>{
 $('analyze').disabled=true;$('files').disabled=true;$('results').hidden=true;$('status').textContent='분석 중';
 try{
  const files=[...$('files').files];if(!files.length||files.length>100||files.some(f=>f.size>1048576))throw Error('파일 개수 또는 크기 제한');
  const response=await fetch('/coverage-attributes.json');if(!response.ok)throw Error('분류 자료 조회 실패');const attrs=await response.json();
  const records=await Promise.all(files.map(async f=>JSON.parse(await f.text())));const r=summarize(records,attrs);
  $('summary').textContent=`입력 ${r.files}개 · 분석 포함 ${r.includedFiles}개 · 중복 제외 ${r.duplicates}개 · 질문 ${r.questions}개`;
  $('warning').textContent=r.legacyFiles?`이전 형식 ${r.legacyFiles}개 (동일 내용 후보 ${r.legacyMatches}개): 세션 ID가 없어 별도 집계했습니다. 중복 여부를 직접 확인하세요.`:'';
  const counts=new Map(r.coverage.map(x=>[x.code,x.questionCount]));$('coverage').replaceChildren();
  for(const [code,label] of Object.entries(attrs)){const tr=document.createElement('tr');for(const value of [code,label,counts.get(code)||0]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}$('coverage').append(tr);}
  $('results').hidden=false;$('status').textContent='분석 완료';
 }catch{ $('status').textContent='분석 실패: 파일 형식, 크기, 중복 ID 충돌 여부를 확인하세요.'; }
 finally{$('analyze').disabled=false;$('files').disabled=false;}
});
