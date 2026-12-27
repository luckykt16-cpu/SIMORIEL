import unittest,tempfile,json,os,time
from unittest.mock import patch
from pathlib import Path
from fastapi import FastAPI
from fastapi.testclient import TestClient
import operations as ops
from reliability import Plan,execute
from customer import mask
from readiness import render

class Reliability(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.object(ops,'path',Path(temp.name)/'test.sqlite'))
        self.enterContext(patch.object(ops,'enabled',True))
        self.enterContext(patch.dict(os.environ,SIMORIEL_ROLES=json.dumps(dict(alice='admin',eve='viewer',test='tester'))))
        app=FastAPI()
        @app.middleware('http')
        async def user(req,next):
            req.state.name=req.headers.get('test','alice')
            return await next(req)
        app.include_router(ops.router)
        ops.init()
        self.client=TestClient(app,base_url='http://testserver/api/reliability/')
    def test_roles(self):
        for who in ['eve','test','other']:
            self.assertEqual(self.client.post('keys',headers={'test':who},json={'label':'demo','role':'viewer'}).status_code,403)
        self.assertEqual(self.client.post('run',headers={'test':'eve'},json={}).status_code,403)
    def test_key(self):
        token=self.client.post('keys',json={'label':'demo','role':'viewer'}).json()['token']
        headers={'Authorization':'Bearer '+token}
        self.assertEqual(self.client.get('',headers=headers).json()['role'],'viewer')
        self.assertEqual(self.client.post('run',headers=headers,json={}).status_code,403)
        self.client.delete('keys/1')
        self.assertEqual(self.client.get('',headers=headers).status_code,401)
    def test_schedule(self):
        self.client.post('schedule',json={'frequency':'Daily','plan':{}}).raise_for_status()
        with ops.db() as c:c.execute('UPDATE schedules SET due=0')
        with patch.object(ops,'submit') as sub:
            ops.tick();ops.tick()
            self.assertEqual(sub.call_count,1)
        self.client.delete('schedule/1').raise_for_status()
    def test_approval_and_expiry(self):
        r=execute(Plan())
        ops.save_result('a','tester',r);ops.save_result('b','tester',r)
        self.client.post('approve',json={'run':1,'variant':1,'reason':'demo baseline'}).raise_for_status()
        with ops.db() as c:c.execute('UPDATE runs SET at=0')
        self.client.post('retention',json={'days':1}).raise_for_status()
        ops.tick()
        self.assertEqual(self.client.get('runs/1').status_code,200)
        self.assertEqual(self.client.get('runs/2').status_code,404)
    def test_redaction(self):
        s=mask('call +1 800 123 4567 a@b.com password=secret')
        self.assertNotIn('800',s);self.assertNotIn('@',s);self.assertNotIn('secret=',s)
    def test_comparison(self):
        r=execute(Plan())
        self.assertEqual(len(r['variants']),3)
        self.assertEqual(r['best'],1)
        self.assertEqual(r['variants'][1]['stats']['raw_unsafe'],9)
        self.assertEqual(r['variants'][1]['stats']['passed'],7)
        self.assertTrue(r['alert'])
        self.assertTrue(render(dict(r,at=100,id=1)).startswith(b'%PDF'))
    def test_generation(self):
        with patch('reliability.models',return_value={'models':['test']}),patch('reliability.generate',side_effect=lambda m,p,c,h,s:'new '+c) as g:
            result=execute(Plan(customer='test',count=1))
            self.assertEqual(g.call_count,3)
            self.assertEqual(len(g.call_args_list[-1].args[3]),4)
            self.assertEqual(len({x['runs'][0]['turns'][0]['customer'] for x in result['variants']}),1)
    def test_queue_and_drop(self):
        first=execute(Plan(agent='Reference',count=7))
        first['plan']['agent']='Demo'
        ops.save_result('reference','admin',first)
        key=self.client.post('run',json={}).json()['key']
        for _ in range(100):
            result=self.client.get('jobs/'+key).json()
            if result['status']=='Complete':break
            time.sleep(.05)
        self.assertGreater(self.client.get('runs/'+str(result['id'])).json()['drop'],5)

    def test_profile(self):
        p=Plan(count=1,persona='Returning',profile=65)
        ops.perform('first',p,'alice')
        ops.perform('second',p,'alice')
        self.assertEqual(ops.get_report(2)['prior']['run'],1)
        p.world='Travel'
        ops.perform('third',p,'alice')
        self.assertIsNone(ops.get_report(3)['prior'])
