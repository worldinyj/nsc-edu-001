"""Bounded stdin bridge for the explicitly enabled single-server admin UI."""
import json, sys
from content import ROOT, ContentError, digest, duplicates, next_record, read, record_path, transition, validate

# Operator-facing wording for the status rules in content.py (content problems already come in Korean); anything unknown falls through unchanged.
MESSAGES={
    'actor and reason required':'사유를 입력하세요.',
    'invalid transition':'지금 상태에서는 할 수 없는 작업입니다. 목록에서 상태를 확인하세요.',
    'immutable version; increment version':'이미 등록된 버전과 내용이 다릅니다. 버전 번호를 올려 다시 등록하세요.',
    'public event publication not enabled':'실제 사건 사례의 발행은 아직 막혀 있습니다.',
}
def explain(e):
    return MESSAGES.get(str(e),str(e))
def builtins(): return [read(p) for p in sorted((ROOT/'samples').glob('*.json'))]
def main():
    b=json.load(sys.stdin); reg=ROOT/'registry'; action=b['action']
    if action=='list':
        return [read(p) for p in sorted(reg.glob('*.json'))]
    if action=='reference':
        return {'principles':read(ROOT/'principles.json'),'builtin':read(ROOT/'samples/DEMO-0001_v1.json'),'builtins':builtins()}
    if action=='validate':
        c=validate(b['content'])
        # Candidates are only a hint: if the other cases cannot be read, say so (null) instead of failing the check.
        try: found=duplicates(c,builtins()+(b['others'] if 'others' in b else [read(p)['content'] for p in sorted(reg.glob('*.json'))]))
        except (ValueError,KeyError,TypeError,OSError): found=None
        return {'valid':True,'duplicates':found}
    if action=='verify': # published Firestore records, before instructors can use them
        for r in b['records']:
            if digest(validate(r['content']))!=r['hash']: raise ValueError('content hash mismatch')
        return {'valid':True}
    c=validate(b['content'])
    if (c['caseId'],c['version']) in {(x['caseId'],x['version']) for x in builtins()}: raise ValueError('기본 제공 사례의 버전은 바꿀 수 없습니다. 버전 번호를 올려 등록하세요.')
    # src/case-registry.mjs sends its stored record (or null) and saves the answer itself; otherwise the local file is used.
    path=record_path(reg,c); remote='stored' in b; old=b['stored'] if remote else read(path) if path.exists() else None
    if action=='approve':
        if not old: raise ValueError('검토 요청된 사례가 아닙니다.')
        if old['audit'][0]['actor']==b['actor']: raise ValueError('작성자는 자신이 올린 사례를 승인할 수 없습니다.')
    return next_record(old,c,action,b['actor'],b['reason']) if remote else transition(reg,c,action,b['actor'],b['reason'])
try:
    print(json.dumps({'result':main()},ensure_ascii=False))
except ContentError as e:
    print(json.dumps({'error':str(e)},ensure_ascii=False))
except (ValueError,FileNotFoundError) as e:
    print(json.dumps({'error':explain(e)[:500]},ensure_ascii=False))
except (KeyError,TypeError) as e:
    print(json.dumps({'error':('필요한 항목이 없거나 형식이 다릅니다: '+str(e))[:500]},ensure_ascii=False))
