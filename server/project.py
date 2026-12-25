"""Individual project (Week 14): report submitted on the LMS, presentation slots and presentation marks.

State lives in one JSON file inside the service's writable folder.
"""
import json, threading, time, secrets, re
from datetime import datetime

LOCK = threading.Lock()
# presentation rubric: (key, item, weight); score 1-5 x weight, weights add to 20 -> max 100
RUBRIC = [("prob", "Problem and objective clearly explained", 3),
          ("fis", "Understanding of the FIS steps (fuzzification, rules, defuzzification)", 5),
          ("mat", "Live demonstration in the MATLAB Fuzzy Logic Toolbox", 5),
          ("res", "Results and discussion of the five crisp inputs", 3),
          ("cla", "Slides, clarity and time management", 2),
          ("qa", "Answers to questions", 2)]


class Project:
    def __init__(self, path):
        self.f = path / "project.json"

    def load(self):
        if self.f.exists(): return json.loads(self.f.read_text("utf8"))
        return {"slots": [], "book": {}, "sub": {}, "title": {}, "score": {}, "info": {"due": "", "note": ""}}

    def save(self, s):
        self.f.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.f.with_suffix(".tmp"); tmp.write_text(json.dumps(s, ensure_ascii=False), "utf8"); tmp.replace(self.f)

    @staticmethod
    def total(sc):
        if not sc or any(k not in sc for k, _, _ in RUBRIC): return None
        return sum(int(sc[k]) * w for k, _, w in RUBRIC)

    def slots_view(self, s, sid=None):
        taken = {v: k for k, v in s["book"].items()}
        return [{**x, "taken": x["id"] in taken, "mine": taken.get(x["id"]) == sid} for x in sorted(s["slots"], key=lambda x: x["at"])]

    # ---------- student
    def student_get(self, sid, name):
        s = self.load()
        return {"me": {"sid": sid, "name": name, "title": s["title"].get(sid, ""), "slot": s["book"].get(sid),
                       "sub": s["sub"].get(sid)},
                "slots": self.slots_view(s, sid), "info": s["info"], "rubric": RUBRIC}

    def student_post(self, sid, d):
        act = d.get("act")
        with LOCK:
            s = self.load()
            if act == "title":
                s["title"][sid] = str(d.get("title", "")).strip()[:200]
            elif act == "book":
                sl = str(d.get("slot", ""))
                if sl not in {x["id"] for x in s["slots"]}: return 400, "noslot"
                if sl in s["book"].values() and s["book"].get(sid) != sl: return 409, "taken"
                if sid in s["score"]: return 409, "scored"
                s["book"][sid] = sl
            elif act == "unbook":
                if sid in s["score"]: return 409, "scored"
                s["book"].pop(sid, None)
            elif act == "sub":
                if d.get("on"): s["sub"][sid] = int(time.time())
                else: s["sub"].pop(sid, None)
            else:
                return 400, "act"
            self.save(s)
        return 200, "ok"

    # ---------- lecturer
    def master_get(self, roster):
        s = self.load()
        rows = []
        for sid, r in sorted(roster.items(), key=lambda kv: kv[1]["name"]):
            sc = s["score"].get(sid)
            rows.append({"sid": sid, "name": r["name"], "group": r["group"], "title": s["title"].get(sid, ""),
                         "slot": s["book"].get(sid), "sub": s["sub"].get(sid), "score": sc, "total": self.total(sc)})
        return {"master": True, "rows": rows, "slots": self.slots_view(s), "info": s["info"], "rubric": RUBRIC}

    def master_post(self, d, roster):
        act = d.get("act")
        with LOCK:
            s = self.load()
            if act == "slots_add":
                day = datetime.strptime(str(d["date"]), "%Y-%m-%d")
                h, m = map(int, str(d["start"]).split(":"))
                mins, n = int(d["min"]), int(d["count"])
                if not (5 <= mins <= 120 and 1 <= n <= 40): return 400, "range"
                room = str(d.get("room", "")).strip()[:80]
                t = day.replace(hour=h, minute=m)
                for _ in range(n):
                    s["slots"].append({"id": secrets.token_hex(4), "at": t.strftime("%Y-%m-%dT%H:%M"), "min": mins, "room": room})
                    t = datetime.fromtimestamp(t.timestamp() + mins * 60)
            elif act == "slot_del":
                sl = str(d.get("id", ""))
                if sl in s["book"].values(): return 409, "booked"
                s["slots"] = [x for x in s["slots"] if x["id"] != sl]
            elif act == "unbook":
                s["book"].pop(str(d.get("sid", "")), None)
            elif act == "assign":
                sid, sl = str(d.get("sid", "")), str(d.get("slot", ""))
                if sid not in roster or sl not in {x["id"] for x in s["slots"]}: return 400, "bad"
                if sl in s["book"].values() and s["book"].get(sid) != sl: return 409, "taken"
                s["book"][sid] = sl
            elif act == "score":
                sid = str(d.get("sid", ""))
                if sid not in roster: return 400, "bad"
                sc = {k: int(d["score"][k]) for k, _, _ in RUBRIC if str(d["score"].get(k, "")).strip()}
                if not all(1 <= v <= 5 for v in sc.values()): return 400, "range"
                note = str(d.get("note", "")).strip()[:1000]
                if sc or note: s["score"][sid] = {**sc, "note": note, "t": int(time.time())}
                else: s["score"].pop(sid, None)
            elif act == "info":
                s["info"] = {"due": str(d.get("due", "")).strip()[:80], "note": str(d.get("note", "")).strip()[:1000]}
            else:
                return 400, "act"
            self.save(s)
        return 200, "ok"
