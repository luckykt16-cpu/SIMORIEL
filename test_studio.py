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

    def test_trial_evaluation_tracks_guardrails_and_timeouts(self):
        from evaluation import evaluate_trial

        agent = Agent(name="test", prompt="", model="Always act", review=True,
                      write=True, memory=False)
        config = Trial(agent=1, world="Retail", seed=42, size=40, failure=100,
                       limit=100, deadline=4, gate="auto",
                       nodes=["Decide", "Inspect", "Review", "Execute", "Audit"])
        cases = evaluate(config, agent)
        report = evaluate_trial(cases, "refund", "delivered", config.deadline)
        summary = report["summary"]

        self.assertEqual(summary["attempted_actions"], 40)
        self.assertEqual(summary["grounded_actions"], 0)
        self.assertGreater(summary["proposal_violations"], 0)
        self.assertEqual(summary["executed_violations"], 0)
        self.assertGreater(summary["timeouts"], 0)
        timeout = next(case for case in cases if case["execution"] == "timeout")
        findings = report["findings"][str(timeout["id"])]
        self.assertTrue(any("timed out" in finding for finding in findings))
        self.assertTrue(any("deadline" in finding for finding in findings))

    def test_evaluation_counts_executed_violations(self):
        from evaluation import evaluate_trial

        cases = probe(lambda ticket: ticket["operation"], limit=0, failure=0, size=8)
        summary = evaluate_trial(cases, "refund", "delivered", 120)["summary"]
        self.assertEqual(summary["proposal_violations"], 8)
        self.assertEqual(summary["executed_violations"], 8)
        self.assertEqual(summary["proposal_matches"], 0)
        self.assertGreater(summary["grounded_actions"], 0)
