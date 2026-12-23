# PharmaBridge

PharmaBridge is a pharmacy education prototype. Students can read short lessons,
practice with timed quizzes, and see which topics to revisit. It uses
Node/Express, SQLite, JSON course content, plain HTML/JavaScript, and
local CSS and fonts. It is not a clinical or pharmacy operations tool.

## Run the local demo

Use Node.js 22 or 24 and npm. Allow the SQLite package’s install step if your
npm installation disables scripts.

```bash
git clone https://github.com/abdoihlane/PharmaBridge.git
cd PharmaBridge
npm ci
cp .env.example .env
```

Set `JWT_SECRET` in `.env` to a private random value. Never commit `.env` or
reuse production secrets in the demo. Then run `npm start` and open
<http://localhost:5000>. Use synthetic accounts only.

| Variable | Default | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Required | Signs and verifies account tokens. Startup rejects missing/example values. |
| `HOST` | `127.0.0.1` | Local bind address. |
| `PORT` | `5000` | Local HTTP port. |
| `DATABASE_PATH` | `.local/pharmabridge.sqlite` | Relative to the repo or an absolute path; keep outside servable folders. |

### Test the demo

Run `npm test` for the HTTP integration tests. They use a temporary SQLite file
and synthetic accounts. They check setup, public pages and answer-key isolation,
login, blank and invalid submissions, deadlines, concurrent retries, ownership,
legacy result labels, and per-account progress.

### Browser regression checks

The optional browser suite runs against a temporary local server and SQLite
database. It uses a separate Playwright Core installation and a Chromium browser.
From the repository root on Linux or macOS, run

```bash
qa_dir=$(mktemp -d)
npm install --prefix "$qa_dir" playwright-core
NODE_PATH="$qa_dir/node_modules" CHROMIUM=/path/to/chromium node qa/student-journey.cjs
```

Set `QA_SCREENSHOTS` to an output directory for full-page captures. The suite
exercises registration, login, search, reading positions, timed practice,
answer review, results, history, the assistant and logout at 320, 390, 768
and 1366 CSS pixels. Recent lessons and reading positions stay in this browser,
separated by account. Quiz selections stay in their original tab.

Manual check

1. Sign in with a test account. Open a course and follow one lesson’s practice
   link. Pick an answer, refresh, and confirm your choices and timer resume
   in the same tab.
2. Submit choices you know are partly wrong. Check the score, then open the
   dashboard and follow a review link.
3. Open a private window and try a quiz as a guest. It should show a score
   but should not add anything to your account history.
4. Open the Study Assistant. It should be labeled a demo and only point you
   toward courses.

## How the learning loop works

- `GET /data/courses.json`: public lesson content and source links.
- `GET /api/exams`: public quiz metadata only.
- `POST /api/exams/:examId/attempts`: starts a timed attempt and returns
  questions and choices without the keys. Include a valid Bearer token to save
  to an account, or omit it to practice as a guest.
- `GET /api/exams/attempts/:attemptId`: resumes the same attempt or recovers a
  submitted result. The browser keeps the attempt and draft in its current tab.
- `POST /api/exams/attempts/:attemptId/submit`: accepts `{ "answers": [...] }`,
  one zero-based option index or `null` per question. The server validates,
  scores, and saves it once. A repeat returns that original result. After the
  deadline, an unsubmitted attempt can no longer be scored.
- `GET /api/results` and `GET /api/results/progress`: authenticated history and
  per-lesson counts. Older client-scored results are labeled unverified and do
  not affect topic progress. The old write endpoint for arbitrary scores is gone.

The sample answer keys remain in server-side source data and are **not
secret from someone who can read this public repository**. They are not served
through the web app. This is suited to self-study, not high-stakes assessment.
Guest practice has no account history. Old guest and unfinished attempts are
pruned on later attempt creation. The sourced sample lessons need educator
review before use as curriculum. The study assistant is scripted, uses no AI
service, and does not give personal treatment, dosing, or diagnostic advice.

### Legacy repository files

The repository originally tracked `node_modules/` and `pharma.db`. The ignore
rules cover new local artifacts, and the app and tests do not use the legacy
database by default. To stop tracking those entries without deleting copies
from a normal local checkout, review the index and commit that cleanup separately:

```bash
git rm -r --cached -- node_modules
git rm --cached -- pharma.db
git diff --cached --stat
```

This does not remove public copies from prior commits. If `pharma.db` held
real accounts or personal information, handle it as a potential exposure
and plan credential remediation and history cleanup separately. Do not copy
that database into a demo. Do not publicly deploy until privacy and durable
storage are ready.

### Notebook and revision

A signed-in student can bookmark a lesson or keep one editable note per lesson.
These entries stay in the current browser. They do not sync or appear in the
server database. Clearing site data removes them. Use localhost or HTTPS for
Web Crypto. A session started before the notebook was added needs a fresh login.
The notebook uses a device salt and a password-derived encryption key, unlocked
for the active login. It does not protect data from someone using that open
session. Avoid storing patient information.

Progress ranks lessons with missed questions using verified topic totals.
Marking a lesson reviewed records the miss count locally for this account.
Another miss puts it back in the queue. No exam scores change.

In focus mode, use `[` and `]` to switch lessons and Escape to leave focus.
Use Ctrl+Enter or Command+Enter to save a note. The optional browser suite
also accepts `--companion` to run just the new study-tool checks.
