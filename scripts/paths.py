"""Thinking paths: turn compact authored specs into the 4 steps learners see.

    1. Brute force   - the simplest correct approach and what it costs at this n
    2. Budget        - generated from the input size: the slowest running time that fits
    3. Bottleneck    - the observation that removes the wasted work
    4. Tool          - several approaches; more than one can be right

Every option carries feedback, so wrong answers teach too. Step counts are
computed, never typed by hand, so the numbers are always consistent.
"""
from __future__ import annotations

import hashlib
import math

# Rough interview rule of thumb for "fits in about a second".
BUDGET = 10**8

BEST, OK, SLOW, NO = "best", "ok", "slow", "no"
VERDICTS = {BEST, OK, SLOW, NO}

COMPLEXITY = {
    "1": ("O(1)", lambda n: 1),
    "log n": ("O(log n)", lambda n: max(1, math.log2(n))),
    "n": ("O(n)", lambda n: n),
    "n log n": ("O(n log n)", lambda n: n * max(1, math.log2(n))),
    "n^2": ("O(n²)", lambda n: n * n),
    "n^2 log n": ("O(n² log n)", lambda n: n * n * max(1, math.log2(n))),
    "n^3": ("O(n³)", lambda n: n**3),
    "2^n": ("O(2ⁿ)", lambda n: 2.0**min(n, 1000)),
}
LADDER = ["n^3", "n^2", "n log n", "n"]
IMPLICATION = {
    "n^3": "even three nested loops fit",
    "n^2": "a loop inside a loop fits, but three nested loops don't",
    "n log n": "you can afford a sort, or a binary search for each item, but not a loop inside a loop",
    "n": "you need one pass (or a few) over the input",
}


def P(id, *, n, unit, brute, brute_wrong, bottleneck, tools, bottleneck_q=None):
    """Authoring helper. `brute` = (text, complexity); `bottleneck` = (right, why_right, [(wrong, why), ...]);
    `tools` = [(text, complexity or None, verdict, feedback), ...]. A complexity is a key of
    COMPLEXITY or a (label, steps) tuple for multi-variable costs."""
    return {"id": id, "n": n, "unit": unit, "brute": brute, "brute_wrong": brute_wrong,
            "bottleneck": bottleneck, "bottleneck_q": bottleneck_q, "tools": tools}


def A(id, *, statement, n, unit, tools):
    """A held-out approach item for the baseline/final (budget + tool steps only)."""
    return {"id": id, "statement": statement, "n": n, "unit": unit, "tools": tools}


def fmt_steps(x: float) -> str:
    if x < 1000:
        return f"about {int(round(x))}"
    if x < 1e6:
        return f"about {int(round(x, -2)):,}"
    if x < 1e9:
        v = x / 1e6
        return f"about {v:.0f} million" if v >= 10 else f"about {v:.1f} million".replace(".0 ", " ")
    if x < 1e12:
        v = x / 1e9
        return f"about {v:.0f} billion" if v >= 10 else f"about {v:.1f} billion".replace(".0 ", " ")
    return "trillions of"


def cost(spec, n) -> tuple[str, float]:
    if spec is None:
        return ("", 0.0)
    if isinstance(spec, tuple):
        return spec
    if spec not in COMPLEXITY:
        raise ValueError(f"unknown complexity {spec!r}")
    label, f = COMPLEXITY[spec]
    return label, f(n)


def _shuffle(items, seed):
    """Deterministic shuffle so the right answer isn't always in the same place."""
    keyed = [(hashlib.sha256(f"{seed}:{i}".encode()).hexdigest(), x) for i, x in enumerate(items)]
    return [x for _, x in sorted(keyed)]


def budget_step(n: int, unit: str) -> dict:
    fits = [c for c in LADDER if COMPLEXITY[c][1](n) <= BUDGET]
    if not fits:
        raise ValueError(f"nothing fits the budget at n={n}")
    answer = fits[0]  # LADDER is slowest-first
    options = []
    for c in LADDER:
        label, steps = cost(c, n)
        if c == answer:
            fb = f"Right: {label} is {fmt_steps(steps)} steps at n = {n:,}, under the budget. Anything slower won't pass, so {IMPLICATION[c]}."
            ok = True
        elif steps > BUDGET:
            fb = f"{label} is {fmt_steps(steps)} steps at n = {n:,}: too slow."
            ok = False
        else:
            fb = f"{label} fits easily ({fmt_steps(steps)} steps), but it isn't the slowest that fits. Aiming lower than you need can send you hunting for a trick that doesn't exist."
            ok = False
        options.append({"text": label, "ok": ok, "fb": fb})
    return {
        "kind": "budget",
        "prompt": f"The input can have up to {n:,} {unit}. What's the slowest running time that still finishes in about a second?",
        "note": "Rule of thumb: about 100 million simple steps per second.",
        "options": options,
    }


def tool_options(pid: str, n: int, tools: list) -> list[dict]:
    out = []
    for text, cplx, verdict, fb in tools:
        if verdict not in VERDICTS:
            raise ValueError(f"{pid}: unknown verdict {verdict}")
        label, steps = cost(cplx, n)
        out.append({
            "text": text,
            "ok": verdict in (BEST, OK),
            "best": verdict == BEST,
            "verdict": verdict,
            "cost": f"{label}, {fmt_steps(steps)} steps" if label else "",
            "fb": fb,
        })
    return _shuffle(out, pid + "-tools")


def build_path(spec: dict) -> dict:
    pid, n, unit = spec["id"], spec["n"], spec["unit"]
    b_text, b_cplx = spec["brute"]
    b_label, b_steps = cost(b_cplx, n)
    fits = b_steps <= BUDGET
    brute_ok_fb = (
        f"Right: that's {b_label}, {fmt_steps(b_steps)} steps at n = {n:,}. "
        + ("It already fits the budget, so the real work is making it correct." if fits
           else "Say it first in an interview: it shows you understand the problem, and it's the baseline you'll improve.")
    )
    brute_opts = [{"text": f"{b_text} ({b_label})", "ok": True, "fb": brute_ok_fb}]
    brute_opts += [{"text": t, "ok": False, "fb": why} for t, why in spec["brute_wrong"]]
    right, why, wrongs = spec["bottleneck"]
    bottleneck_opts = [{"text": right, "ok": True, "fb": "Right. " + why}]
    bottleneck_opts += [{"text": t, "ok": False, "fb": why} for t, why in wrongs]
    return {
        "n": n,
        "unit": unit,
        "steps": [
            {"kind": "brute", "prompt": "Start with brute force. What's the simplest approach that's definitely correct?", "options": _shuffle(brute_opts, pid + "-brute")},
            budget_step(n, unit),
            {"kind": "bottleneck", "prompt": spec.get("bottleneck_q") or "What observation removes the wasted work?", "options": _shuffle(bottleneck_opts, pid + "-bn")},
            {"kind": "tool", "prompt": "Which approach fits the budget? (More than one can be right.)", "options": tool_options(pid, n, spec["tools"])},
        ],
    }


def validate_path(spec: dict, err, warn):
    pid = spec["id"]
    verdicts = [t[2] for t in spec["tools"]]
    if BEST not in verdicts:
        err(f"path {pid}: no tool marked best")
    if sum(v in (BEST, OK) for v in verdicts) < 2:
        warn(f"path {pid}: only one correct tool; real problems usually have more")
    if not any(v in (NO, SLOW) for v in verdicts):
        err(f"path {pid}: tools need at least one wrong option")
    if len(spec["bottleneck"]) != 3:
        err(f"path {pid}: bottleneck must be (right, why_right, [(wrong, why), ...])")
        return
    if len(spec["brute_wrong"]) < 1 or len(spec["bottleneck"][2]) < 2:
        err(f"path {pid}: need >=1 brute distractor and >=2 bottleneck distractors")
    for t in spec["tools"]:
        if len(t) != 4 or not t[3]:
            err(f"path {pid}: tool {t[0]!r} needs (text, complexity, verdict, feedback)")
        label, steps = cost(t[1], spec["n"])
        if t[2] in (BEST, OK) and t[1] is not None and steps > BUDGET:
            err(f"path {pid}: tool {t[0]!r} is marked correct but {label} at n={spec['n']} is over budget")
        if t[2] == SLOW and t[1] is not None and steps <= BUDGET:
            err(f"path {pid}: tool {t[0]!r} is marked too slow but fits the budget")


def build_approach(item: dict) -> dict:
    return {
        "id": item["id"],
        "statement": " ".join(item["statement"].split()),
        "steps": [budget_step(item["n"], item["unit"]), {
            "kind": "tool",
            "prompt": "Which approach fits the budget?",
            "options": tool_options(item["id"], item["n"], [(t, c, v, "") for t, c, v in item["tools"]]),
        }],
    }
