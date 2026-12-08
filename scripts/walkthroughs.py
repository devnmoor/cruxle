"""Narrated traces ("walkthroughs") for step-by-step explanations and videos.

Each practice problem's reference solution runs on one small example under
sys.settrace, and every executed line becomes a step with:

  * the computation, shown in stages (nums[lo] + nums[hi] -> 1 + 9 -> 10), or
    clause by clause for and/or conditions, or item by item for comprehensions;
  * a plain-language note from content/walkthroughs.py when the line has one;
  * the variables it changed, so the browser can replay the whole state.

Long loops are compressed: the first rounds, any round that takes a new branch,
and the last round are shown in full; the rest become one table row each. A
helper function's first call is shown in full, later calls as one line.

Every value is computed by running the code, never typed by hand, and the
validator checks the example's answer against the brute force.
"""
from __future__ import annotations

import ast
import copy
import json
import math
import sys
from collections import deque

SKIP_CODE = {"<genexpr>", "<listcomp>", "<dictcomp>", "<setcomp>", "<lambda>"}
PURE_FUNCS = {
    "max", "min", "abs", "len", "sum", "sorted", "int", "str", "float", "tuple", "list", "set", "range",
    "enumerate", "ord", "chr", "isqrt", "bisect_left", "bisect_right", "any", "all", "reversed", "zip", "bool",
}
PURE_METHODS = {"get", "join", "index", "count", "keys", "values", "items"}
LIST_LIMIT = 40
MAX_STAGES = 5
COMP_ROWS = 12
LEVELS = [  # (first rounds kept, new-branch rounds kept, helper calls shown in full, smallest table)
    (2, 3, 1, 2),
    (1, 2, 1, 2),
    (1, 1, 1, 2),
    (1, 0, 0, 1),
]
TARGET_STEPS = 48


# ------------------------------------------------------------------ values

def enc(v):
    """JSON form of a Python value for the browser (lists stay arrays; other containers are tagged)."""
    if v is None or isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, float):
        if math.isinf(v):
            return {"f": "inf" if v > 0 else "-inf"}
        return v
    if isinstance(v, list):
        out = [enc(x) for x in v[:LIST_LIMIT]]
        return out if len(v) <= LIST_LIMIT else {"l": out, "more": len(v) - LIST_LIMIT}
    if isinstance(v, tuple):
        return {"t": [enc(x) for x in v]}
    if isinstance(v, dict):
        return {"d": [[enc(k), enc(x)] for k, x in list(v.items())[:LIST_LIMIT]]}
    if isinstance(v, (set, frozenset)):
        return {"s": [enc(x) for x in sorted(v, key=repr)[:LIST_LIMIT]]}
    if isinstance(v, deque):
        return {"q": [enc(x) for x in list(v)[:LIST_LIMIT]]}
    return {"r": repr(v)[:40]}


def key(v) -> str:
    return json.dumps(enc(v), sort_keys=True)


def fmt(v, width: int = 60) -> str:
    """Code-like text for a value: strings in double quotes, infinities as inf."""
    if isinstance(v, bool) or v is None:
        s = repr(v)
    elif isinstance(v, float) and math.isinf(v):
        s = "inf" if v > 0 else "-inf"
    elif isinstance(v, str):
        s = json.dumps(v)
    elif isinstance(v, deque):
        s = "deque([" + ", ".join(fmt(x, 999) for x in v) + "])"
    elif isinstance(v, list):
        s = "[" + ", ".join(fmt(x, 999) for x in v) + "]"
    elif isinstance(v, tuple):
        s = "(" + ", ".join(fmt(x, 999) for x in v) + ("," if len(v) == 1 else "") + ")"
    elif isinstance(v, dict):
        s = "{" + ", ".join(f"{fmt(k, 999)}: {fmt(x, 999)}" for k, x in v.items()) + "}"
    elif isinstance(v, (set, frozenset)):
        s = "{" + ", ".join(fmt(x, 999) for x in sorted(v, key=repr)) + "}" if v else "set()"
    else:
        s = repr(v)
    return s if len(s) <= width else s[: width - 1] + "…"


def is_scalar(v) -> bool:
    if isinstance(v, tuple):
        return len(v) <= 4 and all(is_scalar(x) and not isinstance(x, tuple) for x in v)
    return v is None or isinstance(v, (bool, int, float, str)) and not (isinstance(v, str) and len(v) > 24)


def displayable(v) -> bool:
    return not callable(v) and type(v).__name__ not in {"module", "type"}


def snapshot(f_locals) -> dict:
    out = {}
    for k, v in dict(f_locals).items():
        if k.startswith("__") or not displayable(v):
            continue
        try:
            out[k] = copy.deepcopy(v)
        except Exception:  # pragma: no cover - nothing in the bank hits this
            out[k] = repr(v)
    return out


# ------------------------------------------------------------------ expressions

def calls_pure(node: ast.AST, helpers: set[str]) -> bool:
    for n in ast.walk(node):
        if isinstance(n, ast.NamedExpr | ast.Await | ast.Yield | ast.YieldFrom):
            return False
        if isinstance(n, ast.Call):
            f = n.func
            if isinstance(f, ast.Name) and (f.id in PURE_FUNCS or f.id in helpers):
                continue
            if isinstance(f, ast.Attribute) and f.attr in PURE_METHODS:
                continue
            return False
    return True


class _Ev:
    """Evaluates sub-expressions of one line against the frame's state, without side effects."""

    def __init__(self, env: dict, g: dict):
        self.env, self.g = env, g

    def value(self, node: ast.expr):
        code = compile(ast.Expression(body=node), "<calc>", "eval")
        # One namespace, so comprehensions inside the expression can see the frame's names.
        return eval(code, {**self.g, **self.env})  # noqa: S307 - our own reference solutions only


def _render(node: ast.AST, values: dict[int, object]) -> str:
    """Unparse with some sub-trees replaced by their values (placeholder names keep precedence right)."""
    tokens: dict[str, str] = {}

    def rebuild(n):
        if id(n) in values or isinstance(n, ast.Constant) and isinstance(n.value, str):
            tok = f"__v{len(tokens)}__"
            tokens[tok] = fmt(values[id(n)] if id(n) in values else n.value, 80)
            return ast.Name(id=tok, ctx=ast.Load())
        new = copy.copy(n)
        for field, old in ast.iter_fields(n):
            if isinstance(old, list):
                setattr(new, field, [rebuild(x) if isinstance(x, ast.AST) else x for x in old])
            elif isinstance(old, ast.AST):
                setattr(new, field, rebuild(old))
        return new

    text = ast.unparse(rebuild(node))
    for tok, s in tokens.items():
        text = text.replace(tok, s)
    if isinstance(node, ast.Tuple) and text.startswith("(") and text.endswith(")"):
        text = text[1:-1]
    return text


def _children(n: ast.AST):
    return [c for c in ast.iter_child_nodes(n) if isinstance(c, ast.expr)]


def _has_comp(n: ast.AST) -> bool:
    return any(isinstance(x, (ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp, ast.Lambda)) for x in ast.walk(n))


SOURCE = {"code": ""}


def seg(node: ast.AST) -> str:
    """The expression exactly as written in the solution (falls back to unparse)."""
    s = ast.get_source_segment(SOURCE["code"], node) if SOURCE["code"] else None
    if s is None or "\n" in s:
        s = ast.unparse(node)
    if isinstance(node, ast.Tuple) and s.startswith("(") and s.endswith(")"):
        s = s[1:-1]
    return s


def chain(node: ast.expr, ev: _Ev, helpers: set[str]) -> dict:
    """The computation for one expression, in stages: source, values substituted, then inner parts reduced."""
    src = seg(node)
    if not calls_pure(node, helpers):
        return {"src": src, "pure": False}
    try:
        final = ev.value(node)
    except Exception:
        return {"src": src, "pure": False}
    if isinstance(node, ast.IfExp):
        t = chain(node.test, ev, helpers)
        took = node.body if t.get("value") else node.orelse
        b = chain(took, ev, helpers)
        sub = t["stages"][-2] if len(t["stages"]) > 2 else t["stages"][-1]
        stages = [src, f"{sub} is {'true' if t.get('value') else 'false'}, so {seg(took)}"]
        if b.get("pure") and b["stages"][-1] != seg(took):
            stages.append(b["stages"][-1])
        return {"src": src, "pure": True, "stages": stages, "value": copy.deepcopy(final)}
    values: dict[int, object] = {}
    # Stage 1: names and simple subscripts become their values (not function names, not comprehension scopes).
    callee = {id(n.func) for n in ast.walk(node) if isinstance(n, ast.Call)}
    in_comp = {id(x) for c in ast.walk(node) if isinstance(c, (ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp, ast.Lambda)) for x in ast.walk(c)}

    def leaf(n: ast.AST) -> bool:
        if id(n) in callee or id(n) in in_comp:
            return False
        if isinstance(n, ast.Name):
            return True
        if isinstance(n, ast.Subscript):
            base = n.value
            while isinstance(base, ast.Subscript):
                base = base.value
            return isinstance(base, ast.Name) and not _has_comp(n)
        return False

    def substitute(n: ast.AST):
        if leaf(n):
            try:
                v = ev.value(n)
            except Exception:
                v = None
                ok = False
            else:
                ok = True
            if ok and is_scalar(v):
                values[id(n)] = v
                return
            if isinstance(n, ast.Name):
                return
        for c in ast.iter_child_nodes(n):
            substitute(c)

    substitute(node)
    stages = [src]

    def add_stage():
        s = _render(node, values) if id(node) not in values else fmt(values[id(node)], 80)
        if s != stages[-1]:
            stages.append(s)

    add_stage()
    for _ in range(MAX_STAGES):
        if id(node) in values:
            break
        reducible = []
        for n in ast.walk(node):
            if id(n) in values or id(n) in in_comp or not isinstance(n, ast.expr) or isinstance(n, (ast.Name, ast.Constant)):
                continue
            if isinstance(n, (ast.Attribute, ast.Starred, ast.Slice)):
                continue
            kids = _children(n)
            if isinstance(n, ast.Call):
                kids = [k for k in kids if k is not n.func]
            if all(id(k) in values or isinstance(k, ast.Constant) or (isinstance(k, ast.Name) and id(k) not in callee) for k in kids):
                reducible.append(n)
        progress = False
        for n in reducible:
            if isinstance(n, ast.BoolOp):
                continue  # conditions with and/or are shown clause by clause instead
            try:
                values[id(n)] = ev.value(n)
                progress = True
            except Exception:
                pass
        if not progress:
            break
        add_stage()
    last = fmt(final, 80)
    if stages[-1] != last:
        stages.append(last)
    out = {"src": src, "pure": True, "stages": stages, "value": copy.deepcopy(final)}
    comp = _comprehension(node, ev, helpers)
    if comp:
        out["items"] = comp
    return out


def _comprehension(node: ast.expr, ev: _Ev, helpers: set[str]) -> list | None:
    """Item-by-item breakdown of the (first) single-generator comprehension in an expression."""
    comp = next((n for n in ast.walk(node) if isinstance(n, (ast.GeneratorExp, ast.ListComp))), None)
    if comp is None or len(comp.generators) != 1 or comp.generators[0].is_async:
        return None
    gen = comp.generators[0]
    try:
        seq = list(ev.value(gen.iter))
    except Exception:
        return None
    rows = []
    for item in seq[:COMP_ROWS]:
        env = dict(ev.env)
        tgt = ast.unparse(gen.target)
        # Bind the loop variable(s) the way Python would.
        bind_src = f"{tgt} = __item__"
        env["__item__"] = item
        try:
            ns = {**ev.g, **env}
            exec(compile(bind_src, "<bind>", "exec"), ns)  # noqa: S102
            env.update({k: ns[k] for k in ns if k not in ev.g or k in env})
        except Exception:
            return None
        env.pop("__item__", None)
        sub = _Ev(env, ev.g)
        names = [n.id for n in ast.walk(gen.target) if isinstance(n, ast.Name)]
        bind = ", ".join(f"{n} = {fmt(env[n], 30)}" for n in names)
        skipped = None
        for cond in gen.ifs:
            c = chain(cond, sub, helpers)
            if c.get("pure") and not c.get("value"):
                skipped = c["stages"][-2] if len(c["stages"]) > 1 else c["src"]
                break
        if skipped is not None:
            rows.append({"bind": bind, "skip": skipped})
            continue
        e = chain(comp.elt, sub, helpers)
        rows.append({"bind": bind, "stages": e.get("stages", [e["src"]])[1:] or [e["src"]]})
    if len(seq) > COMP_ROWS:
        rows.append({"more": len(seq) - COMP_ROWS})
    return rows


def clauses(node: ast.BoolOp, ev: _Ev, helpers: set[str]) -> dict:
    """An and/or condition, clause by clause, stopping where Python stops (short-circuit)."""
    out = []
    result = None
    for v in node.values:
        c = chain(v, ev, helpers)
        if not c.get("pure"):
            return {"src": seg(node), "pure": False}
        ok = bool(c["value"])
        sub = c["stages"][-2] if len(c["stages"]) > 2 else c["stages"][-1]
        out.append({"src": c["src"], "sub": sub, "ok": ok})
        result = c["value"]
        if isinstance(node.op, ast.And) and not ok or isinstance(node.op, ast.Or) and ok:
            break
    skipped = len(node.values) - len(out)
    return {"src": seg(node), "pure": True, "join": "and" if isinstance(node.op, ast.And) else "or",
            "clauses": out, "skipped": skipped, "value": result}


def condition(node: ast.expr, ev: _Ev, helpers: set[str]) -> dict:
    if isinstance(node, ast.BoolOp):
        return clauses(node, ev, helpers)
    c = chain(node, ev, helpers)
    if c.get("pure") and not isinstance(c["value"], bool):
        # Truthiness of a container or number, said plainly.
        v = c["value"]
        c["truthy"] = bool(v)
        c["size"] = len(v) if hasattr(v, "__len__") else None
    return c


# ------------------------------------------------------------------ static analysis

class Info:
    def __init__(self, code: str):
        self.code = code
        self.tree = ast.parse(code)
        self.lines = code.strip("\n").split("\n")
        self.offset = 0
        raw = code.split("\n")
        # Line numbers in the trace refer to the code as compiled; the browser shows code.strip().
        while raw and not raw[0].strip():
            raw.pop(0)
            self.offset += 1
        self.stmt: dict[int, ast.stmt] = {}
        self.loops: dict[int, tuple[int, int]] = {}
        self.helpers: set[str] = set()
        for n in ast.walk(self.tree):
            if isinstance(n, ast.stmt) and n.lineno not in self.stmt:
                self.stmt[n.lineno] = n
            if isinstance(n, (ast.For, ast.While)):
                lo = n.body[0].lineno
                hi = max(getattr(b, "end_lineno", b.lineno) or b.lineno for b in n.body)
                self.loops[n.lineno] = (lo, hi)
        top = [n for n in self.tree.body if isinstance(n, ast.FunctionDef)]
        for t in top:
            for n in ast.walk(t):
                if isinstance(n, ast.FunctionDef) and n is not t:
                    self.helpers.add(n.name)
        self.pointers, self.grids = self._pointers()

    def _pointers(self):
        ptr: dict[str, list[str]] = {}
        grid: dict[str, list[list[str]]] = {}

        def idx_name(s):
            if isinstance(s, ast.Name):
                return s.id
            if isinstance(s, ast.BinOp) and isinstance(s.left, ast.Name) and isinstance(s.right, ast.Constant):
                return s.left.id
            return None

        def add(d, k, v):
            if v not in d.setdefault(k, []):
                d[k].append(v)

        for n in ast.walk(self.tree):
            if isinstance(n, ast.Subscript):
                base = n.value
                if isinstance(base, ast.Subscript) and isinstance(base.value, ast.Name):
                    a, b = idx_name(base.slice), idx_name(n.slice)
                    if a and b:
                        add(grid, base.value.id, [a, b])
                elif isinstance(base, ast.Name):
                    i = idx_name(n.slice)
                    if i and i != base.id:
                        add(ptr, base.id, i)
            if isinstance(n, ast.For) and isinstance(n.iter, ast.Call) and isinstance(n.iter.func, ast.Name) \
                    and n.iter.func.id == "enumerate" and n.iter.args and isinstance(n.iter.args[0], ast.Name) \
                    and isinstance(n.target, ast.Tuple) and isinstance(n.target.elts[0], ast.Name):
                add(ptr, n.iter.args[0].id, n.target.elts[0].id)
        # Only keep grid pointers that look like (row, col) pairs.
        return ptr, grid


# ------------------------------------------------------------------ tracing

class Event:
    __slots__ = ("kind", "fid", "depth", "line", "pre", "calc", "value", "name")

    def __init__(self, kind, fid, depth, line, pre, calc=None, value=None, name=""):
        self.kind, self.fid, self.depth, self.line, self.pre = kind, fid, depth, line, pre
        self.calc, self.value, self.name = calc, value, name


def describe(info: Info, frame, line: int) -> dict:
    node = info.stmt.get(line)
    if node is None:
        return {"kind": "stmt"}
    ev = _Ev(dict(frame.f_locals), frame.f_globals)
    h = info.helpers
    try:
        SOURCE["code"] = info.code
        if isinstance(node, ast.If):
            return {"kind": "if", "test": condition(node.test, ev, h)}
        if isinstance(node, ast.While):
            return {"kind": "while", "test": condition(node.test, ev, h)}
        if isinstance(node, ast.For):
            return {"kind": "for", "target": unparse_target(node.target), "iter": seg(node.iter),
                    "names": target_names(node.target)}
        if isinstance(node, ast.Assign):
            names = [n for t in node.targets for n in target_names(t)]
            return {"kind": "assign", "targets": [unparse_target(t) for t in node.targets], "names": names, "rhs": chain(node.value, ev, h),
                    "subscript": any(isinstance(t, ast.Subscript) for t in node.targets)}
        if isinstance(node, ast.AugAssign):
            tgt = ast.unparse(node.target)
            try:
                before = ev.value(ast.parse(tgt, mode="eval").body)
            except Exception:
                before = None
            return {"kind": "aug", "target": tgt, "op": _OPS.get(type(node.op), "?"), "before": before,
                    "operand": chain(node.value, ev, h), "names": target_names(node.target)}
        if isinstance(node, ast.Return):
            return {"kind": "return", "expr": chain(node.value, ev, h) if node.value is not None else None}
        if isinstance(node, ast.Expr):
            src = ast.unparse(node.value)
            args = []
            if isinstance(node.value, ast.Call):
                for a in node.value.args:
                    c = chain(a, ev, h)
                    shown = c["stages"][-1] if c.get("pure") else c["src"]
                    args.append(c["src"] if isinstance(a, ast.Name) and not is_scalar(c.get("value")) else shown)
                f = node.value.func
                obj = ast.unparse(f.value) if isinstance(f, ast.Attribute) else None
                if obj is not None and isinstance(ev.env.get(obj, ev.g.get(obj)), type(sys)) and node.value.args \
                        and isinstance(node.value.args[0], ast.Name):
                    obj = node.value.args[0].id  # heapq.heappush(heap, x) changes heap
                fn = seg(f)
                return {"kind": "call", "src": src, "sub": f"{fn}({', '.join(args)})", "obj": obj,
                        "method": f.attr if isinstance(f, ast.Attribute) else None}
            return {"kind": "stmt", "src": src}
        if isinstance(node, ast.Delete):
            parts = []
            for t in node.targets:
                if isinstance(t, ast.Subscript):
                    k = chain(t.slice, ev, h)
                    parts.append(f"{ast.unparse(t.value)}[{k['stages'][-1] if k.get('pure') else ast.unparse(t.slice)}]")
                else:
                    parts.append(ast.unparse(t))
            return {"kind": "del", "src": ", ".join(ast.unparse(t) for t in node.targets), "sub": ", ".join(parts),
                    "obj": ast.unparse(node.targets[0].value) if isinstance(node.targets[0], ast.Subscript) else None}
        if isinstance(node, ast.FunctionDef):
            return {"kind": "def", "name": node.name, "args": [a.arg for a in node.args.args]}
        if isinstance(node, ast.Break):
            return {"kind": "break"}
        if isinstance(node, ast.Continue):
            return {"kind": "continue"}
    except Exception as e:  # never let a trace failure break the build silently
        return {"kind": "stmt", "error": str(e)}
    return {"kind": "stmt", "src": ast.unparse(node)}


def target_names(t: ast.AST) -> list[str]:
    """Variables an assignment target changes: names, tuple parts, or the container of a subscript."""
    if isinstance(t, ast.Name):
        return [t.id]
    if isinstance(t, (ast.Tuple, ast.List)):
        return [n for e in t.elts for n in target_names(e)]
    if isinstance(t, ast.Subscript):
        base = t.value
        while isinstance(base, ast.Subscript):
            base = base.value
        return [base.id] if isinstance(base, ast.Name) else []
    if isinstance(t, ast.Starred):
        return target_names(t.value)
    return []


def unparse_target(t: ast.AST) -> str:
    s = ast.unparse(t)
    return s[1:-1] if isinstance(t, ast.Tuple) and s.startswith("(") and s.endswith(")") else s


_OPS = {ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.FloorDiv: "//", ast.Mod: "%", ast.Div: "/", ast.Pow: "**"}


def run_traced(fn, args, info: Info):
    events: list[Event] = []
    fids: dict = {}
    depth: dict[int, int] = {}
    alive = []

    def local(frame, event, arg):
        fid = fids.get(frame)
        if fid is None:
            return None
        try:
            if event == "line":
                events.append(Event("line", fid, depth[fid], frame.f_lineno, snapshot(frame.f_locals), describe(info, frame, frame.f_lineno)))
            elif event == "return":
                events.append(Event("return", fid, depth[fid], frame.f_lineno, snapshot(frame.f_locals), value=copy.deepcopy(arg)))
        except Exception as e:  # pragma: no cover
            events.append(Event("line", fid, depth[fid], frame.f_lineno, {}, {"kind": "stmt", "error": str(e)}))
        return local

    def glob(frame, event, arg):
        if event != "call":
            return None
        co = frame.f_code
        if co.co_filename != "<solution>" or co.co_name in SKIP_CODE:
            return None
        fid = len(alive)
        alive.append(frame)
        fids[frame] = fid
        parent = fids.get(frame.f_back)
        depth[fid] = 0 if parent is None else depth[parent] + 1
        events.append(Event("call", fid, depth[fid], co.co_firstlineno, snapshot(frame.f_locals), name=co.co_name))
        return local

    old = sys.gettrace()
    sys.settrace(glob)
    try:
        result = fn(*copy.deepcopy(args))
    finally:
        sys.settrace(old)
    return result, events


# ------------------------------------------------------------------ structure

class Step:
    def __init__(self, ev: Event):
        self.ev = ev
        self.after: dict | None = None
        self.calls: list[Call] = []
        self.ret = None
        self.returned = False
        self.next_line: int | None = None


class Loop:
    def __init__(self, header: int, body: tuple[int, int]):
        self.header, self.body = header, body
        self.iterations: list[list] = [[]]


class Call:
    def __init__(self, ev: Event):
        self.ev = ev
        self.entries: list = []
        self.open: list[Loop] = []
        self.value = None
        self.end: dict = {}
        self.last_step: Step | None = None

    def container(self):
        return self.open[-1].iterations[-1] if self.open else self.entries


def build(events: list[Event], info: Info) -> Call:
    stack: list[Call] = []
    root: Call | None = None
    for ev in events:
        if ev.kind == "call":
            c = Call(ev)
            if stack and stack[-1].last_step is not None:
                stack[-1].last_step.calls.append(c)
            stack.append(c)
            root = root or c
            continue
        c = stack[-1]
        if ev.kind == "return":
            if c.last_step is not None:
                c.last_step.after = ev.pre
                c.last_step.ret = ev.value
                c.last_step.returned = True
            c.value, c.end = ev.value, ev.pre
            c.open.clear()
            stack.pop()
            continue
        # a line; an inlined comprehension re-fires its own line, which is still one step
        if c.last_step is not None and c.last_step.ev.line == ev.line and ev.line not in info.loops:
            continue
        if c.last_step is not None:
            c.last_step.after = ev.pre
            c.last_step.next_line = ev.line
        while c.open and not (ev.line == c.open[-1].header or c.open[-1].body[0] <= ev.line <= c.open[-1].body[1]):
            c.open.pop()
        st = Step(ev)
        if ev.line in info.loops:
            if c.open and c.open[-1].header == ev.line:
                c.open[-1].iterations.append([st])
            else:
                lp = Loop(ev.line, info.loops[ev.line])
                c.container().append(lp)
                c.open.append(lp)
                lp.iterations[-1].append(st)
        else:
            c.container().append(st)
        c.last_step = st
    assert root is not None
    return root


def iter_steps(entries):
    for e in entries:
        if isinstance(e, Step):
            yield e
        else:
            for it in e.iterations:
                yield from iter_steps(it)


def signature(it: list) -> frozenset:
    return frozenset(s.ev.line for s in iter_steps(it))


def exits_only(it: list, loop: Loop) -> bool:
    """The final header check that ends the loop (condition false / nothing left)."""
    return len(it) == 1 and isinstance(it[0], Step) and it[0].ev.line == loop.header and not (
        it[0].next_line is not None and loop.body[0] <= it[0].next_line <= loop.body[1])


# ------------------------------------------------------------------ narration

def _tf(v) -> str:
    return "true" if v else "false"


def _short(stages: list[str]) -> str:
    """source = substituted = value, skipping stages that add nothing."""
    if len(stages) <= 2:
        return " = ".join(stages)
    return " = ".join([stages[0], stages[1], stages[-1]] if stages[1] != stages[-1] else [stages[0], stages[-1]])


def note_for(notes: dict, line: int, outcome: bool | None, kind: str = "") -> str | None:
    n = notes.get(line)
    if n is None:
        return None
    if isinstance(n, dict):
        return n.get("yes" if outcome or outcome is None else "no")
    if kind == "for" and outcome is False:
        return None  # a loop header's note describes a round; on the final check the loop just ends
    return n


def narrate(step: Step, info: Info, notes: dict) -> dict:
    c = step.ev.calc or {"kind": "stmt"}
    kind = c.get("kind", "stmt")
    after = step.after if step.after is not None else step.ev.pre
    out: dict = {"kind": kind}
    say = ""
    outcome = None
    if kind in ("if", "while"):
        t = c["test"]
        src = t["src"]
        if t.get("pure"):
            outcome = bool(t["value"])
            out["test"] = _test_json(t)
            out["outcome"] = outcome
            then = ("so run the loop body again" if outcome else "so the loop ends") if kind == "while" else ""
            if "clauses" in t:
                d = t["clauses"][-1]
                why = f"{d['sub']} is {_tf(d['ok'])}"
                if len(t["clauses"]) > 1 and t["join"] == "and" and outcome:
                    why = "every part is true"
                elif len(t["clauses"]) > 1 and t["join"] == "or" and not outcome:
                    why = "no part is true"
                say = f"Check {src}: {why}" + (f", {then}." if then else ".")
            elif "truthy" in t:
                size = t.get("size")
                if size == 0:
                    what = f"{src} is empty"
                elif size is not None:
                    what = f"{src} has {size} item{'s' if size != 1 else ''}"
                else:
                    what = f"{src} is {t['stages'][-1]}"
                say = f"{what}" + (f", {then}." if then else f", so that's {_tf(outcome)}.")
            else:
                st = t["stages"]
                sub = st[-2] if len(st) > 2 else None
                body = f"{sub} is {_tf(outcome)}" if sub else f"{_tf(outcome)}"
                say = f"Check {src}: {body}" + (f", {then}." if then else ".")
        else:
            say = f"Check {src}."
    elif kind == "for":
        names = c.get("names", [])
        lo, hi = info.loops.get(step.ev.line, (0, -1))
        continues = step.next_line is not None and lo <= step.next_line <= hi
        outcome = continues
        out["outcome"] = continues
        if continues:
            parts = [f"{n} = {fmt(after.get(n), 40)}" for n in names if n in after]
            out["bind"] = parts
            say = f"Next: {', '.join(parts)}." if parts else "Next round."
        else:
            say = f"Nothing left in {c['iter']}, so the loop ends."
    elif kind == "assign":
        rhs = c["rhs"]
        tg = " = ".join(c["targets"])
        names = c["names"]
        if rhs.get("pure"):
            stages = rhs["stages"]
            out["stages"] = stages
            if len(names) > 1 and not c.get("subscript"):
                vals = ", ".join(f"{n} = {fmt(after.get(n), 40)}" for n in names)
                say = f"{tg} = {rhs['src']}, so {vals}." if len(stages) > 1 else f"{vals}."
            else:
                say = f"{tg} = {_short(stages)}."
                if c.get("subscript") and names and names[0] in after:
                    say += f" Now {names[0]} = {fmt(after[names[0]], 60)}."
            if "items" in rhs:
                out["items"] = rhs["items"]
        else:
            vals = ", ".join(f"{n} = {fmt(after.get(n), 40)}" for n in names if n in after)
            if len(names) == 1 and names[0] in after and fmt(after[names[0]], 80) == rhs["src"]:
                vals = ""
            say = f"{tg} = {rhs['src']}" + (f", so {vals}." if vals else ".")
            out["stages"] = [rhs["src"]]
    elif kind == "aug":
        tgt, op = c["target"], c["op"]
        operand = c["operand"]
        before = c.get("before")
        names = c.get("names") or []
        try:
            now = eval(tgt, {**after})  # noqa: S307
        except Exception:
            now = after.get(names[0]) if names else None
        if operand.get("pure"):
            ov = operand["value"]
            out["stages"] = [f"{tgt} {op} {operand['src']}", f"{fmt(before, 30)} {op} {fmt(ov, 30)}", fmt(now, 40)]
            say = f"{tgt} {op}= {operand['src']}: {fmt(before, 30)} {op} {fmt(ov, 30)} = {fmt(now, 40)}."
            if "items" in operand:
                out["items"] = operand["items"]
        else:
            out["stages"] = [f"{tgt} {op}= {operand['src']}", f"{fmt(before, 30)} → {fmt(now, 40)}"]
            say = f"{tgt} {op}= {operand['src']}, so {tgt} goes from {fmt(before, 30)} to {fmt(now, 40)}."
    elif kind == "return":
        e = c.get("expr")
        if e is None:
            say = "Return."
        else:
            v = step.ret
            if e.get("pure") and len(e["stages"]) > 2:
                out["stages"] = e["stages"]
                say = f"Return {_short(e['stages'])}."
            elif e.get("pure") and len(e["stages"]) == 2 and e["stages"][0] != fmt(v, 80):
                out["stages"] = e["stages"]
                say = f"Return {e['src']}, which is {fmt(v, 60)}."
            else:
                say = f"Return {fmt(v, 60)}."
            if e.get("pure") and "items" in e:
                out["items"] = e["items"]
        out["value"] = enc(step.ret)
    elif kind == "call":
        obj = c.get("obj")
        tail = f". Now {obj} = {fmt(after[obj], 60)}" if obj and obj in after else ""
        say = f"{c['sub']}{tail}."
        out["stages"] = [c["src"], c["sub"]] if c["sub"] != c["src"] else [c["src"]]
    elif kind == "del":
        obj = c.get("obj")
        say = f"Remove {c['sub']}" + (f". Now {obj} = {fmt(after.get(obj), 60)}." if obj in after else ".")
        out["stages"] = [c["src"], c["sub"]]
    elif kind == "def":
        say = f"Define the helper {c['name']}({', '.join(c['args'])}). It runs each time it's called below."
    elif kind == "break":
        say = "Stop this loop early (break)."
    else:
        say = c.get("src", "")
    note = note_for(notes, step.ev.line, outcome, kind)
    if note:
        out["note"] = note
    out["say"] = say
    return out


def _test_json(t: dict) -> dict:
    if "clauses" in t:
        return {"clauses": t["clauses"], "join": t["join"], "skipped": t["skipped"]}
    return {"stages": t["stages"], **({"size": t["size"]} if t.get("size") is not None else {})}


# ------------------------------------------------------------------ emitting

def diff(known: dict, state: dict) -> tuple[dict, list]:
    s = {k: enc(v) for k, v in state.items() if k not in known or key(known[k]) != key(v)}
    d = [k for k in known if k not in state]
    return s, d


class Emitter:
    def __init__(self, info: Info, notes: dict, level: tuple[int, int, int]):
        self.info, self.notes = info, notes
        self.first, self.newsig, self.expand, self.min_group = level
        self.items: list[dict] = []
        self.known: list[dict] = []  # per open frame: state the browser has
        self.seen_helpers: dict[str, int] = {}

    def steps(self) -> int:
        return sum(1 for x in self.items if x["t"] == "step")

    def emit_call(self, c: Call, depth: int):
        name = c.ev.name
        args = {k: v for k, v in c.ev.pre.items()}
        if depth > 0:
            n = self.seen_helpers.get(name, 0)
            self.seen_helpers[name] = n + 1
            if n >= self.expand:
                self.items.append({"t": "call", "fn": name, "d": depth, "args": {k: enc(v) for k, v in args.items() if k in _params(self.info, name)},
                                   "value": enc(c.value),
                                   "say": f"{name}({', '.join(fmt(args.get(p), 30) for p in _params(self.info, name))}) = {fmt(c.value, 40)}, worked out the same way."})
                return
        self.items.append({"t": "enter", "fn": name, "d": depth, "set": {k: enc(v) for k, v in args.items()},
                           "params": _params(self.info, name)})
        self.known.append(dict(args))
        self.emit_entries(c.entries, depth)
        self.known.pop()
        self.items.append({"t": "exit", "fn": name, "d": depth, "value": enc(c.value)})

    def emit_step(self, s: Step, depth: int):
        for sub in s.calls:
            self.emit_call(sub, depth + 1)
        n = narrate(s, self.info, self.notes)
        st, dl = diff(self.known[-1], s.after if s.after is not None else s.ev.pre)
        item = {"t": "step", "line": s.ev.line - self.info.offset, "d": depth, **n, "set": st}
        if dl:
            item["del"] = dl
        self.items.append(item)
        self.known[-1] = dict(s.after if s.after is not None else s.ev.pre)

    def emit_entries(self, entries: list, depth: int):
        for e in entries:
            if isinstance(e, Step):
                self.emit_step(e, depth)
            else:
                self.emit_loop(e, depth)

    def emit_loop(self, lp: Loop, depth: int):
        its = lp.iterations
        tail = its[-1] if its and exits_only(its[-1], lp) else None
        body = its[:-1] if tail is not None else its
        keep = set(range(min(self.first, len(body))))
        if body:
            keep.add(len(body) - 1)
        seen = {signature(body[i]) for i in keep if i < len(body) - 1}
        extra = 0
        for i, it in enumerate(body):
            sig = signature(it)
            if i not in keep and sig not in seen and extra < self.newsig:
                keep.add(i)
                extra += 1
            seen.add(sig)
        group: list[list] = []
        for i, it in enumerate(body):
            if i in keep:
                self.flush(group, lp, depth)
                group = []
                self.emit_entries(it, depth)
            else:
                group.append(it)
        self.flush(group, lp, depth)
        if tail is not None:
            self.emit_entries(tail, depth)

    def flush(self, group: list[list], lp: Loop, depth: int):
        if not group:
            return
        if len(group) < self.min_group:  # a table for one round saves little
            self.emit_entries(group[0], depth)
            return
        node = self.info.stmt[lp.header]
        targets = [n.id for n in ast.walk(node.target) if isinstance(n, ast.Name)] if isinstance(node, ast.For) else []
        rows, cols = [], list(targets)
        ends = []
        for it in group:
            steps = list(iter_steps(it))
            start, end = steps[0].ev.pre, steps[-1].after if steps[-1].after is not None else steps[-1].ev.pre
            if isinstance(node, ast.For):
                start = steps[0].after or start  # the loop variables are bound by the header
            for k, v in end.items():
                if k not in cols and (k not in start or key(start[k]) != key(v)):
                    cols.append(k)
            ends.append(end)
        cols = [c for c in cols if c in ends[-1]]
        cols = [c for c in cols if c in targets] + [c for c in cols if c not in targets and is_scalar(ends[-1][c])] + \
            [c for c in cols if c not in targets and not is_scalar(ends[-1][c])]
        cols = cols[:5]
        for end in ends:
            rows.append([enc(end.get(c)) for c in cols])
        st, dl = diff(self.known[-1], ends[-1])
        n = len(group)
        header = ast.unparse(node).split("\n")[0].rstrip(":")
        item = {"t": "rows", "line": lp.header - self.info.offset, "d": depth, "cols": cols, "rows": rows, "set": st,
                "say": f"The next {n} rounds of {header} follow the same steps. Here's where each one ends:"}
        if dl:
            item["del"] = dl
        self.items.append(item)
        self.known[-1] = dict(ends[-1])


def _params(info: Info, fn: str) -> list[str]:
    for n in ast.walk(info.tree):
        if isinstance(n, ast.FunctionDef) and n.name == fn:
            return [a.arg for a in n.args.args]
    return []


def walkthrough(p: dict, spec: dict, reference, brute, err, warn) -> dict | None:
    """Trace problem p's reference solution on its example. `reference`/`brute` are compiled callables."""
    pid = p["id"]
    code = p["solution"]
    info = Info(code)
    lines = code.split("\n")
    notes: dict[int, object] = {}
    for anchor, text in (spec.get("notes") or {}).items():
        if anchor.startswith("@"):  # "@12": line 12, for lines whose text isn't unique
            n = int(anchor[1:])
            hits = [n] if 1 <= n <= len(lines) and lines[n - 1].strip() else []
        else:
            hits = [i + 1 for i, ln in enumerate(lines) if anchor in ln]
        if len(hits) != 1:
            err(f"{pid}: walkthrough note {anchor!r} matches {len(hits)} lines (needs exactly 1)")
            continue
        if isinstance(text, dict) and set(text) - {"yes", "no"}:
            err(f"{pid}: walkthrough note {anchor!r} can only have 'yes' and 'no'")
        notes[hits[0]] = text
    if "args" in spec:
        args = spec["args"]
    else:
        small = [t for t in p["tests"] if "args" in t]
        idx = spec.get("example", 0)
        if idx >= len(small):
            err(f"{pid}: walkthrough example {idx} doesn't exist")
            return None
        args = small[idx]["args"]
    expected = reference(*copy.deepcopy(args))
    if brute is not None and brute(*copy.deepcopy(args)) != expected:
        err(f"{pid}: walkthrough example disagrees with the brute force")
        return None
    ns: dict = {}
    exec(compile(code, "<solution>", "exec"), ns)
    result, events = run_traced(ns[p["fn"]], args, info)
    if result != expected:
        err(f"{pid}: traced run returned {result!r}, expected {expected!r}")
        return None
    errors = [e.calc.get("error") for e in events if e.calc and e.calc.get("error")]
    if errors:
        err(f"{pid}: couldn't describe a line: {errors[0]}")
    root = build(events, info)
    em = None
    for level in LEVELS:
        em = Emitter(info, notes, level)
        em.emit_call(root, 0)
        if em.steps() <= TARGET_STEPS:
            break
    assert em is not None
    if em.steps() > TARGET_STEPS:
        warn(f"{pid}: walkthrough has {em.steps()} steps (target {TARGET_STEPS}); pick a smaller example")
    total = sum(1 for e in events if e.kind == "line")
    used = {n for n in notes}
    lines_run = {e.line for e in events if e.kind == "line"}
    for ln in used - lines_run:
        warn(f"{pid}: note on line {ln - info.offset} never runs on this example")
    display = ", ".join(f"{name} = {fmt(v, 120)}" for name, v in zip(p["params"], args))
    return {
        "id": pid,
        "fn": p["fn"],
        "code": code.strip("\n"),
        "args": [enc(a) for a in args],
        "example": display,
        "result": enc(result),
        "resultText": fmt(result, 120),
        "pointers": info.pointers,
        "grids": info.grids,
        "windows": spec.get("windows", []),
        "linesRun": total,
        "items": em.items,
    }
