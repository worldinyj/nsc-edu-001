"""Bounded stdin bridge for the explicitly enabled single-server admin UI."""
import json, sys
from content import ROOT, read, validate, transition

# Operator-facing wording for the checks in content.py; anything unknown falls through unchanged.
MESSAGES={
    'attribute label mismatch':'속성 코드와 명칭이 분류표와 다릅니다.',
    'invalid question links':'질문의 보기 A·B·C 또는 연결된 원인 ID가 올바르지 않습니다.',
    'missing rationale':'권장 보기가 있는 질문에는 판단 근거가 필요합니다.',
    'invalid recommendation':'토론형 질문은 권장 보기를 비우고, 그 밖의 질문은 권장 보기를 정해야 합니다.',
    'invalid culture link':'안전문화 분석의 원인 ID 또는 속성 명칭이 올바르지 않습니다.',
    'unknown evidence source':'근거가 등록되지 않은 출처를 가리킵니다.',
    'actor and reason required':'사유를 입력하세요.',
    'invalid transition':'지금 상태에서는 할 수 없는 작업입니다. 목록에서 상태를 확인하세요.',
    'immutable version; increment version':'이미 등록된 버전과 내용이 다릅니다. 버전 번호를 올려 다시 등록하세요.',
    'public event publication not enabled':'실제 사건 사례의 발행은 아직 막혀 있습니다.',
}
def explain(e):
    text=str(e)
    if text.startswith('duplicate '): return f"중복된 {text[10:]}가 있습니다."
    return MESSAGES.get(text,text)
def builtins(): return [read(p) for p in sorted((ROOT/'samples').glob('*.json'))]
def main():
    b=json.load(sys.stdin); reg=ROOT/'registry'; action=b['action']
    if action=='list':
        return [read(p) for p in sorted(reg.glob('*.json'))]
    if action=='reference':
        return {'principles':read(ROOT/'principles.json'),'builtin':read(ROOT/'samples/DEMO-0001_v1.json'),'builtins':builtins()}
    if action=='validate':
        validate(b['content']); return {'valid':True}
    c=validate(b['content'])
    if (c['caseId'],c['version']) in {(x['caseId'],x['version']) for x in builtins()}: raise ValueError('기본 제공 사례의 버전은 바꿀 수 없습니다. 버전 번호를 올려 등록하세요.')
    if action=='approve':
        path=reg/(f"{c['caseId']}_v{c['version']}.json")
        if not path.exists(): raise ValueError('검토 요청된 사례가 아닙니다.')
        if read(path)['audit'][0]['actor']==b['actor']: raise ValueError('작성자는 자신이 올린 사례를 승인할 수 없습니다.')
    return transition(reg,c,action,b['actor'],b['reason'])
try:
    print(json.dumps({'result':main()},ensure_ascii=False))
except (ValueError,FileNotFoundError) as e:
    print(json.dumps({'error':explain(e)[:500]},ensure_ascii=False))
except (KeyError,TypeError) as e:
    print(json.dumps({'error':('필요한 항목이 없거나 형식이 다릅니다: '+str(e))[:500]},ensure_ascii=False))
except Exception as e:
    from jsonschema import ValidationError
    if not isinstance(e,ValidationError): raise
    print(json.dumps({'error':f'수정할 위치 {e.json_path}: {e.message}'[:500]},ensure_ascii=False))
