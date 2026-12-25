"""MuTutor server (Python standard library only): sign-in with Google accounts, marks, feedback, analytics and project slots.
In production it runs on 127.0.0.1:8517 behind a web server that forwards /auth/. With DEMO=1 it also serves the pages
and replaces Google sign-in by two demonstration accounts; it then listens on 127.0.0.1 only. Marks live in MARKS_DIR/<student id>.json (outside the web root)."""
import base64, hashlib, hmac, json, mimetypes, os, re, secrets, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = Path(os.environ.get("MUTUTOR_DATA", ROOT / "data"))  # private data, never inside the web root
import sys; sys.path.insert(0, str(ROOT))
import la_core
from project import Project
ENV = {}
for line in (BASE / ".env").read_text().splitlines() if (BASE / ".env").exists() else []:
    if "=" in line and not line.strip().startswith("#"):
        k, v = line.split("=", 1); ENV[k.strip()] = v.strip()
CID, CSEC = ENV.get("GOOGLE_CLIENT_ID", ""), ENV.get("GOOGLE_CLIENT_SECRET", "")
SECRET = ENV.get("SECRET_KEY", "").encode()
DEMO = ENV.get("DEMO") == "1" and not CSEC
DOMAIN = "@" + ENV.get("STUDENT_DOMAIN", "student.example.edu").lstrip("@").lower()
SITE = ENV.get("SITE", "http://127.0.0.1:8517")
MASTERS = {e.strip().lower() for e in ENV.get("MASTER_EMAILS", "").split(",") if e.strip()}
DIST = (ROOT.parent / "dist").resolve()
MARKS = BASE / "marks"
FB = BASE / "feedback"
QS = ["s1", "p1"]
TX = {"best": 2000, "hard": 2000, "change": 2000, "more": 2000, "word": 40, "portal": 1000, "msg": 1500}
VIS = FB / "visitors"
PROJ = None  # set below
RP = FB / "replies" / "replies.json"  # subfolder so FB.glob("*.json") still lists only student feedback
RLOCK = threading.Lock()
def replies_load():
    try: return json.loads(RP.read_text("utf8"))
    except Exception: return {}
ANA = FB / "analytics"  # inside the service's writable folder
ROLES = {"student", "lecturer", "researcher", "staff", "industry", "public"}
RV = ["r_design", "r_content", "r_learn", "r_innov", "r_adopt"]  # expert-review ratings
RECENT = []  # timestamps of recent visitor posts (global rate limit)
REDIRECT = SITE + "/auth/callback"
AGE = 8 * 3600


def sign(v): return v + "." + base64.urlsafe_b64encode(hmac.new(SECRET, v.encode(), hashlib.sha256).digest()).decode().rstrip("=")


def unsign(s):
    if not s or "." not in s: return None
    v = s.rsplit(".", 1)[0]
    return v if hmac.compare_digest(sign(v), s) else None


class H(BaseHTTPRequestHandler):
    server_version = "mututor"

    def log_message(self, *a): pass

    def cookies(self):
        # Parse by hand: SimpleCookie stops at cookies it cannot parse (e.g. Google's JSON g_state) and drops the rest.
        out = {}
        for part in self.headers.get("Cookie", "").split(";"):
            k, sep, v = part.strip().partition("=")
            if sep and k not in out: out[k] = v.strip().strip('"')
        return out

    def send(self, code, body=b"", ctype="application/json", headers=()):
        self.send_response(code)
        for k, v in headers: self.send_header(k, v)
        self.send_header("Content-Type", ctype); self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)

    def go(self, url, cookies=()):
        self.send(302, b"", "text/plain", [("Location", url)] + [("Set-Cookie", c) for c in cookies])

    @staticmethod
    def ck(name, val, age): return f"{name}={val}; Path=/; Max-Age={age}; HttpOnly;{'' if DEMO else ' Secure;'} SameSite=Lax"

    def who(self):
        v = unsign(self.cookies().get("mututor_s"))
        if not v: return None
        email, exp = v.rsplit("|", 1)
        return email if int(exp) > time.time() else None

    def student(self):
        """(email, sid) for a logged-in student registered in this class, else None."""
        email = self.who()
        if not email: return None
        sid = email.split("@")[0]
        return (email, sid) if sid.isdigit() and (MARKS / f"{sid}.json").exists() else None

    @staticmethod
    def fbkey(email): return hmac.new(SECRET, b"fb|" + email.encode(), hashlib.sha256).hexdigest()[:32]

    def feedback_get(self):
        email = self.who()
        if not email: return self.send(401, b'{"error":"login"}')
        if email in MASTERS:
            rows = sorted(({**json.loads(f.read_text("utf8")), "id": f.stem} for f in FB.glob("*.json")), key=lambda r: r.get("t", 0), reverse=True)
            vis = sorted(({**json.loads(f.read_text("utf8")), "id": f.stem} for f in VIS.glob("*.json")), key=lambda r: r.get("t", 0), reverse=True) if VIS.exists() else []
            return self.send(200, json.dumps({"master": True, "class": len(list(MARKS.glob("*.json"))), "rows": rows, "visitors": vis, "replies": replies_load()}, ensure_ascii=False).encode())
        st = self.student()
        if not st: return self.send(404, json.dumps({"error": "notfound", "email": email}).encode())
        f = FB / f"{self.fbkey(st[0])}.json"
        return self.send(200, f.read_bytes() if f.exists() else b"{}")

    def feedback_post(self):
        st = self.student()
        if not st: return self.send(401 if not self.who() else 404, b'{"error":"login"}')
        if self.headers.get("Origin", SITE) != SITE: return self.send(403, b'{"error":"origin"}')
        try:
            n = min(int(self.headers.get("Content-Length", "0")), 16384)
            d = json.loads(self.rfile.read(n) or b"{}")
            rec = {q: int(d[q]) for q in QS}
            if not all(1 <= v <= 5 for v in rec.values()): raise ValueError
            for k, mx in TX.items(): rec[k] = str(d.get(k, "")).strip()[:mx]
        except Exception:
            return self.send(400, b'{"error":"invalid"}')
        rec["t"] = int(time.time())
        FB.mkdir(exist_ok=True)
        (FB / f"{self.fbkey(st[0])}.json").write_text(json.dumps(rec, ensure_ascii=False), "utf8")
        return self.send(200, b'{"ok":true}')

    def visitor_post(self):
        """Public feedback from anyone viewing the portal (no login). Honeypot + global rate limit."""
        if self.headers.get("Origin", "") != SITE: return self.send(403, b'{"error":"origin"}')
        now = time.time()
        RECENT[:] = [t for t in RECENT if now - t < 3600]
        if len(RECENT) >= 40 or (VIS.exists() and sum(1 for _ in VIS.glob("*.json")) >= 3000): return self.send(429, b'{"error":"busy"}')
        try:
            n = min(int(self.headers.get("Content-Length", "0")), 16384)
            d = json.loads(self.rfile.read(n) or b"{}")
            if d.get("website"): return self.send(200, b'{"ok":true}')  # honeypot: silently drop bots
            if now * 1000 - float(d.get("t0", 0)) < 4000: raise ValueError  # filled in too fast
            txt = lambda k, mx: str(d.get(k, "")).strip()[:mx]
            rec = {"role": d.get("role") if d.get("role") in ROLES else "public", "rating": int(d["rating"]),
                   "name": txt("name", 80), "comment": txt("comment", 3000),
                   "kind": "review" if d.get("kind") == "review" else "visitor",
                   "country": txt("country", 60), "institution": txt("institution", 150), "position": txt("position", 80)}
            if not 1 <= rec["rating"] <= 5: raise ValueError
            if rec["kind"] == "review":
                for k in RV:
                    v = int(d[k]); rec[k] = v
                    if not 1 <= v <= 5: raise ValueError
                rec["strengths"], rec["improve"] = txt("strengths", 3000), txt("improve", 3000)
                rec["email"] = txt("email", 120)
                if rec["email"] and ("@" not in rec["email"] or " " in rec["email"]): raise ValueError
                rec["support"] = bool(d.get("support")) and bool(rec["email"])
                if not (rec["comment"] or rec["strengths"] or rec["improve"]): raise ValueError
            elif not rec["comment"]: raise ValueError
        except Exception:
            return self.send(400, b'{"error":"invalid"}')
        rec["t"] = int(now); RECENT.append(now)
        VIS.mkdir(parents=True, exist_ok=True)
        (VIS / f"{int(now * 1000)}-{secrets.token_hex(4)}.json").write_text(json.dumps(rec, ensure_ascii=False), "utf8")
        return self.send(200, b'{"ok":true}')

    def track_post(self):
        """Learning-analytics events from track.js (sendBeacon). Lecturer's own browsing is not recorded."""
        if self.headers.get("Origin", SITE) != SITE: return self.send(403, b'{"error":"origin"}')
        email = self.who()
        if email in MASTERS: return self.send(204)
        st = self.student()
        try:
            recs = la_core.clean(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 16384)), st[1] if st else None)
        except Exception:
            return self.send(400, b'{"error":"invalid"}')
        la_core.store(ANA, recs)
        return self.send(204)

    def class_list(self):
        out = {}
        for f in MARKS.glob("*.json"):
            d = json.loads(f.read_text("utf8"))
            done = [i for i in d.get("items", []) if i.get("mark") is not None]
            w = sum(i["weight"] for i in done)
            out[f.stem] = {"name": d.get("name", ""), "group": d.get("group", ""),
                           "score": round(100 * sum(i["carry"] for i in done) / w, 1) if w else None}
        return out

    def reply_post(self):
        """Lecturer reply / action status on one comment. id = v:<visitor file> or s:<student key>:<field>."""
        if self.headers.get("Origin", SITE) != SITE: return self.send(403, b'{"error":"origin"}')
        if self.who() not in MASTERS: return self.send(401, b'{"error":"login"}')
        try:
            d = self.body(); rid = str(d.get("id", ""))
            m = re.fullmatch(r"v:([\w-]{1,60})|s:([0-9a-f]{32}):(best|hard|change|more|portal|msg)", rid)
            if not m or not ((VIS / f"{m[1]}.json").exists() if m[1] else (FB / f"{m[2]}.json").exists()): raise ValueError
            st = d.get("status") if d.get("status") in ("new", "doing", "done") else "new"
            rec = {"reply": str(d.get("reply", "")).strip()[:3000], "status": st, "public": bool(d.get("public")), "t": int(time.time())}
        except Exception:
            return self.send(400, b'{"error":"invalid"}')
        with RLOCK:
            rp = replies_load()
            if not rec["reply"] and st == "new" and not rec["public"]: rp.pop(rid, None)
            else: rp[rid] = rec
            RP.parent.mkdir(parents=True, exist_ok=True); tmp = RP.with_suffix(".tmp")
            tmp.write_text(json.dumps(rp, ensure_ascii=False), "utf8"); tmp.replace(RP)
        return self.send(200, b'{"ok":true}')

    def wesaid_get(self):
        """Public 'You said, we did': only comments the lecturer marked public. No names, institutions or e-mails."""
        rp = replies_load(); items = []
        for rid, r in rp.items():
            if not r.get("public") or not r.get("reply"): continue
            try:
                if rid.startswith("v:"):
                    v = json.loads((VIS / f"{rid[2:]}.json").read_text("utf8"))
                    txt = v.get("improve") or v.get("comment") or v.get("strengths") or ""
                    who = {"role": v.get("role", "public"), "country": v.get("country", "")}
                else:
                    _, key, fld = rid.split(":")
                    txt = json.loads((FB / f"{key}.json").read_text("utf8")).get(fld, "")
                    who = {"role": "classmember", "country": ""}
            except Exception:
                continue
            if txt: items.append({"said": txt[:800], **who, "reply": r["reply"], "status": r.get("status", "new"), "t": r.get("t", 0)})
        items.sort(key=lambda x: x["t"], reverse=True)
        vis = [json.loads(f.read_text("utf8")) for f in VIS.glob("*.json")] if VIS.exists() else []
        total = len(vis) + sum(1 for f in FB.glob("*.json") for k in ("best", "hard", "change", "more", "portal", "msg") if json.loads(f.read_text("utf8")).get(k))
        summ = {"comments": total, "countries": len({v.get("country") for v in vis if v.get("country")}),
                "done": sum(1 for r in rp.values() if r.get("status") == "done"), "answered": sum(1 for r in rp.values() if r.get("reply"))}
        return self.send(200, json.dumps({"summary": summ, "items": items}, ensure_ascii=False).encode())

    def body(self, cap=16384):
        return json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), cap)) or b"{}")

    def project_get(self):
        email = self.who()
        if not email: return self.send(401, b'{"error":"login"}')
        if email in MASTERS: return self.send(200, json.dumps(PROJ.master_get(self.class_list()), ensure_ascii=False).encode())
        st = self.student()
        if not st: return self.send(404, json.dumps({"error": "notfound", "email": email}).encode())
        name = json.loads((MARKS / f"{st[1]}.json").read_text("utf8")).get("name", "")
        return self.send(200, json.dumps(PROJ.student_get(st[1], name), ensure_ascii=False).encode())

    def project_post(self):
        if self.headers.get("Origin", SITE) != SITE: return self.send(403, b'{"error":"origin"}')
        email = self.who()
        if not email: return self.send(401, b'{"error":"login"}')
        try:
            d = self.body()
            if email in MASTERS: code, msg = PROJ.master_post(d, self.class_list())
            else:
                st = self.student()
                if not st: return self.send(404, b'{"error":"notfound"}')
                code, msg = PROJ.student_post(st[1], d)
        except Exception:
            return self.send(400, b'{"error":"invalid"}')
        return self.send(code, json.dumps({"ok": code == 200, "error": None if code == 200 else msg}).encode())

    def analytics_get(self, csv=False):
        if self.who() not in MASTERS: return self.send(401, b'{"error":"login"}')
        agg = la_core.aggregate(la_core.load(ANA), self.class_list())
        if csv: return self.send(200, la_core.csv_students(agg).encode("utf-8-sig"), "text/csv; charset=utf-8",
                                 [("Content-Disposition", 'attachment; filename="student_activity.csv"')])
        return self.send(200, json.dumps(agg, ensure_ascii=False).encode())

    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = dict(urllib.parse.parse_qsl(u.query)); p = u.path
        if p == "/auth/analytics": return self.analytics_get()
        if p == "/auth/analytics.csv": return self.analytics_get(csv=True)
        if p == "/auth/status":
            return self.send(200, json.dumps({"google": bool(CID), "client_id": CID, "redirect": bool(CID and CSEC)}).encode())
        if DEMO and p == "/auth/demo":
            email = next(iter(MASTERS), "") if q.get("as") == "lecturer" else "9000000001" + DOMAIN
            return self.go("/marks.html" if q.get("as") != "lecturer" else "/analytics.html", [self.ck("mututor_s", sign(f"{email}|{int(time.time()) + AGE}"), AGE)])
        if p == "/auth/google":
            if not (CID and CSEC): return self.go("/marks.html?e=config")
            st = secrets.token_urlsafe(24)
            qs = urllib.parse.urlencode({"client_id": CID, "redirect_uri": REDIRECT, "response_type": "code", "scope": "openid email profile",
                                         "state": st, "prompt": "select_account", "hd": "*"})
            return self.go("https://accounts.google.com/o/oauth2/v2/auth?" + qs, [self.ck("mututor_st", sign(st), 600)])
        if p == "/auth/callback":
            st = unsign(self.cookies().get("mututor_st"))
            if q.get("error") or not st or st != q.get("state"): return self.go("/marks.html?e=cancel")
            try:
                data = urllib.parse.urlencode({"code": q.get("code", ""), "client_id": CID, "client_secret": CSEC, "redirect_uri": REDIRECT, "grant_type": "authorization_code"}).encode()
                tok = json.load(urllib.request.urlopen("https://oauth2.googleapis.com/token", data, timeout=15))
                req = urllib.request.Request("https://openidconnect.googleapis.com/v1/userinfo", headers={"Authorization": "Bearer " + tok["access_token"]})
                info = json.load(urllib.request.urlopen(req, timeout=15))
            except Exception:
                return self.go("/marks.html?e=google")
            email = info.get("email", "").lower()
            if not info.get("email_verified") or not (email.endswith(DOMAIN) or email in MASTERS):
                return self.go("/marks.html?e=domain")
            return self.go("/marks.html", [self.ck("mututor_s", sign(f"{email}|{int(time.time()) + AGE}"), AGE), self.ck("mututor_st", "", 0)])
        if p == "/auth/logout":
            return self.go("/marks.html", [self.ck("mututor_s", "", 0)])
        if p == "/auth/feedback": return self.feedback_get()
        if p == "/auth/wesaid": return self.wesaid_get()
        if p == "/auth/project": return self.project_get()
        if p == "/auth/me":
            email = self.who()
            if not email: return self.send(401, b'{"error":"login"}')
            if email in MASTERS:
                rows = [json.loads(f.read_text("utf8")) for f in sorted(MARKS.glob("*.json"))]
                return self.send(200, json.dumps({"master": True, "email": email, "students": rows}, ensure_ascii=False).encode())
            sid = email.split("@")[0]
            f = MARKS / f"{sid}.json"
            if not sid.isdigit() or not f.exists():
                return self.send(404, json.dumps({"error": "notfound", "email": email}).encode())
            return self.send(200, f.read_bytes())
        if DEMO: return self.static(p)
        self.send(404, b'{"error":"404"}')

    def static(self, p):
        """Demonstration mode only: serve the built pages."""
        f = (DIST / (p.lstrip("/") or "index.html")).resolve()
        if not f.is_relative_to(DIST) or not f.is_file(): return self.send(404, b"Not found", "text/plain")
        return self.send(200, f.read_bytes(), (mimetypes.guess_type(f.name)[0] or "application/octet-stream") + "; charset=utf-8")

    def do_POST(self):
        if urllib.parse.urlparse(self.path).path == "/auth/feedback": return self.feedback_post()
        if urllib.parse.urlparse(self.path).path == "/auth/visitor": return self.visitor_post()
        if urllib.parse.urlparse(self.path).path == "/auth/track": return self.track_post()
        if urllib.parse.urlparse(self.path).path == "/auth/project": return self.project_post()
        if urllib.parse.urlparse(self.path).path == "/auth/reply": return self.reply_post()
        if urllib.parse.urlparse(self.path).path != "/auth/token" or not CID: return self.send(404, b'{"error":"404"}')
        try:
            n = min(int(self.headers.get("Content-Length", "0")), 8192)
            cred = json.loads(self.rfile.read(n) or b"{}").get("credential", "")
            info = json.load(urllib.request.urlopen("https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": cred}), timeout=15))
        except Exception:
            return self.send(400, b'{"error":"google"}')
        email = info.get("email", "").lower()
        ok = info.get("aud") == CID and info.get("iss") in ("accounts.google.com", "https://accounts.google.com") \
            and str(info.get("email_verified")).lower() == "true" and int(info.get("exp", 0)) > time.time()
        if not ok: return self.send(400, b'{"error":"google"}')
        if not (email.endswith(DOMAIN) or email in MASTERS): return self.send(403, b'{"error":"domain"}')
        return self.send(200, b'{"ok":true}', headers=[("Set-Cookie", self.ck("mututor_s", sign(f"{email}|{int(time.time()) + AGE}"), AGE))])


PROJ = Project(FB / "project")

if __name__ == "__main__":
    if len(SECRET) < 16: raise SystemExit("Set SECRET_KEY (16 characters or more) in " + str(BASE / ".env"))
    if DEMO: print("MuTutor demonstration:", SITE)
    ThreadingHTTPServer(("127.0.0.1", int(ENV.get("PORT", "8517"))), H).serve_forever()
