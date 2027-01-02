"""Local trusted-operator registry. Never expose this CLI as a public API."""
import argparse, collections, hashlib, json, pathlib, datetime, os, re, sys, tempfile, unicodedata
ROOT=pathlib.Path(__file__).resolve().parents[1]/'content'
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def digest(c): return hashlib.sha256(json.dumps(c,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
LIMIT=20
class ContentError(ValueError):
    """Every problem found, one '수정할 위치 <path>: <reason>' line each (at most LIMIT)."""
    def __init__(self,found):
        self.problems=found[:LIMIT]; self.total=len(found)
        lines=[f'수정할 위치 {path}: {message}' for path,message in self.problems]
        if self.total>LIMIT: lines.append(f'이 밖에 {self.total-LIMIT}건이 더 있습니다.')
        super().__init__('\n'.join(lines))
TYPES={'object':'객체','array':'목록','string':'문자열','integer':'정수','null':'null'}
# Messages never quote the submitted value: it can be long and is already in the editor.
def schema_problems(c):
    from jsonschema import Draft202012Validator
    for e in Draft202012Validator(read(ROOT/'case.schema.json')).iter_errors(c):
        path,rule,want=e.json_path,e.validator,e.validator_value
        if rule=='required':
            for key in want:
                if key not in e.instance: yield f'{path}.{key}','필수 항목이 빠졌습니다.'
        elif rule=='type': yield path,'형식이 다릅니다. '+' 또는 '.join(TYPES.get(x,x) for x in ([want] if isinstance(want,str) else want))+' 값이어야 합니다.'
        elif rule=='enum': yield path,('허용된 값이 아닙니다. 사용할 수 있는 값: '+', '.join('null' if x is None else str(x) for x in want)) if len(want)<=5 else '분류표에 없는 코드입니다.'
        elif rule=='minLength': yield path,'내용이 비어 있습니다.'
        elif rule=='minItems': yield path,f'항목이 {want}개 이상 필요합니다.'
        elif rule=='maxItems': yield path,f'항목은 {want}개까지만 넣을 수 있습니다.'
        elif rule=='minimum': yield path,f'{want} 이상이어야 합니다.'
        elif rule=='pattern': yield path,'https:// 로 시작하는 주소여야 합니다.' if want.startswith('^https') else '영문 대문자, 숫자, 하이픈만 쓸 수 있습니다(64자 이하).'
        elif rule=='anyOf': yield path,'쪽(page) 또는 절(section)이 필요합니다.'
        else: yield path,'형식이 올바르지 않습니다.'
# The checks below also run on content that failed the schema, so they skip anything of the wrong type (already reported).
def rows(parent,key,path='$'):
    items=parent.get(key)
    return [(f'{path}.{key}[{i}]',x) for i,x in enumerate(items) if isinstance(x,dict)] if isinstance(items,list) else []
def text(item,key):
    value=item.get(key); return value if isinstance(value,str) and value else None
def link_problems(c):
    attrs=read(ROOT/'attributes.json')
    def ids(key,name):
        seen=set()
        for path,item in rows(c,key):
            value=text(item,name)
            if value in seen: found.append((f'{path}.{name}',f'중복된 {name}가 있습니다.'))
            elif value: seen.add(value)
        return seen
    def label(path,item,code,name):
        want=attrs.get(text(item,code))
        if want and text(item,name) not in (None,want): found.append((f'{path}.{name}',f"속성 코드와 명칭이 분류표와 다릅니다. {item[code]}의 명칭은 '{want}'입니다."))
    found=[]
    sources=ids('sources','sourceId'); causes=ids('causes','causeId'); ids('facts','factId'); ids('questions','questionId')
    for path,item in rows(c,'learningTags'): label(path,item,'code','label')
    for path,q in rows(c,'questions'):
        options=[text(o,'id') for _,o in rows(q,'options')]
        if len(options)==3 and set(options)<{'A','B','C'}: found.append((path+'.options','보기 ID는 A, B, C가 하나씩 있어야 합니다.'))
        for i,x in enumerate(q['causeIds'] if isinstance(q.get('causeIds'),list) else []):
            if isinstance(x,str) and x and x not in causes: found.append((f'{path}.causeIds[{i}]','등록되지 않은 원인 ID입니다.'))
        mode=q.get('mode'); pick=q.get('recommendedOptionId',False)
        if mode=='recommended_with_context':
            if 'recommendationRationale' in q and not str(q['recommendationRationale'] or '').strip(): found.append((path+'.recommendationRationale','권장 보기가 있는 질문에는 판단 근거가 필요합니다.'))
            if pick is None: found.append((path+'.recommendedOptionId','권장 보기를 정해야 합니다. 정하지 않으려면 토론형(discussion_only)으로 바꾸세요.'))
        elif mode=='discussion_only' and pick in ('A','B','C'): found.append((path+'.recommendedOptionId','토론형 질문은 권장 보기를 비워야(null) 합니다.'))
    for path,item in rows(c,'cultureAnalysis'):
        if text(item,'causeId') and item['causeId'] not in causes: found.append((path+'.causeId','등록되지 않은 원인 ID입니다.'))
        label(path,item,'attributeCode','attributeName')
    for key in ('facts','causes','cultureAnalysis','questions'):
        for path,item in rows(c,key):
            for at,ref in rows(item,'evidenceRefs',path):
                if text(ref,'sourceId') and ref['sourceId'] not in sources: found.append((at+'.sourceId','근거가 등록되지 않은 출처를 가리킵니다.'))
    return found
# ISO 8601; a year or month alone is allowed because PRD 5.1 forbids inventing a more exact time.
def iso(value):
    if re.fullmatch(r'\d{4}(-\d{2})?',value): value=(value+'-01-01')[:10]
    elif not re.fullmatch(r'\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?',value): return False
    try: datetime.datetime.fromisoformat(value.replace('Z','+00:00')); return True
    except ValueError: return False
# PRD 4.2.1, 5, 5.1 and 5.2 state these for real events only; fictional demos keep the lighter contract.
def public_event_problems(c):
    def few(parent,key,path,count,message):
        if isinstance(parent,dict) and isinstance(parent.get(key),list) and len(parent[key])<count: yield f'{path}.{key}',message
    event=c.get('event'); when=event.get('occurredAt') if isinstance(event,dict) else None
    if when not in (None,'unknown') and not (isinstance(when,str) and iso(when)): yield '$.event.occurredAt','ISO 8601 날짜여야 합니다. 확인되지 않았으면 null 또는 unknown으로 두세요.'
    for path,s in rows(c,'sources'):
        for key in ('publishedAt','accessedAt'):
            value=text(s,key)
            if value and not iso(value) and not (key=='publishedAt' and value=='unknown'): yield f'{path}.{key}','ISO 8601 날짜여야 합니다(예: 2026-03-01).'
    report=c.get('analysisReport')
    if isinstance(report,dict):
        for key,message in (('version','강사용 분석보고서의 버전이 필요합니다.'),('status','강사용 분석보고서의 작성/검토 상태가 필요합니다.')):
            if report.get(key) in (None,''): yield '$.analysisReport.'+key,message
        if not text(report,'url') and not text(report,'fileId'): yield '$.analysisReport','보고서 링크(url) 또는 내부 파일 식별자(fileId)가 필요합니다.'
    kinds={x['causeId']:x.get('type') for _,x in rows(c,'causes') if text(x,'causeId')}
    for path,a in rows(c,'cultureAnalysis'):
        if text(a,'causeId') and kinds.get(a['causeId'])=='direct': yield path+'.causeId','안전문화 분석은 근본원인 또는 기여원인에 연결해야 합니다.'
    for key in ('causes','cultureAnalysis','questions'):
        for path,item in rows(c,key):
            if item.get('assessmentStatus')!='insufficient_evidence': yield from few(item,'evidenceRefs',path,1,'실제 사건에는 출처의 쪽 또는 절을 연결해야 합니다.')
    yield from few(c,'applicationQuestions','$',3,'현장 적용 질문이 3개 필요합니다.')
    yield from few(c,'teamScenarios','$',2,'팀 토론 시나리오가 2개 필요합니다.')
    for key,name in (('individual','개인'),('team','팀')): yield from few(c.get('practiceTasks'),key,'$.practiceTasks',1,f'{name} 실천 과제가 필요합니다.')
def problems(c):
    found=list(schema_problems(c))
    if isinstance(c,dict):
        found+=link_problems(c)
        if c.get('contentType')=='public_event': found+=public_event_problems(c)
    return list(dict.fromkeys(found))
def validate(c):
    found=problems(c)
    if found: raise ContentError(found)
    return c

# Duplicate candidates: a hint for the person reviewing, never a reason to refuse or merge (PRD 7.3).
def plain(value): return ''.join(ch for ch in unicodedata.normalize('NFKC',value).casefold() if ch.isalnum())
def similarity(a,b):
    """Dice coefficient over character pairs: symmetric, and works for Korean without a word splitter."""
    a,b=plain(a),plain(b)
    if not a or not b: return 0
    if a==b: return 1
    x,y=(collections.Counter(s[i:i+2] for i in range(len(s)-1)) for s in (a,b))
    return 2*sum((x&y).values())/max(1,sum(x.values())+sum(y.values()))
def address(url): return re.sub(r'^https?://(www\.)?','',url.split('#')[0].strip()).rstrip('/').casefold()
def duplicates(c,others):
    """Newest similar version of each OTHER case; versions of the same caseId are expected to look alike."""
    def best(mine,theirs): return max((similarity(a,b) for a in mine for b in theirs),default=0)
    def scenarios(x): return [q['scenario'] for q in x['questions']]
    found={}
    for other in sorted(others,key=lambda x:(x['caseId'],x['version'])):
        if other['caseId']==c['caseId']: continue
        reasons=[]
        for name,score,floor in (('제목',similarity(c['event']['title'],other['event']['title']),.7),('상황 설명',best(scenarios(c),scenarios(other)),.6),('출처 제목',best([s['title'] for s in c['sources']],[s['title'] for s in other['sources']]),.9)):
            if score>=floor: reasons.append(f'{name} 같음' if score==1 else f'{name} 비슷함({int(score*100)}%)')
        if {address(s['officialUrl']) for s in c['sources']}&{address(s['officialUrl']) for s in other['sources']}: reasons.append('출처 주소 같음')
        if reasons: found[other['caseId']]={'caseId':other['caseId'],'version':other['version'],'title':other['event']['title'],'reasons':reasons}
    return list(found.values())[:10]

def next_record(old,c,action,actor,reason):
    """The one place that decides status changes; the local files and Firestore only store the result."""
    validate(c)
    if not actor.strip() or not reason.strip(): raise ValueError('actor and reason required')
    expected={'submit':None,'approve':'in_review','archive':'published'}[action]
    if (old and old['status'])!=expected: raise ValueError('invalid transition')
    if old and old['hash']!=digest(c): raise ValueError('immutable version; increment version')
    # Actual public-event publication remains gated pending human source/report verification tooling.
    if action=='approve' and c['contentType']!='fictional_demo': raise ValueError('public event publication not enabled')
    return {'content':c,'hash':digest(c),'status':{'submit':'in_review','approve':'published','archive':'archived'}[action],'audit':(old['audit'] if old else [])+[{'action':action,'actor':actor,'reason':reason,'at':datetime.datetime.now(datetime.timezone.utc).isoformat()}]}
def owner_approved(root=ROOT):
    record=read(root/'owner-approvals.json')
    if record['basis']!='owner_approval' or record['expertReview'] is not False: raise ValueError('owner approval must not claim an expert review')
    out=[]
    for name,approved in sorted(record['cases'].items()):
        c=validate(read(root/'drafts'/f'{name}.json'))
        if f"{c['caseId']}_v{c['version']}"!=name or digest(c)!=approved: raise ValueError(f'{name} changed after the owner approval')
        out.append({**c,'status':'owner_approved',**({'weakSource':record['weakSource'][c['caseId']]} if c['caseId'] in record['weakSource'] else {})})
    return out
def record_path(reg,c): return reg/f"{c['caseId']}_v{c['version']}.json"
def transition(reg,c,action,actor,reason):
    validate(c)
    path=record_path(reg,c); record=next_record(read(path) if path.exists() else None,c,action,actor,reason)
    reg.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=reg,delete=False) as f:
        json.dump(record,f,ensure_ascii=False,indent=2); name=f.name
    os.replace(name,path)
    return record
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['validate','submit','approve','archive']);p.add_argument('file',type=pathlib.Path);p.add_argument('--actor',default='');p.add_argument('--reason',default='');a=p.parse_args()
    try: c=validate(read(a.file))
    except ContentError as e: sys.exit(str(e))
    if a.action!='validate': transition(ROOT/'registry',c,a.action,a.actor,a.reason)
    print('OK')
