import type { Finding } from "@/lib/engine/report";

export function FindingCard({ f, n }: { f: Finding; n: number }) {
  return (
    <li className="sheet-plain px-5 py-4">
      <h3 className="text-xl font-extrabold leading-snug">
        {n}. {f.title}
      </h3>
      <p className="mt-1 text-ink-2">{f.evidence}</p>
      <p className="mt-3 border-l-[3px] border-cobalt pl-3">
        <span className="font-bold">Fix:</span> {f.fix}
      </p>
    </li>
  );
}
