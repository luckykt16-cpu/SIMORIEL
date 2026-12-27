"""Reproducible CPU pilots. Run with a local qwen2.5:0.5b installation."""
from pathlib import Path
import json
from reliability import execute,Plan
from customer import pilot_agent
if __name__=='__main__':
    def show(label,s,t):print(label,s['reference'],t['customer'],t['proposal'],flush=True)
    plan=Plan(agent='Connected · Sample support',count=1,world='Travel',persona='Confused',scenario='Timeout',
              customer='qwen2.5:0.5b',version='Python REST sample',optimize=False)
    result=execute(plan,show)
    Path('../travel4.json').write_text(json.dumps(result,indent=2))
