"""Write a reading copy (Markdown) of each built-in case for content reviewers. JSON stays the source of truth."""
import argparse, json, pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
FOLDERS=(('content/samples','docs/cases'),('content/drafts','docs/opis'))
KIND={'direct':'직접','root':'근본','contributing':'기여'}

def refs(items): # where the reviewer can check it: PDF pages of the report, or a section of the OPIS page
    found={}
    for x in items: found.setdefault(x['sourceId'],[]).append(f"{x['page']}쪽" if x.get('page') else x.get('section') or '')
    return ' ['+'; '.join(f"{k} {', '.join(v)}".strip() for k,v in found.items())+']' if found else ''
def cell(text): return str(text).replace('|','\\|')
# The teacher's analysis of a real event (PRD 4.2.1): facts, causes and interpretation stay in separate sections.
def analysis(c):
    e=c['event'];lines=['','## 1. 사건 개요','',f"- 공식 제목: {e['officialTitle']}",f"- 관리번호: {e['officialEventId']}",f"- 발생(발견): {e['occurredAt'].replace('T',' ')[:16]}",f"- 시설과 상태: {e['facility']} · {e['operatingState']}",f"- OPIS 원인 분류: {e['officialCauseCategory']}",f"- 확정 등급: {e['ines']['value']}등급",'']
    lines+=[f"- {x['factId']}. {x['summary']}{refs(x['evidenceRefs'])}" for x in c['facts']]
    lines+=['','## 2. 원인','']+([f"- {x['causeId']} ({KIND[x['type']]}) {x['summary']}{refs(x['evidenceRefs'])} _{x['classificationStatus']}_" for x in c['causes']] or ['확인한 자료에 원인이 적혀 있지 않습니다.'])
    lines+=['','## 3. 안전문화 해석 후보','']
    if c['cultureAnalysis']: lines+=['| 원인 | 속성 | 이유 | 한계 |','|---|---|---|---|']+[f"| {x['causeId']} | {x['attributeCode']} {x['attributeName']} | {cell(x['rationale'])}{refs(x['evidenceRefs'])} | {cell(x['limitations'])} |" for x in c['cultureAnalysis']]
    else: lines+=['근거가 부족해 미진한 속성을 지목하지 않았습니다. 아래 질문의 속성은 학습 주제일 뿐입니다.']
    lines+=['','## 4. 토론','','현장 적용 질문','']+[f'{i}. {x}' for i,x in enumerate(c['applicationQuestions'],1)]+['','팀 토론 시나리오','']+[f'{i}. {x}' for i,x in enumerate(c['teamScenarios'],1)]
    lines+=['','## 5. 아직 확인하지 못한 점','']+[f'- {x}' for x in c['unknowns']]
    lines+=['','## 6. 출처','','대괄호 안의 쪽수는 보고서 PDF의 쪽 순서이며 인쇄된 쪽번호와 다를 수 있습니다.','']+[f"- {x['sourceId']}. [{x['title']}]({x['officialUrl']}) · {x['publisher']} · 확인일 {x['accessedAt']} · 공개일 {'미확인' if x['publishedAt']=='unknown' else x['publishedAt']} · {x['rights']}" for x in c['sources']]
    return lines

APPROVAL=json.loads((ROOT/'content/owner-approvals.json').read_text(encoding='utf-8'))
def approved(c): return f"{c['caseId']}_v{c['version']}" in APPROVAL['cases']
def markdown(c,folder='content/samples'):
    lines=[f"# {c['event']['title']}",'',f"- 사례: {c['caseId']} v{c['version']} · 상태 `{'owner_approved' if approved(c) else c['status']}`",
           '- 구분: '+('**가상 시연 사례.** 실제 사건·실제 OPIS 자료와 관련이 없습니다.' if c['contentType']=='fictional_demo' else ('**소유자 승인 사례(전문가 검토 아님).**' if approved(c) else '**승인 전 초안.**')+' 공개된 실제 사건의 사실을 요약하고, 질문은 가상 장면으로 새로 썼습니다. 규제기관의 판정이 아닙니다.'),
           '- 연결 속성: '+', '.join(f"{t['code']} {t['label']}" for t in c['learningTags']),
           f"- 이 문서는 `{folder}/{c['caseId']}_v{c['version']}.json`에서 자동으로 만들었습니다. 내용은 JSON에서 고치세요."]
    if approved(c): lines.append(f"- 승인 기록: {APPROVAL['approvedAt']} {APPROVAL['approvedBy']}. {APPROVAL['scope']}.")
    if c['caseId'] in APPROVAL['weakSource']: lines.append(f"- **{APPROVAL['weakSource'][c['caseId']]}**")
    if c['contentType']!='fictional_demo': lines+=analysis(c)
    for q in c['questions']:
        lines+=['',f"## 질문 {q['questionId']}",'',q['scenario'],'',f"**{q['prompt']}**",'','| 보기 | 내용 | 해설 |','|---|---|---|']
        lines+=[f"| {o['id']} | {o['text']} | {o['feedback']} |" for o in q['options']]
        if q['evidenceRefs']: lines+=['',f"- 실제 사건의 근거:{refs(q['evidenceRefs'])}"]
        lines+=['' if not q['evidenceRefs'] else None,f"- 학습 속성: {', '.join(q['attributeCodes'])}",f"- 권장 보기: {q['recommendedOptionId'] or '없음(토론형)'}",f"- 판단 근거: {q['recommendationRationale'] or '-'}",f"- 토론 질문: {q['discussionPrompt']}",f"- 실천 메시지: {q['takeaway']}"]
    lines+=['','## 실천 과제','']+[f'- 개인: {x}' for x in c['practiceTasks']['individual']]+[f'- 팀: {x}' for x in c['practiceTasks']['team']]
    return '\n'.join(x for x in lines if x is not None)+'\n'

# One page to pick cases from: every draft, then the cases for each attribute.
def index(cases):
    names=json.loads((ROOT/'content/attributes.json').read_text(encoding='utf-8'));by={}
    lines=['# 실제 사건 사례 목록','',f"사례 {len(cases)}건, 질문 {sum(len(c['questions']) for c in cases)}개. **소유자 승인 {sum(map(approved,cases))}건. 전문가 검토는 받지 않았습니다.** † 표시는 근거가 약한 사례입니다. `scripts/case_markdown.py`가 자동으로 만듭니다.",'','## 연도별','','| 사례 | 시설 | 등급 | 학습 속성 |','|---|---|---|---|']
    for c in sorted(cases,key=lambda c:c['event']['occurredAt'],reverse=True):
        link=f"[{c['event']['title']}]({c['caseId']}_v{c['version']}.md)"+(' †' if c['caseId'] in APPROVAL['weakSource'] else '')
        for t in c['learningTags']: by.setdefault(t['code'],[]).append(link)
        lines.append(f"| {link} | {c['event']['facility']} | {c['event']['ines']['value']} | {', '.join(t['code'] for t in c['learningTags'])} |")
    lines+=['','## 속성별','','| 속성 | 사례 |','|---|---|']+[f"| {k} {v} | {'<br>'.join(by.get(k,['없음']))} |" for k,v in names.items()]
    return '\n'.join(lines)+'\n'

def documents():
    return {'docs/opis/README.md':index([json.loads(p.read_text(encoding='utf-8')) for p in sorted((ROOT/'content/drafts').glob('*.json'))])}|{f'{out}/{p.stem}.md':markdown(json.loads(p.read_text(encoding='utf-8')),folder) for folder,out in FOLDERS for p in sorted((ROOT/folder).glob('*.json'))}

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--check',action='store_true');check=a.parse_args().check
    stale=[]
    for name,text in documents().items():
        path=ROOT/name
        if check:
            if not path.exists() or path.read_text(encoding='utf-8')!=text: stale.append(name)
        else:
            path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text,encoding='utf-8')
    if stale: raise SystemExit('Run scripts/case_markdown.py again: '+', '.join(stale))
    print('OK')
