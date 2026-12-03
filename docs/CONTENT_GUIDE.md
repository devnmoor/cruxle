# Writing Cruxle content

All content is authored as Python data in `content/` and compiled by `npm run content:build` (`scripts/build_bank.py`) into `src/content/bank.json` (practice content, shipped to the browser) and `src/server/heldout.json` (baseline/final forms, server only). Run the build after every change; CI fails if either file is stale (`npm run content:check`).

## Problems (`content/problems/<pattern>.py`)

Each problem belongs to a **family**: two or more siblings that share a crux but have a different story, numbers and output. Reviews serve a sibling, never the same problem, so remembering an answer doesn't help.

Required fields: `id`, `family`, `pattern`, `pool` (`practice` or `assessment`), `title`, `difficulty` (1-5), `statement` (Markdown-lite: paragraphs, `- ` bullets, `` `code` ``, `**bold**`), `fn`, `params`, `clue`, `crux`, `crux_keywords`, `hints` (exactly 4: a question, the key observation, the pattern, pseudocode), `solution`, `tests`.

Strongly recommended: `brute` (an obviously-correct slow solution) and `rand` (a lambda that builds small random inputs from an `Rng`), plus `pitfalls` (warm-up questions tagged with a mistake type).

**Tests** are `{"args": [...], "cat": ...}` or `{"gen": "<expression>", "cat": "large", "size": "n = 100,000"}`. Categories drive diagnosis, so tag honestly:

| Category | Use for | A failure here suggests |
|---|---|---|
| `basic` | Ordinary examples (the first few are shown to the learner) | wrong details |
| `edge` | Empty input, one element, all equal, extremes | boundary bug |
| `duplicates`, `negatives` | Repeated values, negative numbers | boundary bug |
| `constraint` | A case that only works if you read a stated constraint correctly (strict vs non-strict, inclusive ends, ...) | misread |
| `large` | Input sized so a brute force can't finish | too slow |

Large inputs must use the generators in `public/runner/cruxgen.py` (`ints`, `sorted_ints`, `distinct`, `letters`, `grid`, `binary_grid`, `intervals`, `Rng`) so the browser can regenerate them exactly.

### What the build checks

- The reference solution passes every test within 1 s (and warns over 0.35 s, because the browser is slower).
- The brute force agrees with the solution on every non-large test and on 300 random inputs from `rand`.
- The brute force **times out** on large tests (otherwise "too slow" can't be detected; the build warns).
- Hint ladders have 4 rungs, pitfalls are tagged with a real mistake type, and the answer index is valid.
- A family never mixes practice and held-out problems, and the forms reference only held-out content.

## Spot the pattern items (`content/spot/items.py`)

`S(id, pattern, statement, clue, decoys, why, difficulty)`. The `clue` and every decoy must appear word for word in the statement; the learner taps one of them. Rules:

- Never name the pattern in the statement.
- Make the clue the detail that *decides* the approach, and make decoys real details that don't.
- Include near-misses on purpose: a subarray with negative numbers is hash map + prefix sums, not a sliding window; "longest" with "not contiguous" is DP. Telling look-alikes apart is the skill.
- IDs starting `as-` are held out for the baseline and final and never appear in practice or the Daily Crux.

## Scaling content

The Daily Crux alone needs about 1,800 items a year. The intended pipeline: an LLM drafts items and siblings from a pattern spec, the build validates them, a human reviews them, and difficulty is recalibrated from learner data once the pilot produces enough attempts.
