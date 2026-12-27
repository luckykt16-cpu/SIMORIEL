import json,os,sqlite3,secrets,hashlib,time,hmac,threading
from contextvars import ContextVar
from pathlib import Path
from contextlib import closing
from fastapi import HTTPException,Request
from fastapi.responses import JSONResponse,RedirectResponse
from email_validator import validate_email,EmailNotValidError

active=ContextVar("database")
enabled=True
PUBLIC={"/login","/logout","/welcome.html","/guide.html","/studio/studio.css","/access/motion.js","/access/account.js","/access/looks.css","/studio/build/three.module.min.js","/account-mode"}
HOURS=8
slots=threading.BoundedSemaphore(3)

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def email_address(value):
    try:
        if not isinstance(value,str) or len(value)>254:raise ValueError
        return validate_email(value.strip(),check_deliverability=False,allow_smtputf8=False).normalized.lower()
    except (ValueError,EmailNotValidError):
        raise HTTPException(422,'Enter a valid email address.')

def strong(password,email):
    if not 15<=len(password)<=128 or len(set(password))<6 or len(password.strip())<15:
        raise HTTPException(422,'Use 15–128 characters and at least six different characters.')
    base=email.split('@')[0]
    if (len(base)>=5 and base in password.lower()) or password.lower() in {
        'password123456789','123456789012345','qwertyuiopasdfgh','password12345678','1234567890abcdef','abcdefghijklmnopqrstuvwxyz'}:
        raise HTTPException(422,'Choose a less predictable password without your email name.')

def derive(password,salt):
    with slots:
        return hashlib.scrypt(password.encode(),salt=salt,n=32768,r=8,p=3,maxmem=67108864)

def install(app,default,initialize):
    directory=Path(default).resolve().parent
    auth=directory/"accounts.sqlite"
    codefile=directory/'owner-code.txt'
    with closing(sqlite3.connect(auth)) as c,c:
        c.execute("create table if not exists users(name text primary key,salt blob,hash blob,workspace text)")
        c.execute("create table if not exists sessions(token text primary key,user text,expires real)")
        c.execute('create table if not exists attempts(bucket text,ts int)')
        c.execute('create index if not exists attempt_time on attempts(ts)')
        c.execute('create table if not exists owner(id integer primary key check(id=1),name text unique)')
        if not c.execute('select 1 from owner').fetchone():
            try:
                with os.fdopen(os.open(codefile,os.O_CREAT|os.O_WRONLY|os.O_EXCL,0o600),'w') as f:
                    f.write(secrets.token_urlsafe(32)+'\n')
            except FileExistsError:pass

    def throttle(ip,name):
        now=int(time.time())
        buckets=[('ip:'+digest(ip),40),('user:'+digest(name),8)]
        with closing(sqlite3.connect(auth,timeout=10)) as c,c:
            c.execute('begin immediate')
            c.execute('delete from attempts where ts<=?',(now-600,))
            for bucket,limit in buckets:
                if c.execute('select count(*) from attempts where bucket=?',(bucket,)).fetchone()[0]>=limit:
                    raise HTTPException(429,'Too many attempts. Try again in 10 minutes.',headers={'Retry-After':'600'})
                c.execute('insert into attempts values (?,?)',(bucket,now))

    @app.middleware("http")
    async def workspace(request,call_next):
        path=request.url.path
        if request.method not in ("GET","HEAD") and request.headers.get("sec-fetch-site") in {"cross-site","same-site"}:
            return JSONResponse({"detail":"Cross-origin request"},403)
        database=default
        request.state.name="Anonymous"
        request.state.owner=False
        api_key=(path=="/api/reliability" or path.startswith("/api/reliability/")) and request.headers.get("authorization","").startswith("Bearer ")
        if not api_key and path not in PUBLIC:
            with closing(sqlite3.connect(auth)) as c:
                row=c.execute("""select u.name,u.workspace,exists(select 1 from owner where owner.name=u.name)
                    from sessions s join users u on s.user=u.name where s.token=? and s.expires>? and instr(u.name,'@')>0""",
                    (digest(request.cookies.get('sid','')),time.time())).fetchone()
            if not row:
                if path.startswith("/api/"):
                    return JSONResponse({"detail":"Sign in required"},401)
                return RedirectResponse("/welcome.html")
            request.state.name=row[0]
            request.state.owner=bool(row[2])
            if not row[2]:database=str(directory/(row[1]+".sqlite"))
        token=active.set(database)
        try:
            response=await call_next(request)
            if os.getenv('SIMORIEL_FRAME_PROTECTION')=='1':response.headers['X-Frame-Options']='SAMEORIGIN'
            response.headers['X-Content-Type-Options']='nosniff'
            response.headers['Referrer-Policy']='same-origin'
            if path.startswith('/api/') or path in PUBLIC or path=='/' or path.endswith('.html'):
                response.headers['Cache-Control']='no-store'
            return response
        finally:active.reset(token)

    @app.get("/account-mode")
    def mode():
        with closing(sqlite3.connect(auth)) as c:
            return {"enabled":True,"claim":not bool(c.execute('select 1 from owner').fetchone())}

    @app.post("/login")
    async def login(request:Request,register:bool=False):
        from starlette.concurrency import run_in_threadpool
        if request.headers.get('content-type','').split(';')[0]!='application/json':
            raise HTTPException(415,'Use JSON.')
        raw=bytearray()
        async for chunk in request.stream():
            raw.extend(chunk)
            if len(raw)>4096:raise HTTPException(413,'Request too large.')
        try:body=json.loads(raw)
        except (ValueError,RecursionError):raise HTTPException(400,'Invalid sign-in request.')
        if not isinstance(body,dict):raise HTTPException(400,'Invalid sign-in request.')
        name=email_address(body.get('email',body.get('user')))
        password=body.get('password')
        if not isinstance(password,str) or not 1<=len(password)<=128:
            raise HTTPException(422,'Enter your password.')
        if register:
            strong(password,name)
            if body.get('confirm')!=password:raise HTTPException(422,'Passwords do not match.')
        code=body.get('owner_code','')
        if not isinstance(code,str):raise HTTPException(422,'Invalid owner code.')
        return await run_in_threadpool(authenticate,request,name,password,register,code.strip())

    def authenticate(request,name,password,register,code):
        throttle(request.client.host if request.client else 'unknown',name)
        denied='Check your email and password or try signing in instead.'
        with closing(sqlite3.connect(auth,timeout=10)) as c,c:
            row=c.execute('select salt,hash from users where name=?',(name,)).fetchone()
            salt=row[0] if row else secrets.token_bytes(16)
            key=derive(password,salt)
            if (register and row) or (not register and (not row or not hmac.compare_digest(key,row[1]))):
                raise HTTPException(403,denied)
            c.execute('begin immediate')
            if code:
                if c.execute('select 1 from owner').fetchone() or not codefile.is_file() or not hmac.compare_digest(digest(code),digest(codefile.read_text().strip())):
                    raise HTTPException(403,'The owner setup code is invalid or already used.')
                c.execute('insert into owner values(1,?)',(name,))
            if register:
                reserved=set(json.loads(os.getenv('SIMORIEL_ROLES','{}')))|set(os.getenv('SIMORIEL_TEAM','').lower().split(','))
                if name in reserved and not code:raise HTTPException(403,denied)
                uid=secrets.token_hex(16)
                try:c.execute('insert into users values(?,?,?,?)',(name,salt,key,uid))
                except sqlite3.IntegrityError:raise HTTPException(403,denied)
                if not code:initialize(directory/(uid+'.sqlite'))
            sid=secrets.token_urlsafe(32)
            c.execute('delete from sessions where expires<=? or token=?',(time.time(),digest(request.cookies.get('sid',''))))
            c.execute('insert into sessions values(?,?,?)',(digest(sid),name,time.time()+HOURS*3600))
            c.execute('delete from attempts where bucket=?',('user:'+digest(name),))
        if code:codefile.unlink(missing_ok=True)
        response=JSONResponse({'ok':True})
        secure=request.url.scheme=='https' or request.headers.get('x-forwarded-proto')=='https' or os.getenv('SIMORIEL_SECURE_COOKIE')=='1'
        response.set_cookie('sid',sid,httponly=True,samesite='lax',secure=secure,max_age=HOURS*3600)
        return response

    @app.post("/logout")
    def logout(request:Request):
        with closing(sqlite3.connect(auth)) as c,c:
            c.execute("delete from sessions where token=?",(digest(request.cookies.get('sid','')),))
        response=RedirectResponse("/welcome.html",303)
        response.delete_cookie("sid")
        return response
