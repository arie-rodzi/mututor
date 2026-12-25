"""Inline SVG figures for the practice questions: discrete fuzzy sets (bar charts), fuzzy relations (heat maps)
and continuous membership functions (line plots). Pure Python, no dependencies; numbers come from the
same data used to build the question, so the picture always matches the text."""
from html import escape
import os
TALL = float(os.environ.get("VIZ_TALL", "1"))

PAL = ["#E8590C", "#0D9488", "#7C3AED", "#2563EB", "#DB2777"]
INK, MUT, GRID = "#0F172A", "#64748B", "#E2E8F0"


def _n(v):
    s = f"{round(v + 0.0, 3):.3f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def _sub(t):
    """x_1 -> x<tspan baseline-shift=sub>1</tspan> for SVG text."""
    if "_" in t:
        a, b = t.split("_", 1)
        return f'{escape(a)}<tspan baseline-shift="sub" font-size="75%">{escape(b.strip("{}"))}</tspan>'
    return escape(t)


def fig(svg, cap):
    import re
    m = re.search(r'viewBox="0 0 (\d+)', svg)
    w = int(m.group(1)) if m else 380
    st = f' style="max-width:{w + 10}px;flex-basis:{min(w, 640)}px"' if w > 400 else ""
    return f'<figure class="vz"{st}>{svg}<figcaption>{cap}</figcaption></figure>'


def bars(sets, labels, title="", best=None, cut=None):
    """sets: list of (name, values). Grouped bars on [0, 1] with value labels."""
    k, n = len(sets), len(labels)
    W, H, L, B, T = max(380, 44 + n * (k * 15 + 16)), int(238 * TALL), 34, 40, 18 + (12 if k > 1 else 0)
    pw, ph = W - L - 10, H - B - T
    gw = pw / n
    bw = min(26, (gw - 14) / k)
    y = lambda v: T + ph * (1 - v)
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(title)}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,Segoe UI,Arial,sans-serif">']
    for t in (0, .25, .5, .75, 1):
        s.append(f'<line x1="{L}" x2="{W - 10}" y1="{y(t):.1f}" y2="{y(t):.1f}" stroke="{GRID}" stroke-width="1"/>'
                 f'<text x="{L - 6}" y="{y(t) + 4:.1f}" font-size="10" fill="{MUT}" text-anchor="end">{_n(t)}</text>')
    for i, lab in enumerate(labels):
        cx = L + gw * i + gw / 2
        x0 = cx - bw * k / 2
        for j, (nm, vals) in enumerate(sets):
            v = vals[i]; c = PAL[j % len(PAL)]
            hi = best is not None and i == best
            s.append(f'<rect x="{x0 + j * bw + 1:.1f}" y="{y(v):.1f}" width="{bw - 2:.1f}" height="{max(ph * v, 0.5):.1f}" rx="3" fill="{c}" opacity="{1 if (best is None or hi) else .45}"/>'
                     + (f'<text x="{x0 + j * bw + bw / 2:.1f}" y="{y(v) - 4:.1f}" font-size="9.5" fill="{INK}" text-anchor="middle" font-weight="{700 if hi else 500}">{_n(v)}</text>' if (k < 3 or j == k - 1) else ""))
        bold = ' font-weight="700"' if best == i else ''
        s.append(f'<text x="{cx:.1f}" y="{H - B + 16}" font-size="12" fill="{INK}" text-anchor="middle" font-style="italic"{bold}>{_sub(lab)}</text>')
        if best == i:
            s.append(f'<text x="{cx:.1f}" y="{H - B + 31}" font-size="10" fill="{PAL[0]}" text-anchor="middle" font-weight="700">best</text>')
    if cut is not None:
        s.append(f'<line x1="{L}" x2="{W - 10}" y1="{y(cut):.1f}" y2="{y(cut):.1f}" stroke="{INK}" stroke-width="1.4" stroke-dasharray="5 4"/>'
                 f'<text x="{W - 12}" y="{y(cut) - 5:.1f}" font-size="11" fill="{INK}" text-anchor="end" font-weight="700">α = {_n(cut)}</text>')
    if k > 1:
        lx = L
        for j, (nm, _) in enumerate(sets):
            s.append(f'<rect x="{lx}" y="2" width="10" height="10" rx="2" fill="{PAL[j % len(PAL)]}"/><text x="{lx + 14}" y="11" font-size="10.5" fill="{INK}">{escape(nm)}</text>')
            lx += 22 + 6.2 * len(nm)
    s.append("</svg>")
    return "".join(s)


def heat(M, rows, cols, name="R"):
    """Fuzzy relation as a shaded grid: darker = stronger membership."""
    r, c = len(M), len(M[0])
    cw, ch, L, T = 52, 34, 40, 34
    W, H = L + cw * c + 8, T + ch * r + 8
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="relation {escape(name)}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,Segoe UI,Arial,sans-serif" style="max-width:{W * 1.25:.0f}px">',
         f'<text x="{L - 8}" y="{T - 12}" font-size="13" fill="{INK}" text-anchor="end" font-weight="700" font-style="italic">{_sub(name)}</text>']
    for j, cl in enumerate(cols):
        s.append(f'<text x="{L + cw * j + cw / 2}" y="{T - 10}" font-size="12" fill="{MUT}" text-anchor="middle" font-style="italic">{_sub(cl)}</text>')
    for i, rl in enumerate(rows):
        s.append(f'<text x="{L - 8}" y="{T + ch * i + ch / 2 + 4}" font-size="12" fill="{MUT}" text-anchor="end" font-style="italic">{_sub(rl)}</text>')
        for j in range(c):
            v = M[i][j]
            s.append(f'<rect x="{L + cw * j + 1}" y="{T + ch * i + 1}" width="{cw - 2}" height="{ch - 2}" rx="5" fill="#E8590C" fill-opacity="{0.08 + 0.82 * v:.2f}"/>'
                     f'<text x="{L + cw * j + cw / 2}" y="{T + ch * i + ch / 2 + 4.5}" font-size="12.5" text-anchor="middle" font-weight="600" fill="{"#fff" if v > .55 else INK}">{_n(v)}</text>')
    s.append("</svg>")
    return "".join(s)


def curve(fn, lo, hi, var="x", name="A", color=0, ticks=None):
    """Continuous membership function sampled finely; shaded area under the curve; corner points labelled on the axis."""
    W, H, L, B, T = 300, int(170 * TALL), 30, 30, 14
    pw, ph = W - L - 12, H - B - T
    X = lambda v: L + pw * (v - lo) / (hi - lo)
    Y = lambda v: T + ph * (1 - v)
    N = 240
    pts = [(lo + (hi - lo) * i / N) for i in range(N + 1)]
    path = " ".join(f"{'M' if i == 0 else 'L'}{X(p):.1f},{Y(max(0, min(1, fn(p)))):.1f}" for i, p in enumerate(pts))
    c = PAL[color % len(PAL)]
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="membership function of {escape(name)}" xmlns="http://www.w3.org/2000/svg" font-family="Inter,Segoe UI,Arial,sans-serif">']
    for t in (0, .5, 1):
        s.append(f'<line x1="{L}" x2="{W - 12}" y1="{Y(t):.1f}" y2="{Y(t):.1f}" stroke="{GRID}"/><text x="{L - 5}" y="{Y(t) + 4:.1f}" font-size="10" fill="{MUT}" text-anchor="end">{_n(t)}</text>')
    for t in (ticks or [lo, hi]):
        s.append(f'<line x1="{X(t):.1f}" x2="{X(t):.1f}" y1="{T + ph}" y2="{T + ph + 4}" stroke="{MUT}"/><text x="{X(t):.1f}" y="{T + ph + 16}" font-size="10.5" fill="{INK}" text-anchor="middle">{_n(t)}</text>')
    s.append(f'<path d="{path} L{X(hi):.1f},{Y(0):.1f} L{X(lo):.1f},{Y(0):.1f} Z" fill="{c}" fill-opacity=".14"/>'
             f'<path d="{path}" fill="none" stroke="{c}" stroke-width="2.4" stroke-linejoin="round"/>'
             f'<text x="{W - 14}" y="{H - 4}" font-size="12" fill="{MUT}" text-anchor="end" font-style="italic">{escape(var)}</text>'
             f'<text x="{L + 6}" y="{T + 10}" font-size="12.5" fill="{c}" font-weight="700" font-style="italic">μ<tspan baseline-shift="sub" font-size="75%">{escape(name)}</tspan>({escape(var)})</text></svg>')
    return "".join(s)


def panel(figs, title="Picture the data"):
    return f'<div class="qviz"><div class="qviz-h">{title}</div><div class="qviz-g">{"".join(figs)}</div></div>' if figs else ""


def curves(items, lo, hi, var="x", ticks=None, cut=None, mark=None):
    """Several membership functions on one axis: items = [(fn, name), ...]."""
    W, H, L, B, T = 340, int(180 * TALL), 30, 30, 22
    pw, ph = W - L - 12, H - B - T
    X = lambda v: L + pw * (v - lo) / (hi - lo)
    Y = lambda v: T + ph * (1 - v)
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="membership functions" xmlns="http://www.w3.org/2000/svg" font-family="Inter,Segoe UI,Arial,sans-serif">']
    for t in (0, .5, 1):
        s.append(f'<line x1="{L}" x2="{W - 12}" y1="{Y(t):.1f}" y2="{Y(t):.1f}" stroke="{GRID}"/><text x="{L - 5}" y="{Y(t) + 4:.1f}" font-size="10" fill="{MUT}" text-anchor="end">{_n(t)}</text>')
    for t in (ticks or [lo, hi]):
        s.append(f'<line x1="{X(t):.1f}" x2="{X(t):.1f}" y1="{T + ph}" y2="{T + ph + 4}" stroke="{MUT}"/><text x="{X(t):.1f}" y="{T + ph + 16}" font-size="10.5" fill="{INK}" text-anchor="middle">{_n(t)}</text>')
    lx = L
    for j, (fn, nm) in enumerate(items):
        c = PAL[j % len(PAL)]
        pts = [lo + (hi - lo) * i / 300 for i in range(301)]
        path = " ".join(f"{'M' if i == 0 else 'L'}{X(p):.1f},{Y(max(0, min(1, fn(p)))):.1f}" for i, p in enumerate(pts))
        s.append(f'<path d="{path} L{X(hi):.1f},{Y(0):.1f} L{X(lo):.1f},{Y(0):.1f} Z" fill="{c}" fill-opacity=".12"/><path d="{path}" fill="none" stroke="{c}" stroke-width="2.4" stroke-linejoin="round"/>'
                 f'<rect x="{lx}" y="4" width="10" height="10" rx="2" fill="{c}"/><text x="{lx + 14}" y="13" font-size="11" fill="{INK}" font-style="italic">{escape(nm)}</text>')
        lx += 30 + 7 * len(nm)
    if cut is not None:
        s.append(f'<line x1="{L}" x2="{W - 12}" y1="{Y(cut):.1f}" y2="{Y(cut):.1f}" stroke="{INK}" stroke-width="1.3" stroke-dasharray="5 4"/><text x="{W - 14}" y="{Y(cut) - 5:.1f}" font-size="11" fill="{INK}" text-anchor="end" font-weight="700">α</text>')
    for m in (mark or []):
        s.append(f'<line x1="{X(m):.1f}" x2="{X(m):.1f}" y1="{T}" y2="{T + ph}" stroke="{INK}" stroke-width="1.3" stroke-dasharray="4 3"/>')
        for j, (fn, nm) in enumerate(items):
            vv = max(0, min(1, fn(m)))
            if vv > 0:
                s.append(f'<circle cx="{X(m):.1f}" cy="{Y(vv):.1f}" r="4" fill="{PAL[j % len(PAL)]}" stroke="#fff" stroke-width="1.5"/><text x="{X(m) + 7:.1f}" y="{Y(vv) - 4:.1f}" font-size="10.5" font-weight="700" fill="{PAL[j % len(PAL)]}">{_n(vv)}</text>')
    s.append(f'<text x="{W - 14}" y="{H - 4}" font-size="12" fill="{MUT}" text-anchor="end" font-style="italic">{escape(var)}</text></svg>')
    return "".join(s)


def trap(a, b, c, d):
    return lambda x: 0 if x <= a or x >= d else 1 if b <= x <= c else (x - a) / (b - a) if x < b else (d - x) / (d - c)


def tri(a, b, c):
    return lambda x: (x - a) / (b - a) if a <= x <= b else (c - x) / (c - b) if b < x <= c else 0
