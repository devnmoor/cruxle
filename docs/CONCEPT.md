# Cruxle: a 20-minute daily coach for how coding interviews think (working name)

_Nora's original concept document, kept as written. The product strategy that builds on it is in [STRATEGY.md](STRATEGY.md)._

Original idea: An app that basically teaches you how to think the way leetcode problems want to get you to think and it can better prepare anyone for interviews and coding assessments and it atunes to your mistakes and recognizes patterns in your learning and is guaranteed results if used every day for 20 minutes.


## The pitch

Most people prepare for coding interviews by grinding: hundreds of LeetCode problems, reading the solution when they get stuck, and hoping the real question looks familiar. Cruxle trains the step that grinding skips: reading a problem you've never seen and working out what it's really asking. Every problem has a crux, the one insight that unlocks it. Cruxle watches every attempt, notices exactly where your thinking breaks (you picked the wrong pattern, you had the right idea but off-by-one bugs, you never checked the constraints) and builds tomorrow's 20 minutes around it. The promise is specific and checkable: practice 20 minutes a day for 6 weeks and you'll solve more brand-new problems than when you started, or your money back.


## Why it matters

Algorithm interviews aren't going away, but they're changing. In a 2025 interviewing.io survey, none of the 52 FAANG interviewers said their company had dropped algorithmic questions, but 58% had changed the questions they ask, and many now probe understanding with follow-up questions.

Memorized answers are losing value. The same researchers found that verbatim or lightly tweaked LeetCode questions are easy to cheat on with AI, while fully custom questions mostly aren't, which pushes companies toward problems you can't have seen before. Google and McKinsey have also brought back in-person rounds to check that candidates can do the work without AI.

The entry-level market is tighter. Employment of 22–25-year-olds in the most AI-exposed jobs, such as software development, is about 19% below where it would be if it had kept pace with less-exposed jobs (Stanford Digital Economy Lab, August 2026; a descriptive pattern, not proof of the cause). Fewer openings means each interview counts more.

Pressure decides a lot. In an NC State and Microsoft study of 48 CS students, performance dropped by more than half just from being watched by an interviewer, and interviewing.io's data shows only about 25% of candidates perform consistently from one interview to the next. The goal should be reliable performance under pressure, not one lucky solve.

Grinding ignores what learning research says works. Mixing problem types in one session (interleaving) beat practicing one type at a time in a meta-analysis of 59 studies (average effect g = 0.42, though results vary a lot by material), and spacing practice out beats cramming (g = 0.74 in another meta-analysis). Most prep is organized by topic ("Week 3: Sliding Window"), so the chapter title tells you the pattern before you've read the problem. Recognizing the pattern on your own is exactly what the interview tests.

AI help can backfire without guardrails. In a field experiment with nearly 1,000 high school students, a plain ChatGPT-style tutor raised practice scores by 48% but lowered exam scores by 17% once it was taken away. A tutor built to give hints instead of answers avoided that harm. Cruxle's AI coaches; it never solves the problem for you.


## How it works for the user

Day 1 baseline (30 min): a timed set of brand-new problems plus a few "read it and plan it" questions. This is your starting score and the reference point for the guarantee.

Then 20 minutes a day, always in the same four parts:

Warm-up (3 min), fix yesterday: one or two quick questions built from your own recent mistakes, e.g., "your loop was while l < r; which input breaks it?"

Spot the pattern (5 min), read but don't code: problem statements from every topic, mixed and unlabeled. For each one you pick an approach and the clue that gave it away ("sorted array + pair sum → two pointers", "n ≤ 20 → try every subset", "fewest steps in an unweighted grid → BFS"). You see dozens of problems a week instead of a handful.

One real problem (10 min), just past your comfort zone: explain your plan first (typed or out loud), then code it. If you're stuck, a hint ladder gives the smallest nudge that unsticks you: a question, then the key observation, then the pattern, then pseudocode. Every rung you use is recorded.

Debrief (2 min), name the insight: write one sentence, "the trick was ___". Cruxle compares it with the intended insight, and any gap becomes a future warm-up.

Weekly check-in: a short timed set of problems you've never seen updates your Readiness Score, so you can tell whether you're actually improving or just feeling busy.

Before the real thing: Assessment Mode copies online assessment formats (timed, no hints, hidden tests), and Interview Mode is voice-based, with an AI interviewer who asks follow-ups like "what's the runtime?" and "what if the input doesn't fit in memory?"


## How it adapts to you

Every attempt gets a diagnosis, not just right or wrong.

Mistake types: each miss is tagged with where the thinking broke: misread the problem or a constraint; picked the wrong pattern; right pattern but wrong details (the state, invariant or recurrence); boundary bugs (off-by-one, empty input, overflow); correct but too slow; or couldn't get started. The tag comes from which test inputs failed, an AI read of your code, how far down the hint ladder you went, and a one-tap self-report you can use to correct it.

A skill map, not just a streak count: Cruxle estimates mastery for each pattern and each mistake type, so it can tell "you spot dynamic programming fine but your base cases are wrong" apart from "you don't notice when a heap would help".

It finds patterns in how you learn: for example, you rush when the timer is on, you always reach for a hash map first, or graphs fade a week after you practice them. These steer the schedule, and the weekly report says them out loud.

Reviews use sibling problems: a problem you missed comes back on a spaced schedule, but as a sibling with the same core idea and a different story and numbers, so remembering the answer doesn't help. That's the difference between knowing the pattern and knowing one problem.

Difficulty stays at the edge: the daily problem is chosen so you have roughly a 70% chance of solving it. Hard enough to learn from, easy enough to keep coming back.


## Making "guaranteed results" honest

No app can honestly guarantee a job offer: interviews are noisy, and the outcome depends on things the app can't control. What Cruxle can guarantee is measurable improvement on its own test, the way test prep companies do. Kaplan and The Princeton Review refund students whose official score doesn't beat their starting score, as long as they did the required work.

The Cruxle Guarantee: take the baseline, practice 20 minutes a day for 6 weeks (a few streak repairs allowed), then take the final test. If you don't solve more unseen problems than at baseline, you get a full refund or another 6 weeks free.

Hard to game in either direction: the baseline and final tests come from a pool of problems that never appear in practice, at matched difficulty. Practice time counts active minutes, not time with the app open. If your first week of practice is far above your baseline, the higher level becomes your baseline, so tanking the first test on purpose doesn't pay.

Set the bar with data: run the pilot first and pick a promise that almost everyone who does the work beats. That keeps refunds rare and the claim true. The terms have to be clear up front (the FTC's guides on advertising guarantees expect a "money back guarantee" to mean a full refund on request, with any conditions disclosed), so have a lawyer check them before launch.

Pricing that fits the promise: the daily Spot the pattern drill is free (that's the hook), and the full program is a paid 6-week plan with the guarantee, priced like a short course instead of an open-ended subscription.


## How it could be built

Problem bank: original problems written in-house, since LeetCode's terms say its questions and solutions are its property. Each problem is tagged with its pattern, the clue that reveals it, its difficulty and 2–3 siblings. An LLM can draft siblings, but each one ships only after a reference solution passes its test cases.

Running code: Judge0, an open-source, sandboxed code execution system that supports 60+ languages.

Diagnosing mistakes: failing test cases (grouped by input type: empty, huge, duplicates, negatives), an LLM review of the code against the intended approach, hint usage and self-reports, combined into one mistake label.

Tracking skill: start with Bayesian Knowledge Tracing (a simple per-skill "probably knows it" estimate). Once there's enough data, move to Deep Knowledge Tracing, a neural model that beat the previous best on a standard benchmark by 25% in AUC (Piech et al., 2015).

Scheduling reviews: FSRS, the open-source spaced repetition algorithm built into Anki since 2023, scheduling patterns and mistakes instead of flashcards.

AI coach with guardrails: an LLM that asks questions and gives graded hints but never outputs a full solution, similar to Harvard's CS50 Duck, which is designed to lead students toward answers rather than give them away.

Platforms: web first, since people code on laptops, plus a phone app for the warm-up and Spot the pattern parts, which don't need a keyboard.


## Competition

LeetCode is the default, with about 26 million monthly visitors and thousands of problems, company tags and contests. It's a huge library, but it doesn't know why you failed or what you should practice next.

Pattern courses (Grokking the Coding Interview, AlgoMonster, NeetCode) teach the right idea: Grokking covers 28 patterns, and AlgoMonster has a flowchart for choosing one. But they teach one pattern per chapter, so the chapter title gives away the approach, and Grokking saves unlabeled practice for a final "Challenge Yourself" section. Everyone follows mostly the same path, though Grokking has added an AI tutor and AI mock interviews.

Spaced repetition add-ons for LeetCode (PatternBank, LeetReviewer and many Chrome extensions) reschedule problems you've already solved, mostly based on your own confidence rating, and they show you the same problem again, which rewards remembering the answer.

CodeSignal Learn, from a company that runs coding assessments, has interview-prep paths and an AI tutor (Cosmo), but it's course-based and spread across many skills.

Mock interview platforms (interviewing.io and others) are the most realistic practice, but they're paid per session and aren't a daily habit.

The gap: unlabeled, mixed pattern recognition as a daily drill, a diagnosis of why each attempt failed, reviews with sibling problems, and a guarantee measured on unseen problems. None of the tools I found combine all four.


## Hard problems and risks

Content is both the moat and the main cost. Hundreds of original, well-tested problems, each with siblings, take real work. Start with the most common patterns and grow based on what users struggle with.

A wrong diagnosis means wrong practice. Always show the diagnosis, let users fix it in one tap, and use the corrections to improve the tagger.

The guarantee costs money if the bar is wrong. Don't launch it until pilot data shows what most people actually achieve.

Interviews are changing. Some startups have dropped algorithm questions or added AI-assisted rounds, and Meta has been testing an AI-assisted onsite interview. The core skill (break down a new problem, explain it, test it) carries over, and an AI-assisted interview mode can be added later.

Streak burnout. Daily-or-nothing rules backfire: Duolingo found learners with its most intense daily goal were the least likely to keep a streak, and making streaks easier to keep raised the number of learners on 7+ day streaks by more than 40%. Allow streak repairs and a 10-minute "busy day" session.

Users can paste problems into ChatGPT. That only hurts them, but it corrupts their skill map, so the baseline and final tests run in a locked mode (timed, no pasting), and practice asks you to explain your plan before you code.

A crowded market. Lead with one sharp claim people can test in a week ("spot the right approach in 30 seconds") rather than pitching another LeetCode.


## Smallest version worth building (MVP)

Web app, Python only, 8 patterns (two pointers, sliding window, hash maps, binary search, BFS/DFS, heaps, intervals, 1-D dynamic programming), with about 80 original problems and their siblings.

The full 20-minute session: warm-up, Spot the pattern, one problem with a 4-step hint ladder, and the debrief.

Mistake tags from failed tests plus self-report, and a simple mastery score per pattern.

Baseline and week-6 tests from a held-out problem set.

A weekly "your top 3 mistakes" report.


## How to show it works

Pilot with CMU students recruiting for summer internships (e.g., through IEEE @ CMU): about 30 students for 6 weeks, half using Cruxle and half doing their usual LeetCode practice for the same 20 minutes a day.

Measure improvement on held-out problems, time to pick the right approach, mock interview scores from TAs or peers using a fixed rubric, and how many people keep the daily habit.

Use the results to set the guarantee threshold, and publish them. "Students who used Cruxle solved X% more new problems" is the pitch.
