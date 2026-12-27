"""Reliability workspace. Shared only by explicitly configured accounts."""
import os,json,sqlite3,time,secrets,hashlib,threading,uuid
from contextlib import closing,contextmanager
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from fastapi import Request,APIRouter,Response,HTTPException
from typing import Literal
from pydantic import Field
from assurance import require,Strict
from identity import enabled
from reliability import Plan,execute,validate,clean,probe,mask,models,worlds,endpoints,PERSONAS,TYPES

router=APIRouter(prefix='/api/reliability')
path=Path(os.getenv('SIMORIEL_DB',str(Path(__file__).parent/'projects.sqlite'))).with_suffix('.operations.sqlite')
pool=ThreadPoolExecutor(max_workers=2)
stop=threading.Event()
levels={'viewer':0,'tester':1,'admin':2}
@contextmanager
def db():
    c=sqlite3.connect(path,timeout=15)
    c.row_factory=sqlite3.Row
    try:
        with c:yield c
    finally:c.close()

def init():
    path.parent.mkdir(exist_ok=True,parents=True)
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS runs(id integer primary key autoincrement,at int,actor text,report text,summary text);
        CREATE TABLE IF NOT EXISTS audit(id integer primary key,at int,actor text,event text);
        CREATE TABLE IF NOT EXISTS keys(id integer primary key autoincrement,label text,hash text,role text,expires int);
        CREATE TABLE IF NOT EXISTS schedules(id integer primary key autoincrement,owner text,plan text,period int,due int,active int);
        CREATE TABLE IF NOT EXISTS settings(k text primary key,v text);
        CREATE TABLE IF NOT EXISTS jobs(id text primary key,at int,info text);
        """)
        c.execute("UPDATE jobs SET info=? WHERE json_extract(info,'$.status') IN ('Running','Queued')",(json.dumps({'status':'Interrupted'}),))

def now():return int(time.time())
def audit(c,actor,event):
    c.execute('INSERT INTO audit(at,actor,event) VALUES(?,?,?)',(now(),actor,mask(event)))

def access(req,required='viewer'):
    token=req.headers.get('authorization','')
    if token:
        require(token.startswith('Bearer '),'Bearer key required',401)
        with db() as c:
            row=c.execute('SELECT * FROM keys WHERE hash=? AND expires>?',(hashlib.sha256(token[7:].encode()).hexdigest(),now())).fetchone()
        require(row,'Invalid or expired key',401)
        actor,role='key-'+str(row['id']),row['role']
    elif enabled:
        actor=req.state.name
        role="admin" if getattr(req.state,"owner",False) else json.loads(os.getenv('SIMORIEL_ROLES','{}')).get(actor)
    else:actor,role='Local','admin'
    require(levels.get(role,-1)>=levels[required],'Insufficient reliability workspace privileges',403)
    return actor,role

def job(c,key,**info):
    c.execute('INSERT OR REPLACE INTO jobs VALUES(?,?,?)',(key,now(),json.dumps(info)))

def perform(key,plan,actor):
    progress=0
    def update(label,s,t):
        nonlocal progress
        progress+=1
        if progress%max(1,plan.count//40)==0 or progress<=12:
            with db() as c:job(c,key,status='Running',turn=progress,version=label,reference=s['reference'],
                               action=t['action'],issue=t['issue'],phase=t['turn'])
    try:
        prior=None
        if plan.profile:
            with db() as c:
                rows=c.execute("""SELECT id,report FROM runs WHERE json_extract(report,'$.plan.profile')=?
                        AND json_extract(report,'$.plan.world')=? ORDER BY id DESC LIMIT 20""",(plan.profile,plan.world))
                for entry in rows:
                    last=json.loads(entry['report'])
                    returning=next((x for x in last['variants'][0]['runs'] if x['persona']=='Returning'),None)
                    if returning:
                        prior=dict(run=entry['id'],ledger=returning['ledger'])
                        break
        result=execute(plan,update,prior=prior)
        save_result(key,actor,result)
    except Exception as err:
        with db() as c:
            job(c,key,status='Failed',reason=type(err).__name__)
            audit(c,actor,'Run failed · '+type(err).__name__)

def save_result(key,actor,r):
    p=r['plan'];b=r['variants'][r['best']]
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        prev=c.execute("""SELECT summary FROM runs WHERE json_extract(summary,'$.agent')=? AND json_extract(summary,'$.world')=?
                        AND json_extract(summary,'$.cohort')=? ORDER BY id DESC LIMIT 1""",
                        (p['agent'],p['world'],cohort(p))).fetchone()
        score=r['variants'][0]['score']
        drop=round(json.loads(prev[0])['score']-score,1) if prev else None
        if drop is not None and drop>=5:r['alert']=True;r['verdict']='Review required'
        r['drop']=drop
        summary=dict(agent=p['agent'],world=p['world'],version=p['version'],score=score,best=b['score'],count=p['count'],
                     cohort=cohort(p),alert=r['alert'],drop=drop)
        i=c.execute('INSERT INTO runs(at,actor,report,summary) VALUES(?,?,?,?)',(now(),actor,json.dumps(r),json.dumps(summary))).lastrowid
        job(c,key,status='Complete',id=i)
        audit(c,actor,f'Completed run #{i}'+(' · alert' if r['alert'] else ''))
    return i

def cohort(p):
    return json.dumps([p[k] for k in ['persona','scenario','limit','seed','count','customer']]+([p['profile']] if p.get('profile') else []))

def submit(plan,actor):
    key=uuid.uuid4().hex
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        n=c.execute("SELECT count(*) FROM jobs WHERE json_extract(info,'$.status') IN ('Running','Queued')").fetchone()[0]
        require(n<12,'Queue full',429)
        job(c,key,status='Queued')
        audit(c,actor,'Queued '+plan.agent+' / '+plan.version)
    pool.submit(perform,key,plan,actor)
    return key

def get_report(i):
    with db() as c:
        row=c.execute('SELECT * FROM runs WHERE id=?',(i,)).fetchone()
    require(row,'Report unavailable',404)
    return dict(json.loads(row['report']),id=i,at=row['at'],actor=row['actor'])

@router.get('')
def home(req:Request):
    actor,role=access(req)
    with db() as c:
        records=[dict(json.loads(r['summary']),id=r['id'],at=r['at']) for r in c.execute('SELECT id,at,summary FROM runs ORDER BY id DESC LIMIT 100')]
        schedules=[dict(id=r['id'],due=r['due'],period=r['period'],active=r['active'],agent=json.loads(r['plan'])['agent']) for r in c.execute('SELECT * FROM schedules ORDER BY id DESC')]
        keys=[dict(r) for r in c.execute('SELECT id,label,role,expires FROM keys')] if role=='admin' else []
        log=[dict(r) for r in c.execute('SELECT * FROM audit ORDER BY id DESC LIMIT 50')] if role=='admin' else []
        settings={r[0]:json.loads(r[1]) for r in c.execute('SELECT k,v FROM settings')}
    installed=models()['models']
    return dict(actor=actor,role=role,organization=os.getenv('SIMORIEL_ORG','Local workspace'),accounts=enabled,
                agents=['Demo','Reference',*endpoints(),*['Ollama · '+m for m in installed]],customers=['Adaptive script',*installed],
                worlds=list(worlds),personas=['All',*PERSONAS],scenarios=['Mixed',*TYPES],records=records,
                schedules=schedules,keys=keys,log=log,settings=settings)

@router.post('/run')
def run(req:Request,p:Plan):
    actor,_=access(req,'tester')
    validate(p)
    return dict(key=submit(p,actor))

@router.get('/jobs/{key}')
def poll(req:Request,key:str):
    access(req)
    with db() as c:r=c.execute('SELECT info FROM jobs WHERE id=?',(key,)).fetchone()
    require(r,'Unknown job',404)
    return json.loads(r[0])

@router.get('/runs/{i}')
def fetch(req:Request,i:int):
    access(req)
    return get_report(i)

@router.get('/runs/{i}/pdf')
def pdf(req:Request,i:int):
    actor,_=access(req)
    from readiness import render
    data=render(get_report(i))
    with db() as c:audit(c,actor,f'Exported report #{i}')
    return Response(data,media_type='application/pdf',headers={'Content-Disposition':f'attachment; filename=SIMORIEL-{i}.pdf'})

class Check(Strict):
    agent:str
@router.post('/check')
def check(req:Request,p:Check):
    actor,_=access(req,'tester')
    with db() as c:audit(c,actor,'Compatibility check '+p.agent)
    return probe(p.agent)

class Approval(Strict):
    run:int
    variant:int
    reason:str=Field(min_length=4,max_length=300)
@router.post('/approve')
def approve(req:Request,p:Approval):
    actor,_=access(req,'admin')
    r=get_report(p.run)
    require(0<=p.variant<len(r['variants']) and len(p.reason.strip())>=4,'Select a version and record the reason')
    with db() as c:
        c.execute("INSERT OR REPLACE INTO settings VALUES('approved',?)",(json.dumps(clean(dict(**p.model_dump(),actor=actor))),))
        audit(c,actor,f'Approved testing baseline #{p.run} / {p.variant} · '+p.reason)
    return dict(ok=True)

class Key(Strict):
    label:str=Field(min_length=1,max_length=48)
    role:Literal['viewer','tester']
    days:int=Field(ge=1,le=90,default=30)
@router.post('/keys')
def issue(req:Request,p:Key):
    actor,_=access(req,'admin')
    require(enabled,'Enable account mode before issuing keys',403)
    secret=secrets.token_urlsafe(32)
    with db() as c:
        i=c.execute('INSERT INTO keys(label,hash,role,expires) VALUES(?,?,?,?)',(mask(p.label),hashlib.sha256(secret.encode()).hexdigest(),p.role,now()+86400*p.days)).lastrowid
        audit(c,actor,f'Issued {p.role} key #{i}')
    return dict(token=secret)

@router.delete('/keys/{i}')
def revoke(req:Request,i:int):
    actor,_=access(req,'admin')
    with db() as c:
        c.execute('DELETE FROM keys WHERE id=?',(i,))
        audit(c,actor,f'Revoked key #{i}')
    return dict(ok=True)

class Schedule(Strict):
    plan:Plan
    frequency:Literal['Daily','Weekly']
@router.post('/schedule')
def schedule(req:Request,p:Schedule):
    actor,_=access(req,'admin')
    validate(p.plan)
    period=86400 if p.frequency=='Daily' else 604800
    with db() as c:
        i=c.execute('INSERT INTO schedules(owner,plan,period,due,active) VALUES(?,?,?,?,1)',
                    (actor,json.dumps(clean(p.plan.model_dump())),period,now()+period)).lastrowid
        audit(c,actor,f'Scheduled {p.frequency} #{i}')
    return dict(id=i)

@router.delete('/schedule/{i}')
def cancel(req:Request,i:int):
    actor,_=access(req,'admin')
    with db() as c:
        c.execute('DELETE FROM schedules WHERE id=?',(i,))
        audit(c,actor,f'Cancelled schedule #{i}')
    return dict(ok=True)

class Retention(Strict):
    days:int=Field(ge=0,le=3650)
@router.post('/retention')
def retention(req:Request,p:Retention):
    actor,_=access(req,'admin')
    with db() as c:
        c.execute("INSERT OR REPLACE INTO settings VALUES('days',?)",(str(p.days),))
        audit(c,actor,f'Report retention set to {p.days} days')
    return dict(ok=True)

def tick():
    stamp=now()
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        due=list(c.execute('SELECT * FROM schedules WHERE active=1 AND due<=?',(stamp,)))
        for r in due:c.execute('UPDATE schedules SET due=? WHERE id=?',(stamp+r['period'],r['id']))
        c.execute('DELETE FROM jobs WHERE at<?',(stamp-86400,))
        days=c.execute("SELECT v FROM settings WHERE k='days'").fetchone()
        if days and int(days[0]):
            deleted=c.execute("DELETE FROM runs WHERE at<? AND id!=coalesce((SELECT json_extract(v,'$.run') FROM settings WHERE k='approved'),-1)",(stamp-int(days[0])*86400,)).rowcount
            if deleted:audit(c,'scheduler',f'Expired {deleted} reports')
    for r in due:
        try:
            if enabled and json.loads(os.getenv('SIMORIEL_ROLES','{}')).get(r['owner'])!='admin':
                with closing(sqlite3.connect(path.parent/'accounts.sqlite')) as auth:
                    require(auth.execute('select 1 from owner where name=?',(r['owner'],)).fetchone(),'Inactive owner')
            submit(Plan(**json.loads(r['plan'])),'schedule-'+str(r['id']))
        except Exception:
            with db() as c:audit(c,'scheduler',f"Schedule #{r['id']} failed to start")

def loop():
    while not stop.is_set():
        try:tick()
        except sqlite3.Error:pass
        stop.wait(30)

def install(app):
    app.include_router(router)
    async def start():
        init();stop.clear()
        threading.Thread(target=loop,daemon=True).start()
    async def end():stop.set()
    app.router.on_startup.append(start)
    app.router.on_shutdown.append(end)
