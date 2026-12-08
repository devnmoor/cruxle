/** The notebook as a Markdown file: every saved explanation in full, with the learner's own notes. */
import { patternById } from "@/lib/bank";
import type { Explanation } from "@/lib/engine/explain";
import type { NotebookEntry } from "@/lib/engine/state";
import { fmtV, type Walkthrough } from "@/lib/walkthrough";

function traceMd(w: Walkthrough): string[] {
  const lines = w.code.split("\n");
  const out: string[] = [`Example: \`${w.example}\`, returns \`${w.resultText}\`.`, "", "```python", w.code, "```", ""];
  let n = 0;
  for (const it of w.items) {
    if (it.t === "enter" && it.d > 0) out.push(`   *Inside ${it.fn}():*`);
    if (it.t === "exit" && it.d > 0) out.push(`   *${it.fn}() returns ${fmtV(it.value, 40)}.*`);
    if (it.t === "step") {
      n += 1;
      const code = lines[it.line - 1]?.trim();
      out.push(`${n}. Line ${it.line}, \`${code}\`: ${it.note ? `${it.note} ` : ""}${it.say}`);
      for (const row of it.items ?? []) {
        if (row.more) out.push(`   - … ${row.more} more`);
        else out.push(`   - ${row.bind}: ${row.skip ? `skipped (${row.skip} is false)` : (row.stages ?? []).join(" → ")}`);
      }
    }
    if (it.t === "rows") {
      n += 1;
      out.push(`${n}. ${it.say}`, "", `   | round | ${it.cols.join(" | ")} |`, `   |---|${it.cols.map(() => "---").join("|")}|`);
      it.rows.forEach((r, i) => out.push(`   | ${i + 1} | ${r.map((v) => fmtV(v, 30).replace(/\|/g, "\\|")).join(" | ")} |`));
      out.push("");
    }
    if (it.t === "call") {
      n += 1;
      out.push(`${n}. ${it.say}`);
    }
  }
  return out;
}

export function explanationMarkdown(ex: Explanation, w: Walkthrough | null, entry?: NotebookEntry): string[] {
  const out: string[] = [];
  out.push(`## ${ex.problem.title}: ${ex.label.toLowerCase()}`, "");
  out.push(`*${patternById[ex.problem.pattern].name}${entry ? `, saved ${new Date(entry.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : ""}*`, "");
  if (entry?.note.trim()) out.push(`**My notes:** ${entry.note.trim()}`, "");
  if (ex.ref.kind !== "code") out.push(`**The question.** ${ex.question}`, "");
  if (ex.picked !== undefined && ex.choices) out.push(`**You answered:** ${ex.choices[ex.picked].text}${ex.whyWrong ? `. ${ex.whyWrong}` : ""}`, "");
  if (ex.ref.kind === "code" && ex.whyWrong) out.push(`**Where it broke:** ${ex.whyWrong}`, "");
  out.push(`**The answer:** ${ex.answers.join("; or ")}. ${ex.whyRight}`, "");
  if (ex.reasoning.length) {
    out.push("### Reason it out", "");
    ex.reasoning.forEach((r, i) => {
      if (r.kind === "budget" && r.math) {
        out.push(`${i + 1}. **${r.label}.** ${r.question}`);
        for (const m of r.math) out.push(`   - ${m.label}: ${m.work}, ${m.time}${m.fits ? " (fits)" : " (too slow)"}${m.answer ? " **← the answer**" : ""}`);
        out.push(`   ${r.why}`);
      } else if (r.kind === "tool" && r.compare) {
        out.push(`${i + 1}. **${r.label}.** ${r.answer}`);
        for (const c of r.compare) out.push(`   - ${c.verdict ? `[${c.verdict}] ` : ""}${c.text}${c.cost ? ` (${c.cost})` : ""}: ${c.fb}`);
      } else {
        out.push(`${i + 1}. **${r.label}.** ${r.answer}. ${r.why.replace(/^Right[.:]\s*/, "")}`);
      }
    });
    out.push("");
  }
  if (w) out.push("### The solution, run step by step", "", ...traceMd(w), "");
  out.push("### The takeaway", "", ex.crux, "");
  if (ex.advice) out.push(`*${ex.advice.title}:* ${ex.advice.text}`, "");
  return out;
}

export function notebookMarkdown(items: { ex: Explanation; w: Walkthrough | null; entry: NotebookEntry }[]): string {
  const out = ["# My Cruxle notebook", "", `${items.length} saved explanation${items.length === 1 ? "" : "s"}, exported ${new Date().toLocaleDateString()}.`, ""];
  for (const it of items) out.push(...explanationMarkdown(it.ex, it.w, it.entry), "---", "");
  return out.join("\n");
}
