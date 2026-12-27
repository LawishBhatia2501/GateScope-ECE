import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, closing, contextmanager
from pathlib import Path
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .archive import NOTE_IDS, router
from .engine import CATALOG, PAPERS, QUESTIONS, ROOT, complete, grade, valid

DB = Path(os.getenv("GATE_DB", ROOT / "study.sqlite"))
hasher = PasswordHasher()


def initialize():
    with closing(sqlite3.connect(DB)) as db:
        db.executescript("""
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS learner(
        id INTEGER PRIMARY KEY, name TEXT COLLATE NOCASE UNIQUE, password TEXT,
        journal TEXT DEFAULT '{}', active TEXT, target INTEGER DEFAULT 10);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner INTEGER, expires INTEGER);
      CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, owner INTEGER, detail TEXT);
      CREATE INDEX IF NOT EXISTS by_owner ON history(owner, id);
    """)


@asynccontextmanager
async def lifespan(_app):
    initialize()
    yield


app = FastAPI(
    title="GateScope - ECE",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


app.include_router(router)


@app.middleware("http")
async def protect(req: Request, call_next):
    if req.method == "POST" and req.headers.get("x-gatescope") != "1":
        return Response(status_code=403)
    res = await call_next(req)
    if req.url.path.startswith("/api/"):
        res.headers["Cache-Control"] = "no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["Referrer-Policy"] = "no-referrer"
    return res


def require(condition, message, code=400):
    if not condition:
        raise HTTPException(code, message)


def now():
    return int(time.time() * 1000)


def session(conn, owner, req, res):
    token = secrets.token_urlsafe(32)
    conn.execute(
        "DELETE FROM sessions WHERE token=? OR expires<=?",
        (req.cookies.get("scope"), now()),
    )
    conn.execute(
        "INSERT INTO sessions VALUES(?,?,?)", (token, owner, now() + 30 * 86400000)
    )
    res.set_cookie(
        "scope",
        token,
        max_age=30 * 86400,
        httponly=True,
        samesite="lax",
        secure=req.url.scheme == "https" or os.getenv("SECURE_COOKIE") == "1",
    )


@contextmanager
def access(req, res=None):
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                "SELECT * FROM sessions WHERE token=? AND expires>?",
                (req.cookies.get("scope"), now()),
            ).fetchone()
            if row:
                uid = row["owner"]
            else:
                require(res is not None, "Session expired. Reload the page.", 401)
                uid = conn.execute("INSERT INTO learner DEFAULT VALUES").lastrowid
                session(conn, uid, req, res)
            user = conn.execute("SELECT * FROM learner WHERE id=?", (uid,)).fetchone()
            active = json.loads(user["active"]) if user["active"] else None
            yield conn, user, active
    finally:
        conn.close()


class Login(BaseModel):
    action: Literal["login", "register", "logout"]
    name: str = Field(default="", max_length=32)
    password: str = Field(default="", max_length=128)


@app.post("/api/account")
def account(body: Login, request: Request, response: Response):
    with access(request) as (c, u, _a):
        if body.action == "logout":
            c.execute("DELETE FROM sessions WHERE token=?", (request.cookies.get("scope"),))
            response.delete_cookie("scope")
            return {"ok": True}
        require(u["name"] is None, "Sign out first.")

        require(
            re.fullmatch(r"[a-zA-Z0-9_-]{3,32}", body.name),
            "Use 3–32 letters, digits, underscores or hyphens.",
        )
        require(len(body.password) >= 8, "Use at least 8 characters for your password.")
        other = c.execute("SELECT * FROM learner WHERE name=?", (body.name,)).fetchone()
        if body.action == "register":
            require(not other, "That username is taken.", 409)
            c.execute(
                "UPDATE learner SET name=?,password=? WHERE id=?",
                (body.name, hasher.hash(body.password), u["id"]),
            )
            owner = u["id"]
        else:
            require(other is not None, "Invalid username or password.", 401)
            try:
                hasher.verify(other["password"], body.password)
            except VerifyMismatchError:
                raise HTTPException(401, "Invalid username or password.") from None
            owner = other["id"]
        session(c, owner, request, response)
        return {"ok": True}


def save(c, u, a):
    c.execute(
        "UPDATE learner SET active=? WHERE id=?",
        (json.dumps(a) if a else None, u["id"]),
    )


def submit(c, u, a):
    detail = complete(a, now())
    c.execute(
        "INSERT INTO history(owner,detail) VALUES (?,?)", (u["id"], json.dumps(detail))
    )
    save(c, u, None)
    return detail


@app.get("/api/state")
def state(request: Request, response: Response):
    with access(request, response) as (c, u, a):
        expired = bool(a and a["end"] and a["end"] <= now())
        if expired:
            submit(c, u, a)
            a = None
        logs = [
            json.loads(r[0])
            for r in c.execute(
                "SELECT detail FROM history WHERE owner=? ORDER BY id DESC", (u["id"],)
            )
        ]
        return {
            "name": u["name"],
            "journal": json.loads(u["journal"]),
            "target": u["target"],
            "active": a,
            "history": logs,
            "catalog": CATALOG,
            "serverTime": now(),
            "expired": expired,
        }


class Journal(BaseModel):
    question: str = ""
    note: str | None = Field(default=None, max_length=2000)
    bookmark: bool | None = None
    target: int | None = Field(default=None, ge=1, le=100)


@app.post("/api/journal")
def journal(data: Journal, request: Request):
    with access(request) as (c, u, _):
        book = json.loads(u["journal"])
        if data.target is not None:
            c.execute("UPDATE learner SET target=? WHERE id=?", (data.target, u["id"]))
        else:
            require(
                data.question in QUESTIONS or data.question in NOTE_IDS,
                "Question not found",
            )
            item = book.setdefault(data.question, {})
            if data.note is not None:
                item["note"] = data.note
            if data.bookmark is not None:
                item["bookmark"] = data.bookmark
            c.execute(
                "UPDATE learner SET journal=? WHERE id=?", (json.dumps(book), u["id"])
            )
        return book


class Start(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=65)
    minutes: int = Field(ge=0, le=180)
    paper: str | None = None
    title: str = Field(min_length=1, max_length=80)


@app.post("/api/start")
def start(body: Start, request: Request):
    with access(request) as (c, u, a):
        require(not a, "You already have a session. Reload to resume.", 409)
        require(
            len(set(body.ids)) == len(body.ids) and all(i in QUESTIONS for i in body.ids),
            "Invalid set",
        )
        if body.paper:
            require(
                body.minutes == 180
                and PAPERS.get(body.paper) == body.ids
                and len(body.ids) == 65,
                "Invalid full paper",
            )
        t = now()
        a = {
            "token": secrets.token_hex(12),
            "paper": body.paper,
            "visited": [body.ids[0]],
            "title": body.title,
            "ids": body.ids,
            "index": 0,
            "answers": {},
            "flags": [],
            "revealed": {},
            "started": t,
            "end": t + 60000 * body.minutes if body.minutes else 0,
            "version": 0,
        }
        save(c, u, a)
        return a


class Update(BaseModel):
    token: str
    version: int
    index: int
    answers: dict[str, str]
    flags: list[str]
    action: Literal["save", "check", "submit", "discard"] = "save"


@app.post("/api/update")
def update(body: Update, request: Request):
    with access(request) as (c, u, a):
        require(
            a and a["token"] == body.token and a["version"] == body.version,
            "This session changed in another tab. Reload to get the latest answers.",
            409,
        )
        if a["end"] and a["end"] <= now():
            return submit(c, u, a)
        if body.action == "discard":
            save(c, u, None)
            return {}
        ids = a["ids"]
        require(
            0 <= body.index < len(ids)
            and set(body.flags) <= set(ids)
            and set(body.answers) <= set(ids),
            "Invalid question",
        )
        require(
            all(len(v) <= 40 and valid(QUESTIONS[i], v) for i, v in body.answers.items()),
            "Enter a valid number or option.",
        )
        require(
            all(a["answers"].get(i) == body.answers.get(i) for i in a["revealed"]),
            "Checked answers are locked.",
        )
        a.update(
            index=body.index,
            visited=list(dict.fromkeys([*a.get("visited", []), ids[body.index]])),
            flags=body.flags,
            answers=body.answers,
            version=a["version"] + 1,
        )
        if body.action == "submit":
            return submit(c, u, a)
        if body.action == "check":
            i = ids[body.index]
            require(
                not a["end"] and body.answers.get(i),
                "Answer a practice question before checking.",
            )
            a["revealed"][i] = grade(QUESTIONS[i], body.answers[i])
        save(c, u, a)
        return a


if (ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
