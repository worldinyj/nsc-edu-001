from content import ROOT, read, validate, digest
import json
cases={}
for p in sorted((ROOT/'samples').glob('*.json')):
    c=validate(read(p))
    if p.name in {'DEMO-0001_v1.json','DEMO-0002_v1.json','DEMO-0003_v1.json'} and c['contentType']=='fictional_demo': cases[(c['caseId'],c['version'])]=c
for p in sorted((ROOT/'registry').glob('*.json')):
    r=read(p); c=validate(r['content']); key=(c['caseId'],c['version'])
    if r['hash']!=digest(c): raise ValueError('content hash mismatch')
    if r['status']=='archived': cases.pop(key,None)
    elif r['status']=='published' and c['contentType']=='fictional_demo': cases[key]=c
latest={}
for (id,v),c in sorted(cases.items()): latest[id]=c
print(json.dumps(list(latest.values()),ensure_ascii=False))
