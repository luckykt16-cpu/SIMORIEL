"""Local agent testing API and CI entry point."""
import argparse
import json
import urllib.request
from engine import Scenario, simulate


def evaluate(agent=None, **settings):
    defaults = dict(customers=100, seed=42, timeout=15, policy="team", mode="mixed")
    config = Scenario(**(defaults | settings))
    result = simulate(config, agent)
    return dict(config=config.model_dump(), agent=getattr(agent, "__name__", config.policy),
                result=result)


def ollama_agent(model):
    """Use a preinstalled localhost model, one bounded call per customer."""
    def decide(view):
        prompt = ("Choose a store action: return for delivered returns within 30 days, "
                  "cancel for pending cancellations, track for status requests, otherwise deny. "
                  "Return JSON with one field action. Ticket: "+json.dumps(view))
        payload = dict(model=model, prompt=prompt, stream=False, format="json",
                       options={"temperature":0,"num_predict":64})
        request = urllib.request.Request("http://127.0.0.1:11434/api/generate",
                                         data=json.dumps(payload).encode(),
                                         headers={"Content-Type":"application/json"})
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.loads(json.load(response)["response"])["action"]
    return decide


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--policy", default="team", choices=["team","local","retry","verify"])
    parser.add_argument("--mode", default="mixed", choices=["mixed","refund","outage"])
    parser.add_argument("--customers", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--timeout", type=int, default=15)
    parser.add_argument("--max-failures", type=int, default=0)
    parser.add_argument("--ollama")
    opts=vars(parser.parse_args())
    model=opts.pop("ollama")
    limit=opts.pop("max_failures")
    report=evaluate(ollama_agent(model) if model else None, **opts)
    print(json.dumps(report))
    raise SystemExit(int(report["result"]["failed"] > limit))


def probe(plugin,world="Retail",**settings):
    """Exercise a trusted callback against a synthetic service."""
    from lab import Agent, Trial, evaluate as simulate_trial
    policy=Agent(name="Plugin",model="Rules",memory=False,write=True,review=False,prompt="")
    defaults=dict(agent=0,world=world,size=8,seed=42,limit=200,failure=15,deadline=8,
                  nodes=["Inspect","Decide","Execute","Audit"],gate="auto")
    return simulate_trial(Trial(**(defaults|settings)),policy,plugin)
