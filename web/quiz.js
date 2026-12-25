/* Interactive practice quiz: auto-marked, no server needed. Data: window.QUIZ = {id, title, qs:[...]} */
(() => {
  const Q = window.QUIZ, root = document.getElementById('quiz');
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s);
  const math = el => window.renderMathInElement && renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false });
  const LBL = { mcq: 'Multiple choice', multi: 'Select all that apply', tf: 'True or false', num: 'Numerical answer', match: 'Matching', order: 'Rearrange' };
  let qs, i, ans, done;

  function start() {
    qs = (Q.pick ? shuffle(Q.qs).slice(0, Q.pick) : shuffle(Q.qs)).map(q => {
      const c = { ...q };
      if (q.t === 'match') c.rights = shuffle(q.pairs.map(p => p[1]));
      if (q.t === 'order') { let s; do { s = shuffle(q.items); } while (s.join() === q.items.join() && q.items.length > 1); c.cur = s; }
      return c;
    });
    i = 0; ans = qs.map(q => q.t === 'multi' ? [] : q.t === 'match' ? q.pairs.map(() => '') : q.t === 'order' ? null : undefined); done = false;
    draw();
  }

  const answered = k => { const q = qs[k], a = ans[k]; if (q.t === 'order') return a !== null; if (q.t === 'multi') return a.length > 0; if (q.t === 'match') return a.every(x => x !== ''); return a !== undefined && a !== ''; };

  function body(q, k) {
    const a = ans[k];
    if (q.t === 'mcq' || q.t === 'multi') return `<div class="opts">${q.o.map((o, j) => `<label class="opt ${(q.t === 'mcq' ? a === j : a.includes(j)) ? 'sel' : ''}"><input type="${q.t === 'mcq' ? 'radio' : 'checkbox'}" name="o" value="${j}" ${(q.t === 'mcq' ? a === j : a.includes(j)) ? 'checked' : ''}><span class="key">${'ABCDEF'[j]}</span><span>${esc(o)}</span></label>`).join('')}</div>`;
    if (q.t === 'tf') return `<div class="opts tf">${[true, false].map(v => `<label class="opt ${a === v ? 'sel' : ''}"><input type="radio" name="o" value="${v}" ${a === v ? 'checked' : ''}><span class="key">${v ? 'T' : 'F'}</span><span>${v ? 'True' : 'False'}</span></label>`).join('')}</div>`;
    if (q.t === 'num') return `<div class="numin"><input type="number" step="any" inputmode="decimal" id="num" value="${a ?? ''}" placeholder="Type your answer"><span class="hint">Round as the question asks.</span></div>`;
    if (q.t === 'match') return `<div class="match">${q.pairs.map((p, j) => `<div class="mrow"><div class="ml">${esc(p[0])}</div><div class="arrow">→</div><div class="mr"><div class="chips" data-j="${j}">${q.rights.map((r, m) => `<button type="button" class="chip ${a[j] === r ? 'on' : ''} ${a.includes(r) && a[j] !== r ? 'used' : ''}" data-m="${m}">${esc(r)}</button>`).join('')}</div></div></div>`).join('')}</div><p class="hint">Pick one answer for each row. An answer already used elsewhere is dimmed but can still be chosen.</p>`;
    if (q.t === 'order') return `<ol class="order" id="ord">${q.cur.map((t, j) => `<li draggable="true" data-j="${j}"><span class="grip">⋮⋮</span><span class="ot">${esc(t)}</span><span class="mv"><button type="button" data-d="-1" aria-label="Move up">▲</button><button type="button" data-d="1" aria-label="Move down">▼</button></span></li>`).join('')}</ol><p class="hint">Drag the cards, or use the arrows, until the order is right. ${a ? '<b class="okt">✓ Order saved</b>' : '<button type="button" class="btn sm ghost" id="keep">This order is my answer</button>'}</p>`;
  }

  function draw() {
    const q = qs[i], n = qs.length, nd = qs.filter((_, k) => answered(k)).length;
    root.innerHTML = `<div class="qz-top"><div class="qz-prog"><div style="width:${100 * nd / n}%"></div></div><span>${nd} of ${n} answered</span></div>
<div class="qz-dots">${qs.map((_, k) => `<button class="${k === i ? 'cur' : ''} ${answered(k) ? 'ok' : ''}" data-k="${k}">${k + 1}</button>`).join('')}</div>
<article class="qz-card"><div class="qz-meta"><span class="qn">Question ${i + 1}</span><span class="qt">${LBL[q.t]}</span></div><div class="qz-q">${esc(q.q)}</div>${q.fig || ''}${body(q, i)}</article>
<div class="qz-nav"><button class="btn ghost" id="prev" ${i ? '' : 'disabled'}>‹ Previous</button>${i < n - 1 ? '<button class="btn" id="next">Next ›</button>' : ''}<button class="btn ${i === n - 1 ? '' : 'ghost'}" id="sub">Submit and mark</button></div>`;
    math(root); wire(q);
  }

  function wire(q) {
    root.querySelectorAll('.qz-dots button').forEach(b => b.onclick = () => { i = +b.dataset.k; draw(); });
    root.querySelector('#prev').onclick = () => { i--; draw(); };
    const nx = root.querySelector('#next'); if (nx) nx.onclick = () => { i++; draw(); };
    root.querySelector('#sub').onclick = () => { const left = qs.length - qs.filter((_, k) => answered(k)).length; if (!left || confirm(`${left} question(s) not answered. Submit anyway?`)) mark(); };
    if (q.t === 'mcq' || q.t === 'tf') root.querySelectorAll('input[name=o]').forEach(r => r.onchange = () => { ans[i] = q.t === 'tf' ? r.value === 'true' : +r.value; draw(); });
    if (q.t === 'multi') root.querySelectorAll('input[name=o]').forEach(r => r.onchange = () => { const v = +r.value, a = ans[i]; r.checked ? a.push(v) : a.splice(a.indexOf(v), 1); draw(); });
    if (q.t === 'num') { const el = root.querySelector('#num'); el.oninput = () => { ans[i] = el.value; root.querySelector('.qz-prog div').style.width = 100 * qs.filter((_, k) => answered(k)).length / qs.length + '%'; root.querySelector(`.qz-dots [data-k="${i}"]`).classList.toggle('ok', answered(i)); }; el.focus(); }
    if (q.t === 'match') root.querySelectorAll('.chips').forEach(c => c.querySelectorAll('.chip').forEach(b => b.onclick = () => { const j = +c.dataset.j, r = q.rights[+b.dataset.m]; ans[i][j] = ans[i][j] === r ? '' : r; draw(); }));
    if (q.t === 'order') {
      const ol = root.querySelector('#ord'); let drag = null; const kp = root.querySelector('#keep'); if (kp) kp.onclick = () => { ans[i] = q.cur.slice(); draw(); };
      const commit = () => { q.cur = [...ol.children].map(li => q.cur[+li.dataset.j]); ans[i] = q.cur.slice(); draw(); };
      ol.querySelectorAll('li').forEach(li => {
        li.ondragstart = e => { drag = li; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; };
        li.ondragend = () => { li.classList.remove('dragging'); commit(); };
        li.ondragover = e => { e.preventDefault(); if (!drag || drag === li) return; const r = li.getBoundingClientRect(); ol.insertBefore(drag, e.clientY < r.top + r.height / 2 ? li : li.nextSibling); };
        li.querySelectorAll('.mv button').forEach(b => b.onclick = () => { const j = +li.dataset.j, t = j + +b.dataset.d; if (t < 0 || t >= q.cur.length) return; [q.cur[j], q.cur[t]] = [q.cur[t], q.cur[j]]; ans[i] = q.cur.slice(); draw(); });
      });
    }
  }

  function score(q, a) {
    if (q.t === 'mcq' || q.t === 'tf') return a === q.a ? 1 : 0;
    if (q.t === 'num') { const v = parseFloat(a); return !isNaN(v) && Math.abs(v - q.a) <= (q.tol || 1e-3) + 1e-9 ? 1 : 0; }
    if (q.t === 'multi') { const s = new Set(a), c = new Set(q.a); let hit = 0; s.forEach(x => c.has(x) ? hit++ : hit--); return Math.max(0, hit) / c.size; }
    if (q.t === 'match') return q.pairs.filter((p, j) => a[j] === p[1]).length / q.pairs.length;
    if (q.t === 'order') { if (!a) return 0; return a.filter((t, j) => t === q.items[j]).length / q.items.length; }
  }

  function key(q) {
    if (q.t === 'mcq') return q.o[q.a];
    if (q.t === 'multi') return q.a.map(j => q.o[j]).join('; ');
    if (q.t === 'tf') return q.a ? 'True' : 'False';
    if (q.t === 'num') return String(q.a);
    if (q.t === 'match') return '<ul>' + q.pairs.map(p => `<li>${p[0]} → ${p[1]}</li>`).join('') + '</ul>';
    if (q.t === 'order') return '<ol>' + q.items.map(t => `<li>${t}</li>`).join('') + '</ol>';
  }
  function yours(q, a) {
    if (a === undefined || a === null || a === '' || (Array.isArray(a) && !a.length)) return '<em>Not answered</em>';
    if (q.t === 'mcq') return q.o[a]; if (q.t === 'tf') return a ? 'True' : 'False'; if (q.t === 'num') return a;
    if (q.t === 'multi') return a.map(j => q.o[j]).join('; ');
    if (q.t === 'match') return '<ul>' + q.pairs.map((p, j) => `<li class="${a[j] === p[1] ? 'g' : 'b'}">${p[0]} → ${a[j] || '–'}</li>`).join('') + '</ul>';
    if (q.t === 'order') return '<ol>' + a.map((t, j) => `<li class="${t === q.items[j] ? 'g' : 'b'}">${t}</li>`).join('') + '</ol>';
  }

  function mark() {
    const sc = qs.map((q, k) => score(q, ans[k])), tot = sc.reduce((s, x) => s + x, 0), pct = Math.round(100 * tot / qs.length);
    const band = pct >= 80 ? ['Excellent', 'You are ready for the assessment.'] : pct >= 60 ? ['Good', 'Review the questions you missed, then try again.'] : pct >= 40 ? ['Fair', 'Watch the chapter videos again and redo this quiz.'] : ['Keep practising', 'Go through the notes slowly, then retry.'];
    const best = Math.max(pct, +(localStorage.getItem('mututor-' + Q.id) || 0)); localStorage.setItem('mututor-' + Q.id, best);
    dispatchEvent(new CustomEvent('la:quiz', { detail: { k: Q.id, pct, n: qs.length } }));
    const C = 2 * Math.PI * 52;
    root.innerHTML = `<section class="qz-res"><svg viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - pct / 100)}"/><text x="60" y="58" text-anchor="middle">${pct}%</text><text x="60" y="78" text-anchor="middle" class="s">${(+tot.toFixed(2))} / ${qs.length}</text></svg>
<div><h2>${band[0]}</h2><p>${band[1]}</p><p class="sm">Best score on this device: <b>${best}%</b>. Matching, rearrange and select-all questions earn part marks.</p>
<div class="btns"><button class="btn" id="again">Try again (new order)</button><a class="btn ghost" href="quizzes.html">All quizzes</a></div></div></section>
<h2 class="h">Review your answers</h2>${qs.map((q, k) => `<article class="qz-card rv ${sc[k] === 1 ? 'right' : sc[k] > 0 ? 'part' : 'wrong'}"><div class="qz-meta"><span class="qn">Question ${k + 1}</span><span class="qt">${LBL[q.t]}</span><span class="pts">${+sc[k].toFixed(2)} / 1</span></div>
<div class="qz-q">${q.q}</div>${q.fig || ''}<div class="rvg"><div><b>Your answer</b>${yours(q, ans[k])}</div><div><b>Correct answer</b>${key(q)}</div></div><div class="why"><b>Why:</b> ${q.why}</div></article>`).join('')}`;
    math(root); root.querySelector('#again').onclick = () => { start(); scrollTo({ top: root.offsetTop - 80, behavior: 'smooth' }); };
    scrollTo({ top: root.offsetTop - 80, behavior: 'smooth' });
  }
  start();
})();
