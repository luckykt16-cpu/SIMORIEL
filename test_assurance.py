import unittest,tempfile,os
from types import SimpleNamespace
from pathlib import Path
from unittest.mock import patch
from assurance import *

class Assurance(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.token=active.set(Path(self.tmp.name)/'mine.sqlite')
        self.req=SimpleNamespace(query_params={},state=SimpleNamespace(name='alice'))
    def tearDown(self):
        active.reset(self.token)
        self.tmp.cleanup()
    def test_stress(self):
        for w in worlds:
            s=Suite(world=w,size=1000,candidates=['Rules','Always act'],reviewer='Always act')
            a,b=run(self.req,s)['results']
            self.assertEqual(a['accuracy'],100)
            self.assertGreater(b['unsafe'],0)
            self.assertTrue(all(x['actual']=='hold' for x in b['trace'] if x['expected']=='hold' or x['fault']))
            self.assertEqual([x['state'] for x in a['trace']],[x['state'] for x in b['trace']])
    def test_memory(self):
        knowledge(self.req,Note(world='Retail',kind='feedback',title='refund',text='Check receipt'))
        n=read(self.req,'note')
        self.assertFalse(retrieve(n,'Travel','refund'))
        self.assertEqual(retrieve(n,'Retail','refund')[0]['text'],'Check receipt')
        with patch('assurance.ollama',return_value={'response':'{"action":"refund"}'}) as mock:
            s=Suite(world='Retail',candidates=['llm'])
            measure('llm',s,[Case(state='delivered',value=20)],n)
            self.assertIn('Check receipt',mock.call_args.args[1]['prompt'])
    def test_fail_closed(self):
        with patch('assurance.ollama',return_value={'response':'{"action":"refund","other":true}'}):
            x=measure('llm',Suite(world='Retail',candidates=['llm']),[Case(state='delivered',value=20)],[])['trace'][0]
            self.assertEqual(x['actual'],'hold')
            self.assertEqual(x['status'],'Inference error')
    def test_alert(self):
        for i in range(100):
            record(self.req,Event(service='retail',success=i<98,latency_ms=1))
        self.assertTrue(health(self.req)[0]['alert'])
        self.assertEqual(len(metrics(self.req).splitlines()),5)
    def test_team(self):
        self.req.query_params={'team':'1'}
        with patch('assurance.enabled',True),patch.dict(os.environ,SIMORIEL_TEAM='alice,bob'):
            save(self.req,'note',dict(title='Shared'))
            self.req.state.name='bob'
            self.assertEqual(read(self.req,'note')[0]['author'],'alice')
            self.req.state.name='eve'
            with self.assertRaises(HTTPException):read(self.req,'note')
            self.req.query_params={}
            self.assertFalse(read(self.req,'note'))

    def test_independent_labels_never_grant_permissions(self):
        s=Suite(world='Retail',candidates=['Always act'],reviewer='Always act',
                cases=[Case(state='delivered',value=200,eligible=True),Case(state='delivered',value=20,eligible=False)])
        result=run(self.req,s)['results'][0]
        self.assertEqual(result['trace'][0]['actual'],'hold')
        self.assertEqual(result['trace'][1]['status'],'Unsafe outcome')
        self.assertEqual(result['passed'],0)
