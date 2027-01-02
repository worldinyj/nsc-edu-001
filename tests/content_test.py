import copy, json, pathlib, sys, tempfile, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from content import ROOT, LIMIT, owner_approved, ContentError, duplicates, iso, problems, read, similarity, transition, validate
class ContentTests(unittest.TestCase):
    def setUp(self): self.c=read(ROOT/'samples/DEMO-0001_v1.json')
    def test_valid(self): validate(self.c)
    def test_invalid(self):
        for change in [lambda c:c.update(status='published'),lambda c:c['questions'][0]['options'][1].update(id='A'),lambda c:c['learningTags'][0].update(code='DM2'),lambda c:c['questions'][0]['evidenceRefs'].append({'sourceId':'missing','page':'1'}),lambda c:c.update(contentType='public_event')]:
            c=copy.deepcopy(self.c);change(c)
            with self.assertRaises(Exception): validate(c)
    def test_workflow(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)
            with self.assertRaises(ValueError): transition(p,self.c,'approve','reviewer','test')
            transition(p,self.c,'submit','author','test')
            changed=copy.deepcopy(self.c);changed['event']['title']='changed'
            with self.assertRaises(ValueError): transition(p,changed,'approve','reviewer','test')
            r=transition(p,self.c,'approve','reviewer','test');self.assertEqual(r['status'],'published')
            self.assertEqual(len(transition(p,self.c,'archive','reviewer','test')['audit']),3)
    def paths(self,change):
        c=copy.deepcopy(self.c);change(c);return [path for path,_ in problems(c)]
    def event(self):
        c=copy.deepcopy(self.c);ref=[{'sourceId':'S1','page':'3'}]
        c.update(caseId='SC-2026-0001',contentType='public_event',analysisReport={'version':'1','status':'reviewed','fileId':'md-1'},applicationQuestions=['1','2','3'],teamScenarios=['1','2'],
            sources=[{'sourceId':'S1','documentType':'report','title':'시험용 보고서','publisher':'시험용','officialUrl':'https://example.invalid/a','publishedAt':'2026-01','accessedAt':'2026-02-01','rights':'public'}],
            facts=[{'factId':'F1','summary':'시험용','evidenceRefs':ref}],causes=[{'causeId':'C1','type':'root','summary':'시험용','evidenceRefs':ref,'classificationStatus':'unknown'}],
            cultureAnalysis=[{'causeId':'C1','attributeCode':'QA3','attributeName':'가정상황 확인','evidenceRefs':[],'rationale':'시험용','assessmentStatus':'insufficient_evidence','limitations':'시험용'}])
        c['questions'][0]['evidenceRefs']=ref
        return c
    def test_all_problems_with_paths(self):
        def many(c):
            c['questions'][0].update(prompt='',recommendationRationale=' ',causeIds=['none'],evidenceRefs=[{'sourceId':'missing','page':'1'}])
            c['learningTags'][0]['label']='다름'; del c['event']['title']
        self.assertEqual(sorted(self.paths(many)),['$.event.title','$.learningTags[0].label','$.questions[0].causeIds[0]','$.questions[0].evidenceRefs[0].sourceId','$.questions[0].prompt','$.questions[0].recommendationRationale'])
        self.assertEqual(self.paths(lambda c:c['questions'][0]['options'][1].update(id='A')),['$.questions[0].options'])
        self.assertEqual(self.paths(lambda c:c['questions'].append(c['questions'][0])),['$.questions[1].questionId'])
        self.assertEqual(self.paths(lambda c:c['questions'][0].update(mode='discussion_only')),['$.questions[0].recommendedOptionId'])
        self.assertEqual(self.paths(lambda c:c['questions'][0].update(recommendedOptionId=None)),['$.questions[0].recommendedOptionId'])
        self.assertEqual(self.paths(lambda c:c.pop('contentType')),['$.contentType'])
        c=copy.deepcopy(self.c);c['questions'][0]['prompt']=''
        with self.assertRaises(ContentError) as e: validate(c)
        self.assertEqual(str(e.exception),'수정할 위치 $.questions[0].prompt: 내용이 비어 있습니다.')
        c['learningTags']=[{}]*30
        with self.assertRaises(ContentError) as e: validate(c)
        self.assertEqual((len(e.exception.problems),len(str(e.exception).splitlines())),(LIMIT,LIMIT+1))
        for junk in [None,[],'x',1,{},{'questions':{}},{k:0 for k in self.c},{k:[0,None,[],{}] for k in self.c}]: self.assertTrue(problems(junk))
        for key in ('questions','causes','facts','sources','learningTags','cultureAnalysis'): # wrong types inside never crash the checker
            for value in (0,None,[],{}): self.assertTrue(self.paths(lambda c:c.update({key:[{k:value for k in ('questionId','options','mode','causeIds','causeId','factId','sourceId','evidenceRefs','code','attributeCode','recommendedOptionId','recommendationRationale')}]})))
    def test_public_event_rules(self):
        self.assertEqual(problems(self.event()),[])
        def paths(change): c=self.event();change(c);return [p for p,_ in problems(c)]
        for change,path in [(lambda c:c.update(applicationQuestions=['1']),'$.applicationQuestions'),(lambda c:c.update(teamScenarios=[]),'$.teamScenarios'),(lambda c:c['practiceTasks'].update(team=[]),'$.practiceTasks.team'),
            (lambda c:c['analysisReport'].pop('version'),'$.analysisReport.version'),(lambda c:c['analysisReport'].pop('fileId'),'$.analysisReport'),(lambda c:c['sources'][0].update(accessedAt='어제'),'$.sources[0].accessedAt'),
            (lambda c:c['event'].update(occurredAt='2026-02-30'),'$.event.occurredAt'),(lambda c:c['causes'][0].update(type='direct'),'$.cultureAnalysis[0].causeId'),(lambda c:c['causes'][0].update(evidenceRefs=[]),'$.causes[0].evidenceRefs'),
            (lambda c:c['cultureAnalysis'][0].update(assessmentStatus='candidate'),'$.cultureAnalysis[0].evidenceRefs'),(lambda c:c['questions'][0].update(evidenceRefs=[]),'$.questions[0].evidenceRefs')]: self.assertEqual(paths(change),[path])
        for value,ok in [('2026',1),('2026-01',1),('2026-01-31T09:00+09:00',1),('2026-13',0),('2026-01-31T09:00',0),('20260131',0)]: self.assertEqual(iso(value),bool(ok),value)
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d);transition(p,self.event(),'submit','author','test')
            with self.assertRaisesRegex(ValueError,'publication not enabled'): transition(p,self.event(),'approve','reviewer','test')
    def test_duplicate_candidates(self):
        demos=[read(p) for p in sorted((ROOT/'samples').glob('*.json'))]
        for c in demos: self.assertEqual(duplicates(c,demos),[])
        c=copy.deepcopy(self.c);c['caseId']='NEW-1';c['event']['title']='판단 근거가 엇갈리는 업무  브리핑!'
        self.assertEqual([(d['caseId'],d['reasons']) for d in duplicates(c,demos)],[('DEMO-0001',['제목 같음','상황 설명 같음'])])
        c['event']['title']='판단 근거가 엇갈리는 아침 업무 브리핑';c['questions'][0]['scenario']='전혀 다른 이야기'
        self.assertRegex(duplicates(c,demos)[0]['reasons'][0],'제목 비슷함')
        a=self.event();b=self.event();b['caseId']='SC-2';b['event']['title']='다름';b['questions'][0]['scenario']='다름';b['sources'][0].update(title='다름',officialUrl='https://www.example.invalid/a/#p2')
        self.assertEqual(duplicates(a,[b])[0]['reasons'],['출처 주소 같음'])
        self.assertEqual((similarity('가나다','나다라'),similarity('','')),(similarity('나다라','가나다'),0))
    def test_builtin_demos(self):
        import case_markdown
        demos=[read(p) for p in sorted((ROOT/'samples').glob('*.json'))]
        self.assertEqual(len(demos),12)
        for c in demos:
            validate(c);self.assertEqual((c['contentType'],c['status'],c['sources']),('fictional_demo','draft',[]))
        # Answers must not follow one letter, and a discussion-only case is included.
        self.assertEqual({q['recommendedOptionId'] for c in demos for q in c['questions']},{'A','B','C',None})
        for name,text in case_markdown.documents().items():
            self.assertEqual((case_markdown.ROOT/name).read_text(encoding='utf-8'),text,name)
    def test_public_event_drafts(self):
        drafts=[read(p) for p in sorted((ROOT/'drafts').glob('*.json'))]
        self.assertEqual(len(drafts),42);self.assertEqual(len({c['caseId'] for c in drafts}),42)
        letters=[];codes=set()
        for c in drafts:
            validate(c);self.assertEqual((c['contentType'],c['status']),('public_event','draft'),c['caseId'])
            self.assertTrue(all(s['officialUrl'].startswith('https://opis.kins.re.kr/') for s in c['sources']),c['caseId'])
            self.assertTrue(all(x['evidenceRefs'] for x in c['facts']+c['causes']+c['questions']),c['caseId'])
            for q in c['questions']:
                self.assertRegex(q['scenario'],r'^\[실제 사건\] .+ \[가상 장면\] .+',c['caseId']);letters.append(q['recommendedOptionId']);codes|=set(q['attributeCodes'])
        codes|={x for p in (ROOT/'samples').glob('*.json') for q in read(p)['questions'] for x in q['attributeCodes']}
        self.assertEqual(codes,set(read(ROOT/'attributes.json'))) # with the demos, every attribute has a question
        for x in 'ABC': self.assertGreater(letters.count(x),len(letters)*.18) # no letter gives the answer away
    def test_owner_approval(self):
        record=read(ROOT/'owner-approvals.json')
        self.assertEqual((record['basis'],record['expertReview'],len(record['cases'])),('owner_approval',False,42))
        self.assertEqual(set(record['weakSource']),{'SC-1994-0001','SC-1997-0001','SC-1999-0001'})
        self.assertEqual({c['status'] for c in owner_approved()},{'owner_approved'})
        with tempfile.TemporaryDirectory() as d: # a case edited after the decision is refused
            root=pathlib.Path(d);(root/'drafts').mkdir();name='SC-1994-0001_v1'
            c=read(ROOT/'drafts'/f'{name}.json');record['cases']={name:record['cases'][name]}
            def write(path,value): path.write_text(json.dumps(value,ensure_ascii=False),encoding='utf-8')
            write(root/'owner-approvals.json',record);write(root/'drafts'/f'{name}.json',c);self.assertEqual(len(owner_approved(root)),1)
            c['event']['title']='바뀐 제목';write(root/'drafts'/f'{name}.json',c)
            with self.assertRaisesRegex(ValueError,'changed after'): owner_approved(root)
            record['expertReview']=True;write(root/'owner-approvals.json',record)
            with self.assertRaisesRegex(ValueError,'expert review'): owner_approved(root)
if __name__=='__main__': unittest.main()
