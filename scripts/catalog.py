from content import ROOT, owner_approved, read, validate, digest
import json, os, sys
# Reviewed list of built-in fictional demos; a stray file in samples/ is never published.
BUILTIN={f'DEMO-{n:04}_v1.json' for n in range(1,13)}
cases={}
for p in sorted((ROOT/'samples').glob('*.json')):
    c=validate(read(p))
    if p.name in BUILTIN and c['contentType']=='fictional_demo': cases[(c['caseId'],c['version'])]=c
# --builtins: the registry lives in Firestore, so local registry files must not leak into the list.
for p in [] if '--builtins' in sys.argv else sorted((ROOT/'registry').glob('*.json')):
    r=read(p); c=r['content']; key=(c['caseId'],c['version'])
    if r['hash']!=digest(c): raise ValueError('content hash mismatch')
    if r['status']=='archived': cases.pop(key,None)
    elif r['status']=='published' and c['contentType']=='fictional_demo': cases[key]={**validate(c),'status':'published'} # the uploaded file always says draft; the registry holds the decision
# Real events the product owner approved for the development build. This is not an expert review, so the status says so and
# APPROVED_CASES_ONLY still leaves them out. The approval covers exactly the recorded text: an edited case needs a new decision.
if '--builtins' not in sys.argv:
    for c in owner_approved(): cases.setdefault((c['caseId'],c['version']),c)
# Other drafts of real events, for the reviewer's own computer only; src/preflight.mjs refuses this everywhere else.
if os.environ.get('PREVIEW_DRAFT_CASES')=='true':
    for p in sorted((ROOT/'drafts').glob('*.json')):
        c=validate(read(p)); cases.setdefault((c['caseId'],c['version']),c)
latest={}
for (id,v),c in sorted(cases.items()): latest[id]=c
print(json.dumps(list(latest.values()),ensure_ascii=False))
