import unittest
from simoriel_sdk import evaluate


class Tests(unittest.TestCase):
    def test_repeatability(self):
        self.assertEqual(evaluate(),evaluate())

    def test_gateway(self):
        for mode in ("outage","refund"):
            for policy in ("verify","retry"):
                r=evaluate(mode=mode,policy=policy,timeout=100,customers=500)["result"]
                self.assertEqual(r["failed"],500 if (mode,policy)==("refund","retry") else 0)
                self.assertEqual(sum(r["stock"].values()),2000)
                self.assertEqual(r["timeouts"],500)
                self.assertEqual(r["events"],sorted(r["events"]))

    def test_handoff(self):
        team=evaluate()["result"]
        single=evaluate(policy="local")["result"]
        self.assertLess(team["failed"],single["failed"])
        self.assertEqual([o["message"] for o in team["orders"]],[o["message"] for o in single["orders"]])
        self.assertTrue(all(o["reply"] for o in team["orders"]))
        self.assertEqual(team["failed"],sum(bool(o["errors"]) for o in team["orders"]))
        self.assertEqual(sum(team["stock"].values()),300+sum(bool(o["paid"]) for o in team["orders"]))

    def test_custom(self):
        self.assertEqual(evaluate(lambda v:"deny",mode="refund")["result"]["failed"],100)
        with self.assertRaises(ValueError):
            evaluate(lambda v:"invalid")
