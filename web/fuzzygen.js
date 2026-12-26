/* Fuzzy exercise generator: Chapters 4 and 5 (linguistic variables, IF-THEN rules, approximate reasoning).
   FuzzyGen.make(topic, seed, {imp}) -> {q, steps, final, data}. Text between $...$ is maths; FuzzyGen.render() turns it into MathML.
   Working is rounded to 4 decimal places at every step, as in the course notes. */
(function (root) {
  "use strict";
  // ---------------------------------------------------------------- maths text -> MathML
  const OPEN = { "(": ")", "[": "]", "{": "}" }, REL = { "=": "=", "<=": "≤", ">": "&gt;", ",": ",", "→": "→", "↔": "↔", "∧": "∧", "∨": "∨", "∈": "∈", "∘": "∘" };
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  function math(src) {
    const tk = src.match(/<=|[A-Za-zα-ωμ][A-Za-z]*(?:_(?:\{[^}]*\}|[A-Za-z0-9]+))?'*|\d+(?:\.\d+)?|"[^"]*"|\S/gu); let i = 0;
    const isId = t => t && /^[A-Za-zα-ωμ]/u.test(t), pr = s => s.replace(/'/g, "′");
    const row = h => `<mrow>${h}</mrow>`, strip = n => row(n.g || n.h);
    function group() {
      const o = tk[i++], s = seq(), c = tk[i++]; if (c !== OPEN[o]) throw Error("bracket in " + src);
      return { h: `<mrow><mo>${o}</mo>${s.h}<mo>${c}</mo></mrow>`, g: o === "(" && !s.comma ? s.h : null, k: "grp" };
    }
    function atom() {
      const t = tk[i];
      if (OPEN[t]) return group();
      i++;
      if (t === "¬") return { h: `<mo>¬</mo>${atom().h}`, k: "id" };
      if (/^\d/.test(t)) return { h: `<mn>${t}</mn>`, k: "num" };
      if (t[0] === '"') return { h: `<mtext>${esc(t.slice(1, -1))}</mtext>`, k: "id" };
      if (!isId(t)) throw Error(`unexpected ${t} in ${src}`);
      if (t === "sqrt") return { h: `<msqrt>${strip(group())}</msqrt>`, k: "id" };
      if (t === "min" || t === "max") return { h: `<mi>${t}</mi>${group().h}`, k: "fn" };
      const m = t.match(/^([^_']+)(?:_(\{[^}]*\}|[A-Za-z0-9]+))?('*)$/u), sub = m[2] && pr(m[2].replace(/[{}]/g, ""));
      let h = `<mi>${m[1]}${pr(m[3])}</mi>`;
      if (sub) h = `<msub>${h}${/^\d+$/.test(sub) ? `<mn>${sub}</mn>` : `<mtext>${sub}</mtext>`}</msub>`;
      if (tk[i] === "(") h += group().h;
      return { h, k: "id" };
    }
    function pow() { let a = atom(); while (tk[i] === "^") { i++; a = { h: `<msup>${row(a.h)}${strip(atom())}</msup>`, k: "id" }; } return a; }
    function mul() {
      let a = pow();
      while (tk[i] === "*" || tk[i] === "/") {
        if (tk[i++] === "/") a = { h: `<mfrac>${strip(a)}${strip(pow())}</mfrac>`, k: "frac" };
        else { const b = pow(), quiet = a.k !== "frac" && b.k !== "num" && b.k !== "fn"; a = { h: `${a.h}<mo>${quiet ? "\u2062" : "·"}</mo>${b.h}`, k: "prod" }; }
      }
      return a;
    }
    function seq() {
      let h = "", comma = false, first = true;
      for (;;) {
        if (!first && !(tk[i] in REL) && tk[i] !== "+" && tk[i] !== "-") break;
        if (!first) { const t = tk[i++]; comma = comma || t === ","; h += `<mo>${t === "-" ? "−" : t === "+" ? "+" : REL[t]}</mo>`; }
        h += mul().h; first = false;
      }
      return { h, comma };
    }
    const out = seq(); if (i !== tk.length) throw Error("left over in " + src);
    return `<math displaystyle="true">${row(out.h)}</math>`;
  }
  const render = s => s.replace(/\$([^$]+)\$/g, (_, m) => math(m));

  // ---------------------------------------------------------------- numbers and operators
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r4 = x => Math.round(x * 1e4 + 1e-7) / 1e4, F = x => String(r4(x));
  const depth0 = (e, re) => { let d = 0; for (const c of e) { if ("([{".includes(c)) d++; else if (")]}".includes(c)) d--; else if (!d && re.test(c)) return true; } return false; };
  const w = e => depth0(e, /[+-]/) ? `(${e})` : e, W = e => depth0(e, /[+\-/]/) ? `(${e})` : e;
  const T = {
    min: { n: "basic fuzzy intersection", f: "t(a,b)=min[a,b]", v: (a, b) => Math.min(a, b), s: (a, b) => `min[${a},${b}]` },
    AP: { n: "Algebraic Product", f: "t_{AP}(a,b)=a*b", v: (a, b) => a * b, s: (a, b) => `${W(a)}*${W(b)}` },
    EP: { n: "Einstein Product", f: "t_{EP}(a,b)=(a*b)/(2-(a+b-a*b))", v: (a, b) => a * b / (2 - (a + b - a * b)), s: (a, b) => `(${W(a)}*${W(b)})/(2-(${w(a)}+${w(b)}-${W(a)}*${W(b)}))` },
    DP6: { n: "Dubois-Prade class (α = 0.6)", f: "t_{DP}(a,b)=(a*b)/(max[a,b,0.6])", v: (a, b) => a * b / Math.max(a, b, .6), s: (a, b) => `(${W(a)}*${W(b)})/(max[${a},${b},0.6])` },
  };
  const S = {
    max: { n: "basic fuzzy union", f: "s(a,b)=max[a,b]", v: (a, b) => Math.max(a, b), s: (a, b) => `max[${a},${b}]` },
    AS: { n: "Algebraic Sum", f: "s_{AS}(a,b)=a+b-a*b", v: (a, b) => a + b - a * b, s: (a, b) => `${w(a)}+${w(b)}-${W(a)}*${W(b)}` },
    ES: { n: "Einstein Sum", f: "s_{ES}(a,b)=(a+b)/(1+a*b)", v: (a, b) => (a + b) / (1 + a * b), s: (a, b) => `(${w(a)}+${w(b)})/(1+${W(a)}*${W(b)})` },
  };
  const C = {
    basic: { n: "basic fuzzy complement", v: a => 1 - a, s: a => `1-${w(a)}` },
    sug1: { n: "Sugeno complement (λ = 1)", f: "c_{λ}(a)=(1-a)/(1+λ*a)", v: a => (1 - a) / (1 + a), s: a => `(1-${w(a)})/(1+${W(a)})` },
    sug2: { n: "Sugeno complement (λ = 2)", f: "c_{λ}(a)=(1-a)/(1+λ*a)", v: a => (1 - a) / (1 + 2 * a), s: a => `(1-${w(a)})/(1+2*${W(a)})` },
  };
  const P1 = "μ_{FP₁}(x)", P2 = "μ_{FP₂}(y)";
  const I = {
    zadeh: { n: "Zadeh", v: (p, q) => Math.max(Math.min(p, q), 1 - p), s: (p, q) => `max{min[${p},${q}],1-${w(p)}}` },
    dienes: { n: "Dienes-Rescher", v: (p, q) => Math.max(1 - p, q), s: (p, q) => `max[1-${w(p)},${q}]` },
    luk: { n: "Lukasiewicz", v: (p, q) => Math.min(1, 1 - p + q), s: (p, q) => `min[1,1-${w(p)}+${q}]` },
    godel: { n: "Gödel", v: (p, q) => p <= q ? 1 : q, s: null },
    reich: { n: "Reichenbach", v: (p, q) => 1 - p + p * q, s: (p, q) => `1-${w(p)}+${W(p)}*${W(q)}` },
    mmin: { n: "Mamdani Min", v: (p, q) => Math.min(p, q), s: (p, q) => `min[${p},${q}]` },
    mprod: { n: "Mamdani Product", v: (p, q) => p * q, s: (p, q) => `${W(p)}*${W(q)}` },
  };
  const impF = k => k === "godel" ? `$μ_Q(x,y)=1$ if $${P1}<=${P2}$, and $μ_Q(x,y)=${P2}$ otherwise` : `$μ_Q(x,y)=${I[k].s(P1, P2)}$`;
  const cell = (k, p, q) => { const v = F(I[k].v(p, q)); return k === "godel" ? `$${F(p)}${p <= q ? "<=" : ">"}${F(q)}$<br>so $${v}$` : `$${I[k].s(F(p), F(q))}=${v}$`; };

  // ---------------------------------------------------------------- printing helpers
  const nm = (l, k) => Array.from({ length: k }, (_, i) => `${l}_${i + 1}`), pr2 = (a, b) => a.flatMap(x => b.map(y => `(${x},${y})`));
  const fs = (v, names) => v.map((x, i) => `${F(x)}/${names[i]}`).join("+");
  const tab = (rows, cols, cells, cls = "") => `<table class="${cls}"><tr><th></th>${cols.map(c => `<th>${c}</th>`).join("")}</tr>${rows.map((r, i) => `<tr><th>${r}</th>${cells[i].map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const M$ = a => a.map(x => `$${x}$`), rel = (R, rn, cn) => tab(M$(rn), M$(cn), R.map(r => r.map(v => `$${F(v)}$`)), "rel");
  const pieces = rows => `<table class="pw">${rows.map(([e, c]) => `<tr><td>$${e}$</td><td>${c ? `$${c}$` : "otherwise"}</td></tr>`).join("")}</table>`;
  const cap = s => s[0].toUpperCase() + s.slice(1);

  function kit(seed) {
    const r = rng(seed), int = (a, b) => a + Math.floor(r() * (b - a + 1)), one = a => a[int(0, a.length - 1)];
    const vals = (k, lo = 1, hi = 9) => { const a = []; while (a.length < k) { const v = int(lo, hi) / 10; if (!a.includes(v)) a.push(v); } return a; };
    return { r, int, one, vals, chance: p => r() < p };
  }
  // hedges and "not", applied from the inside out
  const HF = { very: "μ_{very}(x)=μ(x)^2", somewhat: "μ_{somewhat}(x)=sqrt(μ(x))", extremely: "μ_{extremely}(x)=μ(x)^3" };
  function modify(v, mod, name, names, comp = "basic") {
    const steps = []; let label = name;
    for (const wd of mod ? mod.split(" ").reverse() : []) {
      const f = { very: [a => a * a, a => `${a}^2`], extremely: [a => a ** 3, a => `${a}^3`], somewhat: [Math.sqrt, a => `sqrt(${a})`], not: [C[comp].v, a => C[comp].s(a)] }[wd];
      label = wd + " " + label;
      const nv = v.map(a => r4(f[0](a)));
      steps.push(`<b>${cap(label)}:</b> ` + nv.map((a, i) => `$μ(${names[i]})=${f[1](F(v[i]))}=${F(a)}$`).join(", "));
      v = nv;
    }
    return { v, steps, label };
  }
  const hedgeText = mods => { const u = [...new Set(mods.join(" ").split(" "))].filter(x => HF[x]); return u.length ? ` Use ${u.map(x => `$${HF[x]}$`).join(" and ")}.` : ""; };
  // the largest-of-minimums step used by GMP, GMT and the syllogism
  const supmin = (fact, M, names, sym) => { const ans = M.map(c => r4(Math.max(...c.map((x, i) => Math.min(fact[i], x))))); return { ans, steps: M.map((c, j) => `$μ_{${sym}}(${names[j]})=max{${c.map((x, i) => `min[${F(fact[i])},${F(x)}]`).join(",")}}=max[${c.map((x, i) => F(Math.min(fact[i], x))).join(",")}]=${F(ans[j])}$`) }; };
  const tr = M => M[0].map((_, j) => M.map(x => x[j]));
  const dull = a => new Set(a.map(F)).size === 1;
  const close = (P, Q) => P.some(p => Q.some(q => p !== q && Math.abs(p - q) < 2e-3));       // Gödel must not hang on a rounding error

  // ---------------------------------------------------------------- shared question parts
  const LET = [["a", "A", "b", "B"], ["x", "A", "y", "B"], ["v", "V", "w", "W"], ["p", "P", "q", "Q"], ["m", "M", "n", "N"]];
  function rule1(k, imp) {
    const [l1, A, l2, B] = k.one(LET), m = k.int(2, 3), n = m === 2 ? 3 : k.int(2, 3), a = k.vals(m), b = k.vals(n);
    const m1 = k.one(["", "", "not", "very", "somewhat", "not very"]), m2 = k.one(["", "", "", "not", "very"]);
    const comp = /not/.test(m1 + m2) ? k.one(["basic", "basic", "sug1", "sug2"]) : "basic", rn = nm(l1, m), cn = nm(l2, n);
    const u = modify(a, m1, A, rn, comp), t = modify(b, m2, B, cn, comp);
    if (imp === "godel" && close(u.v, t.v)) return null;
    const R = u.v.map(p => t.v.map(q => r4(I[imp].v(p, q))));
    if (dull(R.flat())) return null;
    const rule = `IF ${l1} is ${m1 ? m1 + " " : ""}${A} THEN ${l2} is ${m2 ? m2 + " " : ""}${B}`;
    const q = `Let $${A}=${fs(a, rn)}$ and $${B}=${fs(b, cn)}$. Construct the fuzzy relation for “${rule}” using the ${I[imp].n} implication ${impF(imp)}.` +
      (/not/.test(m1 + m2) ? ` Use the ${C[comp].n}${C[comp].f ? ` $${C[comp].f}$` : ""} for “not”.` : "") + hedgeText([m1, m2]);
    const steps = [...u.steps, ...t.steps, `<b>${I[imp].n} implication</b> for every pair:`,
      tab(rn.map((x, i) => `$${x}$ ($${F(u.v[i])}$)`), cn.map((x, i) => `$${x}$ ($${F(t.v[i])}$)`), u.v.map(p => t.v.map(q => cell(imp, p, q))))];
    return { l1, A, l2, B, rn, cn, R, q, steps, rule, final: rel(R, rn, cn), data: { sets: [a, b], mods: [m1, m2], comp, imp } };
  }
  function rule2(k, imp) {
    const [x, A, y, B, z, D] = k.one([["a", "A", "b", "B", "c", "C"], ["x", "A", "y", "B", "z", "C"], ["p", "P", "q", "Q", "r", "R"]]);
    const a = k.vals(2), b = k.vals(2), c = k.vals(2), and = k.chance(.7), key = k.one(Object.keys(and ? T : S)), op = (and ? T : S)[key];
    const an = nm(x, 2), bn = nm(y, 2), cn = nm(z, 2), rn = pr2(an, bn);
    const join = (u, v, t) => { const o = [], ln = []; u.forEach((p, i) => v.forEach((q, j) => { const g = r4(op.v(p, q)); o.push(g); ln.push(`$${t}${rn[2 * i + j]}=${op.s(F(p), F(q))}=${F(g)}$`); })); return { o, ln }; };
    const J = join(a, b, "μ_{FP₁}");
    if (imp === "godel" && close(J.o, c)) return null;
    const R = J.o.map(p => c.map(q => r4(I[imp].v(p, q))));
    if (dull(R.flat())) return null;
    const wd = and ? "and" : "or", rule = `IF ${x} is ${A} ${wd} ${y} is ${B} THEN ${z} is ${D}`;
    const q = `Let $${A}=${fs(a, an)}$, $${B}=${fs(b, bn)}$ and $${D}=${fs(c, cn)}$. Construct the fuzzy relation for “${rule}” using the ${op.n} $${op.f}$ for “${wd}” and the ${I[imp].n} implication ${impF(imp)}.`;
    const steps = [`<b>IF part</b> (“${wd}” with the ${op.n}):`, ...J.ln, `<b>${I[imp].n} implication</b> for every pair:`,
      tab(rn.map((e, i) => `$${e}$ ($${F(J.o[i])}$)`), cn.map((e, i) => `$${e}$ ($${F(c[i])}$)`), J.o.map(p => c.map(v => cell(imp, p, v))))];
    return { x, A, y, B, z, D, an, bn, rn, cn, R, q, steps, join, op, wd, final: rel(R, rn, cn), data: { sets: [a, b, c], and, op: key, imp } };
  }
  const givenRel = (k, l1, A, l2, B) => { const m = k.int(2, 3), n = k.int(2, 3), R = Array.from({ length: m }, () => Array.from({ length: n }, () => k.int(1, 10) / 10)); return { l1, A, l2, B, rn: nm(l1, m), cn: nm(l2, n), R }; };

  // ---------------------------------------------------------------- continuous membership functions
  function shape(k, cover, most) {
    const t = k.one(["up", "down", "tri", "tri", "upflat", "flatdown", "trap"].filter(x => (x === "trap" ? 3 : x === "up" || x === "down" ? 1 : 2) <= most)), a = cover ? 0 : k.int(1, 2), g = () => k.int(2, 5);
    const parts = { up: ["up"], down: ["down"], tri: ["up", "down"], upflat: ["up", "one"], flatdown: ["one", "down"], trap: ["up", "one", "down"] }[t]; let p = a;
    const ps = parts.map(t => { const lo = p; p += g(); return { t, lo, hi: p }; });
    return { ps, end: cover ? p : p + k.int(1, 2) };
  }
  const ends = (p, v) => p.t === "up" ? [p.lo ? `${v}-${p.lo}` : v, p.hi - p.lo] : [`${p.hi}-${v}`, p.hi - p.lo];
  const pe = (p, v) => p.t === "one" ? "1" : p.t === "zero" ? "0" : (([n, d]) => `(${n})/${d}`)(ends(p, v));
  const pv = (p, x) => p.t === "one" ? 1 : p.t === "zero" ? 0 : (p.t === "up" ? x - p.lo : p.hi - x) / (p.hi - p.lo);
  const flip = p => ({ ...p, t: { up: "down", down: "up", one: "zero", zero: "one" }[p.t] });
  const reg = (p, v) => `${p.lo}<=${v}<=${p.hi}`;
  const prod = l => { const q = l.filter(([p]) => p.t !== "one"); if (!q.length) return "1"; const e = q.map(([p, v]) => ends(p, v)); return `(${e.map(x => q.length > 1 ? w(x[0]) : x[0]).join("*")})/${e.reduce((s, x) => s * x[1], 1)}`; };
  function simp(kind, a, b) {           // symbolic operator with the easy 0/1 cases already simplified
    if (kind === "min" || kind === "AP") return a === "1" ? b : b === "1" ? a : T[kind].s(a, b);
    if (kind === "max" || kind === "AS") return a === "1" || b === "1" ? "1" : S[kind].s(a, b);
    const mam = kind === "mmin" || kind === "mprod";
    if (a === "0") return mam ? "0" : "1";
    if (a === "1") return b;
    if (b === "1") return mam ? a : kind === "zadeh" ? `max{${a},1-${w(a)}}` : "1";
    if (b === "0") return mam ? "0" : `1-${w(a)}`;
    return I[kind].s(a, b);
  }
  const defn = (A, v, s) => `$μ_{${A}}(${v})$ on $${v}∈[0,${s.end}]$:` + pieces([...s.ps.map(p => [pe(p, v), reg(p, v)]), ...(s.ps[0].lo > 0 || s.ps[s.ps.length - 1].hi < s.end ? [["0", ""]] : [])]);
  const inside = (k, p) => p.hi - p.lo > 1 ? k.int(p.lo + 1, p.hi - 1) : p.lo + .5;

  // ---------------------------------------------------------------- classical and fuzzy logic formulas
  function parseL(s) {
    let i = 0; const at = () => { const c = s[i++]; if (c === "¬") return { o: "¬", a: at() }; if (c === "(") { const n = bin(); i++; return n; } return { o: c }; };
    const bin = () => { const a = at(); return "∧∨→↔".includes(s[i]) && s[i] ? { o: s[i++], a, b: at() } : a; }; return bin();
  }
  const show = (n, top = true) => !n.a ? n.o : n.o === "¬" ? "¬" + show(n.a, false) : top ? show(n.a, false) + n.o + show(n.b, false) : `(${show(n)})`;
  const subs = (n, out = []) => { if (n.a) { subs(n.a, out); if (n.b) subs(n.b, out); if (!out.some(m => show(m) === show(n))) out.push(n); } return out; };
  const FORM = ["(p∧(p→q))→q", "(¬q∧(p→q))→¬p", "(p→q)↔(¬p∨q)", "(p→q)↔(q→p)", "(p∨q)→p", "(p∧q)→p", "p→(p∨q)", "(p∧¬p)∨q", "(p→q)∧(p∧¬q)", "¬(p∧q)↔(¬p∨¬q)", "¬(p∨q)↔(¬p∧¬q)", "(p→q)↔(¬q→¬p)", "(q∧(p→q))→p", "(¬p∧(p→q))→¬q", "(p∧q)∧¬(p∨q)", "((p→q)∧(q→r))→(p→r)", "(p→r)→((p→q)∧(q→r))", "(p∨q)∧¬p"];
  const FZ = ["(p∧¬q)∨r", "¬(p∨q)∧r", "(p∧q)→r", "p→(q∨r)", "¬p∨(q∧r)", "(p∨¬r)∧q", "(¬p∧q)→r", "¬(p∧r)∨¬q", "(p∨q)→¬r", "(p→q)∧(q→r)", "(¬p∨q)→r", "p∧(q→¬r)", "¬(p→q)∨r", "(p→¬q)∨r", "(p∨q)∧(¬q∨r)", "(p∧q)∨(¬p∧r)", "¬q→(p∧r)", "(p∨q)→(q∧r)", "¬(p∨¬q)∨r", "(¬p∧¬q)∨r"];
  // a new formula: a listed one with its letters exchanged or negated, or two random brackets joined together
  function formula(k) {
    if (k.chance(.4)) {
      const f = k.one(FORM), vars = [..."pqr"].filter(v => f.includes(v)), to = [...vars], flipped = vars.map(() => k.chance(.35));
      for (let i = to.length - 1; i > 0; i--) { const j = k.int(0, i); [to[i], to[j]] = [to[j], to[i]]; }
      return f.replace(/(¬?)([pqr])/g, (_, n, v) => { const i = vars.indexOf(v); return (!!n !== flipped[i] ? "¬" : "") + to[i]; });
    }
    const vars = k.chance(.4) ? ["p", "q", "r"] : ["p", "q"], lit = v => (k.chance(.3) ? "¬" : "") + v, op = () => k.one(["∧", "∨", "→"]);
    const side = () => { const a = k.one(vars), b = k.one(vars.filter(v => v !== a)); return `(${lit(a)}${op()}${lit(b)})`; };
    return `${side()}${k.one(["∧", "∨", "→", "↔"])}${side()}`;
  }

  // ---------------------------------------------------------------- true or false bank: [statement, answer, reason]
  const TF4 = [
    ["A linguistic variable takes words or phrases as its values.", 1, "For example, temperature can be cold, warm or hot."],
    ["In “the speed is fast”, the word “speed” is the linguistic value.", 0, "“Speed” is the linguistic variable. “Fast” is its value."],
    ["A linguistic variable is described by the quadruple $(X,T,U,M)$, where $T$ is the set of linguistic values.", 1, "$X$ is the name, $U$ is the universe and $M$ gives the fuzzy set for each word."],
    ["Linguistic variables and linguistic hedges are the same thing.", 0, "A hedge is a word, such as “very”, that changes the meaning of a linguistic value."],
    ["The hedge “very” with $μ(x)^2$ never increases a membership value.", 1, "For a value between 0 and 1, the square is never larger than the value."],
    ["The hedge “somewhat” with $sqrt(μ(x))$ lowers every membership value.", 0, "The square root of a value between 0 and 1 is at least as large as the value."],
    ["“Not very A” and “very not A” always give the same fuzzy set.", 0, "If $μ=0.6$, “not very” gives $1-0.6^2=0.64$, but “very not” gives $(1-0.6)^2=0.16$."],
    ["The hedge “very” does not change a membership value of 0 or 1.", 1, "$0^2=0$ and $1^2=1$."],
    ["“Slow” and “fast” are atomic terms of the linguistic variable speed.", 1, "Each is a single basic word, with no connective or hedge."],
    ["“Not slow and not fast” is an atomic fuzzy proposition.", 0, "It joins terms with “not” and “and”, so it is compound."],
    ["In a compound fuzzy proposition, “or” is represented by an s-norm.", 1, "“And” uses a t-norm, “or” uses an s-norm and “not” uses a complement."],
    ["All implication operators give the same relation for the same IF-THEN rule.", 0, "With 0.7 and 0.4, Lukasiewicz gives 0.7 but Mamdani Min gives 0.4."],
    ["Under the Mamdani Min implication, an IF part with membership 0 gives the value 0.", 1, "$min[0,b]=0$ for every $b$."],
    ["Under the Dienes-Rescher implication, an IF part with membership 0 gives the value 1.", 1, "$max[1-0,b]=1$ for every $b$."],
    ["The Gödel implication gives 1 when the IF membership is greater than the THEN membership.", 0, "It gives 1 when the IF membership is less than or equal to the THEN membership."],
    ["A fuzzy IF-THEN rule can be written as a fuzzy relation on the product of the two universes.", 1, "The relation has one value for every pair $(x,y)$."],
  ], TF5 = [
    ["In classical logic, a proposition is either true or false.", 1, "Classical logic uses only the truth values 1 and 0."],
    ["In fuzzy logic, a truth value can be any number from 0 to 1.", 1, "This is how fuzzy logic extends classical logic."],
    ["$p→q$ is false when $p$ is false and $q$ is true.", 0, "$p→q$ is false only when $p$ is true and $q$ is false."],
    ["A formula that is true for every combination of truth values is a tautology.", 1, "This is the definition of a tautology."],
    ["$p∧¬p$ is a tautology.", 0, "It is always false, so it is a contradiction."],
    ["$(p∧q)→p$ is a tautology.", 1, "If $p∧q$ is true then $p$ is true, so the implication is never false."],
    ["Modus ponens uses “x is A” and “IF x is A THEN y is B” to conclude “y is B”.", 1, "The IF part is given, so the THEN part follows."],
    ["Modus tollens uses “y is B” to conclude “x is A”.", 0, "It uses “y is not B” to conclude “x is not A”."],
    ["Generalized Modus Ponens can be used only when the given fact $A'$ is equal to $A$.", 0, "It is designed for a fact $A'$ that may differ from $A$."],
    ["Generalized Modus Tollens starts from a statement about the THEN part.", 1, "It is given “y is B′” and concludes “x is A′”."],
    ["The hypothetical syllogism joins “IF x is A THEN y is B” and “IF y is B THEN z is C”.", 1, "The conclusion is “IF x is A THEN z is C”."],
    ["The compositional rule of inference in this course takes the smallest of the maximums.", 0, "It takes the largest of the minimums (sup-min)."],
    ["In Generalized Modus Ponens, the conclusion is a fuzzy set on the universe of the THEN part.", 1, "The answer is “y is B′”."],
    ["$p↔q$ is true when $p$ and $q$ have different truth values.", 0, "It is true only when both have the same truth value."],
  ];
  const EX4 = [
    ["linguistic variable", "A variable whose values are words or phrases, where each word is a fuzzy set on a numerical universe.", "Speed of a car, with the values slow, medium and fast."],
    ["linguistic hedge", "A word that changes the meaning of a linguistic value by changing its membership values.", "“Very” in “very tall”, with $μ_{very}(x)=μ(x)^2$."],
    ["compound fuzzy proposition", "Two or more fuzzy propositions joined by “and”, “or” or “not”.", "The room is hot and the fan is not fast."],
    ["fuzzy IF-THEN rule", "A conditional statement whose IF part and THEN part are fuzzy propositions.", "IF the road is wet THEN the speed is slow."],
  ], EX5 = [
    ["tautology", "A formula that is true for every combination of truth values.", "$p∨¬p$."],
    ["Generalized Modus Ponens", "From “x is A′” and “IF x is A THEN y is B”, infer “y is B′”. The closer A′ is to A, the closer B′ is to B.", "IF a tomato is red THEN it is ripe. This tomato is very red, so it is very ripe."],
    ["Generalized Modus Tollens", "From “y is B′” and “IF x is A THEN y is B”, infer “x is A′”. The more B′ differs from B, the more A′ differs from A.", "IF it rains heavily THEN the road is very wet. The road is only slightly wet, so the rain was not heavy."],
    ["Generalized Hypothetical Syllogism", "From “IF x is A THEN y is B” and “IF y is B′ THEN z is C”, infer “IF x is A THEN z is C′”.", "IF it rains heavily THEN the game is cancelled. IF the game is cancelled THEN we go home early. So, IF it rains heavily THEN we go home early."],
  ];
  const SCN = [["phones", "p", "Cheap", "Powerful", "phone"], ["cafes", "c", "Quiet", "Near", "cafe"], ["laptops", "t", "Light", "Fast", "laptop"], ["rooms", "r", "Clean", "Spacious", "room"], ["bicycles", "b", "Strong", "Affordable", "bicycle"], ["internet plans", "s", "Affordable", "Reliable", "plan"], ["part-time jobs", "j", "Flexible", "Interesting", "job"]];
  const WHO = ["Aina", "Farid", "Mei Ling", "Kumar", "Siti", "Daniel"];

  // ---------------------------------------------------------------- topics
  function concepts(TF, EX) {
    return k => {
      const pick = []; while (pick.length < 4) { const s = k.one(TF); if (!pick.includes(s)) pick.push(s); }
      const n = pick.filter(s => s[1]).length; if (!n || n === 4) return null;
      const e = k.one(EX), tag = i => ["i", "ii", "iii", "iv"][i] + ") ";
      return { q: `(a) State whether each statement is TRUE or FALSE.${pick.map((s, i) => `<div>${tag(i)}${s[0]}</div>`).join("")}<div class="gap">(b) Explain the term “${e[0]}” and give ONE example.</div>`,
        steps: ["<b>(a)</b>", ...pick.map((s, i) => `${tag(i)}<b>${s[1] ? "TRUE" : "FALSE"}</b>. ${s[2]}`), `<b>(b)</b> ${e[1]}`, `<b>Example:</b> ${e[2]}`], final: "", data: { tf: pick.map(s => s[1]) } };
    };
  }
  const TOPICS = {
    c4: { ch: 4, t: "Concepts: true or false, explain", mk: concepts(TF4, EX4) },
    prop: { ch: 4, t: "Fuzzy propositions", mk: k => {
      const a = [["x", "A"], ["y", "B"], ["z", "C"]].map(([v, A]) => ({ v, A, m: k.one(["", "", "not", "very", "somewhat", "extremely"]) }));
      const st = k.one(["not(a and b) or c", "(a or b) and c", "(a and b) or c", "not(a or b) and c", "(a and b) and c", "not(a and b) and c", "(a or b) or c", "not(a or b) or c"]);
      const neg = st.startsWith("not"), in1 = st.includes("a and b") ? "and" : "or", out = st.endsWith("and c") ? "and" : "or";
      const wd = x => `${x.v} is ${x.m ? x.m + " " : ""}${x.A}`, hasOr = in1 === "or" || out === "or", hasAnd = in1 === "and" || out === "and", hasNot = neg || a.some(x => x.m === "not");
      const [t2, s2] = k.one(in1 === out ? [["AP", "AS"]] : [["AP", "AS"], ["AP", "ES"], ["AP", "max"], ["EP", "ES"], ["EP", "AS"], ["EP", "max"]]);
      const at = x => { const m = `μ_{${x.A}}(${x.v})`; return x.m === "not" ? `1-${m}` : x.m === "very" ? `${m}^2` : x.m === "extremely" ? `${m}^3` : x.m === "somewhat" ? `sqrt(${m})` : m; };
      const build = (t, s) => { const op = o => (o === "and" ? T[t] : S[s]).s, u = op(in1)(at(a[0]), at(a[1])), v = neg ? `1-${w(u)}` : u; return { u, v, e: op(out)(v, at(a[2])) }; };
      const nmz = (t, s) => [hasAnd && T[t].n + (t === "min" ? "" : ` $${T[t].f}$`), hasOr && S[s].n + (s === "max" ? "" : ` $${S[s].f}$`), hasNot && "basic fuzzy complement"].filter(Boolean).join(", ");
      const go = (t, s, l) => { const b = build(t, s); return [`<b>${l})</b> Inside the first bracket (“${in1}”): $${b.u}$`, ...(neg ? [`Apply “not”: $${b.v}$`] : []), `Join with the last part (“${out}”): $μ(x,y,z)=${b.e}$`]; };
      return { q: `Determine the membership function of the fuzzy proposition<div class="mid">“${neg ? "not " : ""}(${wd(a[0])} ${in1} ${wd(a[1])}) ${out} (${wd(a[2])})”</div>using<div>i) ${nmz("min", "max")};</div><div>ii) ${nmz(t2, s2)}.</div>` + hedgeText(a.map(x => x.m)),
        steps: ["Work from the inside out.", ...go("min", "max", "i"), ...go(t2, s2, "ii")], final: `<div>i) $μ(x,y,z)=${build("min", "max").e}$</div><div>ii) $μ(x,y,z)=${build(t2, s2).e}$</div>`,
        data: { mods: a.map(x => x.m), neg, in1, out, ops: [["min", "max"], [t2, s2]] } }; } },
    hedge: { ch: 4, t: "Hedges and decision making", mk: k => {
      const [many, l, A, B, one] = k.one(SCN), n = nm(l, 4), a = k.vals(4), b = k.vals(4), sk = k.one(Object.keys(S)), tk = k.one(Object.keys(T));
      const mods = ["very", "somewhat", "not", "not very", "not somewhat", "somewhat not", "extremely"], m = [k.one(mods), k.one(["", ...mods]), k.one(["", "very", "somewhat"]), k.one(["very", "somewhat"])];
      const u = modify(a, m[0], A, n), v = modify(b, m[1], B, n), u2 = modify(a, m[2], A, n), v2 = modify(b, m[3], B, n);
      const c = u.v.map((x, i) => r4(S[sk].v(x, v.v[i]))), d = u2.v.map((x, i) => r4(T[tk].v(x, v2.v[i]))), top = [...d].sort((x, y) => y - x);
      if (top[0] - top[1] < .005 || dull(c)) return null;
      const best = d.indexOf(top[0]), ph = (m, A) => (m ? m + " " : "") + A;
      return { q: `Four ${many} are rated by $${A}=${fs(a, n)}$ and $${B}=${fs(b, n)}$.${hedgeText(m)} Use the basic fuzzy complement for “not”.<div>i) Find the fuzzy set “${ph(m[0], A)} or ${ph(m[1], B)}” using the ${S[sk].n} $${S[sk].f}$.</div><div>ii) ${WHO[k.int(0, 5)]} wants a ${one} that is “${ph(m[2], A)} and ${ph(m[3], B)}”. Use the ${T[tk].n} $${T[tk].f}$ to decide which ${one} to choose.</div>`,
        steps: ["<b>i)</b>", ...u.steps, ...v.steps, `<b>Or:</b>`, ...c.map((x, i) => `$μ(${n[i]})=${S[sk].s(F(u.v[i]), F(v.v[i]))}=${F(x)}$`), "<b>ii)</b>", ...[...u2.steps, ...v2.steps].filter(x => !u.steps.includes(x) && !v.steps.includes(x)), `<b>And:</b>`, ...d.map((x, i) => `$μ(${n[i]})=${T[tk].s(F(u2.v[i]), F(v2.v[i]))}=${F(x)}$`)],
        final: `<div>i) $${fs(c, n)}$</div><div>ii) $${fs(d, n)}$. The largest value is $${F(top[0])}$, so choose $${n[best]}$.</div>`, data: { sets: [a, b], mods: m, s: sk, t: tk, best } }; } },
    rule1: { ch: 4, t: "IF-THEN rule, discrete", imp: 1, mk: (k, imp) => { const r = rule1(k, imp); return r && { q: r.q, steps: r.steps, final: r.final, data: r.data }; } },
    rule2: { ch: 4, t: "IF-THEN rule with two inputs", imp: 1, mk: (k, imp) => { const r = rule2(k, imp); return r && { q: r.q, steps: r.steps, final: r.final, data: r.data }; } },
    unknown: { ch: 4, t: "Finding unknown membership values", imps: ["mmin", "luk", "dienes", "reich"], mk: (k, imp) => {
      const g = ["α", "β", "γ"], n = imp === "reich" ? 2 : k.int(2, 3), m = imp === "reich" ? 2 : k.int(2, 3), c = k.vals(m, 2, 9), d = k.vals(n, 1, 9), rn = nm("c", m), cn = nm("d", n);
      const R = c.map(p => d.map(q => r4(I[imp].v(p, q)))), kap = imp === "reich", cs = c.map((x, i) => kap && i ? `κ/${rn[i]}` : `${F(x)}/${rn[i]}`).join("+");
      const q = `Let $C=${cs}$ and $D=${cn.map((x, i) => `${g[i]}/${x}`).join("+")}$. The rule “IF c is C THEN d is D” with the ${I[imp].n} implication ${impF(imp)} gives the relation${rel(R, rn, cn)}${kap ? `Determine ${["α", "β", "κ"].map(x => `$${x}$`).join(", ")}.` : `Determine all possible values of ${g.slice(0, n).map(x => `$${x}$`).join(", ")}.`}`;
      const steps = [], ans = [];
      if (kap) {
        d.forEach((v, j) => { steps.push(`Cell $(c_1,${cn[j]})$: $1-${F(c[0])}+${F(c[0])}*${g[j]}=${F(R[0][j])}$, so $${g[j]}=(${F(R[0][j])}-${F(1 - c[0])})/${F(c[0])}=${F(v)}$`); ans.push([v, v]); });
        const j = d[0] < 1 ? 0 : 1;
        steps.push(`Cell $(c_2,d_1)$: $1-κ+${F(d[j])}*κ=${F(R[1][j])}$, so $κ=(1-${F(R[1][j])})/(1-${F(d[j])})=${F(c[1])}$`, `<b>Check</b> with $(c_2,d_2)$: $1-${F(c[1])}+${F(c[1])}*${F(d[1])}=${F(R[1][1])}$`); ans.push([c[1], c[1]]);
      } else d.forEach((v, j) => {
        let lo = 0, hi = 1; const y = g[j];
        c.forEach((p, i) => {
          const r = R[i][j], at = `Cell $(${rn[i]},${cn[j]})$: `, s = I[imp].s(F(p), y); let fix = null;
          if (imp === "mmin") { if (r < p) fix = r; else lo = Math.max(lo, p); steps.push(`${at}$${s}=${F(r)}$, so $${fix === null ? `${F(p)}<=${y}` : `${y}=${F(r)}`}$`); }
          if (imp === "luk") { if (r < 1) fix = r4(r - 1 + p); else lo = Math.max(lo, p); steps.push(`${at}$${s}=${F(r)}$, so $${fix === null ? `${F(p)}<=${y}` : `${y}=${F(r)}-1+${F(p)}=${F(fix)}`}$`); }
          if (imp === "dienes") { const u = r4(1 - p); if (r > u) fix = r; else hi = Math.min(hi, u); steps.push(`${at}$${s}=max[${F(u)},${y}]=${F(r)}$, so $${fix === null ? `${y}<=${F(u)}` : `${y}=${F(r)}`}$`); }
          if (fix !== null) lo = hi = fix;
        });
        ans.push([lo, hi]);
      });
      const nmq = kap ? ["α", "β", "κ"] : g;
      return { q, steps: [...(kap ? [] : ["Solve one column at a time. Every cell must hold."]), ...steps], final: ans.map(([l, h], i) => `<div>${l === h ? `$${nmq[i]}=${F(l)}$` : `$${F(l)}<=${nmq[i]}<=${F(h)}$`}</div>`).join(""), data: { imp, c, R, ans, kap } }; } },
    cont2: { ch: 4, t: "Continuous rule, two variables", imps: ["zadeh", "dienes", "luk", "reich", "mmin", "mprod"], mk: (k, imp) => {
      const A = shape(k, true, 3), B = shape(k, true, 2), nA = k.chance(.35), nB = !nA && k.chance(.35), pa = A.ps.map(p => nA ? flip(p) : p), pb = B.ps.map(p => nB ? flip(p) : p);
      const e = (p, q) => imp === "mprod" && p.t !== "zero" && q.t !== "zero" ? prod([[p, "x"], [q, "y"]]) : simp(imp, pe(p, "x"), pe(q, "y"));
      const rows = pa.flatMap(p => pb.map(q => [e(p, q), `${reg(p, "x")},${reg(q, "y")}`])), i = k.int(0, pa.length - 1), j = k.int(0, pb.length - 1), x = inside(k, pa[i]), y = inside(k, pb[j]), u = r4(pv(pa[i], x)), v = r4(pv(pb[j], y));
      if (rows.length < 2) return null;
      const lab = (s, n) => (n ? "not " : "") + s, neg = (n, s, L, ps, v) => n ? [`<b>Complement:</b> $μ_{not ${L}}(${v})=1-μ_{${L}}(${v})$, piece by piece:`, pieces(ps.map(p => [pe(p, v), reg(p, v)]))] : [];
      return { q: `The fuzzy sets A and B are defined by<div class="two"><div>${defn("A", "x", A)}</div><div>${defn("B", "y", B)}</div></div><div>i) Obtain the membership function of “IF x is ${lab("A", nA)} THEN y is ${lab("B", nB)}” using the ${I[imp].n} implication ${impF(imp)}.${nA || nB ? " Use the basic fuzzy complement for “not”." : ""}</div><div>ii) Find its value at $x=${x}$, $y=${y}$.</div>`,
        steps: [...neg(nA, A, "A", pa, "x"), ...neg(nB, B, "B", pb, "y"), `<b>i)</b> Put each pair of pieces into the ${I[imp].n} formula:`, pieces(rows), `<b>ii)</b> The point is in $${reg(pa[i], "x")}$ and $${reg(pb[j], "y")}$.`, `$μ_{${lab("A", nA)}}(${x})=${num(pa[i], x)}${F(u)}$ and $μ_{${lab("B", nB)}}(${y})=${num(pb[j], y)}${F(v)}$`],
        final: `<div>i) As in the table above.</div><div>ii) $${I[imp].s(F(u), F(v))}=${F(I[imp].v(u, v))}$</div>`, data: { sh: [A, B], neg: [nA, nB], imp, pt: [x, y], val: r4(I[imp].v(u, v)) } }; } },
    cont3: { ch: 4, t: "Continuous rule, three variables", imps: ["dienes", "reich", "luk", "mmin", "mprod"], mk: (k, imp) => {
      const and = k.chance(.7), mam = imp[0] === "m", cover = !(mam && and), op = and ? k.one(["min", "AP"]) : "max", D = [shape(k, cover, 2), shape(k, cover, 2), shape(k, cover && !mam || !mam, 2)];
      if (mam && !and) D[2] = shape(k, false, 2);
      const [M, N, P] = D, ap = op === "AP"; if (M.ps.length * N.ps.length * P.ps.length > 8) return null;
      const f1 = (p, q) => ap ? prod([[p, "x"], [q, "y"]]) : simp(op, pe(p, "x"), pe(q, "y")), f = (p, q, r) => ap && imp === "mprod" ? prod([[p, "x"], [q, "y"], [r, "z"]]) : simp(imp, f1(p, q), pe(r, "z"));
      const ab = M.ps.flatMap(p => N.ps.map(q => [f1(p, q), `${reg(p, "x")},${reg(q, "y")}`])), rows = M.ps.flatMap(p => N.ps.flatMap(q => P.ps.map(r => [f(p, q, r), `${reg(p, "x")},${reg(q, "y")},${reg(r, "z")}`])));
      const ch = [k.one(M.ps), k.one(N.ps), k.one(P.ps)], pt = ch.map(p => inside(k, p)), u = ch.map((p, i) => r4(pv(p, pt[i]))), O = (and ? T : S)[op], g = r4(O.v(u[0], u[1])), val = r4(I[imp].v(g, u[2])), V = "xyz";
      const zero = mam && rows.length && D.some(s => s.ps[0].lo > 0 || s.ps[s.ps.length - 1].hi < s.end);
      return { q: `The fuzzy sets M, N and P are defined by<div class="two">${D.map((s, i) => `<div>${defn("MNP"[i], V[i], s)}</div>`).join("")}</div><div>i) Obtain the membership function of “IF x is M ${and ? "and" : "or"} y is N THEN z is P” using the ${O.n} $${O.f}$ and the ${I[imp].n} implication ${impF(imp)}.</div><div>ii) Find its value at $x=${pt[0]}$, $y=${pt[1]}$, $z=${pt[2]}$.</div>`,
        steps: [`<b>i) Step 1:</b> join M and N with the ${O.n}:`, pieces([...ab, ...(cover ? [] : [["0", ""]])]), `<b>Step 2:</b> put each piece into the ${I[imp].n} formula:`, pieces([...rows, ...(zero ? [["0", ""]] : [])]), "<b>ii)</b> " + ch.map((p, i) => `$μ_{${"MNP"[i]}}(${pt[i]})=${num(p, pt[i])}${F(u[i])}$`).join(", "), `IF part: $${O.s(F(u[0]), F(u[1]))}=${F(g)}$`],
        final: `<div>i) As in Step 2 above.</div><div>ii) $${I[imp].s(F(g), F(u[2]))}=${F(val)}$</div>`, data: { sh: D, and, op, imp, pt, val } }; } },
    c5: { ch: 5, t: "Concepts: true or false, explain", mk: concepts(TF5, EX5) },
    truth: { ch: 5, t: "Truth tables and tautologies", mk: k => {
      const s = formula(k), n = parseL(s), vars = [..."pqr"].filter(v => s.includes(v)), sb = subs(n), rows = Array.from({ length: 2 ** vars.length }, (_, i) => vars.map((_, j) => !(i >> (vars.length - 1 - j) & 1)));
      const ev = (n, e) => !n.a ? e[n.o] : n.o === "¬" ? !ev(n.a, e) : n.o === "∧" ? ev(n.a, e) && ev(n.b, e) : n.o === "∨" ? ev(n.a, e) || ev(n.b, e) : n.o === "→" ? !ev(n.a, e) || ev(n.b, e) : ev(n.a, e) === ev(n.b, e);
      const tb = rows.map(r => { const e = Object.fromEntries(vars.map((v, i) => [v, r[i]])); return [...r, ...sb.map(m => ev(m, e))]; }), last = tb.map(r => r[r.length - 1]), kind = last.every(Boolean) ? "a tautology" : last.some(Boolean) ? "neither a tautology nor a contradiction" : "a contradiction";
      return { q: `Construct the truth table of $${show(n)}$. State whether it is a tautology, a contradiction or neither.`,
        steps: ["Work out one column at a time, from the inside out.", `<table class="tt"><tr>${[...vars, ...sb.map(m => show(m))].map(h => `<th>$${h}$</th>`).join("")}</tr>${tb.map(r => `<tr>${r.map(v => `<td>${v ? "T" : "F"}</td>`).join("")}</tr>`).join("")}</table>`],
        final: `The last column is ${last.every(Boolean) ? "always T" : last.some(Boolean) ? "T in some rows and F in others" : "always F"}, so the formula is <b>${kind}</b>.`, data: { s, cols: [...vars, ...sb.map(m => show(m))], tb, kind } }; } },
    fval: { ch: 5, t: "Fuzzy truth values", imps: ["zadeh", "dienes", "luk", "reich"], mk: (k, imp) => {
      const s = k.one(FZ), n = parseL(s), v = k.vals(3), e = { p: v[0], q: v[1], r: v[2] }, ln = [];
      const val = n => { if (!n.a) return e[n.o]; const a = val(n.a), b = n.b && val(n.b), [x, st] = n.o === "¬" ? [1 - a, `1-${F(a)}`] : n.o === "∧" ? [Math.min(a, b), `min[${F(a)},${F(b)}]`] : n.o === "∨" ? [Math.max(a, b), `max[${F(a)},${F(b)}]`] : [I[imp].v(a, b), I[imp].s(F(a), F(b))]; const L = `$${show(n)}=${st}=${F(x)}$`; if (!ln.includes(L)) ln.push(L); return r4(x); };
      const ans = val(n);
      return { q: `The fuzzy truth values are $p=${v[0]}$, $q=${v[1]}$ and $r=${v[2]}$. Find the truth value of $${show(n)}$. Use min for “and”, max for “or”, $1-a$ for “not”${s.includes("→") ? `, and the ${I[imp].n} implication $"a → b"=${I[imp].s("a", "b")}$` : ""}.`, steps: ["Work from the inside out.", ...ln], final: `The truth value is $${F(ans)}$.`, data: { s, v, imp, ans } }; } },
    gmp: { ch: 5, t: "Generalized Modus Ponens", imp: 1, mk: (k, imp) => infer1(k, imp, true) },
    gmt: { ch: 5, t: "Generalized Modus Tollens", imp: 1, mk: (k, imp) => infer1(k, imp, false) },
    gmp2: { ch: 5, t: "Modus Ponens with two inputs", imp: 1, mk: (k, imp) => infer2(k, imp, true) },
    gmt2: { ch: 5, t: "Modus Tollens with two inputs", imp: 1, mk: (k, imp) => infer2(k, imp, false) },
    ghs: { ch: 5, t: "Generalized Hypothetical Syllogism", mk: k => {
      const a = givenRel(k, "x", "A", "y", "B"), b = { rn: a.cn, cn: nm("z", k.int(2, 3)) }; b.R = b.rn.map(() => b.cn.map(() => k.int(1, 10) / 10));
      const cols = tr(b.R), R = a.R.map(r => cols.map(c => r4(Math.max(...c.map((x, i) => Math.min(r[i], x)))))); if (dull(R.flat())) return null;
      return { q: `Two rules are given by their fuzzy relations.<div class="two"><div>“IF x is A THEN y is B”:${rel(a.R, a.rn, a.cn)}</div><div>“IF y is B′ THEN z is C”:${rel(b.R, b.rn, b.cn)}</div></div>Use the Generalized Hypothetical Syllogism to derive the relation for “IF x is A THEN z is C′”.`,
        steps: ["For each pair $(x,z)$, take the minimum along every $y$, then the maximum:", ...a.R.flatMap((r, i) => cols.map((c, j) => `$μ(${a.rn[i]},${b.cn[j]})=max{${c.map((x, t) => `min[${F(r[t])},${F(x)}]`).join(",")}}=${F(R[i][j])}$`))], final: rel(R, a.rn, b.cn), data: { R1: a.R, R2: b.R } }; } },
  };
  function num(p, x) { return p.t === "one" || p.t === "zero" ? "" : `(${p.t === "up" ? p.lo ? `${x}-${p.lo}` : x : `${p.hi}-${x}`})/${p.hi - p.lo}=`; }
  function infer1(k, imp, fw) {
    const given = k.chance(.35), r = given ? givenRel(k, ...k.one(LET)) : rule1(k, imp); if (!r) return null;
    const { l1, A, l2, B, rn, cn, R } = r, f = k.vals(fw ? rn.length : cn.length), G = fw ? A + "'" : B + "'", H = fw ? B + "'" : A + "'", s = supmin(f, fw ? tr(R) : R, fw ? cn : rn, H), out = fw ? cn : rn;
    if (dull(s.ans)) return null;
    const name = fw ? "Generalized Modus Ponens" : "Generalized Modus Tollens", g = `$${G}=${fs(f, fw ? rn : cn)}$`, i = fw ? l1 : l2, o = fw ? l2 : l1, h = `$μ_{${H}}(${o})=max min[μ_{${G}}(${i}),μ_R(${l1},${l2})]$`.replace("max min[", `"max min"*[`);
    const ask = `Given the statement “${i} is ${G.replace("'", "′")}” where ${g}, use ${name} to derive the conclusion “${o} is ${H.replace("'", "′")}”.`;
    return { q: given ? `The rule “IF ${l1} is ${A} THEN ${l2} is ${B}” is given by the relation${rel(R, rn, cn)}${ask}` : `${r.q}<div class="gap">${ask}</div>`,
      steps: [...(given ? [] : r.steps), `<b>${name}:</b> ${fw ? "work down each column" : "work along each row"}. For each $${o}$, take the largest of the minimums.`, ...s.steps], final: `$${H}=${fs(s.ans, out)}$`, data: { given: given ? R : null, rule: r.data, f, fw } };
  }
  function infer2(k, imp, fw) {
    const r = rule2(k, imp); if (!r) return null; const { x, A, y, B, z, D, an, bn, rn, cn, R } = r;
    if (fw) {
      const a = k.vals(2), b = k.vals(2), J = r.join(a, b, "μ"), s = supmin(J.o, tr(R), cn, D + "'"); if (dull(s.ans)) return null;
      return { q: `${r.q}<div class="gap">Given the statement “${x} is ${A}′ ${r.wd} ${y} is ${B}′” where $${A}'=${fs(a, an)}$ and $${B}'=${fs(b, bn)}$, use Generalized Modus Ponens to derive “${z} is ${D}′”. Use the same operator for “${r.wd}”.</div>`,
        steps: [...r.steps, `<b>Join the given facts</b> (${r.op.n}):`, ...J.ln, "<b>Generalized Modus Ponens:</b> work down each column. Take the largest of the minimums.", ...s.steps], final: `$${D}'=${fs(s.ans, cn)}$`, data: { rule: r.data, a, b, fw } };
    }
    const f = k.vals(2), s = supmin(f, R, rn, "FP₁'"); if (dull(s.ans)) return null;
    return { q: `${r.q}<div class="gap">Given the statement “${z} is ${D}′” where $${D}'=${fs(f, cn)}$, use Generalized Modus Tollens to derive the conclusion about “${x} is ${A}′ ${r.wd} ${y} is ${B}′”.</div>`,
      steps: [...r.steps, "<b>Generalized Modus Tollens:</b> work along each row. Take the largest of the minimums.", ...s.steps.map(l => l.replace(/\(\((.*?)\)\)=/, "($1)="))], final: `$${fs(s.ans, rn)}$`, data: { rule: r.data, f, fw } };
  }
  const impsOf = t => TOPICS[t].imp ? Object.keys(I) : TOPICS[t].imps || [];
  function make(topic, seed, opt = {}) {
    const t = TOPICS[topic], k = kit(Math.imul(seed, 2654435761) ^ Object.keys(TOPICS).indexOf(topic) * 7919), list = impsOf(topic), want = list.includes(opt.imp) ? opt.imp : null;
    for (let i = 0; i < 800; i++) { const imp = want || (list.length ? k.one(list) : null), e = t.mk(k, imp); if (e) return { topic, seed, title: t.t, chapter: t.ch, imp, ...e }; }
    throw Error(`no exercise: ${topic} ${seed}`);
  }
  root.FuzzyGen = { make, render, TOPICS, impsOf, I, supmin };
})(typeof window === "undefined" ? globalThis : window);
