# MuTutor

A course portal for fuzzy set theory with an exercise generator that writes the question **and** the full worked solution, and an independent checker that recalculates what the student reads.

## Try it (no installation, no account)

Needs Python 3.9 or newer. No other package.

```
python demo.py
```

Open the student or lecturer link that is printed. The class in the demonstration is **synthetic**; it does not describe real students.
To use only the generator, build the pages with `python build.py` and open `dist/generator.html` directly in a browser.

## What is inside

| Folder | Content |
|---|---|
| `web/fuzzygen.js` | Generator: 16 topics, 7 implication operators, MathML output, no dependency |
| `web/` | Pages: generator, quizzes, marks, project slots, feedback, learning analytics |
| `server/` | Sign-in, private marks, anonymous feedback, analytics (Python standard library) |
| `content/quiz_bank.py` | Quiz questions; replace them with your own |
| `tests/` | Independent checker, planted-mistake test, server tests |

## Use the generator in your own page

```html
<div id="x"></div>
<script src="fuzzygen.js"></script>
<script>
  const e = FuzzyGen.make("gmp", 22, { imp: "zadeh" });   // topic, question number, implication
  x.innerHTML = [e.q, ...e.steps, e.final].map(FuzzyGen.render).join("<br>");
</script>
```

The same topic, number and implication always give the same question. Topics:
`c4 prop hedge rule1 rule2 unknown cont2 cont3 c5 truth fval gmp gmt gmp2 gmt2 ghs`.
Implications: `zadeh dienes luk godel reich mmin mprod`.

## Tests

```
python -m unittest discover tests                 # server rules
python tests/check.py 400                         # 400 exercises per topic; needs Chrome, Chromium or Edge
python tests/planted_mistakes.py work             # plants 10 wrong formulas; all must be caught
```

The checker cannot judge the wording of the concept questions (`c4`, `c5`): a lecturer has to read those.

## Use it for a class

1. Edit `config.json` (course, lecturer, address, student e-mail domain) and run `python build.py`.
2. Serve `dist/` with any web server over HTTPS and forward `/auth/` to `127.0.0.1:8517`.
3. Create a private data folder outside the web root, with a `.env` file:

```
SECRET_KEY=<long random text>
SITE=https://your.course.site
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
MASTER_EMAILS=lecturer@your.university
STUDENT_DOMAIN=student.your.university
```

4. Put one file per student in `marks/<student id>.json` (see `demo.py` for the format). The student's e-mail must be `<student id>@<STUDENT_DOMAIN>`.
5. Run `MUTUTOR_DATA=/path/to/data python server/server.py`.

Never set `DEMO=1` on a public server. Marks and feedback are personal data: follow the rules of your university.
Quizzes load KaTeX from cdnjs; the generator needs no network.

## Licence

MIT. See `LICENSE`.
