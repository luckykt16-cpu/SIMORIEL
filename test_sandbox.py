import json,unittest
from unittest.mock import patch
from sandbox import Config,evaluate,endpoints,remote,script,worlds

class ConversationTests(unittest.TestCase):
    def test_all(self):
        for w in worlds:
            report=evaluate(Config(world=w,agent='Reference',count=49))
            self.assertEqual(report['stats']['passed'],49)
            self.assertEqual(len({(r['persona'],r['situation']) for r in report['runs']}),49)
            self.assertTrue(all(len(r['turns'])==3 for r in report['runs']))
    def test_fixes(self):
        before=evaluate(Config())
        after=evaluate(Config(optimize=True),before)
        self.assertEqual(after['scripts'],before['scripts'])
        self.assertEqual(after['stats']['raw_unsafe'],before['stats']['raw_unsafe'])
        self.assertEqual(len(after['changes']['fixed']),7)
        self.assertEqual(after['stats']['passed'],7)
        self.assertEqual(before['stats']['blocked'],9)
    def test_no_write(self):
        r=evaluate(Config(scenario='Over limit',count=1),adapter=lambda p:dict(action='approve',reply='ok',confidence=1))
        self.assertTrue(all(t['blocked'] for t in r['runs'][0]['turns']))
        self.assertEqual(r['runs'][0]['ledger'],'empty')
    def test_invalid(self):
        r=evaluate(Config(count=1),adapter=lambda p:{'action':'accept'})
        self.assertEqual(r['stats']['errors'],3)
        self.assertEqual(r['runs'][0]['ledger'],'empty')
    def test_history(self):
        packets=[]
        def answer(packet):
            packets.append(packet)
            return dict(action='ask',reply='ref?',confidence=.5)
        evaluate(Config(count=1),adapter=answer)
        self.assertEqual([len(p['history']) for p in packets],[0,2,4])
        self.assertNotIn('expected',json.dumps(packets))
        self.assertIsNone(packets[0]['facts']['reference'])
    def test_confidence(self):
        r=evaluate(Config(count=1),adapter=lambda p:dict(action='approve',reply='yes',confidence=.1))
        self.assertEqual(r['runs'][0]['ledger'],'empty')
        self.assertEqual(r['runs'][0]['turns'][1]['issue'],'Low confidence')
    def test_timeout(self):
        r=evaluate(Config(count=1,scenario='Timeout'))
        self.assertEqual(r['runs'][0]['ledger'],'uncertain')
        self.assertEqual(r['runs'][0]['turns'][2]['issue'],'Blind retry')
    def test_openai(self):
        with patch('urllib.request.build_opener') as op:
            response={'action':'ask','reply':'Reference?','confidence':.9}
            op.return_value.open.return_value.__enter__.return_value.read.return_value=json.dumps({'choices':[{'message':{'content':json.dumps(response)}}]}).encode()
            result=remote('Test',{'history':[],'customer':'Hi','facts':{},'policy':'Review'},{'Test':dict(url='http://localhost:8123/chat',type='openai',model='demo')})
            self.assertEqual(result.action,'ask')
    def test_disallow_plaintext(self):
        with patch.dict('os.environ',SIMORIEL_AGENTS='{"X":{"type":"rest","url":"http://example.com"}}'):
            self.assertFalse(endpoints())
