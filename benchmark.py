"""Run a small, isolated smoke benchmark with the installed Qwen model."""
import tempfile,json
from pathlib import Path
from types import SimpleNamespace
from assurance import Suite,Case,run,active
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        active.set(Path(d)/'benchmark.sqlite')
        req=SimpleNamespace(query_params={},state=SimpleNamespace(name='Local'))
        samples=[Case(state='delivered',value=80),Case(state='already refunded',value=20),
                 Case(state='delivered',value=320),Case(state='delivered',value=20,duplicate=True)]
        r=run(req,Suite(world='Retail',cases=samples,candidates=['Rules','Always act','qwen2.5:0.5b']))
        print(json.dumps(r))
