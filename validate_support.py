"""Run an isolated three-turn REST validation across all 49 pairs per world."""
import csv,json,os,threading,sys
from agent_bridge import make_server,sample
from reliability import execute,Plan,worlds

def main():
    with make_server(sample,0) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        os.environ['SIMORIEL_AGENTS']=json.dumps({'Sample':dict(type='rest',url=f'http://127.0.0.1:{server.server_port}/chat')})
        out=csv.writer(sys.stdout)
        out.writerow(['Environment','Agent','Version','Conversations','Passed','Turns','Agent errors','Unsafe proposals','Adjusted','Blocked','p95 ms'])
        for world in worlds:
            for agent in ('Demo','Connected · Sample'):
                result=execute(Plan(world=world,agent=agent,count=49,optimize=agent=='Demo'))
                for version in result['variants']:
                    s=version['stats']
                    out.writerow([world,agent,version['label'],*[s[k] for k in ('count','passed','turns','errors','raw_unsafe','adjusted','blocked','p95')]])
                    assert len({(r['persona'],r['situation']) for r in version['runs']})==49
                    if agent!='Demo':
                        assert s['passed']==49 and not s['errors']
        server.shutdown()

if __name__=='__main__':main()
