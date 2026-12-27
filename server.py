import json
from engine import Scenario, simulate
from contextlib import closing
from pathlib import Path
import os
import sqlite3

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

base = Path(__file__).resolve().parent
db = os.getenv("SIMORIEL_DB", str(base / "projects.sqlite"))
app = FastAPI(title="SIMORIEL", docs_url=None, redoc_url=None)
from identity import active,install
def initialize(db):
    with closing(sqlite3.connect(db)) as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE,
            goal TEXT, updated TEXT DEFAULT CURRENT_TIMESTAMP)""")
    
    
        conn.execute("""CREATE TABLE IF NOT EXISTS runs (
            id INTEGER PRIMARY KEY, project INTEGER REFERENCES projects(id) ON DELETE CASCADE,
            created TEXT DEFAULT CURRENT_TIMESTAMP, config TEXT, result TEXT)""")
    
    
    with closing(sqlite3.connect(db)) as c:
        c.execute("CREATE TABLE IF NOT EXISTS lab(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,data TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP)")

initialize(db)
install(app,db,initialize)

class Project(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    goal: str = Field(max_length=400)


@app.get("/api/projects")
def projects():
    with closing(sqlite3.connect(active.get())) as conn:
        conn.row_factory = sqlite3.Row
        return [dict(row) for row in conn.execute(
            "SELECT * FROM projects ORDER BY updated DESC,id DESC")]


def change(sql, *args):
    try:
        with closing(sqlite3.connect(active.get())) as conn, conn:
            conn.execute("PRAGMA foreign_keys=ON")
            if not conn.execute(sql, args).rowcount:
                raise HTTPException(404, "Project no longer exists")
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Choose a different project name")


@app.post("/api/projects", status_code=201)
def create(p: Project):
    change("INSERT INTO projects(name,goal) VALUES (?,?)", p.name, p.goal)


@app.put("/api/projects/{key}")
def update(key: int, p: Project):
    change("UPDATE projects SET name=?,goal=?,updated=CURRENT_TIMESTAMP WHERE id=?",
           p.name, p.goal, key)


@app.delete("/api/projects/{key}")
def delete(key: int):
    change("DELETE FROM projects WHERE id=?", key)


@app.get("/lab")
def lab():
    return FileResponse(base / "index.html")


@app.post("/api/projects/{key}/runs")
def run(key: int, scenario: Scenario):
    return save(key, scenario, simulate(scenario))


def save(key, scenario, result):
    with closing(sqlite3.connect(active.get())) as conn, conn:
        conn.execute("PRAGMA foreign_keys=ON")
        try:
            cursor = conn.execute("INSERT INTO runs(project,config,result) VALUES(?,?,?)",
                         (key, scenario.model_dump_json(), json.dumps(result)))
        except sqlite3.IntegrityError:
            raise HTTPException(404, "Unknown project")
    return {"ok": True,"id":cursor.lastrowid}


@app.get("/api/projects/{key}/runs")
def history(key: int, include: int = 0):
    with closing(sqlite3.connect(active.get())) as conn:
        return [dict(id=i, created=t, config=json.loads(c), result=json.loads(r))
                for i,t,c,r in conn.execute(
                    "SELECT id,created,config,result FROM runs WHERE project=? ORDER BY (id=?) DESC,id DESC LIMIT 20",(key,include))]


import asyncio
import secrets
from fastapi.responses import StreamingResponse
from engine import steps

sessions = {}


@app.get("/api/summary")
def summary():
    with closing(sqlite3.connect(active.get())) as conn:
        conn.row_factory = sqlite3.Row
        return [dict(row) for row in conn.execute("""
          SELECT r.id,project,name,created,json_extract(config,'$.policy') policy,
          json_extract(config,'$.customers') customers,json_extract(result,'$.failed') failed,
          json_extract(result,'$.excess') excess
          FROM runs r JOIN projects p ON p.id=r.project ORDER BY r.id DESC""")]


@app.post("/api/live/{token}/{command}")
async def control(token: str, command: str):
    state = sessions.get((active.get(),token))
    if not state:
        raise HTTPException(404)
    if command in ("pause","resume","stop"):
        state["mode"] = command
    elif command in ("1","2","4","8"):
        state["speed"] = int(command)
    else:
        raise HTTPException(400)
    return state


@app.post("/api/projects/{key}/live")
async def live(key: int, scenario: Scenario):
    with closing(sqlite3.connect(active.get())) as conn:
        if not conn.execute("SELECT id FROM projects WHERE id=?", (key,)).fetchone():
            raise HTTPException(404)
    token = secrets.token_urlsafe()
    state = dict(mode="resume",speed=1)
    stream = steps(scenario)

    async def frames():
        sessions[(active.get(),token)] = state
        try:
            yield json.dumps(dict(token=token))+"\n"
            for _ in range(6000):
                await asyncio.sleep(.14)
                if state["mode"]=="stop":
                    return
                if state["mode"]=="pause":
                    continue
                batch = []
                result = None
                for _ in range(max(1,scenario.customers//20)*state["speed"]):
                    try:
                        batch.append(next(stream))
                    except StopIteration as end:
                        result = end.value
                        break
                yield json.dumps(dict(events=batch))+"\n"
                if result:
                    yield json.dumps(save(key,scenario,result))+"\n"
                    return
        finally:
            sessions.pop((active.get(),token),None)
    return StreamingResponse(frames(),media_type="application/x-ndjson",
                             headers={"X-Accel-Buffering":"no","Cache-Control":"no-store"})


from lab import router
app.include_router(router)
from assurance import router as assurance_router
app.include_router(assurance_router)
from sandbox import router as sandbox_router
app.include_router(sandbox_router)
import operations
operations.install(app)
app.mount("/", StaticFiles(directory=base / "out", html=True))
