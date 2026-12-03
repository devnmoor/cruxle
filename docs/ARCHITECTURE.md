# Architecture

```
Browser                                                     Server (Next.js on Vercel or any Node host)
┌──────────────────────────────────────────────────────┐   ┌──────────────────────────────────────┐
│ Next.js App Router pages (React 19)                  │   │ /api/coach/hint      Socratic hints  │
│   /  /daily  /today  /session  /start                │──▶│ /api/coach/debrief   grade insight   │
│   /checkin  /final  /progress  /guarantee            │   │ /api/coach/diagnose  label mistake   │
│                                                      │   │   Anthropic API (optional) + guards  │
│                                                      │   │ /api/assessment/{start,check,grade}  │
│                                                      │   │   held-out tests, HMAC-signed        │
│                                                      │   │ /api/og  Daily Crux share images     │
│ Engine (pure TypeScript, unit-tested)                │   └──────────────────────────────────────┘
│   bkt · diagnosis · planner · scheduler (ts-fsrs)    │
│   scoring · guarantee · daily · insights · activity  │
│                                                      │
│ Store: localStorage (versioned, cross-tab, export)   │
│                                                      │
│ Judge: Web Worker ─▶ Pyodide (Python 3.14 in WASM)   │
│   harness.py + cruxgen.py, one test per message      │
└──────────────────────────────────────────────────────┘
```

## Principles

- **Local-first.** The whole learner model is one JSON document in localStorage (`src/lib/store.ts`). The engine is pure functions over that document, so moving it to a server later means swapping the store, not rewriting logic.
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

1. `POST /api/assessment/start {form}` returns a signed, expiring session token (HMAC-SHA256 with `CRUXLE_SIGNING_SECRET`; test minutes + 5 minutes of grace) and the problems and read-and-plan items **without answers**: no expected outputs or digests, no patterns, no clues (phrases to tap are listed in statement order).
2. The browser runs the learner's code in Pyodide. For tests with no answer attached, `harness.py` returns status `ran` plus the SHA-256 of the output's canonical JSON.
3. `POST /api/assessment/check` compares those hashes with the expected ones and returns pass/fail per test, so the learner sees "5 of 7 passed" without the answers leaving the server.
4. `POST /api/assessment/grade` grades the final answers and hashes (unanswered or unrun counts as wrong) and returns the result with a signed receipt (form, score, solved, start and grading times, date).

Everything is stateless, so it runs on serverless hosts. Learner code still runs only in the browser; the server never executes untrusted code. Remaining gap: a determined cheater can solve problems outside the app (for example with AI) and type the answer. Proctoring is out of scope; the guarantee's terms and the week-1 baseline adjustment limit the incentive.

## The engine (`src/lib/engine/`)

| Module | What it does |
|---|---|
| `bkt.ts` | Bayesian Knowledge Tracing per skill: `recognize:<pattern>`, `implement:<pattern>`, `avoid:<mistake>`. |
| `diagnosis.ts` | One mistake label per attempt from the declared plan, failing test categories, timeouts, hints and whether code ran. Priority: self-report, then the coach's code review (if confident), then rules. |
| `scheduler.ts` | FSRS via `ts-fsrs` (day-level, no minute steps) for `family:<family>` (returns as a sibling) and `spot:<pattern>` cards. |
| `planner.ts` | Builds the day: warm-ups from your mistake queue, 8 interleaved spot items weighted to weak or due patterns (never the same pattern twice in a row), and one problem: a due sibling first, otherwise the problem closest to a 70% solve chance under a logistic ability model. |
| `scoring.ts` | The Unseen Problem Score (75 coding, 25 reading) and the Readiness Score (capped at 60 without unseen-problem evidence). |
| `guarantee.ts` | 42-day program, 20 active minutes a day, one busy day a week, 4 repairs, the week-1 baseline adjustment, and the outcome. All thresholds are in one `GUARANTEE` object. |
| `daily.ts` | Deterministic daily set (5 items, 5 patterns, same for everyone), share text, and stats. |
| `insights.ts` | "You reach for X when unsure", "you rush when timed", "X fades after a week away", and per-pattern skill sentences. |
| `activity.ts` | Active-minute accounting: tab visible and an interaction within the last 60 s. |

## The coach (`src/lib/coach/`, `src/app/api/coach/`)

Guardrails, in layers: the model never sees reference solutions (only the crux and the hint ladder); the system prompt forbids code; output containing code blocks, `def`, the function name, or several code-like lines is discarded and replaced by the next hint-ladder rung; held-out problems are refused outright; inputs are size-capped; requests are rate-limited (in memory for now, which should become a shared store such as Redis before scale). The model is set by `CRUXLE_COACH_MODEL` (default `claude-haiku-5-5`).

## Before a paid launch

- ~~Server-side grading for the baseline and final~~: done (see above).
- **Accounts and sync.** Replace `src/lib/store.ts` with an API-backed store, keeping localStorage as an offline cache. Store baseline/final receipts server-side and verify them with `verifyReceipt` before honoring a guarantee claim.
- **Set `CRUXLE_SIGNING_SECRET`** in the host's environment (production refuses to start tests without it).
- **Shared rate limiting and abuse protection** for the coach routes.
- **Analytics** for the funnel in [STRATEGY.md](STRATEGY.md).
