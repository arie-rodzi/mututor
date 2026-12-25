(() => {
  const $ = s => document.querySelector(s);
  const login = $("#mk-login"), dash = $("#mk-dash");
  const f = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const grade = p => p >= 80 ? ["Excellent", "ok"] : p >= 65 ? ["Good", "ok"] : p >= 50 ? ["Pass", "mid"] : ["Needs work", "low"];

  function show(d, back) {
    login.hidden = true; dash.hidden = false;
    const done = d.items.filter(i => i.mark !== null);
    const carry = done.reduce((a, i) => a + i.carry, 0), wdone = done.reduce((a, i) => a + i.weight, 0);
    const ring = wdone ? carry / wdone : 0;
    const cards = d.items.map(i => {
      if (i.mark === null) return `<div class="mk-card pend"><div class="mk-top"><b>${esc(i.label)}</b><span class="mk-w">${i.weight}%</span></div><small>${esc(i.cover)} · ${i.full} marks</small><div class="mk-big">—</div><span class="mk-tag">Not released yet</span></div>`;
      const [g, c] = grade(i.pct), cl = i.cls;
      return `<div class="mk-card"><div class="mk-top"><b>${esc(i.label)}</b><span class="mk-w">${i.weight}%</span></div><small>${esc(i.cover)} · ${i.full} marks</small>
<div class="mk-big">${f(i.mark)}<span>/ ${i.full}</span></div><div class="mk-bar"><i class="${c}" style="width:${Math.min(100, i.pct)}%"></i></div>
<div class="mk-row"><span class="mk-tag ${c}">${g} · ${f(i.pct, 1)}%</span><span>Carry <b>${f(i.carry)}%</b> of ${i.weight}%</span></div>
${cl ? `<div class="mk-cls">Class average <b>${f(cl.avg)}</b> · Highest <b>${f(cl.max)}</b></div>` : ""}</div>`;
    }).join("");
    const rows = d.items.map(i => `<tr><td>${esc(i.label)}</td><td>${i.full}</td><td>${i.mark === null ? "—" : f(i.mark)}</td><td>${i.weight}%</td><td>${i.mark === null ? "—" : f(i.carry) + "%"}</td></tr>`).join("");
    dash.innerHTML = `<div class="mk-head card"><div class="mk-who"><span class="mk-av">${esc((d.name || d.id).trim().charAt(0))}</span><div><b>${esc(d.name)}</b><small>${esc(d.id)}${d.group ? " · " + esc(d.group) : ""}</small></div></div>
<div class="mk-sum"><div class="mk-ring" style="--p:${Math.min(100, ring * 100)}"><span>${f(carry)}%</span></div><div><b>Coursework so far</b><small>${f(carry)}% out of ${wdone}% released (coursework total 50%)</small><small>Updated ${esc(d.updated)}</small></div></div>
<button class="btn ghost sm" id="mkout">Log out</button></div>
<div class="mk-grid">${cards}</div>
<div class="card"><h3>Summary</h3><div class="tbl"><table><thead><tr><th>Assessment</th><th>Full marks</th><th>Your marks</th><th>Weight</th><th>Carry</th></tr></thead><tbody>${rows}
<tr class="tot"><td colspan="3">Coursework total so far</td><td>${wdone}%</td><td>${f(carry)}%</td></tr></tbody></table></div>
<p class="mk-note">If a mark looks wrong, contact your lecturer. The final examination (50%) is not shown here.</p></div>`;
    $("#mkout").onclick = () => { location.href = "/auth/logout"; };
    if (back) { const b = document.createElement("button"); b.className = "btn ghost sm"; b.textContent = "← All students"; b.onclick = back; $("#mkout").before(b); }
  }
  function master(d) {
    login.hidden = true; dash.hidden = false;
    const rows = d.students.map((s, n) => `<tr><td>${n + 1}</td><td>${esc(s.id)}</td><td><a href="#" data-i="${n}">${esc(s.name)}</a></td>${s.items.map(i => `<td>${i.mark === null ? "—" : f(i.mark)}</td>`).join("")}<td><b>${f(s.items.reduce((a, i) => a + (i.carry || 0), 0))}%</b></td></tr>`).join("");
    dash.innerHTML = `<div class="mk-head card"><div class="mk-who"><span class="mk-av">L</span><div><b>Lecturer view</b><small>${esc(d.email)} · ${d.students.length} students</small></div></div><span style="flex:1"></span><button class="btn ghost sm" id="mkout">Log out</button></div>
<div class="card"><div class="tbl"><table class="mk-list"><thead><tr><th>#</th><th>Student ID</th><th>Name</th>${(d.students[0] ? d.students[0].items : []).map(i => `<th>${esc(i.label)} /${i.full}</th>`).join("")}<th>Carry</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    $("#mkout").onclick = () => { location.href = "/auth/logout"; };
    dash.querySelectorAll("[data-i]").forEach(a => a.onclick = e => { e.preventDefault(); show(d.students[+a.dataset.i], () => master(d)); });
  }
  const msgs = { config: "Google sign-in is not configured on this server.", cancel: "Login was cancelled. Please try again.",
    google: "Could not reach Google. Please try again.", domain: "Please sign in with your student e-mail ({{domain}})." }, msg = msgs[new URLSearchParams(location.search).get("e")];
  const m = $("#mkmsg");
  (async () => {
    try {
      const r = await fetch("/auth/me", { cache: "no-store", credentials: "same-origin" });
      if (r.ok) { const d = await r.json(); return d.master ? master(d) : show(d); }
      if (r.status === 404) { const d = await r.json(); m.textContent = `${d.email} is not registered in this class. Contact your lecturer.`; m.hidden = false; }
    } catch (e) {}
    login.hidden = false;
    let st = {};
    try { st = await (await fetch("/auth/status", { cache: "no-store" })).json(); } catch (e) {}
    if (st.client_id) {
      const box = document.createElement("div"); box.id = "gsi"; box.className = "gsi"; $("#mkg").replaceWith(box);
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => {
        google.accounts.id.initialize({ client_id: st.client_id, ux_mode: "popup", callback: async r => {
          m.hidden = true;
          const x = await fetch("/auth/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: r.credential }), credentials: "same-origin" });
          if (x.ok) return location.replace("/marks.html");
          m.textContent = x.status === 403 ? msgs.domain : msgs.google; m.hidden = false;
        } });
        google.accounts.id.renderButton(box, { theme: "outline", size: "large", text: "signin_with", shape: "rectangular", width: Math.min(360, box.clientWidth || 360), logo_alignment: "center" });
      };
      document.head.appendChild(s);
    } else if (msg) { m.textContent = msg; m.hidden = false; }
  })();
})();
