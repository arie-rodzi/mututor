"""Build the course pages into dist/ (Python standard library only). Course details come from config.json.
Usage: python build.py [output folder]"""
import html, json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "content"))
from quiz_bank import BANK
CFG = json.loads((HERE / "config.json").read_text("utf8")); DIST = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE / "dist"
E = html.escape
KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/"
NAV = [("index", "Home"), ("generator", "Exercise generator"), ("quizzes", "Quizzes"), ("project", "Project"), ("feedback", "Feedback"), ("analytics", "Analytics"), ("marks", "My marks")]
LOGIN = '<div id="{0}" class="mk-login card" hidden><h2>{1}</h2><p>{2}</p><div id="{3}" class="gsi"></div><small class="mk-hint">Use your student e-mail (' + E(CFG["domain"]) + ')</small><p id="{4}" class="mk-err" hidden></p></div>'

def fill(t):
    for k in ("course", "lecturer", "site", "domain"): t = t.replace("{{" + k + "}}", E(CFG[k]))
    return t

def page(name, title, lead, body, scripts=(), maths=False):
    nav = "".join(f'<a href="{n}.html"{" class=on" if n == name else ""}>{t}</a>' for n, t in NAV)
    head = f'<link rel="stylesheet" href="{KATEX}katex.min.css"><script defer src="{KATEX}katex.min.js"></script><script defer src="{KATEX}contrib/auto-render.min.js"></script>' if maths else ""
    js = "".join(f'<script defer src="{s}.js"></script>' for s in scripts)
    (DIST / f"{name}.html").write_text(f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)} · {E(CFG["name"])}</title><link rel="stylesheet" href="style.css">{head}</head><body>
<header class="top"><div class="wrap bar"><a class="brand" href="index.html"><span class="logo">μ</span><span class="bt"><b>MuTutor</b><small>{E(CFG["name"])}</small></span></a>
<button class="menu" onclick="document.body.classList.toggle('nav-open')" aria-label="Open menu">☰</button><nav aria-label="Main">{nav}</nav></div></header>
<section class="phead"><div class="wrap"><h1>{E(title)}</h1><p class="lead">{E(lead)}</p></div></section><main class="wrap">{body}{js}</main>
<footer><div class="wrap fb"><span>{E(CFG["name"])} · {E(CFG["lecturer"])}</span><span>This site records usage statistics (pages, videos, quiz scores) to improve teaching.</span></div></footer>
<script defer src="track.js" data-ep="/auth/track"></script></body></html>""", "utf8")

def main():
    DIST.mkdir(parents=True, exist_ok=True)
    for f in (HERE / "web").iterdir(): (DIST / f.name).write_text(fill(f.read_text("utf8")) if f.suffix == ".js" else f.read_text("utf8"), "utf8")
    card = lambda href, t, s: f'<a class="file" href="{href}"><span><b>{E(t)}</b><small>{E(s)}</small></span></a>'
    page("index", CFG["name"], "Practise with new questions every time, check the full working, and follow your progress.", '<div class="files">'
         + card("generator.html", "Exercise generator", "16 topics, new numbers every time, full worked solutions") + card("quizzes.html", "Practice quizzes", "Marked instantly") + card("project.html", "Project", "Title, submission and presentation slot")
         + card("marks.html", "My marks", "For signed-in students") + card("feedback.html", "Feedback", "Anonymous") + card("analytics.html", "Learning analytics", "For the lecturer") + "</div>")
    page("generator", "Exercise generator", "Choose a topic and get a new question with a full worked solution.", '<div id="gen"><noscript>Please turn on JavaScript to use the generator.</noscript></div>', ("fuzzygen", "gen"))
    page("quizzes", "Practice quizzes", "Each quiz is marked as soon as you submit it.", '<div class="files">' + "".join(card(f"practice-{c}.html", f"Chapter {c}: {b['title']}", f"{len(b['qs'])} questions") for c, b in BANK.items()) + "</div>")
    for c, b in BANK.items():
        data = json.dumps({"id": f"ch{c}", "title": b["title"], "qs": b["qs"]}, ensure_ascii=False).replace("</", "<\\/")
        page(f"practice-{c}", f"Practice: {b['title']}", f"Chapter {c} · {len(b['qs'])} questions", f'<div id="quiz" class="quiz"></div><script>window.QUIZ={data}</script>', ("quiz",), True)
    page("marks", "My marks", "Your coursework marks this semester.", LOGIN.format("mk-login", "Student login", "Sign in to see your marks. Only you and the lecturer can see them.", "mkg", "mkmsg") + '<div id="mk-dash" hidden></div>', ("marks",))
    page("project", "Individual project", "Save your title, confirm your submission and book a presentation slot.", '<div id="pj" class="pj-wrap"></div>', ("project",))
    page("feedback", "Feedback", "Anonymous feedback from the class, and comments from visitors.", LOGIN.format("fb-login", "How is the teaching going?", "Sign in so that only students of this class can respond. Your name is not stored with your answers.", "fbg", "fbmsg") + '<div id="fb"></div><div id="fbv"></div>', ("countries", "feedback"))
    page("review", "Review this portal", "Comments from lecturers, experts and students elsewhere.", '<div id="rv"></div>', ("countries", "review"))
    page("wesaid", "You said, we did", "Comments the lecturer chose to publish, with the reply or action.", '<div id="ws"></div>', ("countries", "wesaid"))
    page("analytics", "Learning analytics", "Visits, study time and quiz results, linked to coursework marks.", '<div id="la">Loading…</div>', ("analytics",))
    print("built", DIST)

if __name__ == "__main__": main()
