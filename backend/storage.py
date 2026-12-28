"""SQLite on a learner's machine, transactional PostgreSQL on Vercel."""

import os
import sqlite3
from contextlib import closing, contextmanager
from functools import lru_cache

AUTH_SCHEMA = """
CREATE TABLE IF NOT EXISTS google_accounts (
    subject TEXT PRIMARY KEY, owner BIGINT UNIQUE NOT NULL, display_name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_window (
    client TEXT PRIMARY KEY, bucket BIGINT NOT NULL, attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_by_window ON auth_window(bucket);
"""
SQLITE_SCHEMA = (
    AUTH_SCHEMA
    + """
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS learner(
    id INTEGER PRIMARY KEY, name TEXT COLLATE NOCASE UNIQUE, password TEXT,
    journal TEXT DEFAULT '{}', active TEXT, target INTEGER DEFAULT 10);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, owner INTEGER, detail TEXT);
CREATE INDEX IF NOT EXISTS by_owner ON history(owner, id);
"""
)
POSTGRES_SCHEMA = (
    AUTH_SCHEMA
    + """
CREATE TABLE IF NOT EXISTS learner(
    id BIGSERIAL PRIMARY KEY, name TEXT, password TEXT,
    journal TEXT DEFAULT '{}', active TEXT, target INTEGER DEFAULT 10);
CREATE UNIQUE INDEX IF NOT EXISTS learner_name ON learner(lower(name));
CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY, owner BIGINT REFERENCES learner(id), expires BIGINT);
CREATE INDEX IF NOT EXISTS by_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS history(
    id BIGSERIAL PRIMARY KEY, owner BIGINT REFERENCES learner(id), detail TEXT);
CREATE INDEX IF NOT EXISTS by_owner ON history(owner, id);
"""
)


def hosted():
    return os.getenv("VERCEL") == "1" or bool(os.getenv("GATESCOPE_DATABASE_URL"))


def postgres():
    import psycopg
    from psycopg.rows import dict_row

    url = os.getenv("GATESCOPE_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("Hosted GateScope requires a PostgreSQL database.")
    return psycopg.connect(
        url, row_factory=dict_row, connect_timeout=10, prepare_threshold=None
    )


@lru_cache(maxsize=1)
def initialize_postgres():
    with postgres() as conn:
        # Multiple cold starts may see a new database simultaneously.
        conn.execute("SELECT pg_advisory_xact_lock(4683001)")
        conn.execute(POSTGRES_SCHEMA)


def initialize(path):
    if not hosted():
        with closing(sqlite3.connect(path)) as db:
            db.executescript(SQLITE_SCHEMA)


class Transaction:
    def __init__(self, db, pg):
        self.db, self.pg = db, pg

    def execute(self, sql, params=()):
        # Only static queries use '?' placeholders. Values are bound by the driver.
        return self.db.execute(sql.replace("?", "%s") if self.pg else sql, params)

    def learner(self, uid):
        sql = "SELECT * FROM learner WHERE id=?"
        if self.pg:
            sql += " FOR UPDATE"
        return self.execute(sql, (uid,)).fetchone()


@contextmanager
def transaction(path):
    if hosted():
        initialize_postgres()
        with postgres() as db:
            yield Transaction(db, True)
    else:
        with closing(sqlite3.connect(path, timeout=10)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("BEGIN IMMEDIATE")
            yield Transaction(db, False)


def admit(path, client, timestamp):
    # Commit the attempt counter even if the subsequent login is rejected.
    bucket = timestamp // 300_000
    with transaction(path) as c:
        c.execute("DELETE FROM auth_window WHERE bucket < ?", (bucket,))
        row = c.execute(
            """
        INSERT INTO auth_window(client,bucket,attempts) VALUES (?,?,1)
        ON CONFLICT(client) DO UPDATE SET attempts=auth_window.attempts+1
        RETURNING attempts
        """,
            (client, bucket),
        ).fetchone()
        return row["attempts"] <= 20
