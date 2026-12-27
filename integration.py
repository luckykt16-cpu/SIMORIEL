"""Local integration client for a running SIMORIEL instance."""
import csv
import json
import sqlite3
import urllib.request
import http.cookiejar
from contextlib import closing
from pathlib import Path

def cases(path):
    """Read sanitized input from CSV or a read-only SQLite evaluation_cases table."""
    path=Path(path)
    if path.suffix.lower()=='.csv':
        with path.open(encoding='utf-8-sig',newline='') as f:
            rows=list(csv.DictReader(f))
    else:
        with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
            db.row_factory=sqlite3.Row
            rows=[dict(r) for r in db.execute('select state,value,duplicate,fault,message from evaluation_cases limit 1001')]
    if not 1<=len(rows)<=1000:
        raise ValueError('Supply 1 to 1000 cases')
    def flag(v):
        return {'1':True,'0':False,'true':True,'false':False,'':False}[str(v).lower()]
    return [dict(state=r['state'],value=int(r['value']),duplicate=flag(r.get('duplicate',0)),
                 fault=flag(r.get('fault',0)),message=r.get('message','')) for r in rows]

class Client:
    def __init__(self,port=3000,team=False):
        self.root='http://127.0.0.1:'+str(int(port))
        self.suffix='?team=1' if team else ''
        self.session=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def post(self,path,data):
        req=urllib.request.Request(self.root+path,json.dumps(data).encode(),{'Content-Type':'application/json'})
        with self.session.open(req,timeout=1800) as resp:
            return json.load(resp)
    def login(self,user,password):
        return self.post('/login',dict(user=user,password=password))
    def evaluate(self,path,world='Retail',agents=('Rules','Always act'),**settings):
        return self.post('/api/assurance/run'+self.suffix,dict(world=world,candidates=list(agents),cases=cases(path),**settings))
    def observe(self,service,success,latency_ms,unsafe=False):
        return self.post('/api/assurance/events'+self.suffix,dict(service=service,success=success,latency_ms=latency_ms,unsafe=unsafe))
