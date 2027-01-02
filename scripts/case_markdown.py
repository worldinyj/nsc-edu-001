"""Write a reading copy (Markdown) of each built-in case for content reviewers. JSON stays the source of truth."""
import argparse, json, pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/cases'

def markdown(c):
    lines=[f"# {c['event']['title']}",'',f"- 사례: {c['caseId']} v{c['version']} · 상태 `{c['status']}`",
           '- 구분: '+('**가상 시연 사례.** 실제 사건·실제 OPIS 자료와 관련이 없습니다.' if c['contentType']=='fictional_demo' else '공개 사건 기반 사례'),
           '- 연결 속성: '+', '.join(f"{t['code']} {t['label']}" for t in c['learningTags']),
           f"- 이 문서는 `content/samples/{c['caseId']}_v{c['version']}.json`에서 자동으로 만들었습니다. 내용은 JSON에서 고치세요."]
    for q in c['questions']:
        lines+=['',f"## 질문 {q['questionId']}",'',q['scenario'],'',f"**{q['prompt']}**",'','| 보기 | 내용 | 해설 |','|---|---|---|']
        lines+=[f"| {o['id']} | {o['text']} | {o['feedback']} |" for o in q['options']]
        lines+=['',f"- 권장 보기: {q['recommendedOptionId'] or '없음(토론형)'}",f"- 판단 근거: {q['recommendationRationale'] or '-'}",f"- 토론 질문: {q['discussionPrompt']}",f"- 실천 메시지: {q['takeaway']}"]
    lines+=['','## 실천 과제','']+[f'- 개인: {x}' for x in c['practiceTasks']['individual']]+[f'- 팀: {x}' for x in c['practiceTasks']['team']]
    return '\n'.join(lines)+'\n'

def documents():
    return {p.stem+'.md':markdown(json.loads(p.read_text(encoding='utf-8'))) for p in sorted((ROOT/'content/samples').glob('*.json'))}

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--check',action='store_true');check=a.parse_args().check
    stale=[]
    for name,text in documents().items():
        path=OUT/name
        if check:
            if not path.exists() or path.read_text(encoding='utf-8')!=text: stale.append(name)
        else:
            OUT.mkdir(parents=True,exist_ok=True);path.write_text(text,encoding='utf-8')
    if stale: raise SystemExit('Regenerate docs/cases: '+', '.join(stale))
    print('OK')
