import { ImageResponse } from "next/og";
import { parseResultCode } from "@/lib/engine/daily";

const INK = "#18233a";
const PAPER = "#f3f5f7";
const GRID = "#dce3ea";
const MARKER = "#ffe45c";
const TILE = { G: "#1f9d6b", Y: "#f2c230", B: "#18233a" } as const;

/** 1200x630 share image: a player's Daily Crux grid, or a generic card. */
export async function GET(req: Request) {
  const parsed = parseResultCode(new URL(req.url).searchParams.get("r"));
  const score = parsed ? parsed.tiles.filter((t) => t === "G").length : null;
  const time = parsed ? `${Math.floor(parsed.seconds / 60)}:${String(parsed.seconds % 60).padStart(2, "0")}` : null;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: PAPER,
          backgroundImage: `linear-gradient(${GRID} 2px, transparent 2px), linear-gradient(90deg, ${GRID} 2px, transparent 2px)`,
          backgroundSize: "48px 48px",
          color: INK,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 44, fontWeight: 800 }}>
          <span style={{ background: MARKER, padding: "0 1px 0 6px" }}>crux</span>
          <span>le</span>
        </div>
        {parsed ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 800, letterSpacing: -2 }}>
              {`Daily Crux #${parsed.number}: ${score}/${parsed.tiles.length}`}
            </div>
            <div style={{ display: "flex", gap: 18 }}>
              {parsed.tiles.map((t, i) => (
                <div key={i} style={{ width: 112, height: 112, borderRadius: 14, background: TILE[t] }} />
              ))}
            </div>
            <div style={{ display: "flex", fontSize: 34, color: "#4a5670" }}>{`Brute force, budget, bottleneck, tool in ${time}. Can you?`}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 80, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, maxWidth: 980 }}>
              Stop memorizing solutions. Learn to find them.
            </div>
            <div style={{ fontSize: 36, color: "#4a5670" }}>One interview problem a day, reasoned out in four steps. Two minutes.</div>
          </div>
        )}
        <div style={{ display: "flex", fontSize: 30, color: "#4a5670" }}>Play today's Daily Crux: free, no account</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, immutable" } },
  );
}
