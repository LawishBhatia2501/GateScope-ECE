"""Exercise the production database adapter on the disposable CI PostgreSQL service."""

import os
import secrets
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app import app
from backend.engine import PAPERS


class Packaging(unittest.TestCase):
    def test_function_dependencies_match_local_pins(self):
        root = Path(__file__).resolve().parents[1]
        runtime = [
            line
            for line in (root / "requirements-app.txt").read_text().splitlines()
            if not line.startswith(("pymupdf", "pillow"))
        ]
        postgres = [
            line
            for line in (root / "requirements.txt").read_text().splitlines()
            if line.startswith("psycopg")
        ]
        self.assertEqual(
            (root / "api/requirements.txt").read_text().splitlines(), runtime + postgres
        )


@unittest.skipUnless(os.getenv("GATE_TEST_POSTGRES"), "requires disposable CI PostgreSQL")
class Postgres(unittest.TestCase):
    def test_account_persistence_and_stale_attempt(self):
        with (
            patch.dict(
                os.environ, {"GATESCOPE_DATABASE_URL": os.environ["GATE_TEST_POSTGRES"]}
            ),
            TestClient(app, headers={"X-GateScope": "1"}) as client,
        ):

            def post(route, code=200, **data):
                res = client.post("/api/" + route, json=data)
                self.assertEqual(res.status_code, code, res.text[:150])
                return res.json()

            def state():
                return client.get("/api/state").json()

            account = dict(
                name="gate_" + secrets.token_hex(6), password=secrets.token_hex(12)
            )
            self.assertIsNone(state()["name"])
            post("account", action="register", **account)
            post("journal", question="2026-15", bookmark=True)
            ids = PAPERS["mock-01"]
            first = post("start", paper="mock-01", title="Test", minutes=180, ids=ids)
            first.update(index=1, answers={ids[0]: "A"})
            saved = post("update", **first)
            post("update", 409, **first)
            post("account", action="logout")
            self.assertIsNone(state()["active"])
            post(
                "account",
                action="login",
                name=account["name"].upper(),
                password=account["password"],
            )
            self.assertTrue(state()["journal"]["2026-15"]["bookmark"])
            self.assertEqual(state()["active"], saved)
            report = post("update", action="submit", **saved)
            self.assertEqual(state()["history"][0], report)
            self.assertEqual(report["score"], 1)
