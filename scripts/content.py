"""Local trusted-operator registry. Never expose this CLI as a public API."""
import argparse, hashlib, json, pathlib, datetime, os, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]/'content'
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def digest(c): return hashlib.sha256(json.dumps(c,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def validate(c):
    from jsonschema import Draft202012Validator
    Draft202012Validator(read(ROOT/'case.schema.json')).validate(c)
    attrs=read(ROOT/'attributes.json')
    def unique(items,key):
        ids=[i[key] for i in items]
        if len(ids)!=len(set(ids)): raise ValueError('duplicate '+key)
        return set(ids)
    sources=unique(c['sources'],'sourceId'); causes=unique(c['causes'],'causeId'); unique(c['facts'],'factId'); unique(c['questions'],'questionId')
    for item in c['learningTags']:
        if attrs[item['code']]!=item['label']: raise ValueError('attribute label mismatch')
    for q in c['questions']:
        if unique(q['options'],'id')!={'A','B','C'} or not set(q['causeIds'])<=causes: raise ValueError('invalid question links')
        if q['mode']=='recommended_with_context' and not (q['recommendationRationale'] or '').strip(): raise ValueError('missing rationale')
        if (q['mode']=='discussion_only') != (q['recommendedOptionId'] is None): raise ValueError('invalid recommendation')
    for a in c['cultureAnalysis']:
        if a['causeId'] not in causes or attrs[a['attributeCode']]!=a['attributeName']: raise ValueError('invalid culture link')
    for item in c['facts']+c['causes']+c['cultureAnalysis']+c['questions']:
        if any(r['sourceId'] not in sources for r in item['evidenceRefs']): raise ValueError('unknown evidence source')
    return c

def transition(reg,c,action,actor,reason):
    validate(c)
    if not actor.strip() or not reason.strip(): raise ValueError('actor and reason required')
    key=f"{c['caseId']}_v{c['version']}"; path=reg/(key+'.json'); old=read(path) if path.exists() else None
    expected={'submit':None,'approve':'in_review','archive':'published'}[action]
    if (old and old['status'])!=expected: raise ValueError('invalid transition')
    if old and old['hash']!=digest(c): raise ValueError('immutable version; increment version')
    # Actual public-event publication remains gated pending human source/report verification tooling.
    if action=='approve' and c['contentType']!='fictional_demo': raise ValueError('public event publication not enabled')
    record={'content':c,'hash':digest(c),'status':{'submit':'in_review','approve':'published','archive':'archived'}[action],'audit':(old['audit'] if old else [])+[{'action':action,'actor':actor,'reason':reason,'at':datetime.datetime.now(datetime.timezone.utc).isoformat()}]}
    reg.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=reg,delete=False) as f:
        json.dump(record,f,ensure_ascii=False,indent=2); name=f.name
    os.replace(name,path)
    return record
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['validate','submit','approve','archive']);p.add_argument('file',type=pathlib.Path);p.add_argument('--actor',default='');p.add_argument('--reason',default='');a=p.parse_args();c=validate(read(a.file));
    if a.action!='validate': transition(ROOT/'registry',c,a.action,a.actor,a.reason)
    print('OK')
