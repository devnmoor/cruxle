# Cruxle strategy: from a good idea to an app millions of people use

_Builds on [CONCEPT.md](CONCEPT.md). December 2026. Every number marked as a target or a hypothesis is something to test, not a fact._

## The bet in one paragraph

Coding-interview prep is a huge, repeat market that's still served by two kinds of products: libraries of problems (LeetCode) and courses organized by topic (Grokking, AlgoMonster, NeetCode). Both train you to recognize problems you've already seen. Interviews increasingly test problems you haven't, because verbatim LeetCode questions are easy to cheat on with AI. Cruxle trains the missing skill, **reasoning your way from a new problem to an approach that works** (brute force, budget, bottleneck, tool), as a daily habit. It grows through a free two-minute daily puzzle and makes money from a six-week program built on diagnosing why each learner misses problems.

## What changed from the concept, and why

| Concept doc | Now | Why |
|---|---|---|
| "Spot the pattern": pick the approach and the clue for each problem | **Thinking paths**: every problem is reasoned out in four steps (brute force, budget, bottleneck, tool), several tools can be right, every option explains itself, and every term has a tap-to-open definition | The first build quizzed learners on 8 pattern labels. Nora's review of that build (Dec 3): confusing, "simplified LeetCode, not training", and it marked valid answers wrong. Naming a pattern isn't the skill; getting from a new problem to an approach is. The four steps transfer to any topic and match how strong candidates talk in interviews. |
| "The daily Spot the pattern drill is free (that's the hook)" | **The Daily Crux**: one problem's thinking path for everyone each day, no account, about 2 minutes, with a shareable result grid (🟩🟨⬛, one tile per step) | A private free drill retains people; a *shared* daily puzzle recruits them. The name already sounds like a daily game, which makes this the natural growth engine. |
| Same help for everyone | **Help that fades** per pattern: guided, then lighter (your own plan first), then independent | Scaffolding that never comes off trains people to need it. Interviews give no multiple choice. |
| One audience: people preparing for interviews | **Two jobs**: a free daily habit for everyone in CS, and a paid 6-week sprint for people with an interview coming | Millions of users and paying customers are different groups. Most students aren't interviewing this month, but nearly all of them will be at some point. The daily keeps them until they do. |
| Positioned as interview prep | Positioned as **problem-solving fitness** for interviews | It survives the shift to AI-assisted interviews: breaking down a new problem, explaining it and testing it still matter when an AI writes the code. |
| Code runs on Judge0 servers | **Python runs in the learner's browser** (Pyodide/WebAssembly). The server only grades held-out tests (pre-launch) | Code execution costs nothing per user, so the free tier can be generous at any scale, and judging is instant. |
| Siblings drafted by an LLM, shipped after the reference passes | Every problem has a reference solution **and** an independent brute force. The build checks they agree on all tests plus 300 random inputs, and that the brute force times out on the large test | Wrong answer keys destroy trust in a diagnosis product. The timeout check is also what lets Cruxle tell "correct but too slow" apart from "wrong". |
| Baseline and final from a held-out pool | Two **counterbalanced** forms (half of learners get A then B, half B then A), a composite Unseen Problem Score, and a week-1 baseline adjustment | Makes the guarantee fair in both directions and hard to game. |

## Who it's for

1. **Recruiting now** (internship and new-grad candidates, career switchers, laid-off engineers). There's a date on the calendar, so intent is high. **They pay for the 6-week Sprint.**
2. **Not recruiting yet** (first- and second-year CS students, bootcamp students, engineers who'll switch jobs "eventually"). Intent is low but the habit fits them. **They play the Daily Crux free** and convert when their season starts.
3. **People who organize the first two** (CS clubs like IEEE student branches, career centers, bootcamps, university courses). **They bring cohorts** and later pay for seats.

The concept doc cites about 26 million monthly LeetCode visitors. That's the right order of magnitude for the addressable audience, and it says nothing about Cruxle's share. The pilot and the Daily Crux launch are how that gets measured.

## Why people will come back every day

The daily loop is designed around one satisfying moment: **the comparison after the tool step**, where every approach you could have picked is laid out with its verdict and running time, and you see why yours was (or wasn't) the best fit.

- **Trigger:** a new puzzle at local midnight, a streak to keep, friends' grids in group chats.
- **Action:** two minutes with no keyboard, so it works on a phone in line for coffee.
- **Reward:** the reveal, the score, and the "I saw past the trap" feeling. Several problems are deliberate near-misses, like a subarray problem with negative numbers that looks like a sliding window but isn't.
- **Investment:** a skill map that fills in, a Readiness Score, and a streak with forgiving repairs. The concept doc's Duolingo finding applies: daily-or-nothing streak rules backfire.

The full 20-minute session is the deeper loop for people who have a reason to commit: warm-ups built from *your* mistakes, two problems reasoned through without code, one real problem at about a 70% solve chance (planned with help that fades, then coded), and a debrief that makes you say the insight in your own words.

## How it reaches millions (growth loops)

1. **Share grid.** Every Daily result is a three-line post: `Cruxle #42 · 3/4 · 1:38`, four tiles (one per thinking step), and a link. Daily coding games already exist (Codele, Leetle, Daily Dose of Coding), and they ask you to *write code* every day. Cruxle's daily asks you to *reason*, which takes about two minutes and works on a phone. That difference is the bet; the launch will show whether it's enough.
2. **Clubs.** Club codes put members on a shared weekly leaderboard, and clubs can compete with each other (IEEE @ CMU against other IEEE student branches). Clubs are also how the pilot recruits.
3. **Short video.** Every thinking path is a ready-made 60-second video: "Brute force is O(n²) at n = 100,000. Can you get it under a second?" Creators can use the daily problem, with credit.
4. **Outcomes.** Publish the pilot results and, later, anonymized improvement numbers. "Learners improved X points on problems they'd never seen" is the claim competitors can't make, and it's what career centers and bootcamps buy.
5. **Seasonality as a feature.** Internship recruiting comes in waves. The daily carries people between waves; the Sprint captures each one.

## How it makes money

**What people pay for is the diagnosis, not the problems.** Good problems with video solutions are free elsewhere. Knowing why *you* keep missing them isn't. Pricing, the landing page and the Mistake Report all lead with that.

Built in December 2026 at $39 for six weeks, with three free sessions a week. Both are first guesses to test, set in `src/lib/plan.ts`:

- **Free forever:** the Daily Crux, its stats and streaks, plus a few full sessions a week, so people can feel the coach before paying.
- **The Sprint:** 6 weeks of unlimited sessions, check-ins, the final, the coach and the full Mistake Report. No score guarantee until pilot results show what bar almost everyone who does the work beats. Priced like a short course, not an open-ended subscription. Test a few price points, with a student price and purchasing-power pricing for learners outside the US.
- **After the Sprint:** a cheap "stay sharp" plan, or another Sprint before the next season.
- **Seats:** clubs, career centers, bootcamps and courses buy cohorts, with an organizer dashboard.
- **Never:** ads inside practice, or selling learner data.

**Unit economics.** Code runs on the learner's device. The AI coach is optional per request, uses a small, fast model with short, capped answers, and falls back to the built-in hint ladder. So the marginal cost of a free user is mostly static hosting.

## What's hard to copy

1. **The content system:** original problem families with verified siblings, thinking paths whose budgets and verdicts are computed and checked, a glossary, and held-out forms. The validator is part of the moat: it makes content cheap to add without making it wrong.
2. **The diagnosis data:** every attempt is labeled with *where* thinking broke, and learners correct the label in one tap. That dataset improves the tagger and shows which patterns and mistakes cluster together.
3. **Outcome evidence:** a guarantee with published pass rates.
4. **The habit and social graph:** streaks, clubs and shared daily results.

## What could kill it, and the plan for each

| Risk | Plan |
|---|---|
| Interviews move to AI-assisted formats | Position as problem-solving, not LeetCode. Add an AI-assisted mode where you direct and review an AI's code. Reading the crux matters more in that world, not less. |
| The daily is a novelty that fades | The daily is the entrance, not the product. Measure Daily → baseline conversion from week one; keep streaks forgiving. |
| Content can't keep up (a year of dailies needs about 365 problems with paths) | Pipeline: an LLM drafts items and siblings, the validator checks them, a human reviews, and difficulty is calibrated from learner data. Community authoring comes later. |
| The guarantee is gamed or costs too much | Server-side grading of held-out forms, locked mode, active-minute tracking, the baseline adjustment, and a threshold set from pilot data. The terms get a lawyer's review before money changes hands. |
| A wrong diagnosis teaches the wrong lesson | Always show the diagnosis and why; one-tap correction; track the correction rate as the accuracy metric. |
| IP | Only original problems (LeetCode's terms claim its questions). Check the trademark and domain for "Cruxle" before launch; it's still a working name. |

## Metrics

- **North star:** weekly learners whose latest check-in beats their previous one. It rewards real improvement, not time spent.
- **Funnel:** Daily plays → share rate → Daily D1/D7/D30 retention → baseline starts → Sprint purchases → Sprint completion (42 days) → improved at final.
- **Quality:** diagnosis correction rate, coach "that gave away the answer" reports (target: zero), debrief "nailed it" rate over time, and the refund rate.

## Roadmap

**Phase 0, done (this repo).** A working MVP: Daily Crux, the full 20-minute session, plan-first coding with a 4-rung hint ladder and a guarded AI coach, mistake diagnosis, BKT skill map, FSRS reviews with siblings, weekly check-ins, a locked baseline/final with counterbalanced forms, the guarantee tracker, and a learning-habits report. It has 48 practice problems in 24 sibling families, 6 held-out problems, 40 warm-up questions across 8 patterns, all machine-verified. Rebuilt on Dec 3 around thinking paths (one per practice problem, 12 held-out read-and-plan items, a 42-term glossary with tappable definitions and a Toolbox page, help that fades by mastery).

**Phase 1, pilot (spring 2027).** Done so far: server-side grading for the baseline and final (held-out tests never reach the browser bundle; signed score receipts), share-preview images for the Daily Crux, an installable app, and optional accounts with sync (Supabase: Google, GitHub and email sign-in; progress merged across devices; verified scores stored per account), and (Dec 7) real sign-up with an account page, a mistake log with statistics on what each learner struggles with, step-by-step explanations and two-minute explainer videos generated from traced reference solutions, and a notebook. Still to do: product analytics and a feedback button. Run the CMU pilot in [PILOT_PLAN.md](PILOT_PLAN.md).

**Phase 2, public Daily Crux.** Share images, club codes and leaderboards, a Discord bot that posts the daily, installable PWA, reminders, and a launch on campus channels and developer communities. Grow the daily pool to a full year of items.

**Phase 3, paid Sprint.** Payments are built and wait to be switched on ([PAYMENTS_SETUP.md](PAYMENTS_SETUP.md)). Still to do: the guarantee with reviewed terms, pricing tests, and an organizer dashboard for clubs and career centers.

**Phase 4, breadth.** More patterns (backtracking, union-find, monotonic stack, tries, topological sort, 2-D DP, weighted graphs), more languages (Java, C++, JavaScript), voice Interview Mode with follow-up questions, an AI-assisted interview mode, and native mobile apps for the daily and warm-ups.

**Phase 5, platform.** The same engine (reason it out, plan it, diagnose it, review it as a sibling) works for system design, SQL and ML interviews.

## Decisions for Nora

1. **Public or private repo.** Private by default. A public repo is great for recruiters but exposes the held-out problems, so move those to a private content repo or server first.
2. **Pilot timing.** Spring semester pairs with late internship recruiting, and early summer prepares people for fall recruiting.
3. **The name.** Check trademark and domain availability for "Cruxle" before spending on brand.
