// Export only completed-session aggregate data; no server-side retention changes.
export function archiveReport(report){
 if(report.phase!=='ended')throw Object.assign(Error('교육 종료 후 저장할 수 있습니다.'),{status:409});
 const countsByAttribute=new Map();
 const questions=report.questions.map(q=>{
  const codes=[...new Set(q.attributeCodes)];
  for(const code of codes)countsByAttribute.set(code,(countsByAttribute.get(code)||0)+1);
  return {questionIndex:q.questionIndex,questionId:q.questionId,...(q.caseId?{caseId:q.caseId,version:q.version}:{}),attributeCodes:codes,rounds:q.rounds.map(r=>r.total>=3&&r.counts?{total:r.total,counts:{A:r.counts.A,B:r.counts.B,C:r.counts.C}}:{suppressed:true})};
 });
 return {schemaVersion:1,...(report.archiveId?{archiveId:report.archiveId}:{}),caseId:report.caseId,version:report.version,questions,coverage:[...countsByAttribute].map(([code,questionCount])=>({code,questionCount})),note:'Group aggregates only; not individual scores or causal evidence of learning.'};
}
