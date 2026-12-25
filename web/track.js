/* Course-portal learning analytics (self-hosted, no third parties).
   Records page views, active reading time, video watching, quiz scores and downloads.
   Endpoint comes from <script data-ep="...">. Anonymous device id in localStorage; the server links it to a
   student only when that student is logged in with their account. */
(() => {
  const S = document.currentScript, EP = (S && S.dataset.ep) || "/auth/track";
  if (navigator.doNotTrack === "1" || /bot|crawl|spider|headless/i.test(navigator.userAgent)) return;
  let vid = localStorage.getItem("la-vid");
  if (!vid || !/^[a-z0-9]{16}$/.test(vid)) {
    vid = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("la-vid", vid);
  }
  const page = (location.pathname.replace(/^\/+/, "") || "index.html").slice(0, 120);
  let Q = [];
  const flush = beacon => {
    if (!Q.length) return;
    const body = JSON.stringify({ v: vid, ev: Q.splice(0, 40) });
    if (beacon && navigator.sendBeacon) navigator.sendBeacon(EP, new Blob([body], { type: "text/plain" }));
    else fetch(EP, { method: "POST", body, headers: { "Content-Type": "text/plain" }, credentials: "same-origin", keepalive: true }).catch(() => {});
  };
  const ev = (e, x) => { Q.push(Object.assign({ e, p: page }, x || {})); if (Q.length >= 20) flush(); };
  window.LA = ev;

  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (_) {}
  if (ref === location.hostname) ref = "";
  ev("view", { r: ref.slice(0, 80), m: matchMedia("(max-width: 760px)").matches ? 1 : 0 });

  // Active time: counts only while the tab is visible and the user interacted in the last 60 s.
  let active = 0, last = Date.now(), seen = Date.now();
  ["mousemove", "keydown", "scroll", "touchstart", "click"].forEach(t => addEventListener(t, () => { seen = Date.now(); }, { passive: true }));
  setInterval(() => { const n = Date.now(); if (!document.hidden && n - seen < 60000) active += (n - last) / 1000; last = n; }, 5000);

  // Videos: plays, quartile milestones and seconds actually watched.
  const W = new Map();
  const key = v => decodeURIComponent((v.currentSrc || v.src || "").split("/").pop().split("?")[0]).slice(0, 80);
  const st = v => { if (!W.has(v)) W.set(v, { k: key(v), sec: 0, t: null, q: new Set() }); return W.get(v); };
  const stop = v => { const s = st(v); if (s.t !== null) { s.sec += (Date.now() - s.t) / 1000; s.t = null; } };
  const send = v => { const s = W.get(v); if (s && s.sec >= 3) { ev("vsec", { k: s.k, d: Math.round(s.sec) }); s.sec = 0; } };
  document.addEventListener("play", e => { if (e.target.tagName !== "VIDEO") return; const v = e.target, s = st(v);
    if (s.k !== key(v)) { stop(v); send(v); W.delete(v); }
    const n = st(v); n.t = Date.now(); ev("vplay", { k: n.k }); }, true);
  document.addEventListener("pause", e => { if (e.target.tagName === "VIDEO") { stop(e.target); send(e.target); } }, true);
  document.addEventListener("ended", e => { if (e.target.tagName === "VIDEO") { stop(e.target); send(e.target); } }, true);
  document.addEventListener("timeupdate", e => { const v = e.target; if (v.tagName !== "VIDEO" || !v.duration) return;
    const s = st(v), pc = 100 * v.currentTime / v.duration;
    for (const q of [25, 50, 75, 100]) if (pc >= (q === 100 ? 97 : q) && !s.q.has(q)) { s.q.add(q); ev("vq", { k: s.k, q }); } }, true);

  // Downloads (PDF and files).
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    const h = a.getAttribute("href") || ""; if (/\.(pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i.test(h) || a.hasAttribute("download")) ev("dl", { f: h.split("/").pop().slice(0, 100) }); }, true);

  // Quiz results: quiz.js dispatches  new CustomEvent("la:quiz", {detail:{k, pct, n}})
  addEventListener("la:quiz", e => { const d = e.detail || {}; ev("quiz", { k: String(d.k).slice(0, 40), pct: Math.round(+d.pct || 0), n: +d.n || 0 }); flush(); });

  const bye = () => { W.forEach((_, v) => { stop(v); send(v); }); if (active >= 2) ev("time", { d: Math.min(3600, Math.round(active)) }); active = 0; flush(true); };
  addEventListener("pagehide", bye);
  document.addEventListener("visibilitychange", () => { if (document.hidden) bye(); });
  setInterval(() => flush(), 30000);
})();
