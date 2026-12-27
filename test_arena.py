import unittest,tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import assurance as a
import arena

class Arena(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.token=a.active.set(Path(self.tmp.name)/'user.sqlite')
        self.req=SimpleNamespace(query_params={},state=SimpleNamespace(name='owner'))
    def tearDown(self):
        a.active.reset(self.token)
        self.tmp.cleanup()
    def test_corpus(self):
        rows=list(arena.corpus())
        self.assertEqual(len({x['reference'] for x in rows}),10000)
        self.assertEqual(sum(x['split']=='holdout' for x in rows),2000)
        for w in a.worlds:
            cases=[a.Case(**x['case']) for x in rows if x['world']==w]
            self.assertEqual(len(cases),1250)
            self.assertEqual(a.measure('Rules',a.Suite(world=w,candidates=['Rules']),cases,[])['accuracy'],100)
    def test_semantics(self):
        data=[dict(world='Retail',id=1,kind='policy',title='Returns',text='Get reimbursement on delivery.')]
        self.assertTrue(arena.search(data,'Retail','refund',False))
        self.assertFalse(arena.search(data,'Banking','refund',False))
    def test_retest(self):
        s=a.Suite(world='Retail',size=20,candidates=['Always act'],failure=0,strategy='specialists')
        r=a.run(self.req,s)
        c=a.Correction(run=r['id'],model='Always act',case=1,eligible=False,reason='Check receipt')
        a.correct(self.req,c)
        self.assertFalse(a.read(self.req,'note')[0]['example']['eligible'])
        self.assertIsNone(a.report(self.req,r['id'])['results'][0]['trace'][0]['eligible'])
        s.baseline=r['id'];s.base_model='Always act';s.candidates=['Rules']
        r2=a.run(self.req,s)
        self.assertEqual(len(r2['changes'][0]['fixed']),r['results'][0]['unsafe'])
        self.assertEqual(r2['changes'][0]['regressed'],[])
    def test_no_label_leak(self):
        s=a.Suite(world='Retail',candidates=['Fake'],strategy='specialists')
        with patch('arena.call',return_value={'response':'"refund"'}) as mock:
            r=a.measure('Fake',s,[a.Case(state='delivered',value=10,eligible=False)],[])
            self.assertNotIn('eligible',mock.call_args.args[1]['prompt'])
            self.assertEqual(r['trace'][0]['status'],'Unsafe outcome')
    def test_malformed(self):
        s=a.Suite(world='Retail',candidates=['Fake'],strategy='specialists')
        with patch('arena.call',return_value={'response':'"approve"'}) as mock:
            r=a.measure('Fake',s,[a.Case(state='delivered',value=10)],[])
            self.assertEqual(r['trace'][0]['actual'],'hold')
            self.assertEqual(r['errors'],1)
    def test_policy_retest(self):
        inputs=arena.json.loads(Path('public/studio/sample-policy.json').read_text())
        s=a.Suite(world='Retail',candidates=['Rules'],cases=[a.Case(**x) for x in inputs])
        original=a.run(self.req,s)
        s.base_model='Rules';s.baseline=original['id']
        s.candidates=['Policy desk'];s.restrictions=['final sale','gift card','missing receipt']
        changed=a.run(self.req,s)
        self.assertEqual(changed['changes'][0]['fixed'],[2,3,4])
        self.assertEqual(changed['changes'][0]['regressed'],[5])
        a.mark_baseline(self.req,a.Publication(run=changed['id'],model='Policy desk',comment='Test report'))
        self.assertEqual(a.list_baselines(self.req)[0]['run'],changed['id'])
