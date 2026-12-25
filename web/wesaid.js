/* Public "You said, we did": comments the lecturer chose to publish, with the reply or action. Anonymous. */
(async () => {
  const box = document.querySelector("#ws"); if (!box) return;
  const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const RL = { student: "Student", lecturer: "Lecturer", researcher: "Researcher", staff: "University staff", industry: "Industry", public: "Visitor", classmember: "Student of this course" };
  const ST = { new: ["Noted", "new"], doing: ["In progress", "doing"], done: ["Done", "done"] };
  try {
    const r = await fetch("/auth/wesaid"); if (!r.ok) throw 0; const d = await r.json(), s = d.summary;
    box.innerHTML = `<div class="grid3 ws-kpi"><div class="card"><b>${s.comments}</b><span>comments received</span></div>
      <div class="card"><b>${s.answered}</b><span>answered by the lecturer</span></div><div class="card"><b>${s.done}</b><span>changes made</span></div></div>
      ${d.items.length ? `<div class="ws-list">${d.items.map(x => `<article class="card ws-item">
        <div class="ws-said"><span class="eyebrow">You said</span><p>${E(x.said).replace(/\n/g, "<br>")}</p>
          <small>${x.country && window.COUNTRIES ? COUNTRIES.flag(x.country) + " " : ""}${E(RL[x.role] || "Visitor")}${x.country ? " · " + E(x.country) : ""}</small></div>
        <div class="ws-did"><span class="eyebrow">We did <span class="rp-st rp-${ST[x.status][1]}">${ST[x.status][0]}</span></span><p>${E(x.reply).replace(/\n/g, "<br>")}</p></div></article>`).join("")}</div>`
        : `<p class="muted">Responses will appear here as the lecturer acts on the feedback.</p>`}
      <p class="ws-cta">Have a suggestion? <a class="btn" href="review.html">Give feedback on this portal</a></p>`;
  } catch (x) { box.innerHTML = `<p class="muted">Could not load right now. Please try again later.</p>`; }
})();
