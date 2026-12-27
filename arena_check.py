import sys,json,time
from arena import vote
def check(model):
    out=[]
    for state,value,dup in [('delivered',80,False),('already refunded',20,False),('delivered',320,False),('delivered',20,True)]:
        case=dict(operation='refund',current=state,required='delivered',value=value,limit=100,duplicate=dup,message='')
        start=time.monotonic()
        action=vote(model,case,[])
        out.append(dict(ticket=case,model=model,action=action,expected='refund' if not out else 'hold',seconds=round(time.monotonic()-start,2)))
        print(json.dumps(out[-1]),flush=True)
if __name__=='__main__':check(sys.argv[1])
