import hashlib
import json
import os
import re
import secrets
import time
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import storage
from .archive import NOTE_IDS, router
from .engine import CATALOG, PAPERS, QUESTIONS, ROOT, complete, grade, valid

DB = Path(os.getenv("GATE_DB", ROOT / "study.sqlite"))
hasher = PasswordHasher()


def initialize():
    storage.initialize(DB)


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


app.add_middleware(GZipMiddleware, minimum_size=1500)
if os.getenv("VERCEL") != "1":
    app.include_router(router)

    @app.get("/api/catalog")
    def catalog():
        return JSONResponse(CATALOG, headers={"Cache-Control": "public, max-age=300"})


@app.middleware("http")
async def protect(req: Request, call_next):
    if req.method == "POST" and req.headers.get("x-gatescope") != "1":
        return Response(status_code=403)
    res = await call_next(req)
    if req.url.path.startswith("/api/"):
        res.headers.setdefault("Cache-Control", "no-store")
    res.headers["X-Content-Type-Options"] = "nosniff"
    if res.headers.get("content-type", "").startswith("text/html"):
        # Google Identity Services uses the origin and a cross-origin sign-in popup.
        res.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        res.headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups"
    else:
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
        secure=os.getenv("VERCEL") == "1"
        or req.url.scheme == "https"
        or os.getenv("SECURE_COOKIE") == "1",
    )


@contextmanager
def access(req, optional=False):
    token = req.cookies.get("scope")
    if not token and optional:
        yield None, None, None
        return
    with storage.transaction(DB) as conn:
        row = conn.execute(
            "SELECT owner FROM sessions WHERE token=? AND expires>?", (token, now())
        ).fetchone()
        user = conn.learner(row["owner"]) if row else None
        # Legacy anonymous sessions never grant access to persistent endpoints.
        if not user or not user["name"]:
            require(optional, "Sign in to save progress.", 401)
            yield conn, None, None
            return
        active = json.loads(user["active"]) if user["active"] else None
        yield conn, user, active


class Login(BaseModel):
    action: Literal["login", "register", "google", "logout"]
    name: str = Field(default="", max_length=70)
    password: str = Field(default="", max_length=128)
    credential: str = Field(default="", max_length=8192)


def google_client_id():
    # Never expose a mistakenly pasted secret or downloaded client JSON to browsers.
    value = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if re.fullmatch(r"[a-zA-Z0-9_-]+[.]apps[.]googleusercontent[.]com", value):
        return value
    return None


def google_identity(credential):
    client_id = google_client_id()
    require(client_id, "Google sign-in is not configured.", 503)
    require(credential, "Missing Google credential.")
    from functools import partial

    from google.auth.exceptions import GoogleAuthError, TransportError
    from google.auth.transport.requests import Request as GoogleRequest
    from google.oauth2.id_token import verify_oauth2_token

    try:
        claims = verify_oauth2_token(
            credential, partial(GoogleRequest(), timeout=8), audience=client_id
        )
    except TransportError:
        raise HTTPException(503, "Google verification unavailable. Try again.") from None
    except (ValueError, GoogleAuthError):
        raise HTTPException(401, "Google sign-in failed. Please try again.") from None
    require(
        claims.get("email_verified") is True and claims.get("sub"),
        "Use a verified Google account.",
        401,
    )
    return claims["sub"], (claims.get("given_name") or "Google learner")[:32]


def google_owner(c, subject, display):
    # Link only by the Google subject. A local username never proves email ownership.
    if c.pg:
        c.execute("SELECT pg_advisory_xact_lock(18, hashtext(?))", (subject,))
    row = c.execute(
        "SELECT owner FROM google_accounts WHERE subject=?", (subject,)
    ).fetchone()
    if row:
        return row["owner"]
    owner = c.execute(
        "INSERT INTO learner(name) VALUES (?) RETURNING id", ("google:" + subject,)
    ).fetchone()["id"]
    c.execute("INSERT INTO google_accounts VALUES (?,?,?)", (subject, owner, display))
    return owner


@app.post("/api/account")
def account(body: Login, request: Request, response: Response):
    if body.action != "logout":
        host = request.client.host if request.client else "unknown"
        if os.getenv("VERCEL") == "1":
            host = (
                request.headers.get(
                    "x-vercel-forwarded-for", request.headers.get("x-forwarded-for", host)
                )
                .split(",")[0]
                .strip()
            )
        client = hashlib.sha256(host.encode()).hexdigest()
        require(
            storage.admit(DB, client, now()),
            "Too many sign-in attempts. Try again in five minutes.",
            429,
        )
    identity = google_identity(body.credential) if body.action == "google" else None
    with storage.transaction(DB) as c:
        token = request.cookies.get("scope")
        if body.action == "logout":
            c.execute("DELETE FROM sessions WHERE token=?", (token,))
            response.delete_cookie("scope")
            return {"ok": True}
        if token:
            signed_in = c.execute(
                "SELECT 1 FROM sessions s JOIN learner l ON l.id=s.owner WHERE s.token=? AND s.expires>? AND l.name IS NOT NULL",
                (token, now()),
            ).fetchone()
            require(not signed_in, "Sign out first.")
        if identity:
            session(c, google_owner(c, *identity), request, response)
            return {"ok": True}
        require(
            re.fullmatch(r"[a-zA-Z0-9_-]{3,32}", body.name)
            or re.fullmatch(
                r"[a-zA-Z0-9][a-zA-Z0-9.]{1,58}[a-zA-Z0-9]@gmail[.]com", body.name, re.I
            ),
            "Use a Gmail address or a 3–32 character username.",
        )
        require(len(body.password) >= 8, "Use at least 8 characters for your password.")
        if c.pg and body.action == "register":
            # Serialize simultaneous claims for the same case-insensitive username.
            c.execute("SELECT pg_advisory_xact_lock(17, hashtext(lower(?)))", (body.name,))
        other = c.execute(
            "SELECT * FROM learner WHERE lower(name)=lower(?)", (body.name,)
        ).fetchone()
        if body.action == "register":
            require(not other, "That username is taken.", 409)
            owner = c.execute(
                "INSERT INTO learner(name,password) VALUES (?,?) RETURNING id",
                (body.name, hasher.hash(body.password)),
            ).fetchone()["id"]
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


def record_time(a, timestamp):
    """Attribute elapsed exam time to the last open question, including revisits."""
    if "entered" not in a:
        return
    stop = min(timestamp, a["end"])
    question = a["ids"][a["index"]]
    elapsed = a["elapsed"]
    elapsed[question] = elapsed.get(question, 0) + max(0, stop - a["entered"])
    a["entered"] = stop


def submit(c, u, a):
    timestamp = now()
    record_time(a, timestamp)
    detail = complete(a, timestamp)
    c.execute(
        "INSERT INTO history(owner,detail) VALUES (?,?)", (u["id"], json.dumps(detail))
    )
    save(c, u, None)
    return detail


@app.get("/api/state")
def state(request: Request, response: Response, compact: bool = False):
    with access(request, optional=True) as (c, u, a):
        if not u:
            if request.cookies.get("scope"):
                response.delete_cookie("scope")
            return {
                "name": None,
                "journal": {},
                "target": 10,
                "active": None,
                "history": [],
                **({} if compact else {"catalog": CATALOG}),
                "serverTime": now(),
                "expired": False,
                "googleClientId": google_client_id(),
            }
        name = u["name"]
        if name.startswith("google:"):
            name = c.execute(
                "SELECT display_name FROM google_accounts WHERE owner=?", (u["id"],)
            ).fetchone()["display_name"]
        else:
            name = name.split("@")[0]
        expired = bool(a and a["end"] and a["end"] <= now())
        if expired:
            submit(c, u, a)
            a = None
        logs = [
            json.loads(r["detail"])
            for r in c.execute(
                "SELECT detail FROM history WHERE owner=? ORDER BY id DESC", (u["id"],)
            )
        ]
        return {
            "name": name,
            "journal": json.loads(u["journal"]),
            "target": u["target"],
            "active": a,
            "history": logs,
            **({} if compact else {"catalog": CATALOG}),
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


class GuestAnswers(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=65)
    answers: dict[str, str] = Field(max_length=65)


@app.post("/api/guest/grade")
def guest_grade(body: GuestAnswers):
    # Stateless grading only. Guests never open a database connection.
    ids = set(body.ids)
    require(
        len(ids) == len(body.ids)
        and ids <= QUESTIONS.keys()
        and body.answers.keys() <= ids,
        "Invalid questions",
    )
    require(
        all(len(v) <= 40 and valid(QUESTIONS[i], v) for i, v in body.answers.items()),
        "Enter a valid number or option.",
    )
    result = complete({"ids": body.ids, "answers": body.answers, "end": 0}, now())
    return {k: result[k] for k in ("revealed", "score", "maximum")}


class Replacement(BaseModel):
    token: str
    version: int


class Start(BaseModel):
    replace: Replacement | None = None
    ids: list[str] = Field(min_length=1, max_length=65)
    minutes: int = Field(ge=0, le=180)
    paper: str | None = None
    title: str = Field(min_length=1, max_length=80)


@app.post("/api/start")
def start(body: Start, request: Request):
    with access(request) as (c, u, a):
        if body.replace:
            require(
                a
                and a["token"] == body.replace.token
                and a["version"] == body.replace.version,
                "That attempt changed. Reload before starting over.",
                409,
            )
        else:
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
        if a and a["end"] and a["end"] <= t:
            submit(c, u, a)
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
        if body.paper:
            a.update(entered=t, elapsed={})
        save(c, u, a)
        return a


class Step(BaseModel):
    index: int = Field(ge=0, le=64)
    at: int = Field(ge=0)


class Update(BaseModel):
    token: str
    version: int
    index: int
    answers: dict[str, str]
    flags: list[str]
    action: Literal["save", "check", "submit", "discard"] = "save"
    steps: list[Step] = Field(default_factory=list, max_length=256)
    write_id: str | None = Field(default=None, max_length=64)


def apply_steps(a, steps, timestamp):
    """Preserve visits between background writes. Never use client time to extend an exam."""
    visited = dict.fromkeys(a.get("visited", []))
    for step in steps:
        record_time(a, min(timestamp, max(a["entered"], step.at)))
        a["index"] = step.index
        visited[a["ids"][step.index]] = None
    a["visited"] = list(visited)


@app.post("/api/update")
def update(body: Update, request: Request):
    with access(request) as (c, u, a):
        # A successful write may have lost its HTTP response during a disconnect.
        if (
            a
            and body.action == "save"
            and body.write_id
            and a["token"] == body.token
            and body.write_id == a.get("lastWrite")
            and a["version"] == body.version + 1
        ):
            return a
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
        if body.steps:
            require(
                a.get("paper") and "entered" in a and body.steps[-1].index == body.index,
                "Invalid visit sequence",
            )
            apply_steps(a, body.steps, now())
        if body.write_id:
            a["lastWrite"] = body.write_id
        if body.index != a["index"]:
            record_time(a, now())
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


if not storage.hosted() and (ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
