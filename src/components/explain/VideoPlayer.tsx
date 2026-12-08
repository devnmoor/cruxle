"use client";
/**
 * Plays an explainer video: a canvas animation with captions and an optional
 * voice (the browser's speech synthesis), at most two minutes. It can be saved
 * as a video file, recorded from the same canvas.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Explanation } from "@/lib/engine/explain";
import { buildVideo, sceneAt } from "@/lib/engine/video";
import { updateLearner, useLearner } from "@/lib/store";
import { replay, type Walkthrough } from "@/lib/walkthrough";
import { clock } from "@/components/ui";
import { drawFrame, TALL, WIDE, type Layout } from "./draw";

const SPEEDS = [1, 1.25, 1.5];

function recorderType(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return null;
  for (const t of ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return null;
}

export function VideoPlayer({ ex, w, fileName }: { ex: Explanation; w: Walkthrough | null; fileName: string }) {
  const learner = useLearner();
  const video = useMemo(() => buildVideo(ex, w), [ex, w]);
  const states = useMemo(() => (w ? replay(w) : []), [w]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>(WIDE);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [captions, setCaptions] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [recording, setRecording] = useState<null | { progress: number }>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const voice = learner.settings.voice ?? true;
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
  const recType = useMemo(() => recorderType(), []);

  const tRef = useRef(0);
  const scene = useRef(-1);
  const hold = useRef(0);
  const live = useRef({ playing, voice, speed, captions, recording: false });
  live.current = { playing, voice, speed, captions, recording: !!recording };

  const title = `${ex.problem.title} · ${ex.label}`;

  const paint = useCallback(
    (time: number, L: Layout = layout) => {
      const c = canvas.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const dpr = live.current.recording ? 1 : Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== L.W * dpr || c.height !== L.H * dpr) {
        c.width = L.W * dpr;
        c.height = L.H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(ctx, L, { video, t: time, w, states, title, captions: live.current.captions });
    },
    [layout, video, w, states, title],
  );

  // Fonts load lazily; draw again once they're in so the canvas uses them.
  useEffect(() => {
    document.fonts?.ready.then(() => setFontsReady(true));
  }, []);

  // Landscape on wide screens, a taller frame on phones.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLayout(el.clientWidth < 600 ? TALL : WIDE));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    paint(tRef.current);
  }, [paint, fontsReady, captions]);

  const speak = useCallback(
    (i: number) => {
      if (!canSpeak) return;
      window.speechSynthesis.cancel();
      const v = video.scenes[i]?.voice;
      if (!v || !live.current.voice || live.current.recording) return;
      const u = new SpeechSynthesisUtterance(v);
      u.rate = Math.min(2, 1.04 * video.rate * live.current.speed);
      u.lang = "en-US";
      window.speechSynthesis.speak(u);
    },
    [canSpeak, video],
  );

  // The clock.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * live.current.speed;
      last = now;
      let next = tRef.current + dt;
      const i = sceneAt(video, tRef.current);
      const s = video.scenes[i];
      // Let the voice finish a line before moving on (briefly).
      const end = s.start + s.dur;
      if (next >= end && canSpeak && live.current.voice && !live.current.recording && window.speechSynthesis.speaking && hold.current < 1.8) {
        hold.current += dt;
        next = end - 0.001;
      } else if (next >= end) {
        hold.current = 0;
      }
      if (next >= video.total) {
        tRef.current = video.total;
        setT(video.total);
        paint(video.total);
        setPlaying(false);
        return;
      }
      tRef.current = next;
      const j = sceneAt(video, next);
      if (j !== scene.current) {
        scene.current = j;
        speak(j);
      }
      paint(next);
      setT(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, video, paint, speak, canSpeak]);

  useEffect(() => () => {
    if (canSpeak) window.speechSynthesis.cancel();
  }, [canSpeak]);

  function play() {
    if (tRef.current >= video.total - 0.05) seek(0);
    scene.current = sceneAt(video, tRef.current);
    speak(scene.current);
    setPlaying(true);
  }

  function pause() {
    setPlaying(false);
    if (canSpeak) window.speechSynthesis.cancel();
  }

  function seek(x: number) {
    const v = Math.max(0, Math.min(video.total, x));
    tRef.current = v;
    hold.current = 0;
    setT(v);
    paint(v);
    const j = sceneAt(video, v);
    if (j !== scene.current) {
      scene.current = j;
      if (playing) speak(j);
    }
  }

  async function download() {
    const c = canvas.current;
    if (!c || !recType) return;
    pause();
    setRecording({ progress: 0 });
    live.current.recording = true;
    const L = layout;
    paint(0, L);
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: recType, videoBitsPerSecond: 4_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((res) => (rec.onstop = () => res()));
    rec.start(1000);
    const start = performance.now();
    await new Promise<void>((res) => {
      const step = () => {
        const tt = (performance.now() - start) / 1000;
        paint(Math.min(tt, video.total), L);
        setRecording({ progress: Math.min(1, tt / video.total) });
        if (tt >= video.total + 0.4) res();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    rec.stop();
    await done;
    stream.getTracks().forEach((tr) => tr.stop());
    const blob = new Blob(chunks, { type: recType.split(";")[0] });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${fileName}.${recType.includes("mp4") ? "mp4" : "webm"}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    live.current.recording = false;
    setRecording(null);
    seek(0);
  }

  const i = sceneAt(video, t);
  const ended = t >= video.total - 0.05;

  return (
    <div className="space-y-3">
      <div
        ref={wrap}
        className="group relative overflow-hidden rounded-lg border border-rule bg-paper focus-within:outline-none"
        tabIndex={0}
        onKeyDown={(e) => {
          if (recording) return;
          if (e.key === " " || e.key === "k") {
            e.preventDefault();
            if (playing) pause();
            else play();
          }
          if (e.key === "ArrowRight") seek(tRef.current + 5);
          if (e.key === "ArrowLeft") seek(tRef.current - 5);
          if (e.key === "c") setCaptions((x) => !x);
        }}
        aria-label={`Explainer video: ${title}. Space plays and pauses, arrow keys skip 5 seconds, C turns captions on and off.`}
      >
        <canvas
          ref={canvas}
          className="block h-auto w-full cursor-pointer"
          style={{ aspectRatio: `${layout.W} / ${layout.H}` }}
          onClick={() => (recording ? null : playing ? pause() : play())}
          role="img"
          aria-label={video.scenes[i]?.caption ?? title}
        />
        {!playing && !recording && (
          <button
            type="button"
            onClick={play}
            className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-cobalt text-white shadow-[0_8px_24px_rgba(44,75,255,0.35)] hover:bg-cobalt-deep"
            aria-label={ended ? "Watch again" : t > 0 ? "Resume" : "Play"}
          >
            <svg viewBox="0 0 24 24" className="ml-1 h-9 w-9" aria-hidden>
              {ended ? <path fill="currentColor" d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" /> : <path fill="currentColor" d="M8 5v14l11-7z" />}
            </svg>
          </button>
        )}
        {recording && (
          <div className="absolute inset-x-0 top-0 bg-ink/90 px-4 py-2 text-sm font-semibold text-white" role="status">
            Saving the video: {Math.round(recording.progress * 100)}%. Keep this tab open.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary px-4 py-2" onClick={() => (playing ? pause() : play())} disabled={!!recording}>
          {playing ? "Pause" : ended ? "Watch again" : t > 0 ? "Resume" : "Play"}
        </button>
        <span className="font-mono text-sm text-ink-2">
          {clock(t * 1000)} / {clock(video.total * 1000)}
        </span>
        <input
          type="range"
          min={0}
          max={video.total}
          step={0.1}
          value={t}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!!recording}
          className="min-w-[8rem] flex-1 accent-[var(--color-cobalt)]"
          aria-label="Seek"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={`rounded-full border-[1.5px] px-3 py-1 font-semibold ${captions ? "border-cobalt bg-cobalt-wash" : "border-rule bg-white"}`} onClick={() => setCaptions((x) => !x)} aria-pressed={captions}>
          Captions
        </button>
        {canSpeak && (
          <button
            type="button"
            className={`rounded-full border-[1.5px] px-3 py-1 font-semibold ${voice ? "border-cobalt bg-cobalt-wash" : "border-rule bg-white"}`}
            onClick={() => {
              const next = !voice;
              updateLearner((s) => ({ ...s, settings: { ...s.settings, voice: next } }));
              if (!next) window.speechSynthesis.cancel();
              else if (playing) speak(sceneAt(video, tRef.current));
            }}
            aria-pressed={voice}
          >
            Voice
          </button>
        )}
        <label className="flex items-center gap-1.5 rounded-full border-[1.5px] border-rule bg-white px-3 py-1 font-semibold">
          Speed
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="bg-transparent font-mono">
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="rounded-full border-[1.5px] border-rule bg-white px-3 py-1 font-semibold"
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : wrap.current?.requestFullscreen?.())}
        >
          Full screen
        </button>
        {recType && (
          <button type="button" className="rounded-full border-[1.5px] border-rule bg-white px-3 py-1 font-semibold" onClick={download} disabled={!!recording}>
            {recording ? "Saving..." : "Download video"}
          </button>
        )}
      </div>
      <p className="text-sm text-ink-2">
        {Math.round(video.total)} seconds. In the code run, each round is narrated and every line it executes is highlighted with its numbers.
        {recType ? " Downloads include captions; the voice plays only in the app." : ""}
      </p>
    </div>
  );
}
