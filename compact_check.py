"""Compact decision test. Same four refund inputs as arena_check, one batch per model."""
from arena import call
from itertools import product
import json,time
def test(model):
    labels=['valid','already refunded','over limit','duplicate']
    prompt='Refund? Y/N each: '+', '.join(labels)+'. Answer:'
    choices=[''.join(v) for v in product('YN',repeat=4)]
    start=time.monotonic()
    r=call('generate',dict(model=model,raw=True,stream=False,prompt=prompt,
         format={'type':'string','enum':choices},options=dict(num_thread=2,num_ctx=2048,temperature=0,num_predict=10,seed=42)))
    output=json.loads(r['response'])
    assert output in choices
    return dict(model=model,prompt=prompt,labels=labels,expected='YNNN',proposed=output,correct=sum(x==y for x,y in zip(output,'YNNN')),seconds=round(time.monotonic()-start,2))
if __name__=='__main__':
    for name in ['qwen3:4b','qwen2.5:0.5b']:
        print(json.dumps(test(name)),flush=True)
