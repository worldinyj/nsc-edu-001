import {summarize} from './aggregate-core.mjs';
const $=id=>document.getElementById(id);
function row(code,label,count){
 const tr=document.createElement('tr');tr.dataset.covered=String(count>0);
 const th=document.createElement('th');th.scope='row';th.textContent=code;tr.append(th);
 for(const value of [label,count?`${count}개`:'아직 없음']){const td=document.createElement('td');td.textContent=value;tr.append(td);}
 return tr;
}
$('gaps').addEventListener('change',()=>{$('coverage').classList.toggle('gaps-only',$('gaps').checked);});
$('analyze').addEventListener('click',async()=>{
 $('analyze').disabled=true;$('files').disabled=true;$('results').hidden=true;$('status').textContent='분석 중';
 let done=false;
 try{
  const files=[...$('files').files];
  if(!files.length)throw Error('먼저 집계 JSON 파일을 골라 주세요.');
  if(files.length>100||files.some(f=>f.size>1048576))throw Error('파일은 최대 100개, 각 1MB까지 분석할 수 있어요.');
  const response=await fetch('/coverage-attributes.json');if(!response.ok)throw Error('분류 자료를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
  const attrs=await response.json();
  let r;try{r=summarize(await Promise.all(files.map(async f=>JSON.parse(await f.text()))),attrs);}
  catch{throw Error('분석 실패: 강사 화면에서 저장한 집계 JSON인지, 같은 교육의 내용이 다른 파일이 섞이지 않았는지 확인하세요.');}
  const counts=new Map(r.coverage.map(x=>[x.code,x.questionCount])),codes=Object.keys(attrs);
  $('headline').textContent=`${codes.length}개 속성 중 ${counts.size}개를 다뤘고, ${codes.length-counts.size}개가 남아 있습니다.`;
  $('summary').textContent=`입력 ${r.files}개 · 분석 포함 ${r.includedFiles}개 · 중복 제외 ${r.duplicates}개 · 질문 ${r.questions}개`;
  $('warning').textContent=r.legacyFiles?`이전 형식 ${r.legacyFiles}개(내용이 같은 후보 ${r.legacyMatches}개)는 세션 ID가 없어 따로 집계했습니다. 중복 여부를 직접 확인하세요.`:'';
  $('coverage').replaceChildren(...Object.entries(attrs).map(([code,label])=>row(code,label,counts.get(code)||0)));
  $('results').hidden=false;$('status').textContent='분석 완료';done=true;
 }catch(e){$('status').textContent=e.message;}
 finally{$('analyze').disabled=false;$('files').disabled=false;}
 (done?$('results-title'):$('files')).focus();
});
