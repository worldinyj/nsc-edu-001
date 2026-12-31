// Pure, shared offline analysis. No network, persistent storage or personal data.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function summarize(records,attributes){
 const known=new Set(Object.keys(attributes)), counts=new Map(), seen=new Map(), legacySeen=new Set();
 let questions=0,duplicates=0,legacyFiles=0,legacyMatches=0,includedFiles=0;
 for(const r of records){
  if(r?.schemaVersion!==1||!Array.isArray(r.questions)||typeof r.caseId!=='string'||r.questions.length>100)throw Error('Invalid aggregate schema');
  if(r.archiveId!==undefined&&(typeof r.archiveId!=='string'||!uuid.test(r.archiveId)))throw Error('Invalid archive ID');
  const normalized=r.questions.map(q=>{
   if(!Array.isArray(q?.attributeCodes)||!Array.isArray(q.rounds)||q.rounds.length>2)throw Error('Invalid question');
   const codes=[...new Set(q.attributeCodes)].sort();
   if(codes.some(code=>typeof code!=='string'||!known.has(code)))throw Error('Unknown attribute');
   const rounds=q.rounds.map(round=>{
    if(round?.suppressed===true)return {suppressed:true};
    const c=round?.counts;
    if(!Number.isSafeInteger(round?.total)||round.total<3||round.total>100||!c||!['A','B','C'].every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)||c.A+c.B+c.C!==round.total)throw Error('Invalid round');
    return {total:round.total,counts:{A:c.A,B:c.B,C:c.C}};
   });
   return {questionIndex:q.questionIndex??null,questionId:q.questionId??null,attributeCodes:codes,rounds};
  });
  const signature=JSON.stringify([r.caseId,r.version??null,normalized]);
  if(r.archiveId){const id=r.archiveId.toLowerCase();if(seen.has(id)){if(seen.get(id)!==signature)throw Error('Conflicting archive ID');duplicates++;continue;}seen.set(id,signature);}
  else {legacyFiles++;if(legacySeen.has(signature))legacyMatches++;legacySeen.add(signature);}
  includedFiles++;
  for(const q of normalized){questions++;for(const code of q.attributeCodes)counts.set(code,(counts.get(code)||0)+1);}
 }
 return {files:records.length,includedFiles,duplicates,legacyFiles,legacyMatches,questions,coverage:[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([code,questionCount])=>({code,questionCount})),note:'Coverage counts questions, not learning outcomes. Legacy files lack session identity and are counted separately; inspect possible duplicates manually.'};
}
