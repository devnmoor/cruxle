# Cruxle: handoff

_Last updated: 2026-12-07 ET. Kept current at every milestone so work can resume from here at any time._

## Latest: mistake log, explanations and videos, notebook, sign-up (branch `mistake-log-notebook`)

Nora's request (2026-12-07): users can sign up and have an account; every question answered wrong goes to a log they can always reference, with statistics at the top on what they struggle with most; each wrong question gets a step-by-step explanation or a video of at most 2 minutes that breaks down every step of the logic and computation; explanations can be saved to a notebook. Branch from current `main`; commits as Nora.

Done, in three commits on `mistake-log-notebook`:

1. **Walkthroughs** (`scripts/walkthroughs.py`, `content/walkthroughs.py`, `src/content/walkthroughs.json`): every practice problem's reference solution traced on a small example, each executed line with its computation in stages, and/or clauses, comprehension items, compressed loop tables, and an authored "why" for the key lines of all 48 solutions. The build validates them; content:check covers the JSON.
2. **Engine** (`src/lib/engine/{mistakes,explain,video}.ts`): the log (question keys, open/fixed/understood), statistics (topics and thinking steps by miss rate, mistake kinds, tool traps, weekly trend, headline), explanations with running-time arithmetic, the video timeline (beats per loop round, at most 120 s). Learner state: `warmupLog`, `reviewLog`, `notebook`, `cleared`, all merged.
3. **UI and accounts:** `/mistakes`, `/explain` (step by step with a stepper; canvas video with captions, voice, speed, full screen, download), `/notebook` (notes, search, Markdown export), hooks in Daily Crux results, the session debrief (dialog), summary, Today and Progress; `/signup`, password log-in and reset on `/login`, `/account`, `/account/password`, `/api/account/delete`, header Log in/Sign up and account menu. Also fixed: an open redirect in `/auth/callback` (`/\evil.example`), and right-aligned numbers that rendered green.

Checks: typecheck; 135 tests (new: `tests/mistakes.test.ts`, `tests/auth.test.ts`); content:check; `next build`; headless Chrome walks (scripts kept outside the repo): Daily Crux with wrong picks → results → explanation → stepper → video (play, seek, phone layout) → save → notebook note → Mistakes page; sign-up/log-in/account pages with accounts on (fake Supabase, network blocked) including a fake signed-in session; no console errors.

Not verified here: real Supabase sign-up, confirmation email, password reset and account deletion (no network to create a project), and the downloaded video file (recording needs a real display; the code path is the same canvas). Watch the first real sign-up.

## Previous: thinking-path rebuild + accounts (merged as PR #2)

Nora's feedback (2026-12-03): the 8-label "Spot the pattern" quiz was confusing, felt like simplified LeetCode rather than training, marked valid answers wrong, and there was no sign-up. Her decisions: **full rebuild** around the thinking path, **definitions** for every algorithm/structure term in problems and options, **Supabase** for sign-up; "do what you think is best" otherwise.

All five milestones are done and pushed to `thinking-path`. **Merge link:** https://github.com/devnmoor/cruxle/compare/main...thinking-path

1. ✅ Content: a thinking path for every practice problem (`content/paths/*.py`, helper `P` in `scripts/paths.py`): brute force + cost, budget auto-computed from the input size, bottleneck with distractors, tools with several right answers and feedback on every option. 42-term glossary (`content/glossary.py`). 12 held-out read-and-plan items replace held-out spot items.
2. ✅ Engine: step skills (`step:brute|budget|bottleneck`), scaffold level per pattern (guided → lighter → independent), sessions = warm-up, 2 quick paths (no code), one problem (plan + code), debrief; Daily Crux = one problem's path, 4 tiles; check-ins and tests use approach items. v1 progress migrates automatically.
3. ✅ UI: `ThinkingPath.tsx` (learn mode with retries, feedback and a comparison of every approach; test mode, one pick, no feedback) everywhere; `ProblemPlan.tsx` (fading help); tappable definitions (`Glossary.tsx`, bottom sheet on phones, `brief` mode in tests), "Look up" chips for options, `/toolbox` with search and the budget table; first-visit walkthrough on `/today`; landing demo is a real path; Progress shows thinking habits and help level per pattern. SpotCard/PatternPicker deleted.
4. ✅ Accounts (optional, Supabase): `/login` (Google, GitHub, email link), `/auth/callback`, `src/proxy.ts` session refresh, `src/lib/sync.ts` local-first sync with `src/lib/engine/merge.ts` (two devices can't erase each other's work; "Erase progress" propagates), `/api/results` stores baseline/final scores only after verifying the signed receipt, `supabase/migrations/0001_init.sql` (RLS checked on a local Postgres 16 with a stand-in auth schema). With no Supabase env vars, everything account-related renders nothing.
5. ✅ Checks: typecheck; 113 tests (engine, merge, two-device sync, server grading, every reference solution in real Pyodide); `npm run content:check` (full build) clean; `next build` with and without Supabase vars; headless-Chrome walks (`/home/claude/e2e/walk_paths.py`, `login.py`, not in repo): landing demo + definition panel, walkthrough, Daily Crux + share, full session (2 paths, guided plan, coding, debrief), Toolbox, Progress, server-graded baseline with brief definitions, phone layouts, sign-in page and bad-link handling. No console errors. Docs updated (README, ARCHITECTURE, CONTENT_GUIDE, STRATEGY, new SUPABASE_SETUP; Project doc "Cruxle strategy" synced).

Not verified here: a real Supabase project (no network access to create one). The sync logic is tested against a fake client and the SQL against real Postgres, but the first real sign-in should be watched.

## Where things stand

| Area | Status |
|---|---|
| GitHub | `devnmoor/cruxle`. `main` has the MVP plus server grading and sharing (PR #1 merged). `thinking-path` = everything below, on top of `main` (merges cleanly). |
| Content (`content/`) | 54 original problems (48 practice in 24 sibling families, 6 held out), a thinking path per practice problem, 12 held-out approach items, 42 glossary terms, 40 warm-ups. Validated by `scripts/build_bank.py` (about 100 s; `--fast` skips brute-force timeouts). Output split: `src/content/bank.json` (client), `src/server/heldout.json` (server only). |
| Judge (`public/runner/`) | Pyodide in a module worker; per-test limits; output hashes for server grading. |
| Engine (`src/lib/engine/`) | BKT, FSRS, diagnosis, planner (quick paths, scaffold levels), scoring, guarantee, daily, insights, merge. |
| Server grading (`src/server/assessment.ts`) | HMAC-signed tokens and receipts; answer-free content; production needs `CRUXLE_SIGNING_SECRET`. Verified no held-out id reaches `.next/static`. |
| Accounts (`src/lib/supabase/`, `src/lib/sync.ts`, `supabase/`) | Optional; off unless the Supabase env vars are set. |
| Pages | `/`, `/daily`, `/today`, `/session`, `/start`, `/checkin`, `/final`, `/progress`, `/mistakes`, `/explain`, `/notebook`, `/toolbox`, `/signup`, `/login`, `/account`, `/account/password`, `/guarantee`. |

## Next steps, in order

1. **Nora:** review and merge `mistake-log-notebook`. Keep the repo private (held-out tests are in it).
2. **Deploy (Vercel):** `CRUXLE_SIGNING_SECRET` (`openssl rand -hex 32`), `NEXT_PUBLIC_SITE_URL`, optionally `ANTHROPIC_API_KEY`.
3. **Accounts:** sign-up only appears once Supabase is set up: follow `docs/SUPABASE_SETUP.md` (create project, run the migration, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, add the redirect URL, confirm email on with an 8-character minimum, turn on Google/GitHub, real SMTP before launch). Then try sign-up, reset and delete end to end.
4. Product analytics and a feedback button, then the CMU pilot (docs/PILOT_PLAN.md).
5. Content: more problems with paths (a year of dailies needs ~365), more patterns.
6. Polish noticed: the share image uses the default font (Satori can't read the woff2 files); the code editor wraps long lines; a long-term sync optimization is moving logs out of the single JSON row.
7. Ideas from this round: a "practice this again" route so coding mistakes can be retried in place (today they come back as siblings); explainer videos as short-form social content (the strategy's video loop); an AI "explain my code" layer on top of the deterministic walkthroughs.

## Key decisions (and why)

- **Python runs in the browser** (Pyodide, self-hosted from `public/pyodide/`, copied at `postinstall`): no code-execution servers, about zero cost per user. The server never runs learner code, even for graded tests; it only compares output hashes.
- **Local-first learner state** (localStorage), mirrored to Supabase when signed in; merging (not overwriting) keeps devices from erasing each other's work.
- **Thinking paths over labels:** naming a pattern isn't the skill; reasoning from brute force to a fitting tool is, and several tools can be right.
- **Large/hidden expected outputs are hashes** of canonical JSON; large inputs are generated from short expressions with a version-independent RNG (`cruxgen.py`).
- **Reference + independent brute force for every problem;** they must agree on all tests and 300 random inputs, and the brute force must time out on large tests (that makes "too slow" detectable).
- **Counterbalanced baseline/final forms** (random A→B or B→A per learner).
- **Daily Crux is the growth engine:** free, no sign-up, shareable grid with a preview image.

## Known caveats

- `PATTERN_WEIGHT` (scoring.ts) and the thresholds in `GUARANTEE` (guarantee.ts) are placeholders until pilot data.
- Without Supabase configured, results live only in the browser; with it, verified baseline/final scores are stored in `assessment_results`.
- `as-bfs-lock` has no large test (the state space is fixed at 10,000).
