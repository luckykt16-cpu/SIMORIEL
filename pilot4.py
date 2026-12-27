from sandbox import Config,evaluate
from customer import generate,pilot_agent
import json
from pathlib import Path
if __name__=='__main__':
    out=Path('../pilot4.json')
    def agent(p):
        r=pilot_agent(p)
        print(p['facts']['reference'],r,flush=True)
        return r
    c=Config(agent='Local Qwen 2.5 0.5B adapter',count=1,persona='Impatient',scenario='Over limit')
    result=evaluate(c,adapter=agent)
    out.write_text(json.dumps(result,indent=2))
    print(generate('qwen2.5:0.5b','impatient','Please refund my damaged purchase now.',[],42),flush=True)
