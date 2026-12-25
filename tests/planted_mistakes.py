"""Does check.py notice mistakes? Plants one wrong formula at a time in a copy of web/fuzzygen.js and expects failures.
Usage: python planted_mistakes.py WORKFOLDER   (copies are written there and left in place)"""
import os, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding="utf8")
HERE = pathlib.Path(__file__).resolve().parent; WORK = pathlib.Path(sys.argv[1])
src = (HERE.parent / "web" / "fuzzygen.js").read_text(encoding="utf8")
MUT = [
    ("Reichenbach value", "1 - p + p * q, s", "1 - p + p * q * .99, s"),
    ("Godel < instead of <=", "p <= q ? 1 : q, s: null", "p < q ? 1 : q, s: null"),
    ("max-max composition", "Math.max(...c.map((x, i) => Math.min(fact[i], x)))", "Math.max(...c.map((x, i) => Math.max(fact[i], x)))"),
    ("complement of a flat piece", 'one: "zero", zero: "one"', 'one: "one", zero: "one"'),
    ("falling piece printed wrongly", "[`${p.hi}-${v}`, p.hi - p.lo]", "[`${p.hi + 1}-${v}`, p.hi - p.lo]"),
    ("bound of an unknown", 'if (imp === "luk") { if (r < 1) fix = r4(r - 1 + p); else lo = Math.max(lo, p)', 'if (imp === "luk") { if (r < 1) fix = r4(r - 1 + p); else lo = p'),
    ("syllogism transposed", "const cols = tr(b.R), R", "const cols = b.R[0].length === b.R.length ? b.R : tr(b.R), R"),
    ("classical implication", '!ev(n.a, e) || ev(n.b, e)', 'ev(n.a, e) || !ev(n.b, e)'),
    ("very = cube", "very: [a => a * a,", "very: [a => a * a * a,"),
    ("OR uses the t-norm symbol", 'const op = o => (o === "and" ? T[t] : S[s]).s', 'const op = o => T[t].s'),
]
def run(job):
    i, (name, a, b) = job
    assert src.count(a) == 1, (name, src.count(a))
    d = WORK / f"mut{i}"; d.mkdir(parents=True, exist_ok=True)
    (d / "fuzzygen.js").write_text(src.replace(a, b), encoding="utf8")
    r = subprocess.run([sys.executable, str(HERE / "check.py"), "60"], env={**os.environ, "ENGINE": str(d / "fuzzygen.js")}, capture_output=True, timeout=90)
    total = [x for x in r.stdout.decode("utf8").splitlines() if x.startswith("TOTAL")]
    assert total, name + r.stderr.decode("utf8")[-300:]
    return name, int(total[0].split()[-1])
with ThreadPoolExecutor(3) as ex: res = list(ex.map(run, enumerate(MUT)))
for name, n in res: print(f"{'caught' if n else 'MISSED':7} {name}: {n}")
print(sum(n > 0 for _, n in res), "of", len(MUT), "planted mistakes caught"); sys.exit(any(n == 0 for _, n in res))
