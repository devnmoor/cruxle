# Cruxle: handoff

_Last updated: 2026-12-03 12:26 ET (milestone 3 done). Kept current at every milestone so work can resume from here at any time._

## IN PROGRESS: thinking-path rebuild (branch `thinking-path`)

Nora's feedback (2026-12-03): the 8-label "Spot the pattern" quiz is confusing, feels like simplified LeetCode rather than training, marks valid answers wrong (e.g. binary search for 3-sum counting), and there's no sign-up. Decisions she made: **full rebuild** around the thinking path, **inline definitions** for every algorithm/structure term in problems and options, **Supabase** for sign-up; "do what you think is best" otherwise.

Plan (milestones, each committed + pushed to `thinking-path`). Content lives in `content/paths/*.py` (authoring helper `P` in `scripts/paths.py`), `content/glossary.py`, `content/heldout_items.py`; spot items were deleted. The branch builds and tests clean as of milestone 3.
1. ✅ DONE (commit on `thinking-path`). Content: every practice problem gets a `path` (brute force + cost, budget auto-computed from the input size n, bottleneck, tools with several correct answers + feedback on every option); `content/glossary.py` (~35 terms, aliases, short definition, when to use, example); held-out approach items replace held-out spot items.
2. ✅ DONE. Engine: step skills (`step:brute|budget|bottleneck`), scaffold level per pattern from mastery (guided → lighter → independent), sessions = warm-up, 2 quick thinking paths (no code), one problem (path + code), debrief; Daily Crux = one problem's path with 4 tiles; check-ins/assessments use approach items.
3. ✅ DONE. UI: `src/components/ThinkingPath.tsx` (learn mode: retries with feedback, then every tool option with verdict + running time; test mode: one pick, no feedback) replaces SpotCard/PatternPicker everywhere (session "Think it through", main problem via `ProblemPlan.tsx` with fading help, Daily Crux, check-in, baseline/final). Tappable definitions: `Glossary.tsx` (one panel per page, bottom sheet on phones; `brief` mode in tests hides "when to use it"), `RichText terms`, "Look up" chips for option terms, `/toolbox` page with search and the budget table. First-visit walkthrough on `/today`, landing hero demo is a real path (Ledger Check), progress has "Thinking habits" + help level per pattern. Typecheck, 105 tests, `next build` and a headless-Chrome walk (`/home/claude/e2e/walk_paths.py`) all clean.
4. Supabase: `@supabase/ssr` auth (Google, GitHub, email), `src/proxy.ts` session refresh (Next 16 uses proxy.ts), `learner_state` sync with merge, `assessment_results` with RLS, `/login`, `docs/SUPABASE_SETUP.md`. App stays local-only when env vars are missing.
5. Tests, build, browser walkthrough, docs, push.



## Where things stand

| Area | Status |
|---|---|
| GitHub | `devnmoor/cruxle` on `main` (CI green). Part-2 work is on branch **`integrity-and-sharing`**: merge it on GitHub. Nora chose to make the repo **private** (Settings > General > Danger Zone > Change visibility) because held-out tests are in the repo. |
| Problem bank (`content/`) | 54 original problems (48 practice in 24 sibling families, 6 held out), 88 spot items (64 practice, 24 held out), 40 warm-ups. Validated by `scripts/build_bank.py` (about 100 s). Output is split: `src/content/bank.json` (practice, client) and `src/server/heldout.json` (server only). |
| Judge (`public/runner/`) | Pyodide in a module worker. Tests with no answer attached return `ran` + an output hash for server grading. |
| Engine (`src/lib/engine/`) | BKT, FSRS (ts-fsrs), diagnosis, planner, scoring, guarantee, daily (+ share codes), insights, activity. |
| Server grading (`src/server/assessment.ts`, `/api/assessment/{start,check,grade}`) | **Done this session.** HMAC-signed expiring tokens, answer-free content at clock start, hash checking, signed score receipts. Production requires `CRUXLE_SIGNING_SECRET`. Verified: no held-out title or id appears in `.next/static`. |
| Growth | **Done this session.** `/daily?r=<code>` links unfurl as an image of the player's grid (`/api/og`); web manifest + PNG icons (installable app); site-wide share image. |
| UI | `/`, `/daily`, `/today`, `/session`, `/start`, `/checkin`, `/final`, `/progress`, `/guarantee`. |
| Coach | `/api/coach/{hint,debrief,diagnose}`, guarded, with fallbacks. |
| Tests | 100 passing: engine (36), Pyodide judge on every reference solution plus end-to-end server grading of both forms, and server grading (tamper, expiry, partial credit, receipts). Typecheck and `next build` clean. |
| Browser checks (headless Chrome, scripts in `/home/claude/e2e/`, not in repo) | Practice session, Daily + share link + preview image + manifest, and the server-graded baseline (paste blocked; O(n^2) solution stopped at the time limit; server score 33.6). No console errors. |

## Next steps, in order

1. **Nora:** merge `integrity-and-sharing` on GitHub; make the repo private.
2. Deploy (Vercel): set `CRUXLE_SIGNING_SECRET` (`openssl rand -hex 32`), `NEXT_PUBLIC_SITE_URL`, and optionally `ANTHROPIC_API_KEY`.
3. Phase 1 remaining (docs/STRATEGY.md): accounts and sync (store receipts server-side and verify with `verifyReceipt`), analytics, a feedback button. Then the CMU pilot (docs/PILOT_PLAN.md).
4. Phase 2: club codes and leaderboards, a Discord bot for the daily, reminders, and growing the daily pool toward a year of items.
5. Small polish noticed: the share image uses the default font (Satori can't read the woff2 Atkinson files; add a TTF to use the brand font); the code editor wraps long lines.

## Key decisions (and why)

- **Python runs in the browser** (Pyodide, self-hosted from `public/pyodide/`, copied at `postinstall`): no code-execution servers, about zero cost per user. The server never runs learner code, even for graded tests; it only compares output hashes.
- **Local-first learner state** (localStorage); the engine is pure functions, ready to move server-side.
- **Large/hidden expected outputs are hashes** of canonical JSON; large inputs are generated from short expressions with a version-independent RNG (`cruxgen.py`).
- **Reference + independent brute force for every problem;** they must agree on all tests and 300 random inputs, and the brute force must time out on large tests (that makes "too slow" detectable).
- **Counterbalanced baseline/final forms** (random A→B or B→A per learner).
- **Daily Crux is the growth engine:** free, no sign-up, shareable grid with a preview image.

## Known caveats

- `PATTERN_WEIGHT` (scoring.ts) and the thresholds in `GUARANTEE` (guarantee.ts) are placeholders until pilot data.
- Results still live in the learner's browser until accounts exist; receipts make the baseline/final scores tamper-evident once they're synced.
- `as-bfs-lock` has no large test (the state space is fixed at 10,000).
