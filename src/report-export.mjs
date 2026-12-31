// Text-only report: no identifiers, no individual scores, no unreleased rounds.
export function reportText(report){
 const lines=['SAFE CHOICE 교육 결과 리포트',`${report.caseId} v${report.version}`,report.note];
 for(const q of report.questions){lines.push('',`질문 ${q.questionIndex+1} (${q.questionId??'-'})`,q.attributes.map(a=>`${a.code} ${a.label}`).join(', '));for(const [i,r] of q.rounds.entries())lines.push(`${i+1}차 (${r.total}명): ${r.percent?Object.entries(r.percent).map(([k,v])=>`${k} ${v}%`).join(' / '):'분포 비공개'}`);if(q.deltaPercentagePoints)lines.push('변화량: '+Object.entries(q.deltaPercentagePoints).map(([k,v])=>`${k} ${v>0?'+':''}${v}%p`).join(' / '));}
 if(!report.questions.length)lines.push('공개된 결과 없음');return lines.join('\n')+'\n';
}
