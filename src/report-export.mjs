// Text-only report: no identifiers, no individual scores, no unreleased rounds.
const REASON_LABELS={evidence:'사실·근거 확인',procedure:'절차·권한',team:'팀과의 소통',time:'일정·시간',experience:'이전 경험'};
export function reportText(report){
 const lines=['SAFE CHOICE 교육 결과 리포트',...(report.lessonTitle?[`수업명: ${report.lessonTitle}`]:[]),...(report.cases?.length?report.cases.map(c=>`${c.title} (${c.caseId} v${c.version})`):[`${report.caseId} v${report.version}`]),report.note];
 for(const q of report.questions){lines.push('',`질문 ${q.questionIndex+1} (${q.caseId?`${q.caseId} v${q.version} · `:''}${q.questionId??'-'})`,q.attributes.map(a=>`${a.code} ${a.label}`).join(', '));for(const [i,r] of q.rounds.entries())lines.push(`${i+1}차 (${r.total}명): ${r.percent?Object.entries(r.percent).map(([k,v])=>`${k} ${v}%`).join(' / '):'분포 비공개'}`);for(const [i,r] of (q.reasons??[]).entries())if(r.total)lines.push(`${i+1}차 선택 이유 (${r.total}명): ${r.counts?Object.entries(r.counts).map(([k,n])=>`${REASON_LABELS[k]??k} ${n}명`).join(' / '):'분포 비공개'}`);if(q.deltaPercentagePoints)lines.push('변화량: '+Object.entries(q.deltaPercentagePoints).map(([k,v])=>`${k} ${v>0?'+':''}${v}%p`).join(' / '));}
 if(!report.questions.length)lines.push('공개된 결과 없음');return lines.join('\n')+'\n';
}
