import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app as api
from backend.engine import PAPERS, QUESTIONS, grade, valid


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
        self.auth = {"name": "test_user", "password": "test-long-password"}
        self.post("account", action="register", **self.auth)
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

    def test_full_paper_contract(self):
        self.assertEqual(len(PAPERS), 36)
        for code, ids in PAPERS.items():
            with self.subTest(code=code):
                qs = [QUESTIONS[i] for i in ids]
                self.assertEqual([q["number"] for q in qs], list(range(1, 66)))
                self.assertEqual(
                    [q["marks"] for q in qs], [1] * 5 + [2] * 5 + [1] * 25 + [2] * 30
                )
                self.assertEqual(
                    [q["subject"] == 9 for q in qs], [True] * 10 + [False] * 55
                )
                answers = {
                    q["id"]: q["answer"].split()[0] for q in qs if q["answer"] != "MTA"
                }
                run = self.post("start", title=code, paper=code, minutes=180, ids=ids)
                self.assertEqual(run["end"] - run["started"], 10800000)
                self.assertEqual(run["visited"], ids[:1])
                result = self.update(run, "submit", answers=answers)
                self.assertEqual(result["score"], 100)
                self.assertEqual(result["maximum"], 100)

    def test_invalid_paper_timing_or_question_order(self):
        ids = PAPERS["mock-02"]
        for minutes, selection in [(10, ids), (180, ids[::-1]), (180, ids[:-1])]:
            self.post(
                "start",
                400,
                title="Full paper",
                minutes=minutes,
                ids=selection,
                paper="mock-02",
            )

    def test_linked_answer_requires_its_prerequisite(self):
        ids = PAPERS["2012"]
        first, second = ids[61:63]
        self.assertEqual(QUESTIONS[second]["requires"], first)
        for a, b, expected in [
            ("", "correct", "blocked"),
            ("wrong", "correct", "blocked"),
            ("correct", "wrong", "wrong"),
            ("correct", "correct", "correct"),
        ]:
            answers = {}
            for i, mode in [(first, a), (second, b)]:
                if mode:
                    key = QUESTIONS[i]["answer"]
                    answers[i] = (
                        key if mode == "correct" else next(x for x in "ABCD" if x != key)
                    )
            run = self.start(180, ids)
            verdict = self.update(run, "submit", answers=answers)["revealed"][second]
            self.assertEqual(verdict["result"], expected)
            self.assertEqual(verdict["thirds"], 6 if expected == "correct" else 0)

    def test_original_papers(self):
        prompts = set()
        for n in range(1, 11):
            qs = [QUESTIONS[i] for i in PAPERS[f"mock-{n:02}"]]
            self.assertEqual(sum(q["marks"] for q in qs if q["subject"] == 8), 13)
            self.assertEqual({q["kind"] for q in qs}, {"MCQ", "MSQ", "NAT"})
            for q in qs:
                prompts.add(q["text"])
                self.assertTrue(q["why"])
                if q["kind"] != "NAT":
                    self.assertEqual(len(set(q["options"])), 4)
                else:
                    self.assertTrue(valid(q, q["answer"]))
                if q["topic"] == "PN junction":
                    from decimal import ROUND_HALF_UP, Decimal

                    expected = (Decimal(25) / (4 * (n + 2))).quantize(
                        Decimal("0.01"), rounding=ROUND_HALF_UP
                    )
                    self.assertEqual(Decimal(q["answer"]), expected)
        self.assertEqual(len(prompts), 650)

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

    def test_guest_does_not_persist(self):
        self.post("account", action="logout")
        with patch.object(
            api.storage, "transaction", side_effect=AssertionError("guest DB access")
        ):
            self.assertIsNone(self.state()["name"])
            result = self.post("guest/grade", ids=["2026-15"], answers={"2026-15": "D"})
            self.assertEqual(result["score"], 1)
            self.post("guest/grade", 400, ids=["unknown"], answers={})
        self.assertFalse(self.client.cookies)
        self.post("journal", 401, question="2026-15", bookmark=True)
        self.post("start", 401, ids=["2026-15"], title="guest", minutes=0)
        with api.storage.transaction(api.DB) as db:
            uid = db.execute("INSERT INTO learner DEFAULT VALUES RETURNING id").fetchone()[
                "id"
            ]
            db.execute(
                "INSERT INTO sessions VALUES(?,?,?)", ("legacy", uid, api.now() + 50000)
            )
        self.client.cookies.set("scope", "legacy")
        self.post("journal", 401, question="2026-15", bookmark=True)
        self.assertIsNone(self.state()["active"])

    def test_replace_attempt_atomically_preserves_history(self):
        first = self.update(self.start(), "submit")
        run = self.start(10)
        saved = self.update(run, answers={"2026-15": "D"}, flags=run["ids"])
        new = {"ids": run["ids"], "minutes": 10, "title": "Retake"}
        self.post("start", 409, **new)
        self.post("start", 409, replace=run, **new)
        self.post("start", 400, replace=saved, **{**new, "ids": ["unknown"]})
        self.assertEqual(self.state()["active"], saved)
        fresh = self.post("start", replace=saved, **new)
        self.assertNotEqual(fresh["token"], run["token"])
        self.assertEqual(fresh["answers"], {})
        self.assertEqual(fresh["flags"], [])
        self.assertEqual(fresh["version"], 0)
        self.assertEqual(self.state()["history"], [first])
        self.update(saved, status=409)

    def test_google_configuration_only_exposes_web_client_ids(self):
        self.post("account", action="logout")
        for invalid in ["", "wrong-setting", '{"web":{"client_secret":"example"}}']:
            with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": invalid}):
                self.assertIsNone(self.state()["googleClientId"])
                self.post("account", 503, action="google", credential="example")
        with patch.dict(
            os.environ, {"GOOGLE_CLIENT_ID": " 123-example.apps.googleusercontent.com "}
        ):
            self.assertEqual(
                self.state()["googleClientId"], "123-example.apps.googleusercontent.com"
            )

    def test_google_token_checks_with_local_signing_key(self):
        # Exercise the installed verifier, replacing only the public certificate lookup.
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        from google.auth import jwt
        from google.auth.crypt import RSASigner

        self.post("account", action="logout")
        private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        public = (
            private.public_key()
            .public_bytes(
                serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
            )
            .decode()
        )
        client_id = "123-example.apps.googleusercontent.com"
        timestamp = api.now() // 1000
        claims = dict(
            iss="https://accounts.google.com",
            aud=client_id,
            sub="test-learner",
            email_verified=True,
            given_name="Study",
            iat=timestamp - 120,
            exp=timestamp + 120,
        )
        signer = RSASigner(private, key_id="local")
        with (
            patch.dict(os.environ, {"GOOGLE_CLIENT_ID": client_id}),
            patch("google.oauth2.id_token._fetch_certs", return_value={"local": public}),
        ):
            for changes in [
                {"aud": "different-client"},
                {"iss": "https://invalid.example"},
                {"exp": timestamp - 60},
            ]:
                credential = jwt.encode(signer, {**claims, **changes}).decode()
                self.post("account", 401, action="google", credential=credential)
                self.assertFalse(self.client.cookies)
            self.post(
                "account", action="google", credential=jwt.encode(signer, claims).decode()
            )
            self.assertEqual(self.state()["name"], "Study")

    def test_google_identity_verification_and_account_separation(self):
        self.post("account", action="logout")
        data = {"action": "google", "credential": "example"}
        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": ""}):
            self.post("account", 503, **data)
        with (
            patch.dict(os.environ, {"GOOGLE_CLIENT_ID": "test.apps.googleusercontent.com"}),
            patch("google.oauth2.id_token.verify_oauth2_token") as verify,
        ):
            verify.side_effect = ValueError("invalid signature")
            self.post("account", 401, **data)
            verify.side_effect = None
            verify.return_value = {
                "sub": "123",
                "given_name": "test_user",
                "email_verified": False,
            }
            self.post("account", 401, **data)
            verify.return_value["email_verified"] = True
            self.post("account", **data)
            self.assertEqual(
                verify.call_args.kwargs["audience"], os.environ["GOOGLE_CLIENT_ID"]
            )
            self.assertEqual(self.state()["name"], "test_user")
            self.post("journal", target=39)
            self.post("account", action="logout")
            self.post("account", action="login", **self.auth)
            self.assertEqual(self.state()["target"], 10)
            self.post("account", action="logout")
            self.post("account", **data)
            self.assertEqual(self.state()["target"], 39)

    def test_account_isolation(self):
        self.post("journal", question="2025-38", note="remember", bookmark=True)
        auth = self.auth
        self.post("account", action="logout")
        self.assertEqual(self.state()["journal"], {})
        self.post("account", 401, action="login", name=auth["name"], password="unexpected")
        self.post("account", action="login", **auth)
        self.assertEqual(self.state()["journal"]["2025-38"]["note"], "remember")

    def test_question_time_revisits_and_expiry(self):
        ids = PAPERS["2026"]
        run = self.post("start", title="Exam", paper="2026", minutes=180, ids=ids)
        t = run["started"]
        with patch.object(api, "now", return_value=t + 70000):
            run = self.update(run, index=1)
        with patch.object(api, "now", return_value=t + 285000):
            run = self.update(run, index=0)
        with patch.object(api, "now", return_value=t + 300000):
            report = self.update(run, "submit")
        self.assertEqual(report["elapsed"], {ids[0]: 85000, ids[1]: 215000})
        run = self.post("start", title="Exam", paper="2026", minutes=180, ids=ids)
        with patch.object(api, "now", return_value=run["end"] + 30000):
            report = self.update(run, "submit")
        self.assertEqual(report["elapsed"], {ids[0]: 10800000})

    def test_login_limit_persists_after_rejected_requests(self):
        bad = dict(action="login", name="unknown_user", password="test-password")
        self.post("account", action="logout")
        t = api.now() + 300000
        with patch.object(api, "now", return_value=t):
            for _ in range(20):
                self.post("account", 401, **bad)
            self.post("account", 429, **bad)
        with patch.object(api, "now", return_value=t + 300000):
            self.post("account", 401, **bad)

    def test_compact_state_has_no_catalog(self):
        state = self.client.get("/api/state?compact=true").json()
        self.assertNotIn("catalog", state)
        self.assertEqual(
            self.client.get("/api/catalog").json(), self.start_state["catalog"]
        )

    def test_batched_visits_lost_ack_and_conflicting_tab(self):
        ids = PAPERS["mock-01"]
        a = self.post("start", ids=ids, title="Full", paper="mock-01", minutes=180)
        t = a["started"]
        body = dict(
            index=5,
            answers={ids[0]: "A"},
            steps=[{"index": 2, "at": t + 2000}, {"index": 5, "at": t + 4000}],
            write_id="one",
        )
        with patch.object(api, "now", return_value=t + 5000):
            saved = self.update(a, **body)
            self.assertEqual(saved["elapsed"], {ids[0]: 2000, ids[2]: 2000})
            self.assertEqual(saved["visited"], [ids[0], ids[2], ids[5]])
            self.assertEqual(self.update(a, **body), saved)
            self.update(a, status=409, write_id="two")
            self.update(saved, status=400, index=4, steps=[{"index": 5, "at": t + 6000}])
        with patch.object(api, "now", return_value=a["end"] + 10):
            report = self.update(saved, answers={}, steps=[{"index": 5, "at": t}])
        self.assertEqual(report["score"], 1)
        self.assertEqual(sum(report["elapsed"].values()), 10800000)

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


@unittest.skipUnless(
    (api.ROOT / "papers" / "2013.pdf").exists(), "requires imported papers"
)
class ArchiveImages(unittest.TestCase):
    def test_shared_material_across_page_break(self):
        from io import BytesIO

        from PIL import Image

        from backend.archive import question_image

        for code in ["2013-1", "2013-4"]:
            # The linked pair starts on one page, with the next prompt on the following page.
            def height(number, code=code):
                with Image.open(BytesIO(question_image(code, number).body)) as im:
                    return im.height

            self.assertGreater(height(63), height(62) + 300)
