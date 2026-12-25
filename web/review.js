/* Expert review form for invited reviewers (no login). Stored with the visitor feedback as kind "review". */
(() => {
  const box = document.querySelector("#rv"); if (!box) return;
  const t0 = Date.now();
  const RV = [["rating", "Overall quality of the portal"], ["r_design", "Design and ease of use"], ["r_content", "Quality of the learning content (notes, exercises, quizzes)"],
    ["r_learn", "Support for student learning (practice, feedback, progress)"], ["r_innov", "Innovation compared with typical course websites"], ["r_adopt", "Could be adopted in other courses or universities"]];
  const scale = k => `<div class="fb-scale">${[1, 2, 3, 4, 5].map(x => `<label><input type="radio" name="${k}" value="${x}" required><span>${x}</span></label>`).join("")}</div>`;
  box.innerHTML = `<div id="rvx"></div>`; expert();
  function expert() {
  document.querySelector("#rvx").innerHTML = `<form id="rvf" class="fb-form card">
    <span class="eyebrow">About you</span>
    <div class="fb-row"><label class="fb-t"><b>Full name</b><input name="name" maxlength="80" autocomplete="name" required></label>
      <label class="fb-t"><b>Position</b><input name="position" maxlength="80" placeholder="e.g. Professor, Senior Lecturer, BSc student (Year 3)"></label></div>
    <div class="fb-row"><label class="fb-t"><b>Institution</b><input name="institution" maxlength="150" autocomplete="organization" required></label>
      <label class="fb-t"><b>Country</b><select name="country" required>${COUNTRIES.options("")}</select></label></div>
    <div class="fb-row"><label class="fb-t"><b>I am a</b><select name="role"><option value="lecturer">Lecturer / academic</option><option value="researcher">Researcher</option><option value="student">Student</option><option value="staff">University staff</option><option value="industry">Industry / professional</option></select></label>
      <label class="fb-t"><b>E-mail <small>(optional, only seen by the lecturer)</small></b><input name="email" type="email" maxlength="120" autocomplete="email"></label></div>
    <span class="eyebrow" style="margin-top:10px">Your evaluation <small class="muted">(1 = poor, 5 = excellent)</small></span>
    ${RV.map(([k, t]) => `<fieldset class="fb-q"><legend>${t}</legend>${scale(k)}<div class="fb-ends"><small>Poor</small><small>Excellent</small></div></fieldset>`).join("")}
    <label class="fb-t"><b>What are the strengths of this portal?</b><textarea name="strengths" rows="4" maxlength="3000"></textarea></label>
    <label class="fb-t"><b>What should be improved or added?</b><textarea name="improve" rows="4" maxlength="3000"></textarea></label>
    <label class="fb-t"><b>Any other comments</b><textarea name="comment" rows="3" maxlength="3000"></textarea></label>
    <label class="pj-chk fb-sup"><input type="checkbox" name="support" value="1"> I am willing to provide a short letter of support for this portal (please give your e-mail above).</label>
    <label class="fb-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <p class="muted" style="font-size:.88em">Participation is voluntary. Responses are used to improve the portal and may be reported in aggregate in academic publications or teaching award applications. Your name, institution and e-mail are seen only by the lecturer and will not be disclosed; any quoted comments will be anonymous.</p>
    <button class="btn" type="submit">Submit review</button><p id="rvok" class="fb-ok" hidden></p></form>`;
  const f = document.querySelector("#rvf"), ok = document.querySelector("#rvok");
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(f)); b.t0 = t0; b.kind = "review"; b.support = !!b.support;
    ok.hidden = false; ok.className = "fb-ok";
    if (b.support && !b.email) { ok.className = "fb-ok err"; ok.textContent = "Please give your e-mail so the lecturer can contact you about the letter of support."; return; }
    if (!(b.strengths || b.improve || b.comment)) { ok.className = "fb-ok err"; ok.textContent = "Please write at least one comment (strengths or improvements)."; return; }
    ok.textContent = "Sending...";
    try {
      const r = await fetch("/auth/visitor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      if (!r.ok) throw r.status;
      f.innerHTML = `<h2>Thank you!</h2><p>Your review has been received. Your comments will be used to improve the portal${b.support ? ", and the lecturer will contact you about the letter of support" : ""}.</p>`;
    } catch (x) { ok.className = "fb-ok err"; ok.textContent = x === 429 ? "Too many submissions right now. Please try again later." : "Could not send. Please check the form and try again."; }
  });
  }
})();
