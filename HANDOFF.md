# Cruxle: handoff

_Last updated: 2026-12-02 21:35 ET (final update of session 1, written at ~94% usage)._

## Where things stand

| Area | Status |
|---|---|
| Problem bank (`content/`) | **Done.** 54 original problems (48 practice in 24 families of 2 siblings, 6 held-out for baseline/final), 88 Spot the pattern items (64 practice, 24 held-out), 40 warm-up questions. All validated. |
| Content build + validator (`scripts/build_bank.py`) | **Done.** Writes `src/content/bank.json` and `tests/fixtures/reference-solutions.json`. Takes about 100 s (brute-force timeouts are intentional). |
| In-browser Python judge (`public/runner/`) | **Done, tested.** All 54 reference solutions pass through `harness.py` in Pyodide (tests/harness.test.ts). Slowest test is about 0.7 s; limits are 4 s normal / 8 s large. |
| Adaptive engine (`src/lib/engine/`) | **Done, 36 unit tests pass** (tests/engine.test.ts). |
| Configs | Done: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `postcss.config.mjs`, `.gitignore`, `.env.example`. |
| UI (Next.js 16 App Router) | **Built; `next build` passes.** Pages: `/` landing with live demo, `/daily`, `/today`, `/session`, `/start` (onboarding + baseline), `/checkin`, `/final`, `/progress`, `/guarantee`. **Verified end to end in headless Chrome**: landing demo, Daily Crux, full session with a real in-browser Pyodide run (boot + first run 2.4 s), debrief, progress, and the locked baseline (paste blocked; O(n^2) code times out and the worker respawns). No console errors. |
| AI coach API routes | **Done.** `/api/coach/{hint,debrief,diagnose}` with guardrails + offline fallbacks (`src/lib/coach/`). |
| Docs | **Done.** README.md, docs/CONCEPT.md (Nora's original), STRATEGY.md, ARCHITECTURE.md, CONTENT_GUIDE.md, PILOT_PLAN.md. CI: .github/workflows/ci.yml (content:check, typecheck, tests, build). All four CI steps pass locally. |
| GitHub | **Blocked on Nora.** The container's GitHub token is invalid and the browser pane isn't signed in. Nora was asked to create an empty **private** repo `devnmoor/cruxle` (no README/.gitignore/license). Then: `add_repo(owner="devnmoor", repo="cruxle", access="push")` and push `main`. |

## Next steps, in order

1. **Push to GitHub.** Code is committed locally in the session workspace at `/home/claude/cruxle` (branch `main`). If `devnmoor/cruxle` exists (empty, private): `add_repo(owner="devnmoor", repo="cruxle", access="push")`, then `git remote add origin https://github.com/devnmoor/cruxle.git && git push -u origin main`. If the session workspace is gone, ask Claude to rebuild from this HANDOFF or download the zip if one was sent.
2. Save docs/STRATEGY.md to the Claude Project "Cruxle" as a project doc.
3. Phase 1 work from docs/STRATEGY.md: accounts + server-side grading of held-out tests, analytics, then the CMU pilot (docs/PILOT_PLAN.md).
4. Nice-to-haves noticed during testing: Daily Crux share image (OG), club codes/leaderboards, a "stay sharp" mode after week 6, turning off line wrapping in the code editor on wide screens.

## Key decisions (and why)

- **Python runs in the browser (Pyodide 314, self-hosted from `public/pyodide/`, copied at `postinstall`).** No code-execution servers, so the cost per user is about zero: essential for "millions of users". Server-side re-grading of the baseline/final is a pre-launch item (client grading can be tampered with).
- **Local-first learner state** (localStorage) so the MVP needs no backend; the engine is pure functions so it can move server-side when accounts and payments arrive.
- **Expected outputs for large/hidden tests are sha256 digests** of canonical JSON, and large inputs are generated in the browser from short expressions with a version-independent RNG (`cruxgen.py`). This keeps the bundle small and avoids shipping answers.
- **Every problem has a reference solution and an independent brute force;** the build checks they agree on all tests plus 300 random inputs, and that the brute force times out on large tests (that's what makes "correct but too slow" detectable).
- **Baseline/final forms A and B are counterbalanced** (random order per learner).
- **Daily Crux is the growth engine:** a free, no-signup, Wordle-style daily of 5 unlabeled problems with an emoji share grid.

## Known caveats

- `PATTERN_WEIGHT` in `scoring.ts` and the guarantee thresholds in `guarantee.ts` are placeholders to set from pilot data.
- Held-out assessment statements currently ship in `bank.json`; before launch, serve them from the server only when a test starts.
- `as-bfs-lock` has no large test; the brute force for it is a relaxation and may time out in the build (only a warning).
