"""Independent check of web/fuzzygen.js. Reads the MathML that the reader sees, re-evaluates every printed calculation, and recomputes
every final answer from the raw data with separate Python code (unrounded, alpha-cuts for max-min, grid search for unknowns,
random points for formulas). Usage: python check.py [seeds per topic]   """
import html, json, os, shutil, pathlib, random, re, subprocess, sys, tempfile, collections, itertools
from concurrent.futures import ThreadPoolExecutor
from math import sqrt
from xml.etree import ElementTree as ET
sys.stdout.reconfigure(encoding="utf8")
HERE = pathlib.Path(__file__).resolve().parent; ENGINE = pathlib.Path(os.environ.get("ENGINE", HERE.parent / "web" / "fuzzygen.js")); N = int(sys.argv[1]) if len(sys.argv) > 1 else 400
CHROME = os.environ.get("CHROME") or next((p for p in (*map(shutil.which, ("google-chrome", "chromium", "chromium-browser")), r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome") if p and os.path.exists(p)), None)
assert CHROME, "Chrome, Chromium or Edge is needed; set CHROME to its path"
TOPICS = "c4 prop hedge rule1 rule2 unknown cont2 cont3 c5 truth fval gmp gmt gmp2 gmt2 ghs".split()

def generate(t):
    js = f"const L=[];for(let s=1;s<={N};s++){{const e=FuzzyGen.make('{t}',s),R=FuzzyGen.render;L.push(JSON.stringify({{seed:s,imp:e.imp,q:R(e.q),steps:e.steps.map(R),final:R(e.final),data:e.data}}))}}document.getElementById('o').textContent=L.join('\\n')"
    d = tempfile.mkdtemp()
    try:
        p = pathlib.Path(d) / "r.html"; p.write_text(f'<meta charset=utf-8><pre id="o"></pre><script src="{ENGINE.resolve().as_uri()}"></script><script>{js}</script>', encoding="utf8")
        dom = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--user-data-dir=" + d + "/u", "--dump-dom", p.as_uri()], capture_output=True, timeout=90).stdout.decode("utf8")
    finally: shutil.rmtree(d, ignore_errors=True)
    rows = [json.loads(x) for x in html.unescape(dom[dom.index('<pre id="o">') + 12:dom.index("</pre>")]).splitlines()]
    assert len(rows) == N, (t, len(rows)); return t, rows

# ---- printed maths -> Python text
def lin(e):
    k = [lin(c) for c in e]
    if e.tag == "mfrac": return f"(({k[0]})/({k[1]}))"
    if e.tag == "msup": return f"({k[0]})**({k[1]})"
    if e.tag == "msqrt": return f"sqrt({''.join(k)})"
    if e.tag == "msub": return "".join(k[:1]) + "_" + re.sub(r"\W", lambda m: "P" if m[0] in "′'" else "", "".join(e[1].itertext()))
    if len(e): return "".join(k)
    return {"\u2062": "*", "·": "*", "−": "-", "[": "(", "{": "(", "]": ")", "}": ")", "≤": "<="}.get(e.text, e.text or "")
MATH = re.compile(r"<math[^>]*>.*?</math>", re.S)
maths = lambda s: [lin(ET.fromstring(m)) for m in MATH.findall(s)]
def split_eq(t):
    out, d, cur = [], 0, ""
    for i, c in enumerate(t):
        d += c == "("; d -= c == ")"
        if c == "=" and d == 0 and t[i - 1] != "<": out.append(cur); cur = ""
        else: cur += c
    return out + [cur]
ENV = {"min": min, "max": max, "sqrt": sqrt, "__builtins__": {}}
def ev(t, **k):
    try: return eval(t, {**ENV, **k})
    except (NameError, SyntaxError, TypeError): return None
def terms(m):          # membership values printed as value/element
    return [float(x) for x in re.findall(r"\(\(([\d.]+)\)/\(\(*[a-z]_\d", m)]
cells = lambda s: [float(x) for t in re.findall(r'<table class="rel">.*?</table>', s, re.S) for m in maths(t) for x in [ev(m)] if x is not None]

# ---- independent definitions
I = {"zadeh": lambda p, q: max(1 - p, p if p < q else q), "dienes": lambda p, q: q if q > 1 - p else 1 - p, "luk": lambda p, q: 1 - max(0, p - q), "godel": lambda p, q: q if p > q + 1e-12 else 1.0,
     "reich": lambda p, q: 1 - p * (1 - q), "mmin": lambda p, q: p if p < q else q, "mprod": lambda p, q: p * q}
T = {"min": lambda a, b: (a + b - abs(a - b)) / 2, "AP": lambda a, b: a * b, "EP": lambda a, b: a * b / (1 + (1 - a) * (1 - b)), "DP6": lambda a, b: a * b / max(a, b, .6)}
S = {"max": lambda a, b: (a + b + abs(a - b)) / 2, "AS": lambda a, b: 1 - (1 - a) * (1 - b), "ES": lambda a, b: (a + b) / (1 + a * b)}
NOT = {"basic": lambda a: 1 - a, "sug1": lambda a: (1 - a) / (1 + a), "sug2": lambda a: (1 - a) / (1 + 2 * a)}
def mod(x, m, comp="basic"):
    for wd in reversed(m.split()): x = {"very": x * x, "extremely": x ** 3, "somewhat": x ** .5, "not": NOT[comp](x)}[wd]
    return x
def alpha(F, W): return max(a for a in {*F, *W} if any(f >= a and w >= a for f, w in zip(F, W)))
def rel1(d): return [[I[d["imp"]](mod(p, d["mods"][0], d["comp"]), mod(q, d["mods"][1], d["comp"])) for q in d["sets"][1]] for p in d["sets"][0]]
def join(d, a, b): return [(T if d["and"] else S)[d["op"]](p, q) for p in a for q in b]
def rel2(d): return [[I[d["imp"]](p, q) for q in d["sets"][2]] for p in join(d, *d["sets"][:2])]
flat = lambda M: [x for r in M for x in r]
def mu(sh, x):
    for p in sh["ps"]:
        if p["lo"] <= x <= p["hi"]: return 1.0 if p["t"] == "one" else (x - p["lo"] if p["t"] == "up" else p["hi"] - x) / (p["hi"] - p["lo"])
    return 0.0
bad, count, first = collections.Counter(), collections.Counter(), []
def same(a, b, tol=6e-4): return len(a) == len(b) and all(abs(x - y) <= tol for x, y in zip(a, b))
def must(ok, t, o, why):
    count[t] += 1
    if not ok:
        bad[t] += 1
        if len(first) < 12: first.append(f"FAIL {t} seed {o['seed']} {o['imp']}: {why}")

def formula_ok(t, o, table, f, dims, ends):     # printed piecewise function against the direct definition
    rows = [tuple(maths(r)) for r in re.findall(r"<tr>(.*?)</tr>", table, re.S)]; rnd = random.Random(o["seed"])
    for _ in range(25):
        pt = {v: rnd.uniform(0, e) for v, e in zip(dims, ends)}; hit = []
        for r in rows:
            if len(r) == 2 and all(eval(c, {"__builtins__": {}}, pt) for c in r[1].split(",")): hit.append(ev(r[0], **pt))
        if not hit: hit = [0.0] if any(len(r) == 1 for r in rows) else [None]
        exp = f(*pt.values()); must(all(h is not None and abs(h - exp) < 1e-9 for h in hit), t, o, f"formula at {pt}: {hit} vs {exp}")

def check(t, o):
    d, fin, st = o["data"], o["final"], "".join(o["steps"])
    for m in maths(o["q"] + "@".join(o["steps"]) + fin):       # every printed calculation
        seg = [ev(x) for x in split_eq(m)]
        for a, b in zip(seg, seg[1:]):
            if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool): must(abs(a - b) < 1.01e-4, t, o, f"working {m}")
        if len(seg) == 1 and isinstance(seg[0], bool): must(seg[0], t, o, f"comparison {m}")
    ft = [x for m in maths(fin) for x in terms(m)]
    if t == "hedge":
        a, b = d["sets"]; m = d["mods"]; must(terms("".join(maths(o["q"]))) == a + b, t, o, "question data")
        c = [S[d["s"]](mod(x, m[0]), mod(y, m[1])) for x, y in zip(a, b)]; e = [T[d["t"]](mod(x, m[2]), mod(y, m[3])) for x, y in zip(a, b)]
        must(same(ft, c + e), t, o, f"answer {ft} {c + e}"); must(maths(fin)[-1].endswith(f"_{e.index(max(e)) + 1}"), t, o, "choice")
    if t in ("rule1", "rule2"):
        must(terms("".join(maths(o["q"]))) == flat(d["sets"]), t, o, "question data"); must(same(cells(fin), flat((rel1 if t == "rule1" else rel2)(d))), t, o, "relation")
    if t in ("gmp", "gmt"):
        R = d["given"] or rel1(d["rule"])
        if d["given"]: must(cells(o["q"]) == flat(R), t, o, "question relation")
        must(terms("".join(maths(o["q"])))[-len(d["f"]):] == d["f"], t, o, "question fact")
        must(same(ft, [alpha(d["f"], c) for c in (zip(*R) if d["fw"] else R)]), t, o, "answer")
    if t in ("gmp2", "gmt2"):
        R = rel2(d["rule"]); f = join(d["rule"], d["a"], d["b"]) if d["fw"] else d["f"]
        must(same(ft, [alpha(f, c) for c in (zip(*R) if d["fw"] else R)]), t, o, f"answer {ft}")
    if t == "ghs":
        must(cells(o["q"]) == flat(d["R1"]) + flat(d["R2"]), t, o, "question"); must(same(cells(fin), [alpha(r, c) for r in d["R1"] for c in zip(*d["R2"])]), t, o, "answer")
    if t == "unknown":
        got = [[float(x) for x in re.findall(r"[\d.]+", m)] for m in maths(fin)]; got = [g if len(g) == 2 else g * 2 for g in got]; R = d["R"]; f = I[d["imp"]]
        must(same(cells(o["q"]), flat(R), 1e-9), t, o, "question relation")
        if d["kap"]:
            hits = {(a, k) for a in range(101) for k in range(101) if abs(f(d["c"][0], a / 100) - R[0][0]) < 6e-5 and abs(f(k / 100, a / 100) - R[1][0]) < 6e-5}
            b = [x for x in range(101) if abs(f(d["c"][0], x / 100) - R[0][1]) < 6e-5]
            must(hits == {(round(got[0][0] * 100), round(got[2][0] * 100))} and b == [round(got[1][0] * 100)], t, o, f"{hits} {b} {got}")
        else:
            for j, g in enumerate(got):
                s = [x for x in range(101) if all(abs(f(c, x / 100) - R[i][j]) < 1e-9 for i, c in enumerate(d["c"]))]
                must(bool(s) and s == list(range(round(g[0] * 100), round(g[1] * 100) + 1)), t, o, f"unknown {j}: {s[:1]}..{s[-1:]} vs {g}")
    if t == "prop":
        ex = [split_eq(m)[-1] for m in maths(fin)]; rnd = random.Random(o["seed"])
        for (tn, sn), e in zip(d["ops"], ex):
            e = re.sub(r"μ_([ABC])\([xyz]\)", r"\1", e); op = {"and": T[tn], "or": S[sn]}
            for _ in range(25):
                A, B, Cc = (rnd.random() for _ in range(3)); a, b, c = (mod(v, m) for v, m in zip((A, B, Cc), d["mods"])); u = op[d["in1"]](a, b)
                got = ev(e, A=A, B=B, C=Cc); must(got is not None and abs(got - op[d["out"]](1 - u if d["neg"] else u, c)) < 1e-9, t, o, f"formula {e}")
    if t in ("cont2", "cont3"):
        tables = re.findall(r'<table class="pw">.*?</table>', st, re.S); sh = d["sh"]; vs = "xyz"[:len(sh)]; E = [s["end"] for s in sh]; f = I[d["imp"]]
        for s, tb, v in zip(sh, re.findall(r'<table class="pw">.*?</table>', o["q"], re.S), vs): formula_ok(t, o, tb, lambda x, s=s: mu(s, x), [v], [s["end"]])
        if t == "cont2": g = lambda x, y: f(*(1 - z if n else z for z, n in zip((mu(sh[0], x), mu(sh[1], y)), d["neg"])))
        else:
            op = (T if d["and"] else S)[d["op"]]; g = lambda x, y, z: f(op(mu(sh[0], x), mu(sh[1], y)), mu(sh[2], z)); formula_ok(t, o, tables[-2], lambda x, y: op(mu(sh[0], x), mu(sh[1], y)), "xy", E[:2])
        formula_ok(t, o, tables[-1], g, vs, E); must(same([ev(split_eq(maths(fin)[-1])[-1])], [g(*d["pt"])]), t, o, "value at point")
        must(all(f"{v}={p:g}" in "".join(maths(o["q"])) for v, p in zip(vs, d["pt"])), t, o, "question point")
    if t == "truth":
        vars_ = [v for v in "pqr" if v in d["s"]]
        for row, c in zip(d["tb"], itertools.product([True, False], repeat=len(vars_))):
            e = dict(zip(vars_, c)); must(row == [truth(x, e) for x in d["cols"]], t, o, "row")
        last = [truth(d["s"], dict(zip(vars_, c))) for c in itertools.product([True, False], repeat=len(vars_))]
        must(d["kind"] == ("a tautology" if all(last) else "neither a tautology nor a contradiction" if any(last) else "a contradiction") and d["kind"] in fin, t, o, "kind")
        must(re.findall(r"<td>([TF])</td>", st) == ["FT"[x] for r in d["tb"] for x in r], t, o, "printed table")
    if t == "fval":
        e = dict(zip("pqr", d["v"])); must(same([ev(maths(fin)[0])], [fuzzy(d["s"], e, I[d["imp"]])]), t, o, "value")
        must([f"{k}={v:g}" for k, v in e.items()] == maths(o["q"])[:3], t, o, "question data")
def red(s, e, fn):                       # evaluate a logic formula by rewriting the innermost bracket
    s = "(" + s + ")"; vals = []
    def put(v): vals.append(v); return f"<{len(vals) - 1}>"
    s = re.sub("[pqr]", lambda m: put(e[m[0]]), s)
    while not re.fullmatch(r"<\d+>", s):
        s, a = re.subn(r"¬<(\d+)>", lambda m: put(fn("¬", vals[int(m[1])], None)), s); s, b = re.subn(r"\(<(\d+)>([∧∨→↔])<(\d+)>\)", lambda m: put(fn(m[2], vals[int(m[1])], vals[int(m[3])])), s); s, c = re.subn(r"\((<\d+>)\)", r"\1", s); assert a + b + c, s
    return vals[int(s[1:-1])]
truth = lambda s, e: red(s, e, lambda o, a, b: {"¬": not a, "∧": a and b, "∨": a or b, "→": not (a and not b), "↔": a == b}[o])
fuzzy = lambda s, e, imp: red(s, e, lambda o, a, b: 1 - a if o == "¬" else T["min"](a, b) if o == "∧" else S["max"](a, b) if o == "∨" else imp(a, b))
if __name__ == "__main__":
    with ThreadPoolExecutor(4) as ex: data = list(ex.map(generate, TOPICS))
    for t, rows in data:
        for o in rows: check(t, o)
        print(f"{t:8} exercises {len(rows)}  different {len({o['q'] for o in rows}):4}  checks {count[t]:7}  failures {bad[t]}")
    print("TOTAL exercises", sum(len(r) for _, r in data), "checks", sum(count.values()), "failures", sum(bad.values())); print("\n".join(first)); sys.exit(bool(sum(bad.values())))
