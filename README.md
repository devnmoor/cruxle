# Cruxle

**A 20-minute daily coach for how coding interviews think.** Every coding problem has one detail that gives it away. Cruxle trains the step grinding skips: reading a problem you've never seen and finding its crux.

- **Daily Crux:** a free, 2-minute, shareable daily puzzle. Five unlabeled problems; pick the approach and tap the clue.
- **The 20-minute session:** warm-up built from your own mistakes, then Spot the pattern (mixed and unlabeled), then one real problem (plan first, a 4-rung hint ladder, an AI coach that only asks questions), then a debrief ("the trick was ___").
- **It adapts:** every attempt gets a mistake diagnosis; a skill map tracks spotting and solving separately; missed problems come back as *siblings* on a spaced schedule; the daily problem is picked near a 70% solve chance.
- **A guarantee you can check:** a 30-minute baseline and a week-6 final on held-out problems, counterbalanced forms, and active-minute tracking.

Read the [strategy](docs/STRATEGY.md) for where this is going, and the [original concept](docs/CONCEPT.md) it builds on.

## Run it

Requires Node 20+ and Python 3.11+ (Python is only needed to rebuild content).

```bash
npm install        # also copies the Pyodide runtime into public/pyodide
npm run dev        # http://localhost:3000
```

Copy `.env.example` to `.env.local`. `ANTHROPIC_API_KEY` is optional and turns on the AI coach; without it, hints come from the built-in hint ladder and diagnosis/debrief use rule-based fallbacks. `CRUXLE_SIGNING_SECRET` is required for the baseline and final tests in production (`npm start` or a deploy); `npm run dev` uses a development secret.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` / `npm start` | Next.js dev server / production build / serve the build |
| `npm test` | Engine unit tests + every reference solution run through the real Pyodide judge |
| `npm run typecheck` | TypeScript |
| `npm run content:build` | Validate `content/` and regenerate `src/content/bank.json` (takes about 2 minutes: brute-force timeouts are intentional) |
| `npm run content:check` | Validate and fail if `bank.json` is stale (used in CI) |

## What's in the box

- **Content:** 54 original problems (48 practice in 24 sibling families, 6 held out for the baseline and final), 88 Spot the pattern items, 40 warm-up questions, across 8 patterns: two pointers, sliding window, hash map, binary search, BFS/DFS, heap, intervals, 1-D DP. Every answer key is verified against an independent brute force on 300 random inputs.
- **Judge:** Python 3.14 in the browser via Pyodide in a Web Worker, with per-test time limits, so "correct but too slow" is detectable.
- **Server-graded baseline and final:** held-out problems never ship in the browser bundle. They're served when the clock starts, without answers; the browser sends output hashes and the server grades them, returning a signed score receipt.
- **Shareable Daily Crux:** share links unfurl as an image of the player's grid; the app installs to a phone's home screen.
- **Engine:** Bayesian Knowledge Tracing, FSRS (via `ts-fsrs`), rule + AI mistake diagnosis, an interleaving session planner, Readiness and Unseen Problem scores, guarantee rules, learning-habit insights.

```
content/            authored problems, spot items, patterns, forms (Python data)
scripts/            build_bank.py (validator + compiler), copy-pyodide.mjs
public/runner/      judge worker, harness.py, cruxgen.py
src/lib/engine/     pure, tested learning engine
src/lib/coach/      AI coach (server) + client with fallbacks
src/server/         held-out tests (server only) + signed grading
src/app/            pages and API routes
tests/              engine tests, Pyodide harness tests
docs/               concept, strategy, architecture, content guide, pilot plan
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md).

## Deploy

Any Node host works; Vercel is the simplest (`npm install` runs the Pyodide copy step automatically). Set `NEXT_PUBLIC_SITE_URL` (share links and preview images) and `CRUXLE_SIGNING_SECRET` (baseline/final tests). Before charging money, do the pre-launch items in [ARCHITECTURE.md](docs/ARCHITECTURE.md#before-a-paid-launch).

## Status

Working MVP, December 2026. Progress is stored in the browser (export/import on the Progress page). Baseline and final tests are graded on the server. Accounts and payments come next; see the roadmap in [STRATEGY.md](docs/STRATEGY.md#roadmap).

© 2026 Nora Moor. All rights reserved. "Cruxle" is a working name.
