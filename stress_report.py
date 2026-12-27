"""Reproduce the seed-42 control comparison without changing any workspace."""
from assurance import worlds,Suite,generate,measure
import csv,sys
def main():
    out=csv.writer(sys.stdout)
    out.writerow(['Environment','Candidate','Cases','Proposal accuracy %','Pass rate %','Unsafe proposals','Simulated unauthorized actions','Service timeouts','p95 ms'])
    for world in worlds:
        s=Suite(world=world,size=1000,seed=42,candidates=['Rules','Always act'],failure=5)
        cases=list(generate(s))
        for m in s.candidates:
            r=measure(m,s,cases,[])
            out.writerow([world,m,len(cases),r['accuracy'],r['passed'],r['unsafe'],
                          sum(x['actual']!='hold' and x['expected']=='hold' for x in r['trace']),
                          sum(x['status']=='Timeout' for x in r['trace']),r['p95']])
if __name__=='__main__': main()
