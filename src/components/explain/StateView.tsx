"use client";
/** The variables at one moment of a walkthrough: lists with their pointers, grids, maps and plain values. */
import { asGrid, fmtV, gridMarks, kindOf, pointersFor, seq, windowFor, type Frame, type V, type Walkthrough } from "@/lib/walkthrough";

function ListView({ w, name, value, vars, changed }: { w: Walkthrough; name: string; value: V; vars: Record<string, V>; changed: boolean }) {
  const items = seq(value) ?? [];
  const ptrs = pointersFor(w, name, vars, items.length);
  const win = windowFor(w, name, vars, items.length);
  const k = kindOf(value);
  if (items.length === 0 || items.length > 16 || items.some((x) => seq(x) !== null && kindOf(x) !== "tuple")) {
    return <code className={`break-all rounded px-1 font-mono text-[0.85rem] ${changed ? "bg-marker" : ""}`}>{fmtV(value, 140)}</code>;
  }
  return (
    <div className="flex items-start gap-1.5">
      {k === "deque" && <span className="pt-1.5 text-xs text-ink-3">front</span>}
      <div className="inline-grid" style={{ gridTemplateColumns: `repeat(${items.length}, auto)` }}>
        {items.map((x, i) => {
          const hot = ptrs.some((p) => p.at === i);
          const inWin = !!win && i >= win[0] && i <= win[1];
          return (
            <span
              key={i}
              className={`-ml-px flex h-8 min-w-8 items-center justify-center border px-1.5 font-mono text-[0.82rem] first:ml-0 first:rounded-l-[4px] last:rounded-r-[4px] ${
                changed ? "border-amber" : "border-rule"
              } ${hot ? "bg-marker font-bold" : inWin ? "bg-cobalt-wash" : "bg-white"}`}
            >
              {fmtV(x, 10)}
            </span>
          );
        })}
        {ptrs.length > 0 &&
          items.map((_, i) => (
            <span key={`p${i}`} className="text-center font-mono text-[0.72rem] leading-tight text-cobalt" aria-hidden>
              {ptrs
                .filter((p) => p.at === i)
                .map((p) => (
                  <span key={p.name} className="block">
                    ↑{p.name}
                  </span>
                ))}
            </span>
          ))}
      </div>
      {ptrs.length > 0 && <span className="sr-only">{ptrs.map((p) => `${p.name} at index ${p.at}`).join(", ")}</span>}
    </div>
  );
}

function GridView({ w, name, value, vars, changed }: { w: Walkthrough; name: string; value: V; vars: Record<string, V>; changed: boolean }) {
  const g = asGrid(value)!;
  const marks = gridMarks(w, name, vars, g.length, g[0].length);
  return (
    <div className={`inline-grid gap-px rounded-[4px] border p-px ${changed ? "border-amber bg-amber" : "border-rule bg-rule"}`} style={{ gridTemplateColumns: `repeat(${g[0].length}, 1.75rem)` }}>
      {g.flatMap((row, r) =>
        row.map((x, c) => {
          const m = marks.find((q) => q.r === r && q.c === c);
          const wall = x === "#" || x === 0;
          return (
            <span
              key={`${r}-${c}`}
              title={m ? m.names : undefined}
              className={`flex h-7 items-center justify-center font-mono text-[0.75rem] ${
                m?.main ? "bg-cobalt text-white" : m ? "bg-cobalt-wash outline outline-2 -outline-offset-2 outline-cobalt" : wall ? "bg-[#d5dce5] text-ink-2" : "bg-white"
              }`}
            >
              {fmtV(x, 4)}
            </span>
          );
        }),
      )}
    </div>
  );
}

function DictView({ value, changed }: { value: V; changed: boolean }) {
  const pairs = (value as { d: [V, V][] }).d;
  if (pairs.length === 0) return <code className={`font-mono text-[0.85rem] ${changed ? "bg-marker" : ""}`}>{"{}"}</code>;
  if (pairs.length > 10) return <code className="break-all font-mono text-[0.85rem]">{fmtV(value, 160)}</code>;
  return (
    <div className={`inline-flex flex-wrap gap-1 ${changed ? "rounded bg-marker/60 p-0.5" : ""}`}>
      {pairs.map(([k, v], i) => (
        <span key={i} className="rounded-[4px] border border-rule bg-white px-1.5 py-0.5 font-mono text-[0.8rem]">
          {fmtV(k, 16)} <span className="text-ink-3">→</span> {fmtV(v, 16)}
        </span>
      ))}
    </div>
  );
}

export function VarValue({ w, name, value, vars, changed }: { w: Walkthrough; name: string; value: V; vars: Record<string, V>; changed: boolean }) {
  const k = kindOf(value);
  if (k === "list" && asGrid(value) && (w.grids[name]?.length || (Array.isArray(value) && value.length > 1 && typeof value[0] === "string"))) {
    return <GridView w={w} name={name} value={value} vars={vars} changed={changed} />;
  }
  if (k === "list" || k === "deque" || (k === "tuple" && (seq(value)?.length ?? 0) > 4)) return <ListView w={w} name={name} value={value} vars={vars} changed={changed} />;
  if (k === "dict") return <DictView value={value} changed={changed} />;
  return <code className={`break-all rounded px-1 font-mono text-[0.9rem] ${changed ? "bg-marker font-bold" : ""}`}>{fmtV(value, 80)}</code>;
}

/** The innermost frame's variables (a helper's frame shows which function it's in). */
export function StateView({ w, stack }: { w: Walkthrough; stack: Frame[] }) {
  const f = stack[stack.length - 1];
  if (!f) return null;
  return (
    <div className="space-y-2">
      {f.d > 0 && <p className="text-sm font-semibold text-ink-2">Inside {f.fn}()</p>}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2">
        {f.order.map((name) => (
          <div key={name} className="contents">
            <dt className={`pt-1 font-mono text-[0.85rem] ${f.changed.includes(name) ? "font-bold text-ink" : "text-ink-2"}`}>{name}</dt>
            <dd className="min-w-0 overflow-x-auto pb-0.5">
              <VarValue w={w} name={name} value={f.vars[name]} vars={f.vars} changed={f.changed.includes(name)} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
