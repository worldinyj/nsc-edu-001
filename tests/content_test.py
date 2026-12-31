import copy, pathlib, sys, tempfile, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from content import ROOT, read, validate, transition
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
if __name__=='__main__': unittest.main()
