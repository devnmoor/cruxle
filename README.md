# Cruxle

**Try it: [cruxle-two.vercel.app](https://cruxle-two.vercel.app)** (free daily puzzle, no sign-up needed)

**A 20-minute daily coach for solving coding problems you haven't seen.** Grinding trains you to recognize problems you've already met. Cruxle trains the reasoning that carries over to new ones, the way strong candidates talk it through: **brute force** (the simplest correct approach and its cost), **budget** (what running time the input limits allow), **bottleneck** (the wasted work and the observation that removes it), **tool** (an approach that fits, knowing its tradeoffs).

- **Thinking paths:** every problem is walked in those four steps. Every wrong option explains itself, and when several approaches work you see all of them with their verdicts and running times.
- **Definitions one tap away:** every algorithm, data structure and running-time term in a problem or an option opens a plain definition (what it is, when to use it, what it costs). The Toolbox page collects them, with the budget table.
- **Daily Crux:** a free, 2-minute, shareable daily puzzle: one problem's thinking path, four tiles (🟩🟨⬛).
- **The 20-minute session:** a warm-up built from your own mistakes; "Think it through" (two problems reasoned out, no code, mixed topics, unlabeled); one real problem, planned then coded (4-rung hint ladder, an AI coach that only asks questions); a debrief ("the trick was ___").
- **Help that fades:** per pattern, planning goes from guided (all four steps with feedback) to lighter (your own plan first, then check budget and tool) to independent (plan, pick the tool, code).
- **It adapts:** every attempt gets a mistake diagnosis; Progress tracks each thinking step as a habit and each pattern's reasoning and coding separately; missed problems come back as *siblings* on a spaced schedule; the coding problem is picked near a 70% solve chance.
- **A mistake log:** every question you get wrong (a thinking step, a warm-up, a coding problem) lands in one place, with statistics on top: which topics and which thinking steps you miss most, the kinds of mistakes you make, the tools you reach for when they don't fit, and an 8-week trend. Get it right later and it moves to Fixed on its own.
- **Step-by-step explanations and videos:** for any mistake, the full reasoning with the running-time arithmetic written out, then the reference solution run line by line on a small example with every computation and variable; or the same as a narrated video of at most two minutes (captions, voice, downloadable).
- **A notebook:** save any explanation, add notes in your own words, export everything as Markdown.
- **Accounts (optional):** sign up with a name, email and password (or Google or GitHub), and progress, the mistake log and the notebook follow you across devices, merged so devices never erase each other's work. An account page handles your name, password, data download and account deletion.
- **A before and after you can check:** a 30-minute baseline and a week-6 final on held-out problems, with counterbalanced forms.
- **Mistake Report:** the habits behind the week's misses, ranked, with the evidence and what to redo.
- **Free plan and a paid Sprint:** six weeks of full access through Stripe Checkout, paid once. Off until it's [switched on](docs/PAYMENTS_SETUP.md).

Read the [strategy](docs/STRATEGY.md) for where this is going, and the [original concept](docs/CONCEPT.md) it builds on.

## Run it

Requires Node 20+ and Python 3.11+ (Python is only needed to rebuild content).

```bash
npm install        # also copies the Pyodide runtime into public/pyodide
npm run dev        # http://localhost:3000
```

Copy `.env.example` to `.env.local`. Everything in it is optional for local use:

- `ANTHROPIC_API_KEY` turns on the AI coach; without it, hints come from the built-in hint ladder and diagnosis/debrief use rule-based fallbacks.
- `CRUXLE_SIGNING_SECRET` is required for the baseline and final tests in production (`npm start` or a deploy); `npm run dev` uses a development secret.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` turn on sign-up, log-in and sync. Without them, progress stays in the browser and the sign-up page explains what's missing. Setup: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` / `npm start` | Next.js dev server / production build / serve the build |
| `npm test` | Engine, merge and two-device sync tests, server grading, and every reference solution run through the real Pyodide judge |
| `npm run typecheck` | TypeScript |
| `npm run content:build` | Validate `content/` and regenerate `src/content/bank.json` and `walkthroughs.json` (takes about 2 minutes: brute-force timeouts are intentional) |
| `npm run content:check` | Validate and fail if either file is stale (used in CI) |

## What's in the box

- **Content:** 54 original problems (48 practice in 24 sibling families, 6 held out for the baseline and final), a thinking path and a narrated walkthrough (1,091 traced steps in all) for every practice problem, 12 held-out read-and-plan items, a 42-term glossary, and 40 warm-up questions, across 8 patterns: two pointers, sliding window, hash map, binary search, BFS/DFS, heap, intervals, 1-D DP. Every answer key is verified against an independent brute force on 300 random inputs; every path's budget step is computed from the input limit, and every "too slow" or "fits" verdict is checked against it.
- **Judge:** Python 3.14 in the browser via Pyodide in a Web Worker, with per-test time limits, so "correct but too slow" is detectable.
- **Server-graded baseline and final:** held-out problems never ship in the browser bundle. They're served when the clock starts, without answers; the browser sends output hashes and the server grades them, returning a signed score receipt.
- **Shareable Daily Crux:** share links unfurl as an image of the player's grid; the app installs to a phone's home screen.
- **Engine:** Bayesian Knowledge Tracing, FSRS (via `ts-fsrs`), rule + AI mistake diagnosis, an interleaving session planner, Readiness and Unseen Problem scores, guarantee rules, learning-habit insights.

```
content/            authored problems, thinking paths, glossary, held-out items, forms (Python data)
scripts/            build_bank.py (validator + compiler), paths.py (path helpers), walkthroughs.py (tracer), copy-pyodide.mjs
public/runner/      judge worker, harness.py, cruxgen.py
src/lib/engine/     pure, tested learning engine (merge.ts for sync; mistakes, explain, video)
src/components/explain/  step-by-step view, stepper, video player and canvas renderer
src/lib/sync.ts     account sync (Supabase), local-first
supabase/           database migration (tables + row-level security)
src/lib/coach/      AI coach (server) + client with fallbacks
src/server/         held-out tests (server only) + signed grading
src/app/            pages and API routes
tests/              engine tests, Pyodide harness tests
docs/               concept, strategy, architecture, content guide, pilot plan, accounts and payments setup
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md).

## Deploy

Any Node host works; Vercel is the simplest (`npm install` runs the Pyodide copy step automatically). Set `NEXT_PUBLIC_SITE_URL` (share links and preview images) and `CRUXLE_SIGNING_SECRET` (baseline/final tests), and the three Supabase variables for accounts ([setup](docs/SUPABASE_SETUP.md)). Before charging money, do the pre-launch items in [ARCHITECTURE.md](docs/ARCHITECTURE.md#before-a-paid-launch).

## Status

Working MVP, December 2026. Progress, the mistake log and the notebook are stored in the browser and, when signed in, synced to the account. Baseline and final tests are graded on the server, and their signed scores are stored per account. Payments are built and switched off by default ([setup](docs/PAYMENTS_SETUP.md)). Analytics comes next; see the roadmap in [STRATEGY.md](docs/STRATEGY.md#roadmap).

© 2026 Nora Moor. All rights reserved. "Cruxle" is a working name.
