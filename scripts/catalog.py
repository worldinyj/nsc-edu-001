from content import ROOT, read, validate, digest
import json
# Reviewed list of built-in fictional demos; a stray file in samples/ is never published.
BUILTIN={f'DEMO-000{n}_v1.json' for n in range(1,7)}
cases={}
for p in sorted((ROOT/'samples').glob('*.json')):
    c=validate(read(p))
    if p.name in BUILTIN and c['contentType']=='fictional_demo': cases[(c['caseId'],c['version'])]=c
for p in sorted((ROOT/'registry').glob('*.json')):
    r=read(p); c=validate(r['content']); key=(c['caseId'],c['version'])
    if r['hash']!=digest(c): raise ValueError('content hash mismatch')
    if r['status']=='archived': cases.pop(key,None)
    elif r['status']=='published' and c['contentType']=='fictional_demo': cases[key]={**c,'status':'published'} # the uploaded file always says draft; the registry holds the decision
latest={}
for (id,v),c in sorted(cases.items()): latest[id]=c
print(json.dumps(list(latest.values()),ensure_ascii=False))
