"""One-command demonstration: builds the pages, writes SYNTHETIC class data and starts the server on this computer only.
Usage: python demo.py [--no-serve]    Nothing here describes a real student."""
import datetime, json, os, pathlib, random, secrets, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent; DATA = pathlib.Path(os.environ.get("MUTUTOR_DATA", HERE / "demo-data"))
ITEMS = [("Quiz 1", "Chapters 1-2", 20, 5), ("Quiz 2", "Chapter 3", 20, 5), ("Test", "Chapters 3-4", 50, 20), ("Project", "Fuzzy inference system", 100, 20)]

def make():
    if (DATA / ".env").exists() and "DEMO=1" not in (DATA / ".env").read_text("utf8"): raise SystemExit(f"{DATA} holds a real installation; nothing was changed")
    rnd = random.Random(633); (DATA / "marks").mkdir(parents=True, exist_ok=True); (DATA / "feedback/analytics").mkdir(parents=True, exist_ok=True)
    (DATA / ".env").write_text(f"DEMO=1\nSECRET_KEY={secrets.token_hex(24)}\nMASTER_EMAILS=lecturer@example.edu\nSTUDENT_DOMAIN=student.example.edu\n", "utf8")
    rows, days = [], {}
    for f in (DATA / "feedback/analytics").glob("*.jsonl"): f.unlink()  # demonstration events only: start afresh
    now = int(time.time())
    for i in range(1, 25):
        sid, able, busy = f"90000000{i:02}", rnd.gauss(.68, .12), rnd.uniform(.3, 1); items = []
        for n, (label, cover, full, w) in enumerate(ITEMS):
            m = None if n == 3 else round(full * min(.98, max(.25, rnd.gauss(able, .08))) * 2) / 2
            items.append(dict(label=label, cover=cover, full=full, weight=w, mark=m, pct=None if m is None else round(100 * m / full, 1), carry=None if m is None else round(w * m / full, 2), cls=None))
        rows.append(dict(id=sid, name=f"Demo Student {i:02}", group="DEMO", updated="demonstration data", items=items))
        dev = f"{rnd.getrandbits(64):016x}"
        for d in range(28):
            if rnd.random() > busy * .5: continue
            t = int(datetime.datetime.fromtimestamp(now - (28 - d) * 86400).replace(hour=min(23, max(7, int(rnd.gauss(17, 4)))), minute=rnd.randint(0, 59)).timestamp())
            ev = [dict(e="view", p="generator.html", r="", m=rnd.randint(0, 1)), dict(e="time", p="generator.html", d=rnd.randint(120, 1500))]
            if rnd.random() < .5: ev += [dict(e="view", p="quizzes.html", r="", m=0), dict(e="quiz", p="practice.html", k=f"ch{rnd.randint(1, 6)}", pct=int(100 * min(1, max(.1, rnd.gauss(able, .15)))), n=10)]
            for k, e in enumerate(ev): days.setdefault(datetime.datetime.fromtimestamp(t).strftime("%Y-%m-%d"), []).append({"t": t + k, "v": dev, "s": sid, **e})
    for n in range(3):
        ms = [r["items"][n]["mark"] for r in rows]
        for r in rows: r["items"][n]["cls"] = dict(avg=round(sum(ms) / len(ms), 2), max=max(ms))
    for r in rows: (DATA / "marks" / f"{r['id']}.json").write_text(json.dumps(r), "utf8")
    for d, ev in days.items(): (DATA / "feedback/analytics" / f"{d}.jsonl").write_text("\n".join(map(json.dumps, ev)) + "\n", "utf8")

if __name__ == "__main__":
    make(); subprocess.run([sys.executable, str(HERE / "build.py")], check=True)
    if "--no-serve" not in sys.argv:
        print("Student view:  http://127.0.0.1:8517/auth/demo?as=student\nLecturer view: http://127.0.0.1:8517/auth/demo?as=lecturer\nStop with Ctrl+C")
        subprocess.run([sys.executable, str(HERE / "server/server.py")], env={**os.environ, "MUTUTOR_DATA": str(DATA)})
