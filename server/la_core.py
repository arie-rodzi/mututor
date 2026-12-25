"""Learning-analytics core.
Events are stored one JSON object per line in <dir>/YYYY-MM-DD.jsonl:
  {"t": unix, "v": device id, "s": student id or null, "e": event, "p": page, ...event fields}
clean() validates what a browser sent; aggregate() turns stored events into the lecturer dashboard."""
import json, re, time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

MYT = timezone(timedelta(hours=8))
VID = re.compile(r"^[a-f0-9]{16}$")
TXT = re.compile(r"[^\w.\-/ ()+&%,:]")
FIELDS = {"view": {"r": str, "m": int}, "time": {"d": int}, "vplay": {"k": str}, "vq": {"k": str, "q": int},
          "vsec": {"k": str, "d": int}, "quiz": {"k": str, "pct": int, "n": int}, "dl": {"f": str}}
LIMITS = {"d": (0, 3600), "q": (25, 100), "pct": (0, 100), "n": (0, 500), "m": (0, 1)}
RATE = defaultdict(list)  # device id -> recent event timestamps


def s(v, n=100): return TXT.sub("", str(v))[:n]


def clean(body, sid=None):
    """Validate a POST body {"v": device, "ev": [...]}; return list of records ready to store (may be empty)."""
    d = json.loads(body or b"{}")
    v = str(d.get("v", ""))
    if not VID.match(v): return []
    now = time.time()
    RATE[v] = [t for t in RATE[v] if now - t < 3600]
    out = []
    for e in (d.get("ev") or [])[:40]:
        if not isinstance(e, dict) or e.get("e") not in FIELDS or len(RATE[v]) >= 600: continue
        r = {"t": int(now), "v": v, "s": sid, "e": e["e"], "p": s(e.get("p", ""), 120)}
        try:
            for f, typ in FIELDS[e["e"]].items():
                if typ is int:
                    lo, hi = LIMITS[f]; r[f] = max(lo, min(hi, int(float(e.get(f, 0)))))
                else:
                    r[f] = s(e.get(f, ""))
        except (TypeError, ValueError):
            continue
        RATE[v].append(now); out.append(r)
    return out


def store(folder, recs):
    if not recs: return
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True)
    f = folder / (datetime.now(MYT).strftime("%Y-%m-%d") + ".jsonl")
    if f.exists() and f.stat().st_size > 50_000_000: return  # hard cap per day
    with f.open("a", encoding="utf8") as h:
        for r in recs: h.write(json.dumps(r, ensure_ascii=False) + "\n")


def load(folder, since=None):
    for f in sorted(Path(folder).glob("*.jsonl")) if Path(folder).exists() else []:
        if since and f.stem < since: continue
        for line in f.open(encoding="utf8"):
            try: yield json.loads(line)
            except ValueError: pass


def pearson(xs, ys):
    n = len(xs)
    if n < 3: return None
    mx, my = sum(xs) / n, sum(ys) / n
    sx = sum((x - mx) ** 2 for x in xs) ** .5; sy = sum((y - my) ** 2 for y in ys) ** .5
    return round(sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sx * sy), 3) if sx and sy else None


def aggregate(events, students=None):
    """students: {sid: {"name":..., "group":..., "score": coursework % or None}} for the class.
    Device ids seen with a logged-in student are attributed to that student for all their events."""
    students = students or {}
    ev = list(events)
    owner = {}
    for r in ev:
        if r.get("s"): owner[r["v"]] = r["s"]
    day = lambda t: datetime.fromtimestamp(t, MYT).strftime("%Y-%m-%d")
    daily = defaultdict(lambda: {"views": 0, "dev": set(), "min": 0.0})
    pages = defaultdict(lambda: {"views": 0, "dev": set(), "sec": 0})
    vids = defaultdict(lambda: {"plays": 0, "dev": set(), "done": set(), "sec": 0})
    quiz = defaultdict(lambda: {"tries": 0, "dev": set(), "pcts": [], "best": {}})
    dls, refs = defaultdict(int), defaultdict(int)
    per = defaultdict(lambda: {"days": set(), "views": 0, "sec": 0, "vsec": 0, "vdone": set(), "qtries": 0, "qbest": {}, "first": None, "last": None})
    hours = [0] * 24
    for r in ev:
        d, e, v = day(r["t"]), r["e"], r["v"]
        who = owner.get(v)
        P = per[who] if who else None
        if P is not None:
            P["days"].add(d); P["first"] = min(P["first"] or r["t"], r["t"]); P["last"] = max(P["last"] or 0, r["t"])
        if e == "view":
            daily[d]["views"] += 1; daily[d]["dev"].add(v); pages[r["p"]]["views"] += 1; pages[r["p"]]["dev"].add(v)
            hours[datetime.fromtimestamp(r["t"], MYT).hour] += 1
            if r.get("r"): refs[r["r"]] += 1
            if P is not None: P["views"] += 1
        elif e == "time":
            daily[d]["min"] += r["d"] / 60; pages[r["p"]]["sec"] += r["d"]
            if P is not None: P["sec"] += r["d"]
        elif e == "vplay":
            vids[r["k"]]["plays"] += 1; vids[r["k"]]["dev"].add(v)
        elif e == "vq" and r["q"] == 100:
            vids[r["k"]]["done"].add(v)
            if P is not None: P["vdone"].add(r["k"])
        elif e == "vsec":
            vids[r["k"]]["sec"] += r["d"]
            if P is not None: P["vsec"] += r["d"]
        elif e == "quiz":
            q = quiz[r["k"]]; q["tries"] += 1; q["dev"].add(v); q["pcts"].append(r["pct"]); q["best"][v] = max(q["best"].get(v, 0), r["pct"])
            if P is not None: P["qtries"] += 1; P["qbest"][r["k"]] = max(P["qbest"].get(r["k"], 0), r["pct"])
        elif e == "dl":
            dls[r["f"]] += 1
    avg = lambda xs: round(sum(xs) / len(xs), 1) if xs else None
    rows = []
    for sid in sorted(set(students) | {k for k in per if k}):
        P = per.get(sid) or {"days": set(), "views": 0, "sec": 0, "vsec": 0, "vdone": set(), "qtries": 0, "qbest": {}, "first": None, "last": None}
        info = students.get(sid, {})
        rows.append({"id": sid, "name": info.get("name", ""), "group": info.get("group", ""), "score": info.get("score"),
                     "days": len(P["days"]), "views": P["views"], "min": round(P["sec"] / 60, 1), "vmin": round(P["vsec"] / 60, 1),
                     "vdone": len(P["vdone"]), "qtries": P["qtries"], "qbest": avg(list(P["qbest"].values())),
                     "last": day(P["last"]) if P["last"] else None})
    paired = [(r["min"] + r["vmin"], r["score"]) for r in rows if r["score"] is not None]
    qpaired = [(r["qtries"], r["score"]) for r in rows if r["score"] is not None]
    alldev = {r["v"] for r in ev}
    return {
        "generated": datetime.now(MYT).strftime("%Y-%m-%d %H:%M"),
        "totals": {"events": len(ev), "devices": len(alldev), "views": sum(x["views"] for x in daily.values()),
                   "hours": round(sum(x["min"] for x in daily.values()) / 60, 1), "vplays": sum(x["plays"] for x in vids.values()),
                   "vhours": round(sum(x["sec"] for x in vids.values()) / 3600, 1), "qtries": sum(x["tries"] for x in quiz.values()),
                   "class": len(students), "class_active": sum(1 for r in rows if r["days"] and r["id"] in students),
                   "first": day(min(r["t"] for r in ev)) if ev else None},
        "daily": [{"d": d, "views": x["views"], "devices": len(x["dev"]), "min": round(x["min"], 1)} for d, x in sorted(daily.items())],
        "hours": hours,
        "pages": sorted(({"p": p, "views": x["views"], "devices": len(x["dev"]), "avg_sec": round(x["sec"] / x["views"]) if x["views"] else 0} for p, x in pages.items()), key=lambda r: -r["views"])[:40],
        "videos": sorted(({"k": k, "plays": x["plays"], "viewers": len(x["dev"]), "done": len(x["done"]), "min": round(x["sec"] / 60, 1)} for k, x in vids.items()), key=lambda r: r["k"]),
        "quizzes": sorted(({"k": k, "tries": x["tries"], "users": len(x["dev"]), "avg": avg(x["pcts"]), "avg_best": avg(list(x["best"].values()))} for k, x in quiz.items()), key=lambda r: r["k"]),
        "downloads": sorted(({"f": f, "n": n} for f, n in dls.items()), key=lambda r: -r["n"])[:30],
        "referrers": sorted(({"host": h, "n": n} for h, n in refs.items()), key=lambda r: -r["n"])[:20],
        "students": rows,
        "corr": {"time_vs_score": pearson(*zip(*paired)) if len(paired) >= 3 else None,
                 "quiz_vs_score": pearson(*zip(*qpaired)) if len(qpaired) >= 3 else None, "n": len(paired)},
    }


def csv_students(agg):
    cols = ["id", "name", "group", "score", "days", "views", "min", "vmin", "vdone", "qtries", "qbest", "last"]
    q = lambda x: '"' + str("" if x is None else x).replace('"', '""') + '"'
    return "\n".join([",".join(cols)] + [",".join(q(r[c]) for c in cols) for r in agg["students"]]) + "\n"
