import {readFileSync} from 'node:fs';
const attributes=JSON.parse(readFileSync(new URL('../content/attributes.json',import.meta.url),'utf8'));
const choices=['A','B','C'];
export function report(state,metadata){
 if(state.role!=='teacher')throw Object.assign(Error('강사 권한 필요'),{status:403});
 const published=[...state.history,...(state.results?[{questionIndex:state.questionIndex,results:state.results,reasons:state.reasons}]:[])];
 return {caseId:state.caseId,version:state.version,cases:state.cases,lessonTitle:state.lessonTitle??null,phase:state.phase,questions:published.map(h=>{
 const q=metadata[h.questionIndex]??{};const rounds=h.results.map(r=>({total:r.total,counts:r.counts,percent:r.counts&&r.total>=3?Object.fromEntries(choices.map(k=>[k,Math.round(r.counts[k]/r.total*1000)/10])):null}));
 const [a,b]=rounds;return {questionIndex:h.questionIndex,questionId:q.questionId??null,caseId:q.caseId??state.caseId,version:q.version??state.version,caseTitle:q.caseTitle??null,attributeCodes:q.attributeCodes??[],attributes:(q.attributeCodes??[]).map(code=>({code,label:attributes[code]??code})),rounds,reasons:h.reasons??[],deltaPercentagePoints:a?.percent&&b?.percent?Object.fromEntries(choices.map(k=>[k,Math.round((b.percent[k]-a.percent[k])*10)/10])):null};
 }),note:'집단 응답 비율 비교이며 개인별 변화나 교육 효과의 인과적 증거가 아닙니다.'};
}
