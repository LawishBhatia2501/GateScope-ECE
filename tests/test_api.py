import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app as api
from backend.engine import QUESTIONS, grade, valid


class Grading(unittest.TestCase):
    def test_inclusive_decimal_ranges(self):
        q = QUESTIONS["2026-64"]
        for x in ("-36.5", "-34.50", "35", "36.50"):
            self.assertEqual(grade(q, x)["result"], "correct")
        for x in ("0", "36.50000000000000001", "-34.49"):
            self.assertEqual(grade(q, x)["thirds"], 0)
        for x in ("nan", "+", "a", "1e1000", "--4"):
            self.assertFalse(valid(q, x))

    def test_multiple_keys(self):
        q = QUESTIONS["2024-56"]
        for x in ("AD", "DCA"):
            self.assertEqual(grade(q, x)["result"], "correct")
        self.assertEqual(grade(q, "A")["thirds"], 0)
        self.assertFalse(valid(q, "AAD"))

    def test_blank_penalty_and_bonus(self):
        self.assertEqual(grade(QUESTIONS["2026-15"], "")["thirds"], 0)
        self.assertEqual(grade(QUESTIONS["2026-15"], "C")["thirds"], -1)
        self.assertEqual(grade(QUESTIONS["2025-38"], "B")["thirds"], -2)
        self.assertEqual(grade(QUESTIONS["2024-48"], "")["thirds"], 6)


class Sessions(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        db = Path(temp.name) / "study.sqlite"
        saved = patch.object(api, "DB", db)
        saved.start()
        self.addCleanup(saved.stop)
        api.initialize()
        self.client = TestClient(api.app, headers={"X-GateScope": "1"})
        self.start_state = self.state()

    def state(self):
        return self.client.get("/api/state").json()

    def post(self, route, status=200, **body):
        response = self.client.post("/api/" + route, json=body)
        self.assertEqual(response.status_code, status, response.text[:200])
        return response.json()

    def start(self, minutes=0, ids=None):
        return self.post("start", ids=ids or ["2026-15"], minutes=minutes, title="Exam")

    def update(self, a, action="save", status=200, **changes):
        return self.post("update", status, **{**a, **changes, "action": action})

    def test_five_complete_papers(self):
        for year in range(2022, 2027):
            qs = [q for q in QUESTIONS.values() if q["year"] == year]
            self.assertEqual([q["number"] for q in qs], list(range(1, 66)))
            answers = {q["id"]: q["answer"].split()[0] for q in qs if q["answer"] != "MTA"}
            run = self.start(180, [q["id"] for q in qs])
            result = self.update(run, "submit", answers=answers)
            self.assertEqual(result["score"], 100)
            self.assertEqual(result["maximum"], 100)
        self.assertEqual(len(self.state()["history"]), 5)

    def test_timer_does_not_allow_late_edits(self):
        for q in self.start_state["catalog"]:
            self.assertTrue(set(q).isdisjoint({"answer", "why", "key"}))
        run = self.start(1)
        self.update(run, "check", 400, answers={"2026-15": "D"})
        saved = self.update(run, answers={"2026-15": "A"})
        with patch.object(api, "now", return_value=run["end"] + 10):
            result = self.update(saved, "submit", answers={"2026-15": "D"})
            self.assertEqual(result["score"], -0.33)
            self.assertEqual(result["finished"], run["end"])
        self.update(saved, "submit", 409)
        self.assertEqual(len(self.state()["history"]), 1)

    def test_expiry_between_visits(self):
        a = self.start(1)
        with patch.object(api, "now", return_value=a["end"]):
            self.assertTrue(self.state()["expired"])
            self.assertFalse(self.state()["expired"])
            self.assertIsNone(self.state()["active"])

    def test_checked_answer_locked_and_stale_writes_fail(self):
        a = self.start()
        checked = self.update(a, "check", answers={"2026-15": "D"})
        self.update(checked, "save", 400, answers={})
        self.update(a, "discard", 409)
        self.assertEqual(self.state()["active"], checked)
        self.update(checked, "discard")
        self.assertFalse(self.state()["history"])

    def test_guest_upgrade_and_account_isolation(self):
        self.post("journal", question="2025-38", note="remember", bookmark=True)
        auth = {"name": "test_user", "password": "test-long-password"}
        self.post("account", action="register", **auth)
        self.post("account", action="logout")
        self.assertEqual(self.state()["journal"], {})
        self.post("account", 401, action="login", name=auth["name"], password="unexpected")
        self.post("account", action="login", **auth)
        self.assertEqual(self.state()["journal"]["2025-38"]["note"], "remember")

    def test_validation(self):
        self.post("start", 400, title="Duplicates", ids=["lab-1", "lab-1"], minutes=10)
        self.post("journal", 422, target=0)
        self.update(self.start(), "submit", 400, answers={"2026-15": "AA"})
        self.assertEqual(TestClient(api.app).post("/api/start", json={}).status_code, 403)


class Archive(unittest.TestCase):
    def test_index_bounds_and_coverage(self):
        from backend.archive import PAPERS

        old = {int(key[:4]) for key in PAPERS}
        new = {q["year"] for q in QUESTIONS.values() if q["year"]}
        self.assertEqual(old | new, set(range(2012, 2027)))
        for doc in PAPERS.values():
            for n in doc["starts"] + doc["keys"]:
                self.assertIn(n, range(1, doc["pages"] + 1))
        client = TestClient(api.app)
        for url in ("/api/paper/2017-3/1", "/api/paper/2014/0", "/api/paper/2012/17"):
            self.assertEqual(client.get(url).status_code, 404)
