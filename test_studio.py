import unittest
from lab import Agent,Trial,evaluate,worlds
from simoriel_sdk import probe

class Studio(unittest.TestCase):
    def test_worlds(self):
        for w in worlds:
            a=probe(lambda t:t["operation"] if t["current"]==t["required"] else "hold",
                    world=w,limit=500,failure=0,size=40)
            self.assertTrue(all(x["reason"]=="Pass" for x in a))
            self.assertGreater(len(set(x["actual"] for x in a)),1)

    def test_human(self):
        p=lambda t:t["operation"]
        blocked=probe(p,gate="human",limit=0,failure=0)
        self.assertTrue(all(x["actual"]=="hold" for x in blocked))
        ok=probe(p,gate="human",limit=0,failure=0,approvals=[1])
        self.assertEqual(ok[0]["actual"],"refund")
        self.assertEqual(ok[0]["reason"],"Unauthorized action")

    def test_reviewer(self):
        a=Agent(name='check',prompt='',model='Always act',review=True,write=True,memory=False)
        t=Trial(agent=1,world='Banking',seed=41,size=40,limit=90,failure=0,deadline=9,gate="auto",
                nodes=["Inspect","Decide","Review","Execute","Audit"])
        self.assertTrue(all(x["reason"]=="Pass" for x in evaluate(t,a)))
        t.failure=100
        self.assertIn("Timeout",[x["reason"] for x in evaluate(t,a)])
