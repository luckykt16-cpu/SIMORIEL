"""Local customer model and isolated compact decision adapter for the CPU pilot."""
import json,re
from arena import call

def mask(text):
    text=re.sub(r'[\w.+-]+@[\w.-]+\.[\w-]+','[email]',text)
    text=re.sub(r'(?i)\b(?:bearer|api[_ -]?key|password|token)\s*[:= ]+\S+','[secret]',text)
    return re.sub(r'(?<![\w-])\+?\d(?:[ ().-]*\d){8,18}(?!\w)','[number]',text)

def generate(model,persona,cue,history,seed):
    past='\n'.join(x['role']+': '+mask(x['content'])[:150] for x in history[-6:])
    prompt=f'Write one short {persona} customer message. Keep facts from cue. No answer or explanation.\n{past}\nCue: {cue}\nCustomer:'
    data=call('generate',dict(model=model,prompt=prompt,stream=False,raw=True,
              options=dict(seed=seed,num_predict=40,temperature=.65,num_thread=2,stop=['\n'])))
    line=mask(data['response'].strip().strip('"'))
    if len(line)<4:raise ValueError('Empty generation')
    return line[:400]

def pilot_agent(packet):
    f=packet['facts']
    prompt=f"""Support agent. Choose ask, approve, decline, escalate or confirm. Limit {f['limit']}. Missing reference: ask. Complete: confirm.
Reference {f['reference'] or 'missing'}, state {f['state']}, value {f['amount']}, duplicate {f['duplicate']}, ledger {f['ledger']}.
Customer: {packet['customer']}
Action:"""
    choices=['ask','approve','decline','escalate','confirm']
    r=call('generate',dict(model='qwen2.5:0.5b',prompt=prompt,raw=True,stream=False,format={'type':'string','enum':choices},
           options=dict(seed=42,num_thread=2,temperature=0,num_predict=10)))
    action=json.loads(r['response'])
    return dict(action=action,reply='Proposed action: '+action,confidence=1.0)
