/* Exercise generator page. The questions and working come from fuzzygen.js (tested by tests/check.py). */
(() => {
  const root = document.getElementById("gen"); if (!root) return;
  const G = FuzzyGen, $ = x => root.querySelector(x), M = document.querySelector("main");
  document.body.classList.add("gen");
  const list = c => Object.entries(G.TOPICS).filter(([, t]) => t.ch === c);
  root.innerHTML = `<div class="card gbar">
    <label>Topic<select id="gt">${[4, 5].map(c => `<optgroup label="Chapter ${c}">${list(c).map(([k, t]) => `<option value="${k}">${t.t}</option>`).join("")}<option value="set${c}">Full set: one question per topic (${list(c).length})</option></optgroup>`).join("")}</select></label>
    <label id="gil">Implication<select id="gi"></select></label>
    <label>Question number<input id="gn" type="number" min="1" max="999999" step="1"></label>
    <div class="gbt"><button class="btn sm" data-g="new">New question</button><button class="btn ghost sm" data-g="sol"></button></div>
    <div class="gbt"><button class="btn ghost sm" data-g="pq">Print question</button><button class="btn ghost sm" data-g="pa">Print solution</button><button class="btn ghost sm" data-g="link">Copy link</button></div>
    <p class="muted">Every topic and question number gives one fixed question, so a lecturer can share the link or the number with a class.</p></div>
    <div id="gx"></div>`;
  const head = document.createElement("div"); head.className = "pexam"; M.prepend(head);
  const end = document.createElement("div"); end.className = "pend"; M.append(end);
  const isSet = () => $("#gt").value.startsWith("set");
  let open = false;
  function fill(keep) {
    const o = isSet() ? [] : G.impsOf($("#gt").value);
    $("#gil").hidden = !o.length; $("#gi").innerHTML = `<option value="">Any</option>` + o.map(k => `<option value="${k}">${G.I[k].n}</option>`).join(""); if (o.includes(keep)) $("#gi").value = keep;
  }
  function draw() {
    const t = $("#gt").value, n = Math.min(999999, Math.max(1, parseInt($("#gn").value) || 1)), imp = $("#gi").value; $("#gn").value = n;
    const qs = (isSet() ? list(+t[3]).map(x => x[0]) : [t]).map(k => G.make(k, n, { imp }));
    $("#gx").innerHTML = qs.map((e, i) => `<article class="card gq"><h2>Question${isSet() ? " " + (i + 1) : ""} <small>${e.title}</small></h2><div class="gqb">${G.render(e.q)}</div>
      <div class="gans"><h3>Solution</h3>${e.steps.map(s => /<table|<div/.test(s) ? `<div class="gs">${G.render(s)}</div>` : `<p class="gs">${G.render(s)}</p>`).join("")}${e.final ? `<div class="gfin"><b>Answer</b>${G.render(e.final)}</div>` : ""}</div></article>`).join("");
    const name = isSet() ? `CHAPTER ${t[3]} PRACTICE SET` : qs[0].title.toUpperCase();
    head.innerHTML = `<div class="px-t"><b>{{course}}</b><b class="px-p">${name}</b><b class="px-k"></b><span>QUESTION NUMBER ${n}</span></div>
      <div class="px-q"><b>INSTRUCTIONS</b><ol><li>Answer ${isSet() ? `ALL ${qs.length} questions` : "the question"}. Show all working clearly.</li><li>Round to 4 decimal places at each step.</li></ol><div class="px-c"><span>Name</span><span>Student ID</span><span>Group</span></div></div>
      <small class="px-by">Generated with MuTutor · {{lecturer}} · {{site}}</small>`;
    history.replaceState(null, "", `#${t}-${n}${imp ? "-" + imp : ""}`); view(false);
  }
  function view(o) { open = o; root.classList.toggle("open", o); $("[data-g=sol]").textContent = o ? "Hide solution" : "Show solution"; }
  function mode(a) { document.body.classList.toggle("print-ans", a); head.querySelector(".px-k").textContent = a ? "SOLUTION" : ""; end.textContent = a ? "END OF SOLUTION" : "END OF QUESTIONS"; }
  root.addEventListener("change", e => { if (e.target.id === "gt") fill($("#gi").value); draw(); });
  root.addEventListener("click", async e => {
    const b = e.target.closest("[data-g]"); if (!b) return; const g = b.dataset.g;
    if (g === "new") { $("#gn").value = 1 + Math.floor(Math.random() * 99999); draw(); }
    if (g === "sol") view(!open);
    if (g === "pq" || g === "pa") { mode(g === "pa"); print(); }
    if (g === "link") { try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied"; } catch { b.textContent = "Copy the address bar"; } setTimeout(() => b.textContent = "Copy link", 2000); }
  });
  function fromHash() { const [t, n, i] = location.hash.slice(1).split("-"); $("#gt").value = G.TOPICS[t] || /^set[45]$/.test(t) ? t : "gmp"; $("#gn").value = parseInt(n) || 1 + Math.floor(Math.random() * 99999); fill(i); draw(); mode(false); }
  addEventListener("hashchange", fromHash); addEventListener("afterprint", () => mode(false)); fromHash();
})();
