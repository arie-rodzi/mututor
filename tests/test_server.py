"""Tests of the server: who may read what, forged sign-ins, form validation, analytics. Run: python -m unittest discover tests"""
import atexit, json, os, pathlib, shutil, sys, tempfile, threading, time, unittest, urllib.error, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent.parent; TMP = tempfile.mkdtemp(); atexit.register(shutil.rmtree, TMP, ignore_errors=True)
os.environ["MUTUTOR_DATA"] = TMP; sys.path[:0] = [str(ROOT), str(ROOT / "server")]
import demo; demo.make()
import la_core, server
from http.server import ThreadingHTTPServer
server.DEMO = False                      # test the production rules, not the demonstration sign-in
SRV = ThreadingHTTPServer(("127.0.0.1", 0), server.H); threading.Thread(target=SRV.serve_forever, daemon=True).start()
A, B, L = "9000000001@student.example.edu", "9000000002@student.example.edu", "lecturer@example.edu"
def cookie(email, age=60): return "mututor_s=" + server.sign(f"{email}|{int(time.time()) + age}")
def call(path, who=None, body=None, raw=None, origin=server.SITE):
    h = {"Origin": origin}
    if who or raw: h["Cookie"] = raw or cookie(who)
    r = urllib.request.Request(f"http://127.0.0.1:{SRV.server_port}{path}", None if body is None else json.dumps(body).encode(), h)
    try:
        with urllib.request.urlopen(r, timeout=10) as x: return x.status, x.read().decode()
    except urllib.error.HTTPError as x: return x.code, x.read().decode()

class Access(unittest.TestCase):
    def test_signed_out(self):
        for p in ("/auth/me", "/auth/analytics", "/auth/analytics.csv", "/auth/feedback", "/auth/project"): self.assertEqual(call(p)[0], 401, p)
    def test_student_sees_own_marks_only(self):
        c, t = call("/auth/me", A); d = json.loads(t); self.assertEqual((c, d["id"]), (200, "9000000001")); self.assertNotIn("students", d); self.assertNotIn("9000000002", t)
    def test_student_cannot_read_analytics(self): self.assertEqual(call("/auth/analytics", A)[0], 401)
    def test_lecturer_sees_class(self): self.assertEqual(len(json.loads(call("/auth/me", L)[1])["students"]), 24)
    def test_unregistered(self): self.assertEqual(call("/auth/me", "9999999999@student.example.edu")[0], 404)
    def test_forged_cookie(self):
        good = cookie(A); self.assertEqual(call("/auth/me", raw=good.replace("9000000001", "9000000002"))[0], 401); self.assertEqual(call("/auth/me", raw=good[:-3] + "abc")[0], 401)
    def test_expired_cookie(self): self.assertEqual(call("/auth/me", raw=cookie(A, -5))[0], 401)
    def test_demo_and_files_off_in_production(self):
        for p in ("/auth/demo?as=lecturer", "/index.html", "/../data/.env"): self.assertEqual(call(p)[0], 404, p)

class Forms(unittest.TestCase):
    FB = {"s1": 5, "p1": 4, "best": "Clear examples"}
    def test_feedback_has_no_identity(self):
        self.assertEqual(call("/auth/feedback", A, self.FB)[0], 200)
        files = list(server.FB.glob("*.json")); self.assertEqual(len(files), 1)
        for word in ("9000000001", "Demo Student"): self.assertNotIn(word, files[0].name + files[0].read_text("utf8"))
        self.assertNotIn("9000000001", json.dumps(json.loads(call("/auth/feedback", L)[1])["rows"]))
    def test_feedback_validation(self):
        self.assertEqual(call("/auth/feedback", A, {**self.FB, "s1": 9})[0], 400); self.assertEqual(call("/auth/feedback", A, self.FB, origin="https://evil.example")[0], 403); self.assertEqual(call("/auth/feedback", body=self.FB)[0], 401)
    def test_reply_needs_lecturer(self): self.assertEqual(call("/auth/reply", A, {"id": "v:x", "reply": "x"})[0], 401)
    def test_slot_cannot_be_booked_twice(self):
        self.assertEqual(call("/auth/project", L, {"act": "slots_add", "date": "2027-01-06", "start": "14:00", "min": 15, "count": 1})[0], 200)
        s = json.loads(call("/auth/project", A)[1])["slots"][0]["id"]
        self.assertEqual(call("/auth/project", A, {"act": "book", "slot": s})[0], 200); self.assertEqual(call("/auth/project", B, {"act": "book", "slot": s})[0], 409)
        self.assertEqual(call("/auth/project", A, {"act": "score", "sid": "9000000001", "score": {"prob": 5}})[0], 400)

class Analytics(unittest.TestCase):
    V = "0123456789abcdef"
    def test_clean(self):
        r = la_core.clean(json.dumps({"v": self.V, "ev": [{"e": "quiz", "p": "<b>x", "k": "ch1", "pct": 900, "n": 3}, {"e": "nonsense"}]}))
        self.assertEqual(len(r), 1); self.assertEqual(r[0]["pct"], 100); self.assertNotIn("<", r[0]["p"]); self.assertEqual(la_core.clean('{"v":"bad","ev":[]}'), [])
    def test_aggregate(self):
        ev = [dict(t=1, v=self.V, s=None, e="time", p="a", d=60), dict(t=2, v=self.V, s="1", e="quiz", p="a", k="ch1", pct=40, n=5), dict(t=3, v=self.V, s="1", e="quiz", p="a", k="ch1", pct=80, n=5)]
        s = la_core.aggregate(ev, {"1": dict(name="x", group="", score=50)})["students"][0]; self.assertEqual((s["min"], s["qtries"], s["qbest"]), (1.0, 2, 80.0))
    def test_pearson(self): self.assertEqual(la_core.pearson([1, 2, 3], [2, 4, 6]), 1.0); self.assertIsNone(la_core.pearson([1, 1, 1], [1, 2, 3]))

if __name__ == "__main__": unittest.main()
