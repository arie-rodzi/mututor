/* Lecturer learning-analytics dashboard. Data: GET <data-api or /auth/analytics> (lecturer login required). */
(() => {
  const root = document.getElementById("la"), API = root.dataset.api || "/auth/analytics", LOGIN = root.dataset.login || "marks.html";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const n = (v, d = 0) => v === null || v === undefined ? "—" : (+v).toLocaleString("en-MY", { maximumFractionDigits: d });
  const css = `.la-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:8px 0 22px}
.la-k div{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px}.la-k b{display:block;font-size:28px;line-height:1.1;color:#0B1325}
.la-k small{color:#64748b;font-size:12.5px}.la-s{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 18px;margin:0 0 18px;overflow-x:auto}
.la-s h3{margin:0 0 10px;font-size:16px}.la-s table{width:100%;border-collapse:collapse;font-size:13.5px}.la-s th,.la-s td{padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right;white-space:nowrap}
.la-s th:first-child,.la-s td:first-child{text-align:left}.la-s th{color:#64748b;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.03em}
.la-g{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media(max-width:860px){.la-g{grid-template-columns:1fr}}
.la-n{color:#64748b;font-size:13px;margin:4px 0 0}.la-bar{fill:#E4572E}.la-bar2{fill:#0284C7}.la-ax{fill:#94a3b8;font-size:10px}.la-dot{fill:#7C3AED;opacity:.8}`;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  const bars = (vals, labels, cls = "la-bar", h = 150) => {
    const W = 640, m = Math.max(1, ...vals), bw = W / Math.max(vals.length, 1);
    const step = Math.ceil(labels.length / 12);
    return `<svg viewBox="0 0 ${W} ${h + 18}" width="100%" role="img">${vals.map((v, i) => `<rect class="${cls}" x="${i * bw + 1}" y="${h - h * v / m}" width="${Math.max(1, bw - 2)}" height="${h * v / m}"><title>${esc(labels[i])}: ${v}</title></rect>`).join("")}
${labels.map((l, i) => i % step ? "" : `<text class="la-ax" x="${i * bw + bw / 2}" y="${h + 13}" text-anchor="middle">${esc(l)}</text>`).join("")}</svg>`;
  };
  const scatter = pts => {
    const W = 640, H = 220, P = 34, mx = Math.max(1, ...pts.map(p => p[0]));
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img"><line x1="${P}" y1="${H - P}" x2="${W}" y2="${H - P}" stroke="#cbd5e1"/><line x1="${P}" y1="0" x2="${P}" y2="${H - P}" stroke="#cbd5e1"/>
<text class="la-ax" x="${W / 2}" y="${H - 6}" text-anchor="middle">Study time on portal (minutes)</text><text class="la-ax" x="10" y="${H / 2}" transform="rotate(-90 10 ${H / 2})" text-anchor="middle">Coursework %</text>
${[0, 50, 100].map(y => `<text class="la-ax" x="${P - 4}" y="${H - P - (H - P - 6) * y / 100 + 3}" text-anchor="end">${y}</text>`).join("")}
${pts.map(p => `<circle class="la-dot" r="6" cx="${P + (W - P - 10) * p[0] / mx}" cy="${H - P - (H - P - 6) * p[1] / 100}"><title>${esc(p[2])}: ${n(p[0], 1)} min, ${p[1]}%</title></circle>`).join("")}</svg>`;
  };
  const table = (cols, rows) => `<table><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${cols.length}">No data yet</td></tr>`}</tbody></table>`;
  const rtxt = r => r === null || r === undefined ? "not enough data yet (needs 3+ students with marks)" : `r = ${r} (${Math.abs(r) >= .5 ? "strong" : Math.abs(r) >= .3 ? "moderate" : "weak"} ${r >= 0 ? "positive" : "negative"})`;

  fetch(API, { credentials: "same-origin", cache: "no-store" }).then(r => r.status === 401 ? Promise.reject(401) : r.json()).then(d => {
    const T = d.totals, S = d.students;
    const pts = S.filter(s => s.score !== null).map(s => [s.min + s.vmin, s.score, s.id]);
    root.innerHTML = `<p class="la-n">Data since ${esc(T.first || "—")} · updated ${esc(d.generated)} · <a href="${API}.csv">Download student activity (CSV)</a></p>
<div class="la-k"><div><b>${n(T.devices)}</b><small>Unique visitors (devices)</small></div><div><b>${n(T.views)}</b><small>Page views</small></div>
<div><b>${n(T.hours, 1)}</b><small>Active study hours</small></div><div><b>${n(T.vplays)}</b><small>Video plays · ${n(T.vhours, 1)} h watched</small></div>
<div><b>${n(T.qtries)}</b><small>Quiz attempts</small></div><div><b>${n(T.class_active)}/${n(T.class)}</b><small>Class students active (logged in)</small></div></div>
<div class="la-s"><h3>Daily visits</h3>${bars(d.daily.map(x => x.views), d.daily.map(x => x.d.slice(5)))}</div>
<div class="la-g"><div class="la-s"><h3>When students study (hour of day)</h3>${bars(d.hours, d.hours.map((_, i) => String(i)), "la-bar2", 120)}</div>
<div class="la-s"><h3>Portal use vs coursework</h3>${scatter(pts)}<p class="la-n">Study time vs coursework: ${rtxt(d.corr.time_vs_score)}<br>Quiz attempts vs coursework: ${rtxt(d.corr.quiz_vs_score)}</p></div></div>
<div class="la-s"><h3>Students in this class</h3>${table([["Student", s => esc(s.id) + (s.name ? `<br><small>${esc(s.name)}</small>` : "")], ["Days active", s => n(s.days)], ["Page views", s => n(s.views)],
      ["Study min", s => n(s.min, 1)], ["Video min", s => n(s.vmin, 1)], ["Videos finished", s => n(s.vdone)], ["Quiz tries", s => n(s.qtries)], ["Avg best quiz %", s => n(s.qbest, 1)], ["Coursework %", s => n(s.score, 1)], ["Last seen", s => esc(s.last || "—")]], S)}
<p class="la-n">Activity is linked to a student once they sign in with their account on this device (My marks / Feedback).</p></div>
<div class="la-g"><div class="la-s"><h3>Videos</h3>${table([["Video", v => esc(v.k)], ["Plays", v => n(v.plays)], ["Viewers", v => n(v.viewers)], ["Finished", v => n(v.done)], ["Minutes", v => n(v.min, 1)]], d.videos)}</div>
<div class="la-s"><h3>Practice quizzes</h3>${table([["Quiz", q => esc(q.k)], ["Attempts", q => n(q.tries)], ["Users", q => n(q.users)], ["Avg %", q => n(q.avg, 1)], ["Avg best %", q => n(q.avg_best, 1)]], d.quizzes)}</div></div>
<div class="la-g"><div class="la-s"><h3>Most visited pages</h3>${table([["Page", p => esc(p.p)], ["Views", p => n(p.views)], ["Visitors", p => n(p.devices)], ["Avg time (s)", p => n(p.avg_sec)]], d.pages)}</div>
<div class="la-s"><h3>Downloads &amp; where visitors come from</h3>${table([["File", f => esc(f.f)], ["Downloads", f => n(f.n)]], d.downloads)}<br>${table([["Referrer", r => esc(r.host)], ["Visits", r => n(r.n)]], d.referrers)}</div></div>`;
  }).catch(e => {
    root.innerHTML = e === 401 ? `<div class="la-s"><h3>Lecturer sign-in required</h3><p>Sign in with the lecturer account first, then come back to this page.</p><p><a class="btn" href="${LOGIN}">Sign in</a></p></div>`
      : `<div class="la-s"><h3>Could not load analytics</h3><p>Please try again later.</p></div>`;
  });
})();
