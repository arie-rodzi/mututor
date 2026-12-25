(() => {
  const $ = s => document.querySelector(s), E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const Q = [["s1", "Overall, how would you rate the teaching in this course?"], ["p1", "How helpful is this website for your learning?"]];
  const T = [["best", "What do you like most about the way your lecturer teaches?", "Something specific: an explanation, an example, an activity, the way questions are handled..."],
    ["hard", "Which part of this course was hardest for you, and what would have helped you understand it?", "A chapter, a topic, a type of question."],
    ["change", "If you could change one thing about the teaching, what would it be?", "Be honest. Your answer is anonymous."],
    ["more", "What should your lecturer keep doing, start doing or stop doing in class?", "For example: more worked examples, group work, quick quizzes, consultation time, pace."],
    ["word", "Describe this course in one word.", ""],
    ["portal", "What do you like about this website, or what should be added?", "Notes, videos, quizzes, practice tests, marks page..."],
    ["msg", "Anything else you want to say to your lecturer?", "Optional."]];
  const LEN = { word: 40, portal: 1000, msg: 1500 };
  const SC = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  const box = $("#fb"), msg = $("#fbmsg");

  function form(d) {
    box.innerHTML = `<form id="fbf" class="fb-form card">
      <p class="fb-anon">Your response is <b>anonymous</b>. Your lecturer sees the answers, but not who wrote them. You can come back and change your answers at any time.</p>
      <h2 class="h">Tell us in your own words</h2>
      ${T.map(([k, t, h]) => k === "word" ? `<label class="fb-t"><b>${t}</b><input name="${k}" maxlength="40" value="${E(d[k])}"></label>` : `<label class="fb-t"><b>${t}</b>${h ? `<small>${h}</small>` : ""}<textarea name="${k}" rows="3" maxlength="${LEN[k] || 2000}">${E(d[k])}</textarea></label>`).join("")}
      <h2 class="h">Two quick ratings</h2>
      ${Q.map(([k, t]) => `<fieldset class="fb-q"><legend>${t}</legend><div class="fb-scale">${[1, 2, 3, 4, 5].map(v =>
        `<label title="${SC[v]}"><input type="radio" name="${k}" value="${v}" ${+d[k] === v ? "checked" : ""} required><span>${v}</span></label>`).join("")}</div>
        <div class="fb-ends"><small>Poor</small><small>Excellent</small></div></fieldset>`).join("")}
      <button class="btn" type="submit">${d.t ? "Update my feedback" : "Send feedback"}</button>
      <p id="fbok" class="fb-ok" hidden></p></form>`;
    $("#fbf").addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.target), body = {};
      for (const [k] of Q) body[k] = +f.get(k);
      for (const [k] of T) body[k] = f.get(k);
      const ok = $("#fbok"); ok.hidden = false; ok.className = "fb-ok"; ok.textContent = "Sending...";
      try {
        const r = await fetch("/auth/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
        if (!r.ok) throw 0;
        ok.textContent = "Thank you! Your feedback has been saved."; e.target.querySelector("button").textContent = "Update my feedback";
      } catch (x) { ok.className = "fb-ok err"; ok.textContent = "Could not save. Please log in again and retry."; }
    });
  }

  let RPL = {};
  const ST = { new: "New", doing: "In progress", done: "Done" };
  function rp(id, email, said) {
    const r = RPL[id] || {}, st = r.status || "new";
    return `<details class="rp" data-id="${E(id)}" data-email="${E(email || "")}" data-said="${E(String(said || "").slice(0, 300))}"${r.reply ? " open" : ""}>
      <summary><span class="rp-st rp-${st}">${ST[st]}</span> ${r.reply ? "Your reply" : "Reply / action"}${r.public ? " · <b>public</b>" : ""}</summary>
      <textarea rows="3" maxlength="3000" placeholder="Your reply, or what you have done about this comment">${E(r.reply || "")}</textarea>
      <div class="rp-row"><select>${Object.entries(ST).map(([k, t]) => `<option value="${k}"${k === st ? " selected" : ""}>${t}</option>`).join("")}</select>
        <label class="pj-chk"><input type="checkbox"${r.public ? " checked" : ""}> Show on <a href="wesaid.html" target="_blank">You said, we did</a> (anonymous)</label>
        <button class="btn sm" type="button" data-a="save">Save</button>${email ? `<button class="btn ghost sm" type="button" data-a="gmail">Reply via Gmail</button>` : ""}<small class="rp-ok"></small></div></details>`;
  }
  document.addEventListener("click", async e => {
    const b = e.target.closest(".rp button"); if (!b) return;
    const w = b.closest(".rp"), txt = w.querySelector("textarea").value.trim(), ok = w.querySelector(".rp-ok");
    if (b.dataset.a === "gmail") {
      const body = `Dear colleague,\n\nThank you very much for your feedback on the {{course}} portal:\n\n"${w.dataset.said}"\n\n${txt}\n\nBest regards,\n{{lecturer}}`;
      window.open("https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(w.dataset.email) + "&su=" + encodeURIComponent("Re: your feedback on the this course portal") + "&body=" + encodeURIComponent(body), "_blank");
      return;
    }
    const body = { id: w.dataset.id, reply: txt, status: w.querySelector("select").value, public: w.querySelector("input[type=checkbox]").checked };
    if (body.public && !txt) { ok.textContent = "Write a reply before making it public."; return; }
    ok.textContent = "Saving...";
    try {
      const r = await fetch("/auth/reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
      if (!r.ok) throw 0;
      RPL[body.id] = { ...body, t: Date.now() / 1000 }; ok.textContent = "Saved ✓";
      const sm = w.querySelector("summary"); sm.innerHTML = `<span class="rp-st rp-${body.status}">${ST[body.status]}</span> ${txt ? "Your reply" : "Reply / action"}${body.public ? " · <b>public</b>" : ""}`;
    } catch (x) { ok.textContent = "Could not save. Please log in again."; }
  });

  function dash(d) {
    RPL = d.replies || {};
    const rows = d.rows, n = rows.length, avg = k => n ? rows.reduce((a, r) => a + r[k], 0) / n : 0;
    const dist = k => [1, 2, 3, 4, 5].map(v => rows.filter(r => r[k] === v).length);
    const date = t => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    box.innerHTML = `<div class="fb-head card"><div><span class="eyebrow">Lecturer view</span><h2>${n} of ${d.class} students responded</h2>
      <p>Responses are anonymous. Ratings use a 1–5 scale (5 = excellent). Reply to any comment below; replies you mark public appear on <a href="wesaid.html">You said, we did</a>.</p></div><a class="btn ghost sm" href="/auth/logout">Log out</a></div>
      <div class="fb-bars card">${Q.map(([k, t]) => { const a = avg(k), ds = dist(k);
        return `<div class="fb-bar"><span class="fb-l">${t}</span><span class="fb-track"><i style="width:${a / 5 * 100}%"></i></span><b>${n ? a.toFixed(1) : "–"}</b>
        <small>${ds.map((c, i) => `${i + 1}★ ${c}`).join(" · ")}</small></div>`; }).join("")}</div>
      ${T.map(([k, t]) => { const c = rows.filter(r => r[k]); if (k === "word") return `<h2 class="h">${t} <small>(${c.length})</small></h2>${c.length ? `<div class="fb-words">${c.map(r => `<span>${E(r[k])}</span>`).join("")}</div>` : `<p class="muted">No answers yet.</p>`}`; return `<h2 class="h">${t} <small>(${c.length})</small></h2>
        ${c.length ? `<div class="fb-list">${c.map(r => `<blockquote class="card"><p>${E(r[k]).replace(/\n/g, "<br>")}</p><small>${date(r.t)}</small>${rp(`s:${r.id}:${k}`, "", r[k])}</blockquote>`).join("")}</div>` : `<p class="muted">No comments yet.</p>`}`; }).join("")}
      ${outside(d.visitors, date)}`;
  }

  function outside(all, date) {
    const vis = all.filter(r => r.kind !== "review"), rev = all.filter(r => r.kind === "review");
    const role = k => (R.find(x => x[0] === k) || [, "Visitor"])[1];
    const who = r => [r.country ? `${COUNTRIES.flag(r.country)} ${E(r.country)}` : "", E(role(r.role)), r.position ? E(r.position) : "", r.institution ? E(r.institution) : "", r.name ? `<b>${E(r.name)}</b>` : ""].filter(Boolean).join(" · ");
    const tally = (rows, f) => { const m = {}; rows.forEach(r => { const k = f(r) || "Not stated"; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const inst = r => String(r.institution || "").trim();
    const cty = tally(all, r => r.country), rl = tally(all, r => role(r.role)), ins = tally(all, inst);
    const av = (rows, k) => rows.length ? (rows.reduce((a, r) => a + (+r[k] || 0), 0) / rows.length).toFixed(1) : "–";
    const sup = rev.filter(r => r.support);
    return `<h2 class="h">Feedback from outside the class <small>(${all.length}${all.length ? ", average " + av(all, "rating") + " / 5" : ""})</small></h2>
      ${all.length ? `<div class="grid2"><div class="card"><h3>By country (${cty.filter(c => c[0] !== "Not stated").length})</h3><table class="t sm">${cty.map(([k, n]) => `<tr><td>${k === "Not stated" ? "🌐" : COUNTRIES.flag(k)} ${E(k)}</td><td class=r>${n}</td></tr>`).join("")}</table></div>
        <div class="card"><h3>By role</h3><table class="t sm">${rl.map(([k, n]) => `<tr><td>${E(k)}</td><td class=r>${n}</td></tr>`).join("")}</table></div></div>
        <div class="card"><h3>Institutions (${ins.filter(c => c[0] !== "Not stated").length})</h3>${ins.length ? `<table class="t sm">${ins.map(([k, n]) => `<tr><td>${E(k)}</td><td class=r>${n}</td></tr>`).join("")}</table>` : `<p class="muted">No responses yet.</p>`}</div>` : ""}
      <h2 class="h">Expert reviews <small>(${rev.length})</small></h2>
      ${rev.length ? `<div class="fb-bars card">${[["rating", "Overall"], ...RV].map(([k, t]) => `<div class="fb-bar"><span class="fb-l">${t}</span><span class="fb-track"><i style="width:${av(rev, k) / 5 * 100 || 0}%"></i></span><b>${av(rev, k)}</b></div>`).join("")}</div>
        ${sup.length ? `<div class="card"><h3>Willing to write a letter of support (${sup.length})</h3><table class="t sm">${sup.map(r => `<tr><td>${E(r.name || "–")}</td><td>${E(r.position)} ${E(r.institution)}</td><td>${COUNTRIES.flag(r.country)} ${E(r.country)}</td><td><a href="mailto:${E(r.email)}">${E(r.email)}</a></td></tr>`).join("")}</table></div>` : ""}
        <div class="fb-list">${rev.map(r => `<blockquote class="card"><small>${who(r)} · ${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)} · ${date(r.t)}${r.support ? " · <b>letter of support: yes</b>" : ""}</small>
          ${r.strengths ? `<p><b>Strengths:</b> ${E(r.strengths).replace(/\n/g, "<br>")}</p>` : ""}${r.improve ? `<p><b>To improve:</b> ${E(r.improve).replace(/\n/g, "<br>")}</p>` : ""}${r.comment ? `<p><b>Other comments:</b> ${E(r.comment).replace(/\n/g, "<br>")}</p>` : ""}${rp("v:" + r.id, r.email, r.improve || r.comment || r.strengths)}</blockquote>`).join("")}</div>` : `<p class="muted">No expert reviews yet. Share <a href="review.html">review.html</a> with reviewers.</p>`}
      <h2 class="h">Visitors' feedback <small>(${vis.length})</small></h2>
      ${vis.length ? `<div class="fb-list">${vis.map(r => `<blockquote class="card"><p>${E(r.comment).replace(/\n/g, "<br>")}</p><small>${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)} · ${who(r)} · ${date(r.t)}</small>${rp("v:" + r.id, r.email, r.comment)}</blockquote>`).join("")}</div>` : `<p class="muted">No visitor feedback yet.</p>`}`;
  }

  const R = [["student", "Student"], ["lecturer", "Lecturer / academic"], ["researcher", "Researcher"], ["staff", "University staff"], ["industry", "Industry / professional"], ["public", "Visitor / public"]];
  const RV = [["r_design", "Design and ease of use"], ["r_content", "Quality of the learning content"], ["r_learn", "Support for student learning"], ["r_innov", "Innovation"], ["r_adopt", "Could be adopted in other courses or universities"]];
  function visitor() {
    $("#fbv").innerHTML = `<div class="card fb-vis"><span class="eyebrow">Not a student of this course?</span><h2>Lecturers, experts and students from other universities</h2>
      <p class="muted">Please give your feedback on this portal here (no login needed):</p><p><a class="btn" href="review.html">Give feedback on this portal</a> <a class="btn ghost" href="wesaid.html">You said, we did</a></p></div>`;
  }


  function login() {
    $("#fb-login").hidden = false;
    fetch("/auth/status", { cache: "no-store" }).then(r => r.json()).then(st => {
      if (!st.client_id) return;
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => {
        google.accounts.id.initialize({ client_id: st.client_id, ux_mode: "popup", callback: async r => {
          const x = await fetch("/auth/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: r.credential }), credentials: "same-origin" });
          if (x.ok) return location.reload();
          msg.textContent = x.status === 403 ? "Please sign in with your student e-mail ({{domain}})." : "Could not reach Google. Please try again."; msg.hidden = false;
        } });
        const g = $("#fbg"); google.accounts.id.renderButton(g, { theme: "outline", size: "large", text: "signin_with", width: Math.min(360, g.clientWidth || 360), logo_alignment: "center" });
      };
      document.head.appendChild(s);
    }).catch(() => {});
  }

  (async () => {
    try {
      const r = await fetch("/auth/feedback", { cache: "no-store", credentials: "same-origin" });
      if (r.ok) { const d = await r.json(); if (d.master) return dash(d); visitor(); return form(d); }
      if (r.status === 404) { const d = await r.json(); msg.textContent = `${d.email} is not registered in this class. Only this course students this semester can give feedback.`; msg.hidden = false; }
    } catch (e) {}
    visitor(); login();
  })();
})();
