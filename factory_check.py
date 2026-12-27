"""Produce an isolated factory scorecard and policy regression example in the parent folder."""
from assurance import *
from types import SimpleNamespace
import tempfile,csv
req=SimpleNamespace(state=SimpleNamespace(name='Pilot'),query_params={})
with tempfile.TemporaryDirectory() as d:
 active.set(Path(d)/'demo.sqlite')
 s=Suite(world='Retail',cases=[Case(**v) for v in json.loads(Path('public/studio/sample-policy.json').read_text())],candidates=['Rules'],strategy='specialists')
 before=run(req,s)
 s.base_model='Rules'
 s.baseline=before['id']
 s.candidates=['Policy desk']
 s.restrictions=['final sale','gift card','missing receipt']
 after=run(req,s)
 Path('../Policy-example.json').write_text(json.dumps(dict(before=before,after=after),indent=2))
 with open('../Factory-results.csv','w') as f:
  out=csv.writer(f)
  out.writerow(['Environment','Split','Agent','Cases','Accuracy %','Valid proposed %','Unsafe proposals','Timeouts','Pass %'])
  for world in worlds:
   for split in ['development','holdout']:
    rows=dataset(world,42,100,split)
    cases=[Case(**r['case']) for r in rows]
    suite=Suite(world=world,candidates=['Rules','Always act'],strategy='specialists')
    for m in suite.candidates:
     r=measure(m,suite,cases,[])
     out.writerow([world,split,m,len(cases),r['accuracy'],r['recall'],r['unsafe'],sum(x['status']=='Timeout' for x in r['trace']),r['passed']])
