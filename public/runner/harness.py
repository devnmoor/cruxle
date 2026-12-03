"""Cruxle judge harness. Runs inside Pyodide in a Web Worker.

The worker calls `load(code, fn_name)` once per submission, then
`run_test(test_json)` once per test so the main thread can enforce a time
limit per test (it terminates the worker if a test runs too long, which is how
"correct but too slow" gets detected).

Outputs are compared the same way the content build computed them:
canonical JSON (tuples become lists, keys sorted). Large and hidden tests only
carry a sha256 digest of the expected output. Baseline/final tests carry no
answer at all: the harness returns the output's digest and the server grades it.
"""
import hashlib
import io
import json
import sys
import time
import traceback

import cruxgen

sys.setrecursionlimit(3000)

_state = {"fn": None}


def _normalize(value):
    if isinstance(value, (list, tuple)):
        return [_normalize(v) for v in value]
    if isinstance(value, dict):
        return {k: _normalize(v) for k, v in value.items()}
    return value


def _canonical(value):
    return json.dumps(_normalize(value), separators=(",", ":"), sort_keys=True)


def _short_error(exc):
    """Last frame inside the learner's code + the error, LeetCode-style."""
    tb = traceback.extract_tb(exc.__traceback__)
    line = None
    for frame in tb:
        if frame.filename == "solution.py":
            line = frame.lineno
    name = type(exc).__name__
    msg = str(exc)
    where = f"Line {line}: " if line else ""
    return {"message": f"{where}{name}: {msg}" if msg else f"{where}{name}", "line": line}


def load(code, fn_name):
    ns = {"__name__": "solution"}
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    try:
        exec(compile(code, "solution.py", "exec"), ns)
    except SyntaxError as e:
        return json.dumps({"ok": False, "kind": "syntax", "message": f"Line {e.lineno}: {e.msg}", "line": e.lineno})
    except Exception as e:  # noqa: BLE001
        err = _short_error(e)
        return json.dumps({"ok": False, "kind": "error", **err})
    finally:
        sys.stdout = old
    fn = ns.get(fn_name)
    if not callable(fn):
        return json.dumps({"ok": False, "kind": "missing", "message": f"Define a function named {fn_name}(...)."})
    _state["fn"] = fn
    return json.dumps({"ok": True, "stdout": buf.getvalue()[:2000]})


def run_test(test_json):
    t = json.loads(test_json)
    if "gen" in t:
        args = eval(t["gen"], dict(cruxgen.GEN_NAMESPACE))  # bank content, not user input
    else:
        args = t["args"]
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    start = time.perf_counter()
    error = None
    out = None
    try:
        out = _state["fn"](*args)
    except RecursionError:
        error = {"message": "RecursionError: maximum recursion depth exceeded (try an iterative version)", "line": None}
    except Exception as e:  # noqa: BLE001
        error = _short_error(e)
    finally:
        sys.stdout = old
    ms = (time.perf_counter() - start) * 1000
    result = {"id": t["id"], "ms": round(ms, 2), "stdout": buf.getvalue()[:2000]}
    if error:
        result.update({"status": "error", **error})
        return json.dumps(result)
    try:
        got = _canonical(out)
    except (TypeError, ValueError):
        result.update({"status": "wrong", "got": repr(out)[:300],
                       "message": "Return a number, string, bool, list or dict (not a set or custom object)."})
        return json.dumps(result)
    digest = hashlib.sha256(got.encode()).hexdigest()
    if "expected" in t:
        passed = got == _canonical(t["expected"])
    elif "digest" in t:
        passed = digest == t["digest"]
    else:
        # Server-graded test (baseline/final): the browser never sees the answer.
        # Report the output's hash; the server decides pass/fail.
        result.update({"status": "ran", "digest": digest})
        return json.dumps(result)
    result["status"] = "passed" if passed else "wrong"
    if not passed:
        result["got"] = got[:300]
    return json.dumps(result)
