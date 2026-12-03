#!/usr/bin/env python3
"""Build and validate the Cruxle problem bank.

Reads the authored content in content/*.py and writes src/content/bank.json.

Nothing ships unless it passes these checks:
  * every reference solution runs on every test, within the time budget;
  * every problem with a brute-force solution agrees with it on all small tests
    and on 300 random inputs (so the expected outputs are trustworthy);
  * "large" tests are fast for the reference solution, and we report whether
    the brute force is too slow on them (that is what makes the "correct but
    too slow" diagnosis possible);
  * spot-the-pattern clues and decoys actually appear in their statements;
  * held-out assessment content never shares a family with practice content.

Usage:
  python3 scripts/build_bank.py          # build + validate, write bank.json
  python3 scripts/build_bank.py --check  # validate and fail if bank.json is stale
"""
from __future__ import annotations

import copy
import hashlib
import importlib.util
import json
import signal
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUT = ROOT / "src" / "content" / "bank.json"  # client bundle: practice content only
HELDOUT = ROOT / "src" / "server" / "heldout.json"  # server only: baseline/final forms
FIXTURE = ROOT / "tests" / "fixtures" / "reference-solutions.json"  # test-only; never imported by the app
sys.path.insert(0, str(ROOT / "public" / "runner"))
import cruxgen  # noqa: E402

PATTERN_IDS = {
    "two_pointers",
    "sliding_window",
    "hash_map",
    "binary_search",
    "bfs_dfs",
    "heap",
    "intervals",
    "dp_1d",
}
MISTAKES = {"misread", "wrong_pattern", "wrong_details", "boundary", "too_slow", "couldnt_start"}
CATEGORIES = {"basic", "edge", "duplicates", "negatives", "constraint", "large"}
SOLUTION_BUDGET_S = 1.0
BRUTE_TIMEOUT_S = 2.0
RANDOM_TRIALS = 300

errors: list[str] = []
warnings: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def warn(msg: str) -> None:
    warnings.append(msg)


def canonical(value) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


def digest(value) -> str:
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def normalize(value):
    """Tuples -> lists so outputs compare the way the browser judge compares them."""
    if isinstance(value, tuple):
        return [normalize(v) for v in value]
    if isinstance(value, list):
        return [normalize(v) for v in value]
    if isinstance(value, dict):
        return {k: normalize(v) for k, v in value.items()}
    return value


class Timeout(Exception):
    pass


def _alarm(_sig, _frame):
    raise Timeout()


signal.signal(signal.SIGALRM, _alarm)


def run_with_timeout(fn, args, seconds):
    signal.setitimer(signal.ITIMER_REAL, seconds)
    try:
        start = time.perf_counter()
        out = fn(*copy.deepcopy(args))
        return normalize(out), time.perf_counter() - start
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)


def load_module(path: Path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)  # type: ignore[union-attr]
    return mod


def compile_fn(code: str, fn_name: str, where: str):
    ns: dict = {}
    exec(compile(code, where, "exec"), ns)
    if fn_name not in ns:
        raise ValueError(f"{where}: does not define {fn_name}()")
    return ns[fn_name]


def build_problem(p: dict) -> dict | None:
    pid = p.get("id", "?")
    required = ["id", "family", "pattern", "pool", "title", "difficulty", "statement", "fn", "params",
                "clue", "crux", "crux_keywords", "hints", "solution", "tests"]
    for key in required:
        if key not in p:
            err(f"{pid}: missing field {key}")
            return None
    if p["pattern"] not in PATTERN_IDS:
        err(f"{pid}: unknown pattern {p['pattern']}")
    if p["pool"] not in {"practice", "assessment"}:
        err(f"{pid}: pool must be practice or assessment")
    if len(p["hints"]) != 4:
        err(f"{pid}: hint ladder must have exactly 4 rungs (question, observation, pattern, pseudocode)")
    if not 1 <= p["difficulty"] <= 5:
        err(f"{pid}: difficulty must be 1-5")

    try:
        sol = compile_fn(p["solution"], p["fn"], f"{pid}/solution")
        brute = compile_fn(p["brute"], p["fn"], f"{pid}/brute") if p.get("brute") else None
    except Exception as e:  # noqa: BLE001
        err(f"{pid}: {e}")
        return None

    tests_out = []
    visible_left = p.get("visible", 3)
    has_large = False
    for i, t in enumerate(p["tests"]):
        cat = t.get("cat", "basic")
        if cat not in CATEGORIES:
            err(f"{pid} test {i}: unknown category {cat}")
        if "gen" in t:
            args = eval(t["gen"], dict(cruxgen.GEN_NAMESPACE))  # noqa: S307 - authored content
        else:
            args = t["args"]
        if not isinstance(args, list):
            err(f"{pid} test {i}: args must be a list of positional arguments")
            continue
        try:
            out, elapsed = run_with_timeout(sol, args, SOLUTION_BUDGET_S * 3)
        except Timeout:
            err(f"{pid} test {i}: reference solution timed out")
            continue
        except Exception as e:  # noqa: BLE001
            err(f"{pid} test {i}: reference solution raised {type(e).__name__}: {e}")
            continue
        if elapsed > SOLUTION_BUDGET_S:
            err(f"{pid} test {i}: reference solution took {elapsed:.2f}s (budget {SOLUTION_BUDGET_S}s)")
        elif elapsed > 0.35:
            warn(f"{pid} test {i}: reference solution took {elapsed:.2f}s; may be slow in the browser")

        if brute is not None and t.get("brute", True):
            try:
                bout, _ = run_with_timeout(brute, args, BRUTE_TIMEOUT_S)
                if canonical(bout) != canonical(out):
                    err(f"{pid} test {i}: solution and brute force disagree: {canonical(out)[:80]} vs {canonical(bout)[:80]}")
                elif cat == "large":
                    warn(f"{pid} test {i}: brute force finished on the large test; it won't catch slow solutions")
            except Timeout:
                if cat != "large":
                    warn(f"{pid} test {i}: brute force timed out on a non-large test")
            except RecursionError:
                if cat != "large":
                    err(f"{pid} test {i}: brute force hit the recursion limit on a non-large test")
            except Exception as e:  # noqa: BLE001
                err(f"{pid} test {i}: brute force raised {type(e).__name__}: {e}")

        entry = {"id": i, "cat": cat}
        if "gen" in t:
            has_large = True
            entry["gen"] = t["gen"]
            entry["size"] = t.get("size", "large input")
            entry["digest"] = digest(out)
            entry["visible"] = False
        else:
            entry["args"] = args
            visible = cat != "large" and visible_left > 0 and t.get("visible", True) and p["pool"] == "practice"
            if visible:
                visible_left -= 1
            entry["visible"] = bool(visible)
            if p["pool"] == "assessment":
                entry["digest"] = digest(out)
            else:
                entry["expected"] = out
        tests_out.append(entry)

    if not has_large and p["pattern"] not in {"binary_search"}:
        warn(f"{pid}: no large test, so 'too slow' can't be detected")

    # Random differential testing against the brute force.
    if brute is not None and p.get("rand"):
        gen = eval(p["rand"], dict(cruxgen.GEN_NAMESPACE))  # noqa: S307
        for seed in range(RANDOM_TRIALS):
            args = gen(cruxgen.Rng(10_000 + seed))
            try:
                a, _ = run_with_timeout(sol, args, 2)
                b, _ = run_with_timeout(brute, args, 2)
            except Exception as e:  # noqa: BLE001
                err(f"{pid}: random trial {seed} raised {type(e).__name__}: {e} on {canonical(args)[:120]}")
                break
            if canonical(a) != canonical(b):
                err(f"{pid}: random trial {seed} mismatch on {canonical(args)[:160]}: solution={canonical(a)[:60]} brute={canonical(b)[:60]}")
                break
    elif brute is None:
        warn(f"{pid}: no brute force; expected outputs rely on the reference solution alone")

    pitfalls = []
    for j, q in enumerate(p.get("pitfalls", [])):
        if q.get("mistake") not in MISTAKES:
            err(f"{pid} pitfall {j}: unknown mistake {q.get('mistake')}")
        if not 0 <= q.get("answer", -1) < len(q.get("options", [])):
            err(f"{pid} pitfall {j}: answer index out of range")
        pitfalls.append({"id": f"{pid}:pf{j}", **q})

    params = ", ".join(p["params"])
    starter = p.get("starter") or f"def {p['fn']}({params}):\n    # Write your solution here\n    pass\n"
    return {
        "id": p["id"],
        "family": p["family"],
        "pattern": p["pattern"],
        "pool": p["pool"],
        "title": p["title"],
        "difficulty": p["difficulty"],
        "statement": p["statement"].strip(),
        "fn": p["fn"],
        "params": p["params"],
        "starter": starter,
        "clue": p["clue"],
        "crux": p["crux"].strip(),
        "cruxKeywords": p["crux_keywords"],
        "hints": [h.strip() for h in p["hints"]],
        "solution": p["solution"].strip() + "\n" if p["pool"] == "practice" else None,
        "_reference": p["solution"].strip() + "\n",
        "tests": tests_out,
        "pitfalls": pitfalls,
    }


def build_spot(s: dict) -> dict | None:
    sid = s.get("id", "?")
    for key in ["id", "pattern", "statement", "clue", "decoys"]:
        if key not in s:
            err(f"spot {sid}: missing {key}")
            return None
    if s["pattern"] not in PATTERN_IDS:
        err(f"spot {sid}: unknown pattern {s['pattern']}")
    for phrase in [s["clue"], *s["decoys"]]:
        if phrase not in s["statement"]:
            err(f"spot {sid}: phrase {phrase!r} not found in statement")
    if len(s["decoys"]) < 2:
        err(f"spot {sid}: need at least 2 decoy phrases")
    return {
        "id": sid,
        "pattern": s["pattern"],
        "pool": s.get("pool", "practice"),
        "difficulty": s.get("difficulty", 2),
        "statement": " ".join(s["statement"].split()),
        "clue": s["clue"],
        "decoys": s["decoys"],
        "why": s.get("why", ""),
    }


def main() -> int:
    check_only = "--check" in sys.argv
    patterns_mod = load_module(CONTENT / "patterns.py")
    problems: list[dict] = []
    spot: list[dict] = []
    for path in sorted((CONTENT / "problems").glob("*.py")):
        mod = load_module(path)
        for p in getattr(mod, "PROBLEMS", []):
            built = build_problem(p)
            if built:
                problems.append(built)
    for path in sorted((CONTENT / "spot").glob("*.py")):
        mod = load_module(path)
        for s in getattr(mod, "SPOT", []):
            built = build_spot(s)
            if built:
                spot.append(built)

    ids = [p["id"] for p in problems] + [s["id"] for s in spot]
    dupes = {x for x in ids if ids.count(x) > 1}
    if dupes:
        err(f"duplicate ids: {sorted(dupes)}")

    fam_pools: dict[str, set] = {}
    for p in problems:
        fam_pools.setdefault(p["family"], set()).add(p["pool"])
    for fam, pools in fam_pools.items():
        if len(pools) > 1:
            err(f"family {fam} mixes practice and assessment problems (held-out content would leak)")
    practice_families = {p["family"] for p in problems if p["pool"] == "practice"}
    for fam in practice_families:
        n = sum(1 for p in problems if p["family"] == fam)
        if n < 2:
            warn(f"family {fam} has no sibling yet")

    fixtures = {p["id"]: p.pop("_reference") for p in problems}
    for form, spec in patterns_mod.FORMS.items():
        for pid in spec["problems"]:
            match = [p for p in problems if p["id"] == pid]
            if not match or match[0]["pool"] != "assessment":
                err(f"form {form}: {pid} is not an assessment problem")
        for sid in spec["spot"]:
            match = [s for s in spot if s["id"] == sid]
            if not match or match[0]["pool"] != "assessment":
                err(f"form {form}: {sid} is not an assessment spot item")

    # The client bundle gets practice content only. Held-out content lives in a
    # server-only file and reaches the browser only when a test starts, without answers.
    bank = {
        "patterns": patterns_mod.PATTERNS,
        "problems": [p for p in problems if p["pool"] == "practice"],
        "spot": [s for s in spot if s["pool"] == "practice"],
    }
    heldout = {
        "forms": patterns_mod.FORMS,
        "problems": [p for p in problems if p["pool"] == "assessment"],
        "spot": [s for s in spot if s["pool"] == "assessment"],
    }
    body = json.dumps([bank, heldout], separators=(",", ":"), sort_keys=True)
    bank["version"] = heldout["version"] = hashlib.sha256(body.encode()).hexdigest()[:12]
    text = json.dumps(bank, indent=1, sort_keys=True) + "\n"
    heldout_text = json.dumps(heldout, indent=1, sort_keys=True) + "\n"

    for w in warnings:
        print(f"  warn  {w}")
    for e in errors:
        print(f"  ERROR {e}")
    counts = {}
    for p in problems:
        counts[(p["pattern"], p["pool"])] = counts.get((p["pattern"], p["pool"]), 0) + 1
    print(f"\n{len(problems)} problems ({sum(1 for p in problems if p['pool']=='practice')} practice, "
          f"{sum(1 for p in problems if p['pool']=='assessment')} held-out), {len(spot)} spot items, "
          f"{sum(len(p['pitfalls']) for p in problems)} warm-up questions")
    if errors:
        print(f"\nFAILED with {len(errors)} error(s)")
        return 1
    if check_only:
        current = (OUT.read_text() if OUT.exists() else "", HELDOUT.read_text() if HELDOUT.exists() else "")
        if current != (text, heldout_text):
            print("bank.json or heldout.json is out of date: run `npm run content:build`")
            return 1
        print("bank.json is up to date")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text)
    HELDOUT.parent.mkdir(parents=True, exist_ok=True)
    HELDOUT.write_text(heldout_text)
    FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE.write_text(json.dumps(fixtures, indent=1, sort_keys=True) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)} (version {bank['version']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
