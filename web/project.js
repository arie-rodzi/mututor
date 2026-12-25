/* Individual project (Week 14): student panel (title, the LMS submission, presentation slot) and lecturer panel. */
(() => {
  const $ = s => document.querySelector(s), box = $("#pj");
  if (!box) return;
  const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const HM = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  const when = x => { const d = new Date(x.at); const e = new Date(d.getTime() + x.min * 60000); return `${DAY.format(d)}, ${HM.format(d)}–${HM.format(e)}`; };
  const ERR = { taken: "That slot was just taken. Please pick another.", scored: "Your presentation has been marked, so the slot can no longer change.",
    booked: "Someone has booked this slot. Move or remove the booking first.", range: "Please check the numbers.", noslot: "That slot no longer exists." };
  const post = async d => {
    const r = await fetch("/auth/project", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(d) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(ERR[j.error] || "Could not save. Please try again.");
  };
  const flash = (el, t, bad) => { el.textContent = t; el.className = "pj-msg" + (bad ? " err" : ""); };
  let D;
  const load = async () => {
    const r = await fetch("/auth/project", { cache: "no-store", credentials: "same-origin" });
    if (r.status === 401) return login();
    if (r.status === 404) { const j = await r.json(); box.innerHTML = `<div class="card"><p class="pj-msg err" style="margin:0">${E(j.email)} is not registered in this course this semester.</p></div>`; return; }
    D = await r.json();
    D.master ? master() : student();
  };

  // ---------- student
  function student() {
    const m = D.me, mine = D.slots.find(s => s.mine);
    const free = D.slots.filter(s => !s.taken || s.mine);
    const due = D.info.due ? `<p class="pj-due"><b>Report due:</b> ${E(D.info.due)}</p>` : "";
    box.innerHTML = `<div class="card pj">
      <div class="pj-head"><div><span class="pill">My project</span><h3>${E(m.name)}</h3><small class="muted">${E(m.sid)}</small></div>
      <a class="btn ghost sm" href="/auth/logout">Log out</a></div>${due}${D.info.note ? `<p class="pj-note">${E(D.info.note)}</p>` : ""}
      <ol class="pj-steps">
        <li class="${m.title ? "done" : ""}"><b>1. Project title</b><p>What real-life problem does your fuzzy inference system solve?</p>
          <div class="pj-row"><input id="pjt" maxlength="200" value="${E(m.title)}" placeholder="e.g. Fuzzy inference system for deciding the fan speed in a lecture hall"><button class="btn sm" id="pjts">Save</button></div></li>
        <li class="${m.sub ? "done" : ""}"><b>2. Submit the report on the LMS</b><p>One PDF, named with your full name, in <b>the LMS → this course → Assignment</b>. Then tick the box so your lecturer knows.</p>
          <label class="pj-chk"><input type="checkbox" id="pjs" ${m.sub ? "checked" : ""}> I have submitted my report on the LMS${m.sub ? ` <small class="muted">(${DAY.format(new Date(m.sub * 1000))})</small>` : ""}</label></li>
        <li class="${mine ? "done" : ""}"><b>3. Book a presentation slot (Week 14)</b>
          ${mine ? `<p>Your slot: <b>${when(mine)}</b>${mine.room ? ` · ${E(mine.room)}` : ""}</p><button class="btn ghost sm" id="pjub">Cancel and choose another</button>`
            : D.slots.length ? `<p>Pick one free slot. About 10 minutes to present your FIS and the MATLAB demonstration, then questions.</p>
              <div class="pj-slots">${free.map(s => `<button class="pj-slot" data-s="${s.id}"><b>${HM.format(new Date(s.at))}</b><small>${DAY.format(new Date(s.at))}${s.room ? " · " + E(s.room) : ""}</small></button>`).join("") || "<p class='muted'>All slots are taken. Please contact your lecturer.</p>"}</div>`
            : `<p class="muted">Slots are not open yet. Check back soon.</p>`}</li>
      </ol><p class="pj-msg" id="pjm"></p></div>
      <div class="card"><h3>How the presentation is marked (100)</h3><table class="t sm">${D.rubric.map(([, t, w]) => `<tr><td>${E(t)}</td><td class=r>× ${w}</td></tr>`).join("")}<tr><th>Each item scored 1 to 5 × weight</th><th class=r>100</th></tr></table></div>`;
    const msg = $("#pjm");
    const run = async (d, ok) => { try { await post(d); await load(); flash($("#pjm"), ok); } catch (e) { flash(msg, e.message, true); } };
    $("#pjts").onclick = () => run({ act: "title", title: $("#pjt").value }, "Title saved.");
    $("#pjs").onchange = e => run({ act: "sub", on: e.target.checked }, e.target.checked ? "Noted. Thank you." : "Submission tick removed.");
    box.querySelectorAll(".pj-slot").forEach(b => b.onclick = () => run({ act: "book", slot: b.dataset.s }, "Slot booked."));
    if ($("#pjub")) $("#pjub").onclick = () => run({ act: "unbook" }, "Slot released. Pick another.");
  }

  // ---------- lecturer
  function master() {
    const R = D.rubric, slot = id => D.slots.find(s => s.id === id);
    const n = D.rows.length, nb = D.rows.filter(r => r.slot).length, ns = D.rows.filter(r => r.sub).length, nm = D.rows.filter(r => r.total != null).length;
    const opts = (cur) => `<option value="">No slot</option>` + D.slots.map(s => `<option value="${s.id}" ${s.id === cur ? "selected" : ""} ${s.taken && s.id !== cur ? "disabled" : ""}>${when(s)}${s.taken && s.id !== cur ? " (taken)" : ""}</option>`).join("");
    box.innerHTML = `<div class="card pj"><div class="pj-head"><div><span class="pill">Lecturer view</span><h3>Individual project, Week 14</h3></div><a class="btn ghost sm" href="/auth/logout">Log out</a></div>
      <div class="pj-kpi"><div><b>${n}</b><small>students</small></div><div><b>${ns}</b><small>submitted on the LMS</small></div><div><b>${nb}</b><small>booked a slot</small></div><div><b>${nm}</b><small>presentation marked</small></div></div>
      <details class="pj-set"><summary>Notice to students</summary><div class="pj-form">
        <label>Report due <input id="mdue" value="${E(D.info.due)}" placeholder="e.g. Friday 15 January 2027, 11:59 pm"></label>
        <label>Note <textarea id="mnote" rows="2" placeholder="Optional message shown to every student">${E(D.info.note)}</textarea></label>
        <button class="btn sm" id="minfo">Save notice</button></div></details>
      <details class="pj-set" ${D.slots.length ? "" : "open"}><summary>Presentation slots (${D.slots.length})</summary><div class="pj-form pj-gen">
        <label>Date <input type="date" id="gd"></label><label>Start <input type="time" id="gs" value="09:00"></label>
        <label>Minutes each <input type="number" id="gm" value="15" min="5" max="120"></label><label>How many <input type="number" id="gc" value="8" min="1" max="40"></label>
        <label>Room / link <input id="gr" placeholder="e.g. BK3 or Google Meet"></label><button class="btn sm" id="ggo">Add slots</button></div>
        ${D.slots.length ? `<table class="t sm pj-tab">${D.slots.map(s => { const r = D.rows.find(x => x.slot === s.id); return `<tr><td>${when(s)}</td><td>${E(s.room)}</td><td>${r ? E(r.name) : "<span class='muted'>free</span>"}</td><td class=r>${r ? "" : `<button class="btn ghost sm" data-del="${s.id}">Remove</button>`}</td></tr>`; }).join("")}</table>` : ""}</details>
      <p class="pj-msg" id="pjm"></p></div>
      <h2 class="h">Students</h2>
      ${D.rows.map(r => `<div class="card pj-st" data-sid="${r.sid}">
        <div class="pj-head"><div><b>${E(r.name)}</b><small class="muted"> ${E(r.sid)} · ${E(r.group)}</small><div class="pj-title">${r.title ? E(r.title) : "<span class='muted'>No title yet</span>"}</div></div>
        <div class="pj-tags"><span class="tag ${r.sub ? "ok" : ""}">${r.sub ? "Report submitted" : "Not submitted"}</span><span class="tag ${r.total != null ? "ok" : ""}">${r.total != null ? r.total + " / 100" : "Not marked"}</span></div></div>
        <div class="pj-form"><label>Slot <select data-k="slot">${opts(r.slot)}</select></label></div>
        <details ${r.slot && r.total == null ? "" : ""}><summary>Presentation marks</summary>
          <table class="t sm pj-rub"><tr><th>Item</th><th class=r>Weight</th><th>Score 1–5</th></tr>${R.map(([k, t, w]) => `<tr><td>${E(t)}</td><td class=r>${w}</td><td><div class="pj-sc">${[1, 2, 3, 4, 5].map(v => `<label><input type="radio" name="${r.sid}-${k}" value="${v}" ${r.score && +r.score[k] === v ? "checked" : ""}><span>${v}</span></label>`).join("")}</div></td></tr>`).join("")}</table>
          <label class="pj-form">Comment <textarea rows="2" data-k="note">${E(r.score?.note || "")}</textarea></label>
          <div class="pj-row"><b class="pj-tot">${r.total != null ? r.total : "–"} / 100</b><button class="btn sm" data-save>Save marks</button></div></details></div>`).join("")}`;
    const msg = $("#pjm");
    const run = async (d, ok) => { try { await post(d); await load(); flash($("#pjm"), ok); } catch (e) { flash(msg, e.message, true); } };
    $("#minfo").onclick = () => run({ act: "info", due: $("#mdue").value, note: $("#mnote").value }, "Notice saved.");
    $("#ggo").onclick = () => { if (!$("#gd").value) return flash(msg, "Pick a date first.", true); run({ act: "slots_add", date: $("#gd").value, start: $("#gs").value, min: +$("#gm").value, count: +$("#gc").value, room: $("#gr").value }, "Slots added."); };
    box.querySelectorAll("[data-del]").forEach(b => b.onclick = () => run({ act: "slot_del", id: b.dataset.del }, "Slot removed."));
    box.querySelectorAll(".pj-st").forEach(c => {
      const sid = c.dataset.sid;
      c.querySelector("[data-k=slot]").onchange = e => run(e.target.value ? { act: "assign", sid, slot: e.target.value } : { act: "unbook", sid }, "Slot updated.");
      const tot = () => { let t = 0, all = true; R.forEach(([k, , w]) => { const x = c.querySelector(`input[name="${sid}-${k}"]:checked`); x ? t += x.value * w : all = false; }); c.querySelector(".pj-tot").textContent = `${all ? t : "–"} / 100`; };
      c.querySelectorAll(".pj-sc input").forEach(i => i.onchange = tot);
      c.querySelector("[data-save]").onclick = () => {
        const score = {}; R.forEach(([k]) => { const x = c.querySelector(`input[name="${sid}-${k}"]:checked`); if (x) score[k] = x.value; });
        run({ act: "score", sid, score, note: c.querySelector("[data-k=note]").value }, "Marks saved.");
      };
    });
  }

  function login() {
    box.innerHTML = `<div class="card pj"><h3>Sign in to book your presentation</h3><p>Use your student Google account. You can save your project title, confirm your the LMS submission and pick a presentation slot.</p><div id="pjg"></div><p class="pj-msg err" id="pjm" hidden></p></div>`;
    fetch("/auth/status", { cache: "no-store" }).then(r => r.json()).then(st => {
      if (!st.client_id) return;
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => {
        google.accounts.id.initialize({ client_id: st.client_id, ux_mode: "popup", callback: async r => {
          const x = await fetch("/auth/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: r.credential }), credentials: "same-origin" });
          if (x.ok) return location.reload();
          const m = $("#pjm"); m.hidden = false; m.textContent = x.status === 403 ? "Please sign in with your student e-mail ({{domain}})." : "Could not reach Google. Please try again.";
        } });
        const g = $("#pjg"); google.accounts.id.renderButton(g, { theme: "outline", size: "large", text: "signin_with", width: Math.min(360, g.clientWidth || 360) });
      };
      document.head.appendChild(s);
    }).catch(() => {});
  }
  load().catch(() => login());
})();
