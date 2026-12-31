"""Bounded stdin bridge for the explicitly enabled single-server admin UI."""
import json, sys
from content import ROOT, read, validate, transition

def main():
    b=json.load(sys.stdin); reg=ROOT/'registry'; action=b['action']
    if action=='list':
        return [read(p) for p in sorted(reg.glob('*.json'))]
    if action=='reference':
        return {'principles':read(ROOT/'principles.json'),'builtin':read(ROOT/'samples/DEMO-0001_v1.json')}
    if action=='validate':
        validate(b['content']); return {'valid':True}
    c=validate(b['content'])
    if c['caseId']=='DEMO-0001' and c['version']==1: raise ValueError('Built-in demo version is reserved')
    if action=='approve':
        old=read(reg/(f"{c['caseId']}_v{c['version']}.json"))
        if old['audit'][0]['actor']==b['actor']: raise ValueError('Author cannot approve own submission')
    return transition(reg,c,action,b['actor'],b['reason'])
try:
    print(json.dumps({'result':main()},ensure_ascii=False))
except (ValueError,KeyError,FileNotFoundError,TypeError) as e:
    print(json.dumps({'error':str(e)[:500]},ensure_ascii=False))
except Exception as e:
    from jsonschema import ValidationError
    if not isinstance(e,ValidationError): raise
    print(json.dumps({'error':e.message[:500]},ensure_ascii=False))
