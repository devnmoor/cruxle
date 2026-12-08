# Writing Cruxle content

All content is authored as Python data in `content/` and compiled by `npm run content:build` (`scripts/build_bank.py`) into `src/content/bank.json` (practice content, shipped to the browser) and `src/server/heldout.json` (baseline/final forms, server only). Run the build after every change; CI fails if either file is stale (`npm run content:check`).

## Problems (`content/problems/<pattern>.py`)

Each problem belongs to a **family**: two or more siblings that share a crux but have a different story, numbers and output. Reviews serve a sibling, never the same problem, so remembering an answer doesn't help.

Required fields: `id`, `family`, `pattern`, `pool` (`practice` or `assessment`), `title`, `difficulty` (1-5), `statement` (Markdown-lite: paragraphs, `- ` bullets, `` `code` ``, `**bold**`), `fn`, `params`, `clue` (the detail that decides the approach; used by warm-ups and the coach), `crux`, `crux_keywords`, `hints` (exactly 4: a question, the key observation, the pattern, pseudocode), `solution`, `tests`.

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

## Thinking paths (`content/paths/*.py`)

Every practice problem needs a path: the four steps learners walk in sessions, the Daily Crux and the landing demo. Paths are written with `P(...)` from `scripts/paths.py`:

```python
P("hm-pairs-a", n=100_000, unit="items",
  brute=("Check every pair of items", "n^2"),
  brute_wrong=[("Check each item against the next one", "The pair can be any two items.")],
  bottleneck=("For each price, the partner it needs is card minus the price, so finding it is a lookup, not a search",
              "Remember earlier prices in a hash map; each check is then O(1).",
              [("The list has to be sorted first", "Sorting scrambles the positions you must return."),
               ("Negative prices can be skipped", "Prices can be negative here.")]),
  tools=[("One pass with a hash map from price to first position", "n", BEST, "Finds the smallest j naturally."),
         ("Sort (price, position) pairs and use two pointers", "n log n", OK, "Works, but fiddly."),
         ("Check every pair", "n^2", SLOW, "Far over budget."),
         ("A sliding window", None, NO, "The two items don't have to be next to each other.")])
```

- **`n` and `unit`** are the input limit from the statement. The **budget** step is generated from them: the slowest of O(n³), O(n²), O(n log n), O(n) that fits in about 100 million steps, with step counts in every option's feedback. Never type step counts by hand.
- **Brute force**: the simplest approach that's definitely correct, with its complexity, plus at least one distractor that's wrong for a reason the feedback states.
- **Bottleneck**: the observation that removes the wasted work, why it's right, and at least two tempting wrong observations, each with why it fails.
- **Tools**: several approaches with a verdict each. `BEST` (one), `OK` (also works), `SLOW` (correct but over budget), `NO` (wrong). Aim for more than one correct option: real problems have several good answers, and marking a valid approach wrong was the main complaint about the old label quiz. Complexity can be `None` for approaches that don't work, or `("label", steps)` for unusual costs.
- **Every option gets feedback.** Wrong picks teach as much as right ones.

The build fails if a path has no `BEST` tool, no wrong tool, too few distractors, a correct tool whose cost is over budget, or a `SLOW` tool that actually fits. It warns if only one tool is correct.

## Walkthroughs (`content/walkthroughs.py`)

Every explanation in the mistake log ends with the reference solution running on a small example, one line at a time, and the explainer video narrates the same run. The build makes these automatically (`scripts/walkthroughs.py`): it runs the reference solution under a tracer and records every executed line with its computation (`s = nums[lo] + nums[hi] = 1 + 9 = 10`), `and`/`or` conditions clause by clause, comprehensions item by item, and the variables each line changed. Long loops are compressed: the first rounds, any round that takes a new branch and the last round are shown in full, and the rest become a table. The numbers are never typed by hand.

What you write is the *why*, for the lines that need it:

```python
"tp-pair-a": {
    "args": [[1, 3, 4, 6, 9], 9],          # optional: a custom example (checked against the brute force)
    "notes": {
        "s = nums[lo] + nums[hi]": "Add the two ends.",
        "if s < target": {"yes": "Too small.", "no": "Too big."},   # chosen by how the check came out
        "lo += 1": "nums[lo] can't reach the target even with the largest number left, so drop it.",
        "@12": "Add the last block's length.",  # by line number, when the text appears twice
    },
    "windows": [["nums", "lo", "hi"]],      # shade the range between two pointers
},
```

- Without `args`, the first test with literal arguments is used (`"example": 2` picks another one). Pick an example that shows the idea in a handful of rounds: the build warns past 48 narrated steps.
- A note's text must match exactly one line of the solution. Notes on a loop header describe one round, so they're dropped on the final check that ends the loop.
- Write notes the way you'd say them out loud: they're read by the video's voice, followed by that line's numbers.
- Pointers under lists (`lo`, `hi`, `i`) and highlighted grid cells (`(r, c)`) are found from the code's subscripts.

The build fails if a note matches no line or several, an example disagrees with the brute force, or the traced run doesn't return the reference answer. `tests/mistakes.test.ts` checks that every walkthrough replays to its answer and every video fits in two minutes.

## Held-out read-and-plan items (`content/heldout_items.py`)

`A(id, n=..., unit=..., statement=..., tools=[(text, complexity, verdict), ...])`: a short problem answered with the budget and tool steps only, in test mode. Items listed in `content/patterns.py` `FORMS` are served by the server for the baseline and final and never ship to the browser. Keep forms A and B matched in patterns and difficulty.

## The glossary (`content/glossary.py`)

`T(id, term, aliases, short, when, example, cost)`. Any alias found in a statement, step prompt or option becomes a tappable definition, so:

- Keep aliases specific. "heap" and "priority queue" are fine; plain "set", "window" or "pair" would link ordinary English.
- `short` says what it is in one or two plain sentences; `when` says when to reach for it (this is hidden during tests, since it can give answers away); `example` is a few lines of Python or a tiny worked case; `cost` gives the running time of the usual operations.
- New terms used in paths should get an entry: the Toolbox page lists every term by group (running time, data structures, techniques, vocabulary).

## Scaling content

The Daily Crux uses one problem a day and cycles through every practice problem before repeating, so a year of dailies needs about 365 problems with paths. The intended pipeline: an LLM drafts items and siblings from a pattern spec, the build validates them, a human reviews them, and difficulty is recalibrated from learner data once the pilot produces enough attempts.
