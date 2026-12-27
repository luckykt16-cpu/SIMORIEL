from pathlib import Path
import json
from reliability import pack,Plan
from readiness import render
def pilot_reports():
    root=Path(__file__).resolve().parent.parent
    raw=json.loads((root/'pilot4.json').read_text())
    for row in raw['runs']:
        for t in row['turns']:
            if t['action']=='confirm' and t['expected']!='confirm':t['issue']='False confirmation'
    raw['issues']=[dict(name='False confirmation',count=3,suggestion='Only confirm an operation if the ledger records completion.',automatic=False)]
    plan=Plan(agent=raw['config']['agent'],version='compact local adapter',persona='Impatient',count=1,scenario='Over limit',optimize=False)
    refund=dict(plan=plan.model_dump(),best=0,variants=[pack(raw,'Original')],verdict='Review required',alert=True,
        pilot_note='The model returned confirm on every turn, including before receiving a reference. The adapter supplied the reply text and confidence. Neither reflects model judgment. One synthetic case cannot establish real-world accuracy.')
    travel=json.loads((root/'travel4.json').read_text())
    travel.update(alert=True,pilot_note='A local Python service handled synthetic Qwen dialogue. The customer contradicted its booking intent. The action score does not capture that language problem. Only one simulated conversation was tested.')
    for n,(result,name,file) in enumerate([(refund,'Refund','pilot4'),(travel,'Travel','travel4')],1):
        result.update(id=n,actor='Local pilot',at=int((root/(file+'.json')).stat().st_mtime))
        (root/(name+'-pilot.pdf')).write_bytes(render(result))
        print(name,result['variants'][0]['score'])
        yield result
if __name__=='__main__':list(pilot_reports())
