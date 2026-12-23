# Architecture

```
Browser                                              Server (Next.js on Vercel or any Node host)
+--------------------------------------------------+   +--------------------------------------------+
| Pages (React 19, App Router)                     |   | /api/coach/{hint,debrief,diagnose}         |
|   /  /daily  /today  /session  /start  /toolbox  |-->|   Anthropic API (optional) + guards        |
|   /checkin  /final  /progress  /mistakes         |   | /api/assessment/{start,check,grade}        |
|   /explain  /notebook  /signup  /login  /account |   | /api/account/delete  (secret key)          |
| ThinkingPath: brute force, budget, bottleneck,   |   |   held-out tests, HMAC-signed              |
|   tool (learn and test modes)                    |   | /api/results  stores verified scores       |
| Glossary panel: tappable terms, one per page     |   | /auth/callback  sign-in code exchange      |
|                                                  |   | /api/og  Daily Crux share images           |
| Engine (pure TypeScript, unit-tested)            |   | proxy.ts  refreshes sign-in sessions       |
|   bkt, diagnosis, planner, scheduler (ts-fsrs),  |   +--------------------------------------------+
|   scoring, guarantee, daily, insights, merge     |
|                                                  |   +--------------------------------------------+
| Store: localStorage (versioned, cross-tab)       |<->| Supabase (optional): auth + row-level      |
| Sync: src/lib/sync.ts when signed in             |   |   security; learner_state,                 |
|                                                  |   |   assessment_results                       |
| Judge: Web Worker -> Pyodide (Python in WASM)    |   +--------------------------------------------+
|   harness.py + cruxgen.py, one test per message  |
+--------------------------------------------------+
```

## Principles

- **Local-first.** The whole learner model is one JSON document in localStorage (`src/lib/store.ts`). The engine is pure functions over that document. Signed-in learners also get it mirrored to their account (see "Accounts and sync").
- **Zero-cost judging.** Python runs in the learner's browser via Pyodide, self-hosted from `public/pyodide/` (copied from `node_modules` at `postinstall`). No code-execution servers.
- **Trustworthy content.** Nothing ships unless the content build proves it (see [CONTENT_GUIDE.md](CONTENT_GUIDE.md)).
- **The coach is optional.** Every AI feature has a deterministic fallback, so the app works fully without an API key.

## The judge

`public/runner/worker.mjs` is a module worker that loads Pyodide, writes `cruxgen.py` and `harness.py` into its filesystem and imports the harness. The main thread (`src/lib/runner.ts`) sends:

1. `load {code, fn}`: compiles the learner's code once and checks the function exists. Syntax errors and missing functions come back with line numbers.
2. `test {test}`: one test at a time. The main thread enforces a per-test limit (4 s normal, 8 s large). If a test runs over, the worker is terminated and respawned, the test is marked `timeout`, and the code is reloaded for the remaining tests.

**Large inputs** are stored as short Python expressions (for example `[ints(100000, -10**9, 10**9, 11), 7]`) and generated in the browser by `cruxgen.py`, which uses its own splitmix64 generator so the inputs are identical on every Python version.

**Expected outputs** for large and held-out tests are stored only as the SHA-256 of their canonical JSON. The harness hashes the learner's output the same way. `tests/harness.test.ts` runs every reference solution through the real harness in Pyodide, so any drift between the build (CPython) and the browser (Pyodide) fails CI.

## Baseline and final tests (`src/server/assessment.ts`)

The content build writes held-out content to `src/server/heldout.json`, which only server code imports; the client bank (`src/content/bank.json`) holds practice content only. A test-suite check and a grep of `.next/static` confirm no held-out title or id reaches the browser.

1. `POST /api/assessment/start {form}` returns a signed, expiring session token (HMAC-SHA256 with `CRUXLE_SIGNING_SECRET`; test minutes + 5 minutes of grace) and the problems and read-and-plan items **without answers**: no expected outputs or digests, no patterns, and for each item only the step prompts and option texts (no "ok" flags, verdicts or feedback). Items are answered in test mode (one pick per step, no feedback) and sent as option indices.
2. The browser runs the learner's code in Pyodide. For tests with no answer attached, `harness.py` returns status `ran` plus the SHA-256 of the output's canonical JSON.
3. `POST /api/assessment/check` compares those hashes with the expected ones and returns pass/fail per test, so the learner sees "5 of 7 passed" without the answers leaving the server.
4. `POST /api/assessment/grade` grades the final answers and hashes (unanswered or unrun counts as wrong) and returns the result with a signed receipt (form, score, solved, start and grading times, date).

Everything is stateless, so it runs on serverless hosts. Learner code still runs only in the browser; the server never executes untrusted code. Remaining gap: a determined cheater can solve problems outside the app (for example with AI) and type the answer. Proctoring is out of scope; the guarantee's terms and the week-1 baseline adjustment limit the incentive.

## The engine (`src/lib/engine/`)

| Module | What it does |
|---|---|
| `bkt.ts` | Bayesian Knowledge Tracing per skill: `recognize:<pattern>` (the tool step on that pattern's problems), `implement:<pattern>` (coding), `avoid:<mistake>`, and the cross-pattern habits `step:brute`, `step:budget`, `step:bottleneck`. |
| `state.ts` | The learner document, its migration from v1 (label-quiz era), and how answers update it: `applyStepAnswer` (one path step, first try or not), `schedulePathBlock`, `applyAttempt`. |
| `diagnosis.ts` | One mistake label per attempt from the verdict of the first approach picked before coding, failing test categories, timeouts, hints and whether code ran. Priority: self-report, then the coach's code review (if confident), then rules. |
| `scheduler.ts` | FSRS via `ts-fsrs` (day-level, no minute steps) for `family:<family>` (returns as a sibling) and `reason:<pattern>` cards. |
| `planner.ts` | Builds the day: warm-ups from your mistake queue, quick thinking paths (2, or 3 on a busy day) on different patterns weighted to weak or due ones, and one coding problem: a due sibling first, otherwise the problem closest to a 70% solve chance under a logistic ability model. `scaffoldLevel` sets how much help the coding problem's plan gets (guided, lighter, independent). |
| `scoring.ts` | The Unseen Problem Score (75 coding, 25 read-and-plan: 40% budget, 60% tool per item) and the Readiness Score (capped at 60 without unseen-problem evidence). |
| `merge.ts` | Combines two copies of progress (unions of logs, larger activity per day, the better-supported skill estimate, the earliest baseline and final, the latest notebook change per entry, resets win). Tested in `tests/merge.test.ts` and `tests/mistakes.test.ts`. |
| `mistakes.ts` | The mistake log, built from the logs above (path steps, coding attempts, warm-up answers, retries) as one entry per question key (`step:<problem>:<step>`, `code:<problem>`, `pf:<pitfall>`, `crux:<problem>`), with its status (open, fixed by a later right answer, or marked understood) and the statistics on the Mistakes page. Baseline and final tests are never included. |
| `explain.ts` | Explanations for any question key: the question with every option, the learner's wrong answer and why, the four reasoning steps with the running-time arithmetic (`costMath`), the crux and advice. |
| `video.ts` | The explainer video's timeline from an explanation and its walkthrough: scenes with captions and spoken lines, the code run in beats (one per loop round), fitted under two minutes by dropping the least important beats. |
| `guarantee.ts` | The guarantee is not offered now (`GUARANTEE.offered`); with it off, the final opens on day 42 whatever was missed. 42-day program, 20 active minutes a day, one busy day a week, 4 repairs, the week-1 baseline adjustment, and the outcome. All thresholds are in one `GUARANTEE` object. |
| `daily.ts` | The daily problem (same for everyone, cycling through every practice problem before repeating), tiles by tries per step, share text and codes, and stats. |
| `insights.ts` | "Budget is your strongest step; bottleneck is your weakest", "you rush when timed", "X fades after a week away", and per-pattern skill sentences. |
| `activity.ts` | Active-minute accounting: tab visible and an interaction within the last 60 s. |

## Thinking paths and definitions (UI)

- `src/components/ThinkingPath.tsx` renders any path. **Learn mode** (sessions, Daily Crux, landing demo): a wrong pick shows why and you try again; once the tool step is right, every option is listed with its verdict (best fit, works, too slow, won't work), running time and explanation. **Test mode** (check-ins, baseline, final): one pick per step, no feedback.
- `src/components/ProblemPlan.tsx` plans the session's coding problem at the learner's scaffold level, then hands the plan and the first tool pick's verdict to the code workspace and the coach.
- `src/components/Glossary.tsx`: `GlossaryProvider` (in the root layout) owns one definition panel per page (a bottom sheet on phones). Terms are found by `src/lib/glossary.ts` (longest alias first, whole words, once per text) and become buttons in statements and prompts; option texts get a "Look up" chip row instead, since buttons can't nest. Tests wrap the runner in a `brief` provider that hides "when to use it".

## Accounts and sync (optional; `src/lib/supabase/`, `src/lib/sync.ts`)

Enabled when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set; otherwise every account feature renders nothing. Setup: [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

- **Sign-up and sign-in:** `/signup` (name, email and password, or Google/GitHub; the name is stored as `display_name` in the user's metadata and in the learner's profile), `/login` (password, emailed link, or a password reset), all via `@supabase/ssr`. Providers, email confirmations and reset links return to `/auth/callback`, which exchanges the code for a session cookie and only redirects to same-site paths (`safeNext` in `src/lib/auth.ts`). `src/proxy.ts` refreshes sessions on page and API requests (static assets and the Python runtime are excluded).
- **Account page:** `/account` (name, ways to log in, change password at `/account/password`, sync status, download my data, delete account). Deletion is `POST /api/account/delete`: the server checks the session and deletes the user with the secret key; the tables cascade.
- **Sync:** progress stays local-first. When signed in, `sync.ts` checks the saved row's `updated_at` on sign-in, on returning to the tab and a few seconds after changes; if it changed, it downloads and merges (`merge.ts`), then uploads if anything is new. "Erase progress" records a reset that other devices honor. `tests/sync.test.ts` runs two simulated devices against one account.
- **Data:** `supabase/migrations/0001_init.sql`. `learner_state` (one JSON row per user; users read and write only their own row) and `assessment_results` (users read theirs; only the server writes, via `/api/results`, after `verifyReceipt` checks the grading signature; one baseline and one final per account; a final must use the other form and come later; a receipt can be saved once). The policies were checked on Postgres 16 with a stand-in `auth` schema: another user can't read, overwrite or insert rows, and no browser can write a score.

## Payments and access (optional; `src/lib/plan.ts`, `src/lib/access.ts`, `src/server/billing.ts`)

Off unless `NEXT_PUBLIC_PAYMENTS=on`; until then nothing is limited or for sale. Setup: [PAYMENTS_SETUP.md](PAYMENTS_SETUP.md).

- **Buying:** `/pricing` calls `/api/checkout`, which refuses unless every piece the Sprint promises is configured, then opens Stripe's hosted checkout. The price comes from `plan.ts`, never from the browser.
- **Granting:** `fulfillCheckout` runs from both the signed webhook (`/api/stripe/webhook`) and the return page (`/welcome`, via `/api/checkout/confirm`). It re-reads the session from Stripe and inserts one row in `purchases`; the unique session id makes repeats harmless. A full refund ends access.
- **Checking:** learners can read only their own `purchases`, and only the server can write them. The coach routes check access on the server, because each request costs money. The weekly session limit and the final test are checked in the browser: progress is local-first and practice content ships with the page, so someone determined can get around them.
- **When the check fails** (offline, database down), pages stay open rather than locking out someone who paid. The coach falls back to built-in hints.
- **Mistake Report** (`src/lib/engine/report.ts`, `/report`): the last seven days of the mistake log, turned into ranked findings. It waits for 8 answers.

## No repeats, and the question clock

- **Choosing problems** (`planner.ts`): an uncoded problem always beats a coded one. Due reviews are met by an unseen sibling. Thinking problems and warm-up questions rest 14 days; a missed warm-up gets its second try after 3.
- **The check** (`tests/variety.test.ts`): 120 simulated learners go through a full Sprint on every change, and the tests fail if any of them gets a repeat too soon. If it fails after lengthening the Sprint, add problems rather than loosening it.
- **The clock** (`clock.ts`, `QuestionClock.tsx`): a stopwatch or timer per practice question, measuring time to answer. It stops by itself on a right answer and goes on with the next step, so reading isn't counted. Pausing hides the question. Restarting a timer changes the display only; the recorded time, pauses and restarts go with the attempt. Tests keep their own fixed clock.

## Mistake log, explanations, videos and notebook

- **Data.** The learner document gained `warmupLog` (warm-up answers), `reviewLog` (retries from the mistake log, kept apart from `pathLog` so they fix a mistake without counting as fresh evidence for skills or insights), `notebook` (saved explanations and the learner's notes; deletions are tombstones so they spread across devices) and `cleared` ("I've got it now" marks). All of it syncs and merges like the rest.
- **Walkthroughs.** `scripts/walkthroughs.py` traces each reference solution on a small example at build time and writes `src/content/walkthroughs.json` (about 35 KB compressed), which `src/lib/walkthrough.ts` loads only when an explanation opens. Each item is a step (the line, its computation in stages, an optional authored note, and the variables it changed), a table of compressed loop rounds, or a helper call. `replay()` rebuilds every variable at every step for the stepper and the video. Authoring: [CONTENT_GUIDE.md](CONTENT_GUIDE.md#walkthroughs-contentwalkthroughspy).
- **Step by step** (`src/components/explain/StepByStep.tsx`): the question, the reasoning with a budget table, a stepper over the run (code with the current line, what it computed, every variable with list pointers, grid cells and maps drawn), every step as text, the takeaway.
- **Video** (`VideoPlayer.tsx`, `draw.ts`): one canvas renderer draws each frame from the timeline at time t, at 1280×720 on wide screens and 720×960 on phones. Captions are drawn in; the voice is the browser's speech synthesis (`speakable()` turns code into words), and a line is allowed to finish before the next scene. "Download video" records the same canvas with `MediaRecorder` (MP4 where supported, otherwise WebM) in real time; the voice isn't in the file.
- **Pages.** `/mistakes` (stats and the filterable log), `/explain?q=<key>[&view=video]`, `/notebook` (notes autosave; Markdown export of every saved explanation via `src/lib/notebookExport.ts`). The session debrief opens an explanation in a dialog (`ExplainDialog.tsx`) so the session isn't lost.

## The coach (`src/lib/coach/`, `src/app/api/coach/`)

Guardrails, in layers: the model never sees reference solutions (only the crux and the hint ladder); the system prompt forbids code; output containing code blocks, `def`, the function name, or several code-like lines is discarded and replaced by the next hint-ladder rung; held-out problems are refused outright; inputs are size-capped; requests are rate-limited (in memory for now, which should become a shared store such as Redis before scale). The model is set by `CRUXLE_COACH_MODEL` (default `claude-haiku-5-5`).

## Before a paid launch

- ~~Server-side grading for the baseline and final~~: done (see above).
- ~~Accounts and sync~~: done (optional Supabase). Before launch: real SMTP for email links, the Google and GitHub OAuth apps, and checking guarantee claims against `assessment_results`.
- **Set `CRUXLE_SIGNING_SECRET`** in the host's environment (production refuses to start tests without it).
- **Shared rate limiting and abuse protection** for the coach routes.
- **Analytics** for the funnel in [STRATEGY.md](STRATEGY.md).
