/**
 * Draws one frame of an explainer video on a canvas. The same renderer is used
 * to play the video in the page and to record it as a file, so what you
 * download is exactly what you watched.
 */
import type { TimedScene, Video } from "@/lib/engine/video";
import { asGrid, fmtV, gridMarks, kindOf, pointersFor, seq, windowFor, type Frame, type V, type Walkthrough, type WItem } from "@/lib/walkthrough";

const C = {
  paper: "#f3f5f7",
  grid: "#e3e8ee",
  ink: "#18233a",
  ink2: "#4a5670",
  ink3: "#7b869c",
  rule: "#c9d2dc",
  cobalt: "#2c4bff",
  cobaltWash: "#e7ebff",
  marker: "#ffe45c",
  right: "#157a55",
  rightWash: "#e2f4ec",
  wrong: "#c8372d",
  wrongWash: "#fbe8e6",
  amber: "#9a6b00",
  amberWash: "#fff4d1",
  code: "#eef1f6",
  white: "#ffffff",
};
const SANS = '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif';
const MONO = '"Atkinson Hyperlegible Mono Variable", ui-monospace, Menlo, monospace';

export interface Layout {
  W: number;
  H: number;
  wide: boolean;
  pad: number;
  base: number;
}

export const WIDE: Layout = { W: 1280, H: 720, wide: true, pad: 48, base: 26 };
export const TALL: Layout = { W: 720, H: 960, wide: false, pad: 36, base: 26 };

export interface DrawInput {
  video: Video;
  t: number;
  w: Walkthrough | null;
  states: Frame[][];
  title: string;
  captions: boolean;
}

// ------------------------------------------------------------------ text helpers

function font(ctx: CanvasRenderingContext2D, size: number, weight = 400, mono = false) {
  ctx.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/(\s+)/).filter((x) => x.length);
    let line = "";
    for (const w of words) {
      const next = line + w;
      if (ctx.measureText(next.trimEnd()).width <= max || !line.trim()) {
        line = next;
        // A single word wider than the line: break it.
        while (ctx.measureText(line.trimEnd()).width > max && line.length > 1) {
          let cut = line.length - 1;
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > max) cut--;
          out.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      } else {
        out.push(line.trimEnd());
        line = w.trimStart();
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** Draws wrapped text; returns the y below it. Lines past maxLines end in an ellipsis. */
function para(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, opts: { weight?: number; color?: string; mono?: boolean; lh?: number; maxLines?: number } = {}): number {
  font(ctx, size, opts.weight ?? 400, opts.mono);
  ctx.fillStyle = opts.color ?? C.ink;
  ctx.textBaseline = "top";
  let lines = wrap(ctx, text, max);
  if (opts.maxLines && lines.length > opts.maxLines) {
    lines = lines.slice(0, opts.maxLines);
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  const lh = size * (opts.lh ?? 1.32);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

function fitSize(ctx: CanvasRenderingContext2D, text: string, max: number, maxH: number, size: number, opts: { weight?: number; mono?: boolean; lh?: number } = {}): number {
  let s = size;
  while (s > 12) {
    font(ctx, s, opts.weight ?? 400, opts.mono);
    const h = wrap(ctx, text, max).length * s * (opts.lh ?? 1.32);
    if (h <= maxH) return s;
    s -= 1;
  }
  return s;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function chip(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, bg: string, fg: string): number {
  font(ctx, size, 700);
  const w = ctx.measureText(text).width + size;
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, size * 1.6, size * 0.8);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + size / 2, y + size * 0.82);
  ctx.textBaseline = "top";
  return w;
}

// ------------------------------------------------------------------ frame

export function drawFrame(ctx: CanvasRenderingContext2D, L: Layout, input: DrawInput) {
  const { video, t } = input;
  const i = sceneIndex(video, t);
  const s = video.scenes[i];
  const local = Math.max(0, t - s.start);
  const p = Math.min(1, local / s.dur);

  ctx.save();
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, L.W, L.H);
  // graph paper
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= L.W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, L.H);
    ctx.stroke();
  }
  for (let y = 0; y <= L.H; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(L.W, y + 0.5);
    ctx.stroke();
  }

  // header: wordmark and problem title
  const hb = L.base * 0.75;
  font(ctx, hb * 1.1, 800);
  ctx.textBaseline = "top";
  const crux = ctx.measureText("crux").width;
  ctx.fillStyle = C.marker;
  ctx.fillRect(L.pad - 3, L.pad * 0.55 + hb * 0.5, crux + 6, hb * 0.55);
  ctx.fillStyle = C.ink;
  ctx.fillText("cruxle", L.pad, L.pad * 0.55);
  font(ctx, hb, 600);
  ctx.fillStyle = C.ink2;
  ctx.textAlign = "right";
  ctx.fillText(input.title, L.W - L.pad, L.pad * 0.55 + 2, L.W * 0.6);
  ctx.textAlign = "left";

  const top = L.pad * 0.55 + hb * 2.4;
  const capH = input.captions ? captionHeight(ctx, L, s) : 0;
  const bottom = L.H - L.pad * 0.6 - capH - 8;
  const box = { x: L.pad, y: top, w: L.W - 2 * L.pad, h: bottom - top };

  ctx.globalAlpha = s.scene.kind === "trace" ? 1 : Math.min(1, local / 0.35);
  drawScene(ctx, L, s, box, p, input);
  ctx.globalAlpha = 1;

  if (input.captions && s.caption) drawCaption(ctx, L, s);

  // progress
  ctx.fillStyle = C.rule;
  ctx.fillRect(0, L.H - 6, L.W, 6);
  ctx.fillStyle = C.cobalt;
  ctx.fillRect(0, L.H - 6, (L.W * Math.min(t, video.total)) / video.total, 6);
  ctx.restore();
}

export function sceneIndex(v: Video, t: number): number {
  let lo = 0;
  let hi = v.scenes.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (v.scenes[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function captionHeight(ctx: CanvasRenderingContext2D, L: Layout, s: TimedScene): number {
  if (!s.caption) return 0;
  const size = L.base * 0.82;
  font(ctx, size, 500);
  const lines = Math.min(3, wrap(ctx, s.caption, L.W - 2 * L.pad - 40).length);
  return lines * size * 1.3 + 24;
}

function drawCaption(ctx: CanvasRenderingContext2D, L: Layout, s: TimedScene) {
  const size = L.base * 0.82;
  const h = captionHeight(ctx, L, s);
  const y = L.H - L.pad * 0.6 - h;
  ctx.fillStyle = "rgba(24,35,58,0.92)";
  rr(ctx, L.pad, y, L.W - 2 * L.pad, h, 10);
  ctx.fill();
  para(ctx, s.caption, L.pad + 20, y + 12, L.W - 2 * L.pad - 40, size, { color: C.white, weight: 500, lh: 1.3, maxLines: 3 });
}

type Box = { x: number; y: number; w: number; h: number };

function heading(ctx: CanvasRenderingContext2D, L: Layout, text: string, x: number, y: number, color = C.cobalt): number {
  font(ctx, L.base * 0.78, 800);
  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  ctx.fillText(text.toUpperCase(), x, y);
  return y + L.base * 1.4;
}

function drawScene(ctx: CanvasRenderingContext2D, L: Layout, s: TimedScene, b: Box, p: number, input: DrawInput) {
  const sc = s.scene;
  switch (sc.kind) {
    case "title": {
      const size = fitSize(ctx, sc.title, b.w * 0.9, b.h * 0.45, L.base * 2.6, { weight: 800, lh: 1.08 });
      font(ctx, size, 800);
      const lines = wrap(ctx, sc.title, b.w * 0.9);
      const blockH = lines.length * size * 1.08 + L.base * 2.4;
      let y = b.y + (b.h - blockH) / 2;
      y = para(ctx, sc.title, b.x, y, b.w * 0.9, size, { weight: 800, lh: 1.08 });
      ctx.fillStyle = C.marker;
      ctx.fillRect(b.x, y + 10, Math.min(b.w * 0.4, 260) * Math.min(1, p * 3), 10);
      para(ctx, `${sc.sub}, step by step`, b.x, y + 34, b.w, L.base * 1.1, { color: C.ink2, weight: 600 });
      return;
    }
    case "text": {
      let y = heading(ctx, L, sc.heading, b.x, b.y, sc.tone === "wrong" ? C.wrong : sc.tone === "right" ? C.right : C.cobalt);
      if (sc.tag) {
        chip(ctx, sc.tag, b.x, y - 6, L.base * 0.6, C.cobaltWash, C.cobalt);
        y += L.base * 1.3;
      }
      const bar = sc.tone === "wrong" ? C.wrong : sc.tone === "right" ? C.right : C.rule;
      const x = b.x + 22;
      const max = b.w - 22;
      const avail = b.y + b.h - y;
      const [first, ...rest] = sc.body.filter(Boolean);
      const s1 = fitSize(ctx, first ?? "", max, avail * (rest.length ? 0.45 : 0.95), L.base * 1.35, { weight: 700 });
      const y0 = y;
      y = para(ctx, first ?? "", x, y, max, s1, { weight: 700 });
      for (const r of rest) {
        if (y > b.y + b.h - L.base) break;
        const s2 = fitSize(ctx, r, max, (b.y + b.h - y - 12) / Math.max(1, rest.length), L.base * 0.95);
        y = para(ctx, r, x, y + 14, max, s2, { color: C.ink2 });
      }
      ctx.fillStyle = bar;
      ctx.fillRect(b.x, y0, 6, y - y0);
      return;
    }
    case "math": {
      let y = heading(ctx, L, sc.heading, b.x, b.y);
      if (sc.note) y = para(ctx, sc.note, b.x, y, b.w, L.base * 0.85, { color: C.ink2 }) + 12;
      const rowH = (b.y + b.h - y) / Math.max(1, sc.rows.length);
      const size = Math.min(L.base * 0.9, rowH * (L.wide ? 0.38 : 0.26));
      sc.rows.forEach((m, k) => {
        const ry = y + k * rowH;
        const shown = p > k / (sc.rows.length + 1);
        if (!shown) return;
        ctx.fillStyle = m.answer ? C.rightWash : C.white;
        rr(ctx, b.x, ry + 4, b.w, rowH - 8, 8);
        ctx.fill();
        ctx.strokeStyle = m.answer ? C.right : C.rule;
        ctx.lineWidth = m.answer ? 2.5 : 1;
        ctx.stroke();
        const cy = ry + 4 + (rowH - 8) / 2;
        font(ctx, size * 1.1, 800, true);
        ctx.fillStyle = C.ink;
        ctx.textBaseline = "middle";
        const labelW = L.wide ? b.w * 0.17 : b.w * 0.3;
        if (L.wide) {
          ctx.fillText(m.label, b.x + 16, cy);
          font(ctx, size * 0.85, 400, true);
          ctx.fillStyle = C.ink2;
          ctx.fillText(m.work, b.x + 16 + labelW, cy, b.w * 0.52);
          font(ctx, size * 0.9, 600);
          ctx.fillStyle = C.ink;
          ctx.fillText(m.time, b.x + 16 + labelW + b.w * 0.54, cy, b.w * 0.2);
        } else {
          ctx.fillText(m.label, b.x + 14, cy - size * 0.55);
          font(ctx, size * 0.72, 400, true);
          ctx.fillStyle = C.ink2;
          ctx.fillText(m.work, b.x + 14, cy + size * 0.55, b.w - 100);
          font(ctx, size * 0.8, 600);
          ctx.fillStyle = C.ink;
          ctx.fillText(m.time, b.x + 14 + labelW, cy - size * 0.55, b.w - labelW - 90);
        }
        font(ctx, size, 800);
        ctx.fillStyle = m.fits ? C.right : C.wrong;
        ctx.textAlign = "right";
        ctx.fillText(m.fits ? "✓ fits" : "✗ too slow", b.x + b.w - 16, cy);
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
      });
      return;
    }
    case "compare": {
      const y0 = heading(ctx, L, sc.heading, b.x, b.y);
      const n = sc.rows.length;
      const rowH = (b.y + b.h - y0) / Math.max(1, n);
      const size = Math.min(L.base * 0.85, rowH * 0.32);
      sc.rows.forEach((r, k) => {
        if (p < (k / (n + 1)) * 0.8) return;
        const ry = y0 + k * rowH;
        const v = VERDICT[r.verdict ?? "no"];
        ctx.fillStyle = k === 0 ? C.rightWash : C.white;
        rr(ctx, b.x, ry + 3, b.w, rowH - 6, 8);
        ctx.fill();
        ctx.strokeStyle = k === 0 ? C.right : C.rule;
        ctx.lineWidth = k === 0 ? 2.5 : 1;
        ctx.stroke();
        const cw = chip(ctx, v.text, b.x + 12, ry + (rowH - size * 1.6) / 2, size * 0.75, v.bg, v.fg);
        const tx = b.x + 24 + cw;
        const costW = r.cost && L.wide ? b.w * 0.28 : 0;
        para(ctx, r.text, tx, ry + rowH / 2 - size * 0.66 * (L.wide ? 1 : 1.4), b.w - (tx - b.x) - costW - 16, size, { weight: k === 0 ? 700 : 500, maxLines: L.wide ? 1 : 2 });
        if (r.cost && L.wide) {
          font(ctx, size * 0.78, 400, true);
          ctx.fillStyle = C.ink2;
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillText(r.cost, b.x + b.w - 14, ry + rowH / 2, costW);
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
        }
      });
      return;
    }
    case "example": {
      let y = heading(ctx, L, sc.heading, b.x, b.y);
      y = para(ctx, "The reference solution, line by line, on a small example:", b.x, y, b.w, L.base, { color: C.ink2 }) + 16;
      const size = fitSize(ctx, sc.example, b.w - 40, b.y + b.h - y - 40, L.base * 1.05, { mono: true });
      font(ctx, size, 500, true);
      const h = wrap(ctx, sc.example, b.w - 40).length * size * 1.32 + 32;
      ctx.fillStyle = C.code;
      rr(ctx, b.x, y, b.w, h, 10);
      ctx.fill();
      para(ctx, sc.example, b.x + 20, y + 16, b.w - 40, size, { mono: true, weight: 500 });
      return;
    }
    case "result": {
      const y = heading(ctx, L, sc.heading, b.x, b.y + b.h * 0.18);
      para(ctx, "It returns", b.x, y + 6, b.w, L.base * 1.1, { color: C.ink2 });
      const size = fitSize(ctx, sc.result, b.w, b.h * 0.4, L.base * 3, { mono: true, weight: 800 });
      para(ctx, sc.result, b.x, y + L.base * 2.4, b.w, size, { mono: true, weight: 800 });
      return;
    }
    case "trace":
      if (input.w) drawTrace(ctx, L, sc.items, b, p, input);
  }
}

const VERDICT: Record<string, { text: string; bg: string; fg: string }> = {
  best: { text: "Best fit", bg: C.right, fg: C.white },
  ok: { text: "Works", bg: C.rightWash, fg: C.right },
  slow: { text: "Too slow", bg: C.amberWash, fg: C.amber },
  no: { text: "Won't work", bg: C.wrongWash, fg: C.wrong },
};

// ------------------------------------------------------------------ the code run

function itemLine(it: WItem): number | undefined {
  return it.t === "step" || it.t === "rows" ? it.line : undefined;
}

function nowText(it: WItem): string {
  if (it.t === "step") return it.say;
  if (it.t === "rows") return it.say.replace(/:$/, ".");
  if (it.t === "call") return it.say;
  return "";
}

function drawTrace(ctx: CanvasRenderingContext2D, L: Layout, items: number[], b: Box, p: number, input: DrawInput) {
  const w = input.w!;
  const k = Math.min(items.length - 1, Math.floor(p * items.length));
  const idx = items[k];
  const it = w.items[idx];
  const sub = p * items.length - k; // progress within this step
  const stack = input.states[idx] ?? [];
  const frame = stack[stack.length - 1];

  const codeBox: Box = L.wide ? { x: b.x, y: b.y, w: b.w * 0.5 - 10, h: b.h * 0.72 } : { x: b.x, y: b.y, w: b.w, h: b.h * 0.36 };
  const nowBox: Box = L.wide ? { x: b.x, y: codeBox.y + codeBox.h + 12, w: codeBox.w, h: b.h - codeBox.h - 12 } : { x: b.x, y: codeBox.y + codeBox.h + 10, w: b.w, h: b.h * 0.17 };
  const stateBox: Box = L.wide ? { x: b.x + b.w * 0.5 + 10, y: b.y, w: b.w * 0.5 - 10, h: b.h } : { x: b.x, y: nowBox.y + nowBox.h + 10, w: b.w, h: b.y + b.h - (nowBox.y + nowBox.h + 10) };

  // code
  ctx.fillStyle = C.code;
  rr(ctx, codeBox.x, codeBox.y, codeBox.w, codeBox.h, 10);
  ctx.fill();
  const lines = w.code.split("\n");
  const cur = itemLine(it);
  const maxLines = Math.floor((codeBox.h - 20) / (L.base * 0.95));
  const size = Math.min(L.base * (lines.length <= 12 ? 0.82 : 0.72), (codeBox.h - 20) / Math.min(lines.length, maxLines) / 1.45);
  const lh = size * 1.45;
  const visible = Math.floor((codeBox.h - 20) / lh);
  let first = 0;
  if (lines.length > visible && cur) first = Math.max(0, Math.min(lines.length - visible, cur - Math.floor(visible / 2)));
  ctx.save();
  rr(ctx, codeBox.x, codeBox.y, codeBox.w, codeBox.h, 10);
  ctx.clip();
  for (let j = first; j < Math.min(lines.length, first + visible); j++) {
    const y = codeBox.y + 10 + (j - first) * lh;
    if (j + 1 === cur) {
      ctx.globalAlpha = Math.min(1, 0.35 + sub * 4);
      ctx.fillStyle = C.marker;
      ctx.fillRect(codeBox.x, y - 2, codeBox.w, lh);
      ctx.globalAlpha = 1;
    }
    font(ctx, size * 0.9, j + 1 === cur ? 700 : 400, true);
    ctx.fillStyle = C.ink3;
    ctx.textAlign = "right";
    ctx.fillText(String(j + 1), codeBox.x + 10 + size * 1.6, y + 1);
    ctx.textAlign = "left";
    font(ctx, size, j + 1 === cur ? 700 : 400, true);
    ctx.fillStyle = j + 1 === cur ? C.ink : C.ink2;
    ctx.fillText(lines[j], codeBox.x + 20 + size * 1.8, y);
  }
  ctx.restore();

  // what this step computed
  ctx.fillStyle = C.white;
  rr(ctx, nowBox.x, nowBox.y, nowBox.w, nowBox.h, 10);
  ctx.fill();
  ctx.fillStyle = C.cobalt;
  ctx.fillRect(nowBox.x, nowBox.y, 5, nowBox.h);
  const txt = nowText(it);
  const ns = fitSize(ctx, txt, nowBox.w - 32, nowBox.h - 20, L.base * 0.8, { mono: true, lh: 1.3 });
  para(ctx, txt, nowBox.x + 18, nowBox.y + 10, nowBox.w - 32, ns, { mono: true, lh: 1.3 });

  // variables
  ctx.fillStyle = C.white;
  rr(ctx, stateBox.x, stateBox.y, stateBox.w, stateBox.h, 10);
  ctx.fill();
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (frame) drawState(ctx, L, w, frame, { x: stateBox.x + 16, y: stateBox.y + 12, w: stateBox.w - 32, h: stateBox.h - 24 }, it.t === "rows" ? it : null);
}

function drawState(ctx: CanvasRenderingContext2D, L: Layout, w: Walkthrough, f: Frame, b: Box, rows: Extract<WItem, { t: "rows" }> | null) {
  let y = b.y;
  const label = f.d > 0 ? `Inside ${f.fn}()` : "Variables";
  font(ctx, L.base * 0.62, 800);
  ctx.fillStyle = C.ink3;
  ctx.textBaseline = "top";
  ctx.fillText(label.toUpperCase(), b.x, y);
  y += L.base * 1.05;
  if (rows) {
    y = drawRowsTable(ctx, L, rows, { ...b, y, h: b.y + b.h - y });
    return;
  }
  const nameW = Math.min(b.w * 0.26, 150);
  const size = L.base * 0.68;
  for (const name of f.order) {
    if (y > b.y + b.h - size * 1.4) {
      para(ctx, "…", b.x, y, b.w, size, { color: C.ink3 });
      break;
    }
    const v = f.vars[name];
    const changed = f.changed.includes(name);
    font(ctx, size, changed ? 800 : 500, true);
    ctx.fillStyle = changed ? C.ink : C.ink2;
    ctx.fillText(name, b.x, y + 6, nameW - 8);
    if (changed) {
      ctx.fillStyle = C.amber;
      ctx.beginPath();
      ctx.arc(b.x - 8, y + 6 + size / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    y = drawValue(ctx, L, w, name, v, f.vars, changed, { x: b.x + nameW, y, w: b.w - nameW, h: b.y + b.h - y }) + 8;
  }
}

function drawValue(ctx: CanvasRenderingContext2D, L: Layout, w: Walkthrough, name: string, v: V, vars: Record<string, V>, changed: boolean, b: Box): number {
  const size = L.base * 0.66;
  const k = kindOf(v);
  const grid = k === "list" ? asGrid(v) : null;
  if (grid && (w.grids[name]?.length || (Array.isArray(v) && typeof v[0] === "string"))) {
    const cell = Math.min(34, b.w / grid[0].length, (b.h - 8) / grid.length);
    const marks = gridMarks(w, name, vars, grid.length, grid[0].length);
    grid.forEach((row, r) =>
      row.forEach((x, c) => {
        const m = marks.find((q) => q.r === r && q.c === c);
        const wall = x === "#" || x === 0;
        ctx.fillStyle = m?.main ? C.cobalt : m ? C.cobaltWash : wall ? "#d5dce5" : C.white;
        ctx.fillRect(b.x + c * cell, b.y + r * cell, cell - 2, cell - 2);
        if (m && !m.main) {
          ctx.strokeStyle = C.cobalt;
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + c * cell + 1, b.y + r * cell + 1, cell - 4, cell - 4);
        }
        font(ctx, Math.min(size, cell * 0.5), 600, true);
        ctx.fillStyle = m?.main ? C.white : C.ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fmtV(x, 4), b.x + c * cell + (cell - 2) / 2, b.y + r * cell + (cell - 2) / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
      }),
    );
    return b.y + grid.length * cell;
  }
  const items = seq(v);
  if (items && items.length > 0 && items.length <= 16 && (k === "list" || k === "deque") && items.every((x) => seq(x) === null || kindOf(x) === "tuple")) {
    font(ctx, size, 600, true);
    const texts = items.map((x) => fmtV(x, 9));
    let cw = Math.max(size * 1.9, ...texts.map((s) => ctx.measureText(s).width + 14));
    if (cw * items.length > b.w) cw = b.w / items.length;
    const ch = size * 1.75;
    const ptrs = pointersFor(w, name, vars, items.length);
    const win = windowFor(w, name, vars, items.length);
    texts.forEach((s, i) => {
      const x = b.x + i * cw;
      const hot = ptrs.some((q) => q.at === i);
      ctx.fillStyle = hot ? C.marker : win && i >= win[0] && i <= win[1] ? C.cobaltWash : C.white;
      ctx.fillRect(x, b.y, cw, ch);
      ctx.strokeStyle = changed ? C.amber : C.rule;
      ctx.lineWidth = changed ? 2 : 1;
      ctx.strokeRect(x + 0.5, b.y + 0.5, cw - 1, ch - 1);
      font(ctx, Math.min(size, (cw - 6) / Math.max(1, s.length) / 0.62), hot ? 800 : 500, true);
      ctx.fillStyle = C.ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s, x + cw / 2, b.y + ch / 2);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let y = b.y + ch;
    if (ptrs.length) {
      const byAt = new Map<number, string[]>();
      for (const q of ptrs) byAt.set(q.at, [...(byAt.get(q.at) ?? []), q.name]);
      let rowsUsed = 1;
      font(ctx, size * 0.78, 700, true);
      ctx.fillStyle = C.cobalt;
      ctx.textAlign = "center";
      for (const [at, names] of byAt) {
        names.forEach((n, j) => ctx.fillText(`↑${n}`, b.x + at * cw + cw / 2, y + 3 + j * size * 0.9));
        rowsUsed = Math.max(rowsUsed, names.length);
      }
      ctx.textAlign = "left";
      y += rowsUsed * size * 0.9 + 6;
    }
    return y;
  }
  if (k === "dict") {
    const pairs = (v as { d: [V, V][] }).d;
    const text = pairs.length ? pairs.map(([a, x]) => `${fmtV(a, 14)} → ${fmtV(x, 14)}`).join("   ") : "{}";
    if (changed) {
      font(ctx, size, 500, true);
    }
    return para(ctx, text, b.x, b.y + 6, b.w, size, { mono: true, weight: changed ? 700 : 500, maxLines: 3, color: C.ink }) + 2;
  }
  const text = fmtV(v, 80);
  font(ctx, size, changed ? 800 : 500, true);
  if (changed) {
    const tw = Math.min(b.w, ctx.measureText(text).width);
    ctx.fillStyle = C.marker;
    ctx.fillRect(b.x - 4, b.y + 3, tw + 8, size * 1.35);
  }
  return para(ctx, text, b.x, b.y + 6, b.w, size, { mono: true, weight: changed ? 800 : 500, maxLines: 2 });
}

function drawRowsTable(ctx: CanvasRenderingContext2D, L: Layout, it: Extract<WItem, { t: "rows" }>, b: Box): number {
  const cols = ["round", ...it.cols];
  const size = Math.min(L.base * 0.66, (b.h - 10) / (it.rows.length + 1) / 1.5);
  const cw = b.w / cols.length;
  let y = b.y;
  font(ctx, size, 800, true);
  ctx.fillStyle = C.ink2;
  cols.forEach((c, j) => ctx.fillText(c, b.x + j * cw, y, cw - 8));
  y += size * 1.5;
  it.rows.forEach((r, i) => {
    ctx.fillStyle = C.rule;
    ctx.fillRect(b.x, y - 3, b.w, 1);
    font(ctx, size, 500, true);
    ctx.fillStyle = C.ink3;
    ctx.fillText(String(i + 1), b.x, y, cw - 8);
    ctx.fillStyle = C.ink;
    r.forEach((v, j) => ctx.fillText(fmtV(v, 18), b.x + (j + 1) * cw, y, cw - 8));
    y += size * 1.5;
  });
  return y;
}
