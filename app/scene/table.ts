// The sort table, seen from above. One canvas, one loop.
// Every date and verdict drawn here comes from lib/decode.ts and lib/verdict.ts with the chart file. Nothing is scripted.
import type Matter from "matter-js";
import { CHARTS } from "../../lib/charts.ts";
import { decodeStamp, daysInMonth, isLeap, iso, parseIso, sayDate, KIND_LABEL, type Decoded } from "../../lib/decode.ts";
import { decide } from "../../lib/decide.ts";
import { judge, type Call, type ChartRow, type Verdict } from "../../lib/verdict.ts";
import { drawStamp, stampCols, stampLines } from "./dots.ts";
import { Sounds } from "./sound.ts";

const C = { green: "#17663B", tin: "#D5D9D2", cream: "#F1E8D0", grey: "#5E6660", ink: "#10140F", pink: "#FF6FA5" };
const MONO = '"Martian Mono Variable", ui-monospace, monospace';
const TEXT = '"Atkinson Hyperlegible", system-ui, sans-serif';
export const CALL_WORDS: Record<Call, string> = { KEEP: "KEEP", CHECK: "CHECK", TOSS: "TOSS", ASK: "ASK THE LEAD" };

type Shape = "can" | "box" | "tub" | "jar";
// Typed example stamps, the same cases lib/*.test.ts checks. They are not photos and never count in the tally.
export const ROUND: { stamp: string; row: string; shape: Shape; noun: string }[] = [
  { stamp: "4193", row: "can-low-acid", shape: "can", noun: "can" },
  { stamp: "BEST BY 12/22/2026", row: "dry-staples", shape: "box", noun: "pasta box" },
  { stamp: "USE BY 11/30/2026", row: "yogurt", shape: "tub", noun: "yogurt tub" },
  { stamp: "BEST BY 12/22/2026", row: "baby", shape: "jar", noun: "baby food jar" },
  { stamp: "1234", row: "can-low-acid", shape: "can", noun: "can" },
];

type Where = "bin" | "keep" | "lead";
type Phase = "intro" | "idle" | "drag" | "fly" | "back" | "sink" | "work" | "done" | "leave" | "final";

interface Reading { iso: string; year: number; doy: number; yearFirst: boolean }
interface Item {
  def: (typeof ROUND)[number];
  row: ChartRow;
  decoded: Decoded;
  verdict: Verdict;
  readings: Reading[];
  lines: string[];
  cols: number;
  packCode: boolean;
  x: number; y: number; rot: number; scale: number;
  thrown: "bin" | "keep" | null;
}

export interface Snap {
  phase: Phase;
  index: number;
  total: number;
  headline: string;
  canThrow: boolean;
  working: boolean;
  showChart: boolean;
  showWhy: boolean;
  done: boolean;
  ask: boolean;
  last: boolean;
  miss: string;
  why: string;
  caveat: string;
  call: Call | null;
  rowLine: string;
  chartName: string;
  chartUrl: string;
  said: string;
  final: { binnedKept: number; keeps: number; tosses: number; others: number } | null;
}

interface Layout {
  W: number; H: number; portrait: boolean;
  cx: number; cy: number; R: number;
  bin: { x: number; y: number; r: number };
  box: { x: number; y: number; w: number; h: number };
  tapeY: number; tapeH: number;
  hand: { x: number; y: number; s: number };
  rs: number;
}

// The stamp starts printing as the lid settles and is whole well inside a second.
const PRINT_AT = 380, PRINT_MS = 12;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const outCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const outBack = (t: number) => { const c = 1.9, u = clamp(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const boxFlap = (h: number) => Math.min(h * 0.14, 34);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function dayOfYear(s: string): number {
  const { y, m, d } = parseIso(s);
  let n = d;
  for (let i = 1; i < m; i++) n += daysInMonth(y, i);
  return n;
}

function localToday(): string {
  const d = new Date();
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function buildRound(today: string): Item[] {
  const chart = CHARTS[0];
  return ROUND.map((def) => {
    const row = chart.rows.find((r) => r.id === def.row)!;
    const decoded = decodeStamp(def.stamp, today);
    const verdict = judge(decoded, row, today);
    const packCode = /^\d{4}$/.test(decoded.raw) && decoded.kind === "pack";
    const readings = decoded.candidates.map((c) => {
      const year = parseIso(c.iso).y;
      const doy = dayOfYear(c.iso);
      // Which end of the stamp held the year digit: checked against the decoder's own date, not assumed.
      const yearFirst = packCode && year % 10 === +decoded.raw[0] && doy === +decoded.raw.slice(1);
      return { iso: c.iso, year, doy, yearFirst };
    });
    const lines = stampLines(decoded.raw);
    return { def, row, decoded, verdict, readings, lines, cols: stampCols(lines), packCode, x: 0, y: 0, rot: 0, scale: 1, thrown: null };
  });
}

export class Table {
  private ctx: CanvasRenderingContext2D;
  private L!: Layout;
  private items: Item[] = [];
  private past: { it: Item; where: Where; slot: number }[] = [];
  private idx = 0;
  private phase: Phase = "intro";
  private t0 = 0;
  private now = 0;
  private raf = 0;
  private running = false;
  private touched = false;
  private rm: boolean;
  private sounds = new Sounds();
  private M: typeof Matter | null = null;
  private engine: Matter.Engine | null = null;
  private body: Matter.Body | null = null;
  private acc = 0;
  private last = 0;
  private flyTo: Where | null = null;
  private from = { x: 0, y: 0, rot: 0, scale: 1 };
  private grabOff = { x: 0, y: 0 };
  private trail: { t: number; x: number; y: number }[] = [];
  private pointer = -1;
  private sinkWhere: Where = "bin";
  private shake = { where: "bin" as Where, t: -1e9 };
  private printed = 0;
  private flags = { chart: false, why: false, tape: false, year: false };
  private tapTarget: { x: number; y: number } | null = null;
  private handP = 0;
  private today = localToday();
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private root: HTMLElement,
    private grab: HTMLElement,
    private onSnap: (s: Snap) => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.rm = mq.matches;
    const onMq = () => { this.rm = mq.matches; };
    mq.addEventListener("change", onMq);
    this.cleanup.push(() => mq.removeEventListener("change", onMq));

    this.items = buildRound(this.today);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(root);
    this.io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) this.start(); else this.stop();
    });
    this.io.observe(root);
    this.resize();

    const down = (e: PointerEvent) => this.pointerDown(e);
    const move = (e: PointerEvent) => this.pointerMove(e);
    const up = (e: PointerEvent) => this.pointerUp(e);
    grab.addEventListener("pointerdown", down);
    grab.addEventListener("pointermove", move);
    grab.addEventListener("pointerup", up);
    grab.addEventListener("pointercancel", up);
    this.cleanup.push(() => {
      grab.removeEventListener("pointerdown", down);
      grab.removeEventListener("pointermove", move);
      grab.removeEventListener("pointerup", up);
      grab.removeEventListener("pointercancel", up);
    });

    void document.fonts?.ready.then(() => this.draw());
    this.enter(this.rm ? "idle" : "intro");
    if (this.rm) this.printed = this.cur.cols;
    this.placeCentre();
  }

  destroy() {
    this.stop();
    this.ro.disconnect();
    this.io.disconnect();
    this.cleanup.forEach((f) => f());
  }

  setSound(on: boolean) {
    this.sounds.set(on);
    if (on) this.sounds.play("click");
  }

  /** Where the hand taps: the chart strip, measured from the page. */
  setTapTarget(p: { x: number; y: number } | null) { this.tapTarget = p; }

  private get cur(): Item { return this.items[Math.min(this.idx, this.items.length - 1)]; }

  private start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      this.frame(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private resize() {
    const r = this.root.getBoundingClientRect();
    const W = Math.max(280, r.width), H = Math.max(420, r.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const portrait = H > W;
    const st = this.root.style;
    let L: Layout;
    if (portrait) {
      // Top to bottom: name row, headline, one line, the can, two buttons, the hint, the tape strip.
      // Whatever height is left over is shared between the gaps, so no single band sits empty.
      const head = 50 + 2.32 * clamp(W * 0.081, 22, 46) + 54;
      const under = 52 + 16 + 70 + 74;
      // The reason and the chart line need this much at the bottom, more on a narrow phone where they wrap.
      // On a short phone the can shrinks to stay above them.
      const text = W < 340 ? 352 : W < 380 ? 306 : 290;
      const R = Math.max(46, Math.min(W * 0.275, (H - head - under - 60) / 2, (H - text - head - 6) / 2));
      const gap = clamp((H - head - under - 2 * R) / 3, 14, 76);
      const cy = Math.min(head + gap + R, H - text - R);
      // The barrel and the box stop 24px short of the can.
      const side = W / 2 - R - 24;
      // They shrink with the can, so they stay clear of the words above and below it.
      const rb = Math.min(W * 0.2, R * 0.85);
      const bh = Math.min(W * 0.46, R * 1.6);
      st.setProperty("--gap", `${gap}px`);
      L = {
        W, H, portrait, cx: W / 2, cy, R,
        bin: { x: side - rb, y: cy, r: rb },
        box: { x: W - side + boxFlap(bh) * 0.7, y: cy - bh / 2, w: W * 0.3, h: bh },
        tapeY: cy - R - 50, tapeH: 30,
        hand: { x: W / 2, y: Math.max(30, cy - R - 56 - 124 * (R / 150)), s: R / 150 },
        rs: 0.36,
      };
    } else {
      const R = Math.max(70, Math.min(H * 0.15, W * 0.11));
      // On a short laptop screen the can moves up, so the reason and the chart line stay clear of it.
      const cy = Math.min(H * 0.45, H - 284 - R);
      const rb = Math.min(H * 0.19, W * 0.14);
      st.setProperty("--gap", "26px");
      L = {
        W, H, portrait, cx: W / 2, cy, R,
        bin: { x: rb * 0.1, y: cy, r: rb },
        box: { x: W - rb * 1.15, y: cy - rb * 1.05, w: rb * 1.6, h: rb * 2.1 },
        tapeY: cy - R - 84, tapeH: 40,
        hand: { x: W / 2, y: Math.max(40, cy - R - 86 - 124 * (R / 120)), s: R / 120 },
        rs: 0.42,
      };
    }
    this.L = L;
    st.setProperty("--cx", `${L.cx}px`);
    st.setProperty("--cy", `${L.cy}px`);
    st.setProperty("--r", `${L.R}px`);
    st.setProperty("--bin-w", `${Math.max(64, L.bin.x + L.bin.r)}px`);
    st.setProperty("--bin-h", `${L.bin.r * 2}px`);
    st.setProperty("--box-w", `${Math.max(64, W - L.box.x)}px`);
    st.setProperty("--box-h", `${L.box.h + 2 * boxFlap(L.box.h)}px`);
    st.setProperty("--hand-y", `${L.hand.y}px`);
    if (this.phase === "idle" || this.phase === "done" || this.phase === "work" || this.phase === "intro") this.placeCentre();
    this.draw();
  }

  private placeCentre() {
    const it = this.cur;
    it.x = this.L.cx; it.y = this.L.cy; it.rot = 0; it.scale = 1;
  }

  private enter(p: Phase) {
    this.phase = p;
    this.t0 = performance.now();
    this.emit();
  }

  private plan(it: Item) {
    const p = it.packCode
      ? { year: 250, tape0: 450, tape1: 950, dot: 950, chart: 1150, verdict: 1500 }
      : { year: 150, tape0: 300, tape1: 800, dot: 800, chart: 1000, verdict: 1350 };
    const ask = it.verdict.call === "ASK";
    const miss = it.thrown === "bin" && it.verdict.call === "KEEP";
    const handAt = p.verdict + 350;
    return { ...p, ask, miss, handAt, end: p.verdict + 350 + (miss ? 900 : ask ? 400 : 0) };
  }

  private workT(): number {
    const it = this.cur;
    if (this.phase === "work") return this.rm ? this.plan(it).end : this.now - this.t0 - 300;
    if (this.phase === "done") return this.plan(it).end;
    return -1;
  }

  private emit() {
    const it = this.cur;
    const chart = CHARTS[0];
    const v = it.verdict;
    const T = this.workT();
    const pl = this.plan(it);
    const held = this.wasDone && (this.phase === "drag" || this.phase === "fly" || this.phase === "back");
    const showChart = held || this.phase === "done" || (this.phase === "work" && T >= pl.chart);
    const showWhy = held || this.phase === "done" || (this.phase === "work" && T >= pl.verdict);
    let miss = "";
    if (it.thrown === "bin" && v.call === "KEEP") miss = "You binned it. The chart keeps it.";
    else if (it.thrown === "keep" && v.call === "TOSS") miss = "You kept it. The chart says toss.";
    else if (it.thrown && v.call === "ASK") miss = "Not yours to call. This one goes to the lead.";
    const worked = it.readings.length ? it.readings.map((r) => sayDate(r.iso)).join(" or ") : "nothing";
    let final: Snap["final"] = null;
    if (this.phase === "final") {
      const calls = this.items.map((i) => i.verdict.call);
      final = {
        binnedKept: this.items.filter((i) => i.thrown === "bin" && i.verdict.call === "KEEP").length,
        keeps: calls.filter((c) => c === "KEEP").length,
        tosses: calls.filter((c) => c === "TOSS").length,
        others: calls.filter((c) => c === "ASK" || c === "CHECK").length,
      };
    }
    this.onSnap({
      phase: this.phase,
      index: this.idx,
      total: this.items.length,
      headline: `This ${it.def.noun} says ${it.decoded.raw}.`,
      canThrow: this.phase === "idle",
      working: held || this.phase === "work" || this.phase === "done",
      showChart, showWhy,
      done: this.phase === "done",
      ask: v.call === "ASK",
      last: this.idx === this.items.length - 1,
      miss,
      why: v.why,
      // An example can has no rust to look at, so the scene shows the answer and says what would change it.
      caveat: decide(it.decoded, it.row, chart, this.today, { look: "no", recall: { state: "not done" } }).caveat,
      call: v.call,
      rowLine: `${it.row.label}: ${it.row.text}`,
      chartName: chart.name,
      chartUrl: chart.url,
      said: `Read: ${it.decoded.raw}. Worked out: ${worked}. Chart: ${it.row.label}, ${it.row.text}. ${CALL_WORDS[v.call]}.`,
      final,
    });
  }

  // ---------- input ----------

  private async loadMatter() {
    if (this.M) return;
    const mod = await import("matter-js");
    const M = (mod as unknown as { default?: typeof Matter }).default ?? (mod as unknown as typeof Matter);
    this.M = M;
    this.engine = M.Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    // A can sliding on laminate: no gravity in this view, only drag from the table.
    this.body = M.Bodies.circle(this.L.cx, this.L.cy, this.L.R, { frictionAir: 0.055, restitution: 0.3 });
    M.Composite.add(this.engine.world, this.body);
  }

  private pointerDown(e: PointerEvent) {
    if (this.phase !== "idle" && !(this.phase === "done" && this.cur.verdict.call === "ASK")) return;
    void this.loadMatter().catch(() => {});
    this.touched = true;
    this.pointer = e.pointerId;
    this.grab.setPointerCapture(e.pointerId);
    const p = this.local(e);
    const it = this.cur;
    this.grabOff = { x: p.x - it.x, y: p.y - it.y };
    this.trail = [{ t: e.timeStamp, x: p.x, y: p.y }];
    this.wasDone = this.phase === "done";
    this.phase = "drag";
    this.emit();
    e.preventDefault();
  }
  private wasDone = false;

  private local(e: PointerEvent) {
    const r = this.root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private pointerMove(e: PointerEvent) {
    if (this.phase !== "drag" || e.pointerId !== this.pointer) return;
    const p = this.local(e);
    const it = this.cur;
    const nx = p.x - this.grabOff.x, ny = p.y - this.grabOff.y;
    // Holding it off centre turns it a little, the way a real can pivots under a thumb.
    it.rot += ((nx - it.x) * this.grabOff.y - (ny - it.y) * this.grabOff.x) / (this.L.R * this.L.R) * 0.25;
    it.x = nx; it.y = clamp(ny, this.L.R * 0.5, this.L.H - this.L.R * 0.5);
    this.trail.push({ t: e.timeStamp, x: p.x, y: p.y });
    while (this.trail.length > 2 && e.timeStamp - this.trail[0].t > 90) this.trail.shift();
  }

  private pointerUp(e: PointerEvent) {
    if (this.phase !== "drag" || e.pointerId !== this.pointer) return;
    const a = this.trail[0], b = this.trail[this.trail.length - 1];
    const dt = Math.max(8, b.t - a.t);
    const stale = e.timeStamp - b.t > 80;
    const vx = stale ? 0 : ((b.x - a.x) / dt) * 16.67, vy = stale ? 0 : ((b.y - a.y) / dt) * 16.67;
    const it = this.cur, L = this.L;
    const sx = it.x - L.cx + vx * 14, sy = it.y - L.cy + vy * 14;
    let to: Where | null = null;
    if (this.wasDone) to = sy < -L.R * 0.5 ? "lead" : null;
    else if (sx < -L.R * 0.5) to = "bin";
    else if (sx > L.R * 0.5) to = "keep";
    if (!to) return this.goBack();
    void this.throwTo(to, vx, vy);
  }

  private goBack() {
    const it = this.cur;
    this.from = { x: it.x, y: it.y, rot: it.rot, scale: it.scale };
    this.enter("back");
  }

  private target(where: Where) {
    const L = this.L;
    if (where === "bin") return { x: Math.max(L.bin.x, L.R * 0.2), y: L.bin.y };
    if (where === "keep") return { x: Math.min(L.box.x + L.box.w * 0.5, L.W - L.R * 0.2), y: L.cy };
    return { x: L.hand.x, y: L.hand.y };
  }

  private async throwTo(where: Where, vx = 0, vy = 0) {
    const it = this.cur;
    this.touched = true;
    if (this.rm) return this.land(where);
    this.phase = "fly";
    this.flyTo = where;
    this.emit();
    // On a slow connection the sliding code can arrive late or not at all. The throw still has to land.
    await Promise.race([this.loadMatter().catch(() => {}), new Promise((ok) => setTimeout(ok, 500))]);
    if (!this.M || !this.body) return this.land(where);
    const M = this.M, body = this.body;
    const t = this.target(where);
    const dx = t.x - it.x, dy = t.y - it.y, d = Math.hypot(dx, dy) || 1;
    // With this much table drag a can travels about 17 steps of its starting speed. Give it enough to arrive.
    const need = (d / 17.2) * 1.25;
    const sp = clamp(Math.hypot(vx, vy), need, 70);
    const hx = (dx / d) * 0.75 + (vx / (Math.hypot(vx, vy) || 1)) * 0.25;
    const hy = (dy / d) * 0.75 + (vy / (Math.hypot(vx, vy) || 1)) * 0.25;
    const hn = Math.hypot(hx, hy) || 1;
    M.Body.setPosition(body, { x: it.x, y: it.y });
    M.Body.setAngle(body, it.rot);
    M.Body.setVelocity(body, { x: (hx / hn) * sp, y: (hy / hn) * sp });
    M.Body.setAngularVelocity(body, clamp((this.grabOff.x * vy - this.grabOff.y * vx) / (this.L.R * 60), -0.12, 0.12) + (where === "bin" ? -0.03 : 0.03));
    this.acc = 0;
    this.sounds.play("slide");
  }

  private land(where: Where) {
    const it = this.cur;
    if (where === "lead") return this.next();
    it.thrown = where;
    this.sinkWhere = where;
    this.sounds.play(where === "bin" ? "clang" : "thud");
    this.shake = { where, t: performance.now() };
    if (this.rm) {
      this.placeCentre();
      this.flags = { chart: true, why: true, tape: true, year: true };
      this.enter("done");
      return;
    }
    this.from = { x: it.x, y: it.y, rot: it.rot, scale: it.scale };
    this.enter("sink");
  }

  /** Buttons and keys. */
  act(what: "bin" | "keep" | "lead" | "next" | "skip" | "again") {
    if (what === "again") return this.again();
    if ((what === "bin" || what === "keep") && this.phase === "idle") {
      this.grabOff = { x: 0, y: 0 };
      void this.throwTo(what);
    } else if (what === "skip" && this.phase === "work") {
      this.flags = { chart: true, why: true, tape: true, year: true };
      this.placeCentre();
      this.enter("done");
    } else if ((what === "next" || what === "lead") && this.phase === "done") {
      if (this.cur.verdict.call === "ASK" && !this.rm) { this.wasDone = true; void this.throwTo("lead"); }
      else this.next();
    } else if (what === "next" && this.phase === "work") this.act("skip");
  }

  private next() {
    const it = this.cur;
    this.from = { x: it.x, y: it.y, rot: it.rot, scale: it.scale };
    if (this.rm) return this.afterLeave();
    this.enter("leave");
  }

  private restOf(it: Item): Where { return it.verdict.call === "ASK" ? "lead" : it.thrown ?? "keep"; }

  private afterLeave() {
    const it = this.cur;
    const where = this.restOf(it);
    this.past.push({ it, where, slot: this.past.filter((p) => p.where === where).length });
    this.wasDone = false;
    this.flags = { chart: false, why: false, tape: false, year: false };
    if (this.idx >= this.items.length - 1) {
      this.idx = this.items.length;
      this.enter("final");
      return;
    }
    this.idx++;
    this.printed = this.rm ? this.cur.cols : 0;
    this.placeCentre();
    this.enter(this.rm ? "idle" : "intro");
  }

  private again() {
    this.items = buildRound(this.today);
    this.past = [];
    this.wasDone = false;
    this.touched = true;
    this.idx = 0;
    this.handP = 0;
    this.flags = { chart: false, why: false, tape: false, year: false };
    this.printed = this.rm ? this.cur.cols : 0;
    this.placeCentre();
    this.enter(this.rm ? "idle" : "intro");
  }

  private restPos(where: Where, slot: number) {
    const L = this.L;
    if (where === "lead") return { x: L.hand.x, y: L.hand.y + 4 * L.hand.s, rot: 0.1 };
    const offs = [[0, -0.42], [0.12, 0.42], [-0.1, 0], [0.2, -0.8], [0.05, 0.82]][slot % 5];
    if (where === "bin") {
      const bx = Math.max(L.bin.x + L.bin.r * 0.2, L.R * L.rs + 6);
      return { x: bx + offs[0] * L.bin.r, y: L.bin.y + offs[1] * L.bin.r, rot: -0.25 + slot * 0.4 };
    }
    const kx = Math.min(L.box.x + L.box.w * 0.45, L.W - L.R * L.rs - 6);
    return { x: kx - offs[0] * L.bin.r, y: L.cy + offs[1] * L.box.h * 0.42, rot: 0.2 - slot * 0.35 };
  }

  // ---------- loop ----------

  private frame(t: number) {
    const dt = Math.min(50, t - this.last);
    this.last = t;
    this.now = t;
    const it = this.cur, L = this.L, e = t - this.t0;

    if (this.phase === "intro") {
      const n = clamp(Math.floor((e - PRINT_AT) / PRINT_MS), 0, it.cols);
      if (n !== this.printed) {
        if (n % 3 === 0) this.sounds.play("tick");
        this.printed = n;
      }
      if (e > PRINT_AT + it.cols * PRINT_MS + 120) this.enter("idle");
    } else if (this.phase === "idle") {
      // A tired hand nearly bins it. Only until the first touch.
      if (!this.touched && this.idx === 0 && !this.rm) {
        const u = ((e % 4000) - 3000) / 1000;
        const k = u > 0 ? Math.sin(Math.PI * u) : 0;
        it.x = L.cx - 12 * k * k;
        it.rot = -0.05 * k * k;
      }
      if (e > 1200 && !this.M) void this.loadMatter().catch(() => {});
    } else if (this.phase === "fly" && this.M && this.body && this.engine) {
      this.acc += dt;
      while (this.acc >= 16.67) {
        this.M.Engine.update(this.engine, 16.67);
        this.acc -= 16.67;
      }
      it.x = this.body.position.x; it.y = this.body.position.y; it.rot = this.body.angle;
      const tg = this.target(this.flyTo!);
      const d = Math.hypot(tg.x - it.x, tg.y - it.y);
      const out = it.x < L.R * 0.3 || it.x > L.W - L.R * 0.3 || it.y < L.R * 0.2;
      if (d < L.R * 0.45 || out || this.body.speed < 0.35) this.land(this.flyTo!);
    } else if (this.phase === "back") {
      const k = outBack(e / 260);
      it.x = lerp(this.from.x, L.cx, k); it.y = lerp(this.from.y, L.cy, k); it.rot = lerp(this.from.rot, 0, clamp(e / 260));
      if (e >= 260) { this.placeCentre(); this.enter(this.wasDone ? "done" : "idle"); }
    } else if (this.phase === "sink") {
      // Drop in (200ms), sit a beat, then get pulled back to the centre (300ms).
      const slot = this.restPos(this.sinkWhere, this.past.filter((p) => p.where === this.sinkWhere).length);
      if (e < 200) {
        const k = outCubic(e / 200);
        it.x = lerp(this.from.x, slot.x, k); it.y = lerp(this.from.y, slot.y, k); it.scale = lerp(1, L.rs, k);
      } else if (e < 520) {
        it.x = slot.x; it.y = slot.y; it.scale = L.rs;
      } else {
        const k = outCubic((e - 520) / 300);
        it.x = lerp(slot.x, L.cx, k); it.y = lerp(slot.y, L.cy, k); it.scale = lerp(L.rs, 1, k);
        it.rot = lerp(this.from.rot, 0, k);
      }
      if (e >= 820) { this.placeCentre(); this.enter("work"); this.t0 -= 300; }
    } else if (this.phase === "work") {
      const T = this.workT(), pl = this.plan(it);
      if (!this.flags.year && T >= pl.year) { this.flags.year = true; this.sounds.play("click"); }
      if (!this.flags.tape && T >= pl.tape0) { this.flags.tape = true; this.sounds.play("tear"); }
      if (!this.flags.chart && T >= pl.chart) { this.flags.chart = true; this.emit(); }
      if (!this.flags.why && T >= pl.verdict) { this.flags.why = true; this.sounds.play("click"); this.emit(); }
      if (T >= pl.end) this.enter("done");
    } else if (this.phase === "leave") {
      const where = this.restOf(it);
      const slot = this.restPos(where, this.past.filter((p) => p.where === where).length);
      const k = outCubic(e / 420);
      it.x = lerp(this.from.x, slot.x, k); it.y = lerp(this.from.y, slot.y, k);
      it.scale = lerp(this.from.scale, L.rs, k); it.rot = lerp(this.from.rot, slot.rot, k);
      if (e >= 420) this.afterLeave();
    }

    // The lead's hand: in for a stamp the code cannot settle, and it stays if it is holding one.
    const holding = this.past.some((p) => p.where === "lead");
    const wantHand = holding || ((this.phase === "work" || this.phase === "done" || this.phase === "drag" || this.phase === "fly" || this.phase === "back" || this.phase === "leave")
      && it.verdict.call === "ASK" && (this.phase !== "work" || this.workT() >= this.plan(it).handAt));
    this.handP = this.rm ? (wantHand ? 1 : 0) : clamp(this.handP + (wantHand ? dt : -dt) / 380);
    this.draw();
  }

  // ---------- drawing ----------

  private draw() {
    const ctx = this.ctx, L = this.L;
    if (!L) return;
    ctx.fillStyle = C.green;
    ctx.fillRect(0, 0, L.W, L.H);
    this.drawBin();
    this.drawBox();
    for (const p of this.past) {
      if (p.where === "lead") continue;
      const r = this.restPos(p.where, p.slot);
      this.drawItem(p.it, r.x, r.y, L.R * L.rs, r.rot, { printed: p.it.cols, sticker: 1, rest: true });
    }
    if (this.idx < this.items.length) {
      const T = this.tapeT();
      this.drawTape(T.p, T.dots, T.alpha, false);
    }
    // Hand under the can when it waits palm up.
    if (this.handP > 0) this.drawHand(L.hand.x, lerp(-140 * L.hand.s, L.hand.y, outCubic(this.handP)), L.hand.s, "palm");
    for (const p of this.past) {
      if (p.where !== "lead") continue;
      const r = this.restPos("lead", 0);
      this.drawItem(p.it, r.x, r.y, L.R * L.rs, r.rot, { printed: p.it.cols, sticker: 1, rest: true });
    }
    if (this.idx < this.items.length) {
      if (this.phase === "intro" || this.phase === "idle") this.drawArrows();
      this.drawCurrent();
      const T = this.tapeT();
      if (T.dots > 0) this.drawTape(T.p, T.dots, T.alpha, true);
    }
    this.drawTapHand();
  }

  private tapeT(): { p: number; alpha: number; dots: number } {
    const it = this.cur, pl = this.plan(it);
    if (this.phase === "leave") { const k = 1 - clamp((this.now - this.t0) / 300); return { p: 1, alpha: k, dots: 1 }; }
    const T = this.workT();
    if (T < 0 && !(this.wasDone && (this.phase === "drag" || this.phase === "fly" || this.phase === "back"))) return { p: 0, alpha: 1, dots: 0 };
    if (T < 0) return { p: 1, alpha: 1, dots: 1 };
    return { p: outCubic((T - pl.tape0) / (pl.tape1 - pl.tape0)), alpha: 1, dots: clamp((T - pl.dot) / 180) };
  }

  private drawBin() {
    const ctx = this.ctx, b = this.L.bin;
    const s = this.shakeOf("bin");
    ctx.save();
    ctx.translate(b.x + s, b.y);
    ctx.fillStyle = "rgba(16,20,15,0.22)";
    ctx.beginPath(); ctx.arc(3, 7, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.grey; ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(16,20,15,0.55)";
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.86, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(213,217,210,0.28)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.93, 0, Math.PI * 2); ctx.stroke();
    // The bin bag, folded over the rim.
    ctx.strokeStyle = "rgba(16,20,15,0.5)"; ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * b.r * 0.86, Math.sin(a) * b.r * 0.86);
      ctx.lineTo(Math.cos(a + 0.05) * b.r, Math.sin(a + 0.05) * b.r);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBox() {
    const ctx = this.ctx, b = this.L.box;
    const s = this.shakeOf("keep");
    ctx.save();
    ctx.translate(b.x + s, b.y);
    ctx.fillStyle = "rgba(16,20,15,0.22)";
    ctx.fillRect(4, 8, b.w + 40, b.h);
    const wall = Math.max(7, b.h * 0.045);
    // An open carton from above: the flaps lie folded out flat on the table.
    const flap = boxFlap(b.h);
    ctx.fillStyle = C.cream; ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(flap * 0.5, -flap); ctx.lineTo(b.w + 40, -flap); ctx.lineTo(b.w + 40, 0); ctx.closePath();
    ctx.moveTo(0, b.h); ctx.lineTo(flap * 0.5, b.h + flap); ctx.lineTo(b.w + 40, b.h + flap); ctx.lineTo(b.w + 40, b.h); ctx.closePath();
    ctx.moveTo(0, 0); ctx.lineTo(-flap * 0.7, flap * 0.5); ctx.lineTo(-flap * 0.7, b.h - flap * 0.5); ctx.lineTo(0, b.h); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(0, 0, b.w + 40, b.h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(16,20,15,0.5)";
    ctx.fillRect(wall, wall, b.w + 40, b.h - wall * 2);
    ctx.strokeStyle = "rgba(16,20,15,0.65)"; ctx.lineWidth = 1.5;
    ctx.strokeRect(wall, wall, b.w + 40, b.h - wall * 2);
    // Cans already kept, standing in the far corners of the box.
    const cr = Math.min(b.h * 0.13, (this.L.W - b.x) * 0.3);
    const cxk = this.L.W - b.x - cr * 0.45;
    ctx.save();
    ctx.beginPath(); ctx.rect(wall, wall, b.w + 40, b.h - wall * 2); ctx.clip();
    for (const cyk of [wall + cr * 1.08, b.h - wall - cr * 1.08]) {
      ctx.save(); ctx.translate(cxk, cyk);
      this.drawBody("can", cr);
      ctx.restore();
    }
    ctx.restore();
    // The hand hole in the end wall, seen from above as a notch.
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.roundRect(wall * 0.25, b.h * 0.42, wall * 0.5, b.h * 0.16, wall * 0.25);
    ctx.fill();
    ctx.restore();
  }

  /** Two arrows painted on the tabletop, from the can to the bin and to the box. */
  private drawArrows() {
    const ctx = this.ctx, L = this.L;
    const gapL = (L.cx - L.R) - (L.bin.x + L.bin.r), gapR = L.box.x - (L.cx + L.R);
    const one = (x0: number, dir: number, gap: number) => {
      const len = Math.min(gap - 28, 150);
      if (len < 26) return;
      const x = x0 + dir * 14, h = Math.min(13, len * 0.3);
      ctx.beginPath();
      ctx.moveTo(x, L.cy); ctx.lineTo(x + dir * len, L.cy);
      ctx.moveTo(x + dir * (len - h), L.cy - h); ctx.lineTo(x + dir * len, L.cy); ctx.lineTo(x + dir * (len - h), L.cy + h);
      ctx.stroke();
    };
    ctx.save();
    ctx.strokeStyle = C.cream; ctx.lineWidth = L.portrait ? 4 : 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.setLineDash([1, 0]);
    one(L.cx - L.R, -1, gapL);
    one(L.cx + L.R, 1, gapR);
    ctx.restore();
  }

  private shakeOf(where: Where): number {
    if (this.shake.where !== where || this.rm) return 0;
    const e = this.now - this.shake.t;
    if (e < 0 || e > 320) return 0;
    return Math.sin(e / 22) * 4 * (1 - e / 320) * (where === "bin" ? -1 : 1);
  }

  private drawCurrent() {
    const it = this.cur, L = this.L, R = L.R * it.scale;
    const T = this.workT();
    const pl = this.plan(it);
    const e = this.now - this.t0;
    let wob = 0, lift = 0, rock = 0, sticker = 0, splitK = 0, yearK = 0, labelsAlpha = 1;
    if (this.phase === "intro") {
      wob = e < 700 ? 1 - e / 700 : 0;
      lift = 1 - outCubic(e / 220);
    }
    if (this.phase === "drag") lift = 0.35;
    if (T >= 0) {
      splitK = it.packCode ? outCubic(T / 250) : 0;
      yearK = clamp((T - pl.year) / 180);
      sticker = clamp((T - pl.verdict) / 160);
      const r = T - pl.verdict;
      // The sticker hits and the lid rocks 4 degrees, then settles.
      if (r > 0 && r < 320 && !this.rm) rock = (4 * Math.PI / 180) * Math.cos(r / 34) * (1 - r / 320);
    }
    if (this.wasDone && (this.phase === "drag" || this.phase === "fly" || this.phase === "back")) { splitK = it.packCode ? 1 : 0; yearK = 1; sticker = 1; }
    if (this.phase === "leave") { splitK = it.packCode ? 1 : 0; sticker = 1; yearK = 1; labelsAlpha = 1 - clamp(e / 200); }
    this.drawItem(it, it.x, it.y, R, it.rot + rock, {
      printed: this.phase === "intro" ? this.printed : it.cols, sticker, wob, wobPhase: e / 46, lift, splitK, yearK, labelsAlpha, rest: false,
    });
  }

  private drawItem(it: Item, x: number, y: number, R: number, rot: number, o: {
    printed: number; sticker: number; rest: boolean; wob?: number; wobPhase?: number; lift?: number; splitK?: number; yearK?: number; labelsAlpha?: number;
  }) {
    const ctx = this.ctx;
    const lift = o.lift ?? 0;
    ctx.save();
    ctx.translate(x, y);
    // Flat shadow, further away while it is in the air.
    ctx.fillStyle = "rgba(16,20,15,0.3)";
    ctx.save();
    ctx.translate(R * (0.03 + lift * 0.12), R * (0.07 + lift * 0.3));
    ctx.rotate(rot);
    this.shapePath(it.def.shape, R * (1 + lift * 0.02));
    ctx.fill();
    ctx.restore();

    const up = 1 + lift * 0.22;
    ctx.scale(up, up);
    if (o.wob) {
      // A coin settling: the tilt axis runs round the rim while the tilt dies away.
      const ph = o.wobPhase ?? 0;
      ctx.rotate(ph);
      ctx.scale(1, 1 - 0.3 * o.wob * o.wob);
      ctx.rotate(-ph);
    }
    ctx.rotate(rot);
    this.drawBody(it.def.shape, R);

    // What was read: ink dots, never pink.
    const wide = Math.max(...it.lines.map((l) => l.length)) * 6 - 1;
    // Sized to sit inside the innermost pressed ring of the lid.
    const pitch = Math.min((R * (it.def.shape === "box" ? 1.62 : 1.4)) / wide, R * 0.058);
    const stampY = o.rest ? -R * 0.34 : it.lines.length > 1 ? -R * 0.08 : -R * 0.12;
    const splitK = o.splitK ?? 0;
    const two = it.readings.length > 1;
    const shift = (_l: number, ci: number) => {
      if (!splitK || !it.packCode || !it.readings.length) return 0;
      if (two) return ci === 0 ? -2.6 * splitK : ci === 3 ? 2.6 * splitK : 0;
      return it.readings[0].yearFirst ? (ci === 0 ? -2.4 : 1.2) * splitK : (ci === 3 ? 2.4 : -1.2) * splitK;
    };
    ctx.save();
    ctx.translate(0, stampY);
    ctx.fillStyle = C.ink;
    drawStamp(ctx, it.lines, pitch, o.printed, shift);
    ctx.restore();

    // What the code worked out: pink stickers.
    const la = o.labelsAlpha ?? 1;
    const yk = o.yearK ?? 0;
    if (yk > 0 && la > 0 && !o.rest && it.readings.length) {
      ctx.globalAlpha = la;
      const half = (wide * pitch) / 2;
      if (it.packCode) {
        it.readings.forEach((r) => {
          const sx = r.yearFirst ? -half - (two ? 2.6 : 2.4) * pitch + 2.5 * pitch : half + (two ? 2.6 : 2.4) * pitch - 2.5 * pitch;
          const d = r.yearFirst ? +it.decoded.raw[0] : +it.decoded.raw[3];
          this.sticker(sx, stampY - pitch * 3.5 - R * 0.25, String(r.year), `year digit ${d}`, R * 0.17, r.yearFirst ? -0.07 : 0.06, yk);
        });
      } else {
        const r = it.readings[0];
        this.sticker(0, stampY - (it.lines.length * 4.5 * pitch) - R * 0.2, sayDate(r.iso), KIND_LABEL[it.decoded.kind!], R * 0.125, -0.04, yk);
      }
      ctx.globalAlpha = 1;
    }
    if (o.sticker > 0) {
      const word = CALL_WORDS[it.verdict.call];
      const fs = o.rest ? R * (word.length > 6 ? 0.2 : 0.4) : R * (word.length > 6 ? 0.165 : 0.27);
      this.sticker(o.rest ? 0 : R * 0.08, o.rest ? R * 0.22 : R * 0.56, word, o.rest ? "" : `${CHARTS[0].publisher} chart`, fs, -0.12, o.sticker, true);
    }
    ctx.restore();
  }

  private shapePath(shape: Shape, R: number) {
    const ctx = this.ctx;
    ctx.beginPath();
    if (shape === "box") ctx.roundRect(-R * 0.98, -R * 0.66, R * 1.96, R * 1.32, R * 0.05);
    else ctx.arc(0, 0, R, 0, Math.PI * 2);
  }

  private drawBody(shape: Shape, R: number) {
    const ctx = this.ctx;
    const ring = (r: number, style: string, w: number) => { ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, R * r, 0, Math.PI * 2); ctx.stroke(); };
    const lw = Math.max(1.5, R * 0.022);
    if (shape === "box") {
      ctx.fillStyle = C.cream; ctx.strokeStyle = C.ink; ctx.lineWidth = lw;
      this.shapePath(shape, R); ctx.fill(); ctx.stroke();
      // Carton top: the glued flap and the two end tucks.
      ctx.strokeStyle = "rgba(16,20,15,0.45)"; ctx.lineWidth = Math.max(1, lw * 0.6);
      ctx.beginPath();
      ctx.moveTo(-R * 0.98, -R * 0.42); ctx.lineTo(R * 0.98, -R * 0.42);
      ctx.moveTo(-R * 0.8, -R * 0.66); ctx.lineTo(-R * 0.8, -R * 0.42);
      ctx.moveTo(R * 0.8, -R * 0.66); ctx.lineTo(R * 0.8, -R * 0.42);
      ctx.stroke();
      return;
    }
    if (shape === "tub") {
      // Foil lid with a pull tab.
      ctx.fillStyle = C.tin; ctx.strokeStyle = C.ink; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.roundRect(R * 0.62, -R * 0.98, R * 0.34, R * 0.42, R * 0.12); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = C.tin; ctx.strokeStyle = C.ink; ctx.lineWidth = lw;
    this.shapePath(shape, R); ctx.fill(); ctx.stroke();
    if (shape === "can") {
      // Pressed rings: a dark edge and a light edge side by side read as a groove.
      ring(0.9, "rgba(16,20,15,0.45)", lw * 0.8);
      ring(0.875, "rgba(255,255,255,0.6)", lw * 0.7);
      ring(0.82, "rgba(16,20,15,0.2)", lw * 0.7);
      ring(0.8, "rgba(255,255,255,0.55)", lw * 0.6);
    } else if (shape === "jar") {
      ring(0.88, "rgba(16,20,15,0.4)", lw * 0.7);
      ctx.strokeStyle = "rgba(16,20,15,0.5)"; ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
        ctx.lineTo(Math.cos(a) * R * 0.985, Math.sin(a) * R * 0.985);
      }
      ctx.stroke();
      ring(0.82, "rgba(255,255,255,0.55)", lw * 0.6);
      ring(0.84, "rgba(16,20,15,0.18)", lw * 0.6);
    } else {
      ctx.setLineDash([R * 0.05, R * 0.04]);
      ring(0.93, "rgba(16,20,15,0.4)", lw * 0.7);
      ctx.setLineDash([]);
      ring(0.84, "rgba(255,255,255,0.5)", lw * 0.6);
    }
  }

  /** A neon label-gun sticker with ink lettering. k is how far it has landed, 0 to 1. */
  private sticker(x: number, y: number, big: string, small: string, fs: number, rot: number, k: number, heavy = false) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const s = this.rm ? 1 : lerp(1.7, 1, outBack(k));
    ctx.scale(s, s);
    ctx.globalAlpha *= clamp(k * 3);
    ctx.font = `800 condensed ${fs}px ${MONO}`;
    const bw = ctx.measureText(big).width;
    const sf = Math.max(9, fs * (heavy ? 0.4 : 0.52));
    ctx.font = `700 ${sf}px ${TEXT}`;
    const sw = small ? ctx.measureText(small).width : 0;
    const w = Math.max(bw, sw) + fs * 0.7;
    const h = fs * 1.45 + (small ? sf * 1.3 : 0);
    ctx.fillStyle = "rgba(16,20,15,0.3)";
    ctx.beginPath(); ctx.roundRect(-w / 2 + 2, -h / 2 + 3, w, h, fs * 0.16); ctx.fill();
    ctx.fillStyle = C.pink;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, fs * 0.16); ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `800 condensed ${fs}px ${MONO}`;
    ctx.fillText(big, 0, -h / 2 + fs * 0.78);
    if (small) {
      ctx.font = `700 ${sf}px ${TEXT}`;
      ctx.fillText(small, 0, h / 2 - sf * 0.85);
    }
    ctx.restore();
  }

  /** Masking tape with 366 day ticks. The pink dot lands on the decoder's day. */
  private drawTape(p: number, dotK: number, alpha: number, labelsOnly: boolean) {
    const ctx = this.ctx, L = this.L, it = this.cur;
    const y = L.tapeY, h = L.tapeH;
    const pad = L.portrait ? 10 : 36;
    const x0 = -8, full = L.W + 16;
    // Nothing lies on the table until the working starts. Then the roll comes in from the left edge.
    if (p <= 0 && !labelsOnly) return;
    const w = full * p;
    const leapYears = it.readings.map((r) => isLeap(r.year));
    const noDay366 = leapYears.length > 0 && leapYears.every((v) => !v);
    const tx = (d: number) => pad + ((d - 0.5) / 366) * (L.W - pad * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, y);
    ctx.rotate(-0.008);
    const below = it.verdict.call === "ASK";
    if (!labelsOnly) {
    ctx.fillStyle = "rgba(16,20,15,0.22)";
    ctx.fillRect(x0, 3, w, h);
    ctx.fillStyle = C.cream;
    ctx.fillRect(x0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, -30, w, h + 60); ctx.clip();
    ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const year = it.readings[0]?.year ?? 2024;
    let d = 1;
    const monthStarts: number[] = [];
    for (let m = 1; m <= 12; m++) { monthStarts.push(d); d += daysInMonth(leapYears.some(Boolean) || !leapYears.length ? 2024 : year, m); }
    const step = (L.W - pad * 2) / 366;
    for (let i = 1; i <= 366; i++) {
      if (i === 366 && noDay366) continue;
      const big = monthStarts.includes(i);
      // On a phone a tick a day would be a grey bar. Every second day is drawn; month starts are tall.
      if (!big && step < 2.4 && i % 2 === 0) continue;
      const x = Math.round(tx(i)) + 0.5;
      ctx.moveTo(x, h);
      ctx.lineTo(x, h - (big ? h * 0.62 : h * 0.24));
    }
    ctx.stroke();
    ctx.font = `700 ${L.portrait ? 10 : 12}px ${TEXT}`;
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    const names = L.portrait ? "JFMAMJJASOND".split("") : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    monthStarts.forEach((ms, i) => ctx.fillText(names[i], tx(ms) + 3, 3));
    if (noDay366) {
      // No day 366 this year: the last tick is a gap with a cross.
      const x = tx(366);
      ctx.beginPath(); ctx.moveTo(x - 3, h - 9); ctx.lineTo(x + 3, h - 2); ctx.moveTo(x + 3, h - 9); ctx.lineTo(x - 3, h - 2); ctx.stroke();
    }
    ctx.restore();
    // The roll, at the leading end while it unrolls.
    if (p < 1) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.cream; ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x0 + w, h / 2, h * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.green;
      ctx.beginPath(); ctx.arc(x0 + w, h / 2, h * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    }
    if (dotK > 0) {
      const n = it.readings.length;
      it.readings.forEach((r, i) => {
        const k = clamp(dotK * (n > 1 ? 2 : 1) - i * 0.6);
        if (k <= 0) return;
        const x = tx(r.doy);
        const fs = L.portrait ? 15 : 18;
        if (labelsOnly) {
          ctx.font = `800 condensed ${fs}px ${MONO}`;
          const half = Math.max(ctx.measureText(`DAY ${r.doy}`).width, ctx.measureText(sayDate(r.iso)).width * 0.62) / 2 + fs * 0.5;
          const lx = clamp(x, half + 6, L.W - half - 6);
          // When the lead's hand is in, the labels sit under the tape so the hand does not cover them.
          const ly = below ? h + fs * 1.5 : -fs * 1.35;
          ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x, below ? h : 0); ctx.lineTo(lx, ly); ctx.stroke();
          this.sticker(lx, ly, `DAY ${r.doy}`, sayDate(r.iso), fs, i % 2 ? 0.03 : -0.03, k);
          return;
        }
        const rr = (L.portrait ? 6.5 : 8) * (this.rm ? 1 : lerp(2.2, 1, outBack(k)));
        ctx.fillStyle = C.pink; ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, h - h * 0.3, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
    }
    ctx.restore();
  }

  /** The lead: one gloved hand from the top edge. Palm up to take a can, or holding the marker to tap the chart. */
  private drawHand(x: number, y: number, s: number, mode: "palm" | "tap") {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const parts = () => {
      ctx.beginPath();
      ctx.roundRect(-40, -1600, 80, 1570, 10); // the arm, off the top edge
      ctx.roundRect(-56, -62, 112, 112, 34); // palm
      if (mode === "palm") {
        ctx.roundRect(-52, 20, 23, 86, 11.5);
        ctx.roundRect(-25, 24, 24, 106, 12);
        ctx.roundRect(2, 24, 24, 98, 12);
        ctx.roundRect(29, 20, 23, 74, 11.5);
      } else {
        ctx.roundRect(-54, 22, 108, 44, 20); // closed fist
      }
    };
    ctx.lineJoin = "round";
    ctx.strokeStyle = C.ink; ctx.lineWidth = 7;
    parts(); ctx.stroke();
    ctx.save(); ctx.translate(52, -30); ctx.rotate(mode === "palm" ? -0.75 : -0.2); ctx.beginPath(); ctx.roundRect(-13, 0, 26, 74, 13); ctx.stroke(); ctx.restore();
    ctx.fillStyle = C.cream;
    parts(); ctx.fill();
    ctx.save(); ctx.translate(52, -30); ctx.rotate(mode === "palm" ? -0.75 : -0.2); ctx.beginPath(); ctx.roundRect(-13, 0, 26, 74, 13); ctx.fill(); ctx.restore();
    // Rolled cuff of the vinyl glove, and the creases.
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-40, -92); ctx.lineTo(40, -92);
    ctx.moveTo(-40, -102); ctx.lineTo(40, -102);
    if (mode === "palm") {
      ctx.moveTo(-27, 30); ctx.lineTo(-27, 56);
      ctx.moveTo(0, 32); ctx.lineTo(0, 60);
      ctx.moveTo(27, 30); ctx.lineTo(27, 54);
      ctx.moveTo(-34, -14); ctx.quadraticCurveTo(0, 8, 36, -22);
    } else {
      ctx.moveTo(-27, 30); ctx.lineTo(-27, 58);
      ctx.moveTo(0, 30); ctx.lineTo(0, 60);
      ctx.moveTo(27, 30); ctx.lineTo(27, 58);
    }
    ctx.stroke();
    // The black marker.
    ctx.fillStyle = C.ink;
    if (mode === "palm") {
      ctx.save(); ctx.translate(-70, -30); ctx.rotate(0.5);
      ctx.beginPath(); ctx.roundRect(-9, -50, 18, 100, 6); ctx.fill();
      ctx.fillStyle = C.cream; ctx.fillRect(-9, 18, 18, 5);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.roundRect(-10, 40, 20, 92, 6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, 130); ctx.lineTo(6, 130); ctx.lineTo(0, 148); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.cream; ctx.fillRect(-10, 112, 20, 5);
    }
    ctx.restore();
  }

  /** You binned something the chart keeps: the lead taps the chart strip twice with the marker. */
  private drawTapHand() {
    if (this.phase !== "work" || this.rm || !this.tapTarget) return;
    const it = this.cur, pl = this.plan(it);
    if (!pl.miss) return;
    const u = (this.workT() - pl.handAt) / 900;
    if (u <= 0 || u >= 1) return;
    const L = this.L, s = L.hand.s * 0.8;
    const inK = outCubic(u / 0.3) * (1 - outCubic((u - 0.82) / 0.18));
    const tap = u > 0.3 && u < 0.82 ? Math.abs(Math.sin(((u - 0.3) / 0.52) * Math.PI * 2)) : 0;
    const tipY = lerp(-200, this.tapTarget.y - 16 + tap * 16, inK);
    if (tap > 0.92 && this.tapBeat !== Math.floor(((u - 0.3) / 0.52) * 2)) { this.tapBeat = Math.floor(((u - 0.3) / 0.52) * 2); this.sounds.play("tick"); }
    this.drawHand(this.tapTarget.x, tipY - 148 * s, s, "tap");
  }
  private tapBeat = -1;
}
