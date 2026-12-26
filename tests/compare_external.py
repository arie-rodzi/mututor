"""Compares the final answers shown by web/fuzzygen.js with published fuzzy-logic and algebra packages written by other people.
Optional: pip install scikit-fuzzy LTNtorch pyfuzzylite sympy scipy networkx packaging. Usage: python compare_external.py [seeds per topic]
The packages supply every operator and the composition; nothing here is taken from the generator or from check.py's formulas."""
import collections, re, sys, warnings
from concurrent.futures import ThreadPoolExecutor
warnings.filterwarnings("ignore")
import numpy as np, skfuzzy as sk, torch, ltn.fuzzy_ops as L, fuzzylite as fl, sympy as sp
import check as c                                    # only its exercise reader (generate, maths, terms, cells, ev) is used
t64 = lambda x: torch.tensor(x, dtype=torch.float64)
def ltn_imp(o): return lambda a, b: np.array([[float(o(t64(float(p)), t64(float(q)))) for q in b] for p in a])
IMP = {"zadeh": sk.classic_relation, "mmin": sk.relation_min, "mprod": sk.relation_product, "dienes": ltn_imp(L.ImpliesKleeneDienes()),
       "luk": ltn_imp(L.ImpliesLuk()), "godel": ltn_imp(L.ImpliesGodel()), "reich": ltn_imp(L.ImpliesReichenbach(stable=False))}
OP = {"min": fl.Minimum(), "AP": fl.AlgebraicProduct(), "EP": fl.EinsteinProduct(), "max": fl.Maximum(), "AS": fl.AlgebraicSum(), "ES": fl.EinsteinSum()}
HEDGE = {"very": fl.Very(), "somewhat": fl.Somewhat(), "not": fl.Not()}
class Skip(Exception): pass                          # an operator that none of the packages provides
def op(k, a, b):
    if k not in OP: raise Skip(k)
    return np.array([float(OP[k].compute(x, y)) for x, y in zip(a, b)])
def mod(v, words, comp="basic"):
    v = np.array(v, float)
    for wd in reversed(words.split()):
        if wd not in HEDGE or (wd == "not" and comp != "basic"): raise Skip(wd)
        v = np.array([round(float(HEDGE[wd].hedge(x)), 12) for x in v])   # 1-0.8 must equal 0.2, or Goedel ties break on binary noise
    return v
pairs = lambda a, b: ([x for x in a for _ in b], [y for _ in a for y in b])
def rel1(d): return IMP[d["imp"]](mod(d["sets"][0], d["mods"][0], d["comp"]), mod(d["sets"][1], d["mods"][1], d["comp"]))
def rel2(d): return IMP[d["imp"]](op(d["op"], *pairs(*d["sets"][:2])), np.array(d["sets"][2]))
def compose(f, R, forward): return sk.maxmin_composition(np.array([f]), R if forward else R.T).ravel()
def grade(s, x):                                     # continuous sets as scikit-fuzzy trapezoids
    p = s["ps"]; up = [q for q in p if q["t"] == "up"]; dn = [q for q in p if q["t"] == "down"]
    abcd = [up[0]["lo"], up[0]["hi"]] if up else [p[0]["lo"]] * 2
    abcd += [dn[0]["lo"], dn[0]["hi"]] if dn else [p[-1]["hi"]] * 2
    return float(sk.trapmf(np.array([float(x)]), abcd)[0])
def logic(s, val, imp):                              # recursive reader with package operators
    i = 0
    def atom():
        nonlocal i
        ch = s[i]; i += 1
        if ch == "¬": return float(OP_NOT.hedge(atom()))
        if ch == "(": v = both(); i += 1; return v
        return val[ch]
    def both():
        nonlocal i
        a = atom()
        if i < len(s) and s[i] in "∧∨→":
            o = s[i]; i += 1; b = atom(); return float(OP["min"].compute(a, b)) if o == "∧" else float(OP["max"].compute(a, b)) if o == "∨" else float(IMP[imp](np.array([a]), np.array([b]))[0][0])
        return a
    return both()
OP_NOT = fl.Not()
SYM = {k: sp.Symbol(k) for k in "pqr"}
def classical(s):
    i = 0; F = {"∧": sp.And, "∨": sp.Or, "→": sp.Implies, "↔": sp.Equivalent}
    def atom():
        nonlocal i
        ch = s[i]; i += 1
        if ch == "¬": return sp.Not(atom())
        if ch == "(": v = both(); i += 1; return v
        return SYM[ch]
    def both():
        nonlocal i
        a = atom()
        if i < len(s) and s[i] in F: o = s[i]; i += 1; return F[o](a, atom())
        return a
    f = both(); return "a tautology" if not sp.satisfiable(sp.Not(f)) else "a contradiction" if not sp.satisfiable(f) else "neither a tautology nor a contradiction"
def answer(t, o):
    d, fin = o["data"], o["final"]; shown = [x for m in c.maths(fin) for x in c.terms(m)]
    if t == "rule1": return c.cells(fin), rel1(d).ravel()
    if t == "rule2": return c.cells(fin), rel2(d).ravel()
    if t in ("gmp", "gmt"): return shown, compose(d["f"], np.array(d["given"]) if d["given"] else rel1(d["rule"]), d["fw"])
    if t == "gmp2": return shown, compose(op(d["rule"]["op"], *pairs(d["a"], d["b"])), rel2(d["rule"]), True)
    if t == "gmt2": return shown, compose(d["f"], rel2(d["rule"]), False)
    if t == "ghs": return c.cells(fin), sk.maxmin_composition(np.array(d["R1"]), np.array(d["R2"])).ravel()
    if t == "hedge":
        a, b = d["sets"]; m = d["mods"]; return shown, np.concatenate([op(d["s"], mod(a, m[0]), mod(b, m[1])), op(d["t"], mod(a, m[2]), mod(b, m[3]))])
    if t == "fval": return [c.ev(c.maths(fin)[0])], [logic(d["s"], dict(zip("pqr", d["v"])), d["imp"])]
    if t == "truth": return [1.0], [float(f"<b>{classical(d['s'])}</b>" in fin)]
    if t in ("cont2", "cont3"):
        g = [np.array([grade(s, x)]) for s, x in zip(d["sh"], d["pt"])]
        if t == "cont2": g = [np.array([float(OP_NOT.hedge(x[0]))]) if n else x for x, n in zip(g, d["neg"])]
        else: g = [op(d["op"], g[0], g[1]), g[2]]
        return [c.ev(c.split_eq(c.maths(fin)[-1])[-1])], IMP[d["imp"]](*g).ravel()
TOPICS = "hedge rule1 rule2 cont2 cont3 truth fval gmp gmt gmp2 gmt2 ghs".split()
if __name__ == "__main__":
    with ThreadPoolExecutor(4) as ex: data = list(ex.map(c.generate, TOPICS))
    tot = collections.Counter()
    for t, rows in data:
        n = collections.Counter(); why = collections.Counter()
        for o in rows:
            try: a, b = answer(t, o)
            except Skip as e: n["skip"] += 1; why[str(e)] += 1; continue
            n["done"] += 1; n["values"] += len(b)
            if len(a) != len(b) or max(abs(x - y) for x, y in zip(a, b)) > 6e-4:
                n["bad"] += 1
                if n["bad"] < 3: print("DIFF", t, o["seed"], o["imp"], a, list(b))
        print(f"{t:6} compared {n['done']:4}  values {n['values']:5}  different {n['bad']}  not covered {n['skip']} {dict(why)}"); tot += n
    print("TOTAL compared", tot["done"], "values", tot["values"], "different", tot["bad"], "not covered", tot["skip"]); sys.exit(bool(tot["bad"]))
