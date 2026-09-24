// Gradient Showcase — vanilla canvas engine (no external libraries).
//
// Draws the numbered named-gradient list ("1. Bloody Mary") on a <canvas>:
//   • 2-column layout (single column on narrow screens), bold sans-serif
//   • each text filled with a horizontally-animated createLinearGradient
//     whose width == measureText width; colors repeat (last = first) so the
//     loop never cuts
//   • devicePixelRatio-aware, responsive, 60fps rAF loop that pauses when
//     the tab is hidden
//   • user backgrounds (image/cover, solid, gradient) + dark/light overlay +
//     blur, WCAG contrast badges (green/yellow/red) with cached sampling and
//     an Auto-fix that finds the smallest overlay making every item green
//
// Split exactly as the spec asked: drawBackground(), drawGradientText(),
// computeContrast(), drawFrames(), loop().

export interface GradientDef {
  name: string;
  colors: string[];
}

export type BgType = "white" | "dark" | "color" | "gradient" | "image";

export interface ShowcaseBg {
  type: BgType;
  color: string; // solid color (also gradient start)
  color2: string; // gradient end
  imageUrl: string; // data URL or https URL
}

export interface ShowcaseState {
  gradients: GradientDef[];
  speed: number; // px/s of the moving gradient (0 = frozen)
  playing: boolean;
  bg: ShowcaseBg;
  overlay: number; // 0..100
  overlayTone: "dark" | "light";
  blur: number; // px, applies to the background image only
  showFrames: boolean;
}

export type ContrastLevel = "good" | "mid" | "bad";

export interface ContrastInfo {
  ratio: number;
  level: ContrastLevel;
}

export interface LayoutItem {
  index: number;
  text: string;
  x: number;
  y: number; // vertical center
  width: number; // measureText width
  fontPx: number;
}

export interface ShowcaseLayout {
  items: LayoutItem[];
  cols: number;
  fontPx: number;
  width: number;
  height: number;
  padX: number;
  rowH: number;
  colW: number;
}

/* ── color helpers ────────────────────────────────────────────────────── */

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [128, 128, 128];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relLuminance(r: number, g: number, b: number): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** WCAG contrast ratio between two hex colors. */
export function contrastRatio(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const l1 = relLuminance(r1, g1, b1);
  const l2 = relLuminance(r2, g2, b2);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function levelOf(ratio: number): ContrastLevel {
  return ratio >= 4.5 ? "good" : ratio >= 3 ? "mid" : "bad";
}

export function levelColor(level: ContrastLevel): string {
  return level === "good" ? "#23A55A" : level === "mid" ? "#F0B232" : "#F23F43";
}

export function levelEmoji(level: ContrastLevel): string {
  return level === "good" ? "✅" : level === "mid" ? "⚠️" : "❌";
}

/* ── layout ───────────────────────────────────────────────────────────── */

const PAD_X = 40;
const PAD_Y = 34;
/** Banner proportions: wide and short (~2:1 on desktop) — the canvas fills
 *  its container up to this cap so 10 items read like a colors banner. */
export const SHOWCASE_MAX_WIDTH = 1000;
/** Narrow screens (phones) still render at banner width — the engine draws
 *  at least this wide (2 columns, banner ratio) and CSS scales the canvas
 *  down, so mobile shows a miniature banner identical in shape to the PC
 *  one instead of a tall single-column poster. */
export const SHOWCASE_MIN_RENDER_WIDTH = 680;

export function computeLayout(
  ctx: CanvasRenderingContext2D,
  gradients: GradientDef[],
  cssWidth: number,
): ShowcaseLayout {
  const cols = cssWidth >= 560 ? 2 : 1;
  const colGap = 32;
  const colW = (cssWidth - PAD_X * 2 - (cols === 2 ? colGap : 0)) / cols;
  const fontPx = Math.max(24, Math.min(46, Math.floor(colW / 9.5)));
  const rowH = Math.round(fontPx * 1.9);
  const rows = Math.max(1, Math.ceil(gradients.length / cols));
  const items: LayoutItem[] = gradients.slice(0, 25).map((g, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const text = `${i + 1}. ${g.name}`;
    ctx.font = `bold ${fontPx}px 'Noto Sans', 'Segoe UI', sans-serif`;
    const natural = ctx.measureText(text).width;
    // Shrink-to-fit: a long name scales down instead of spilling into the
    // neighbouring column (never below 14px — then it clips gracefully).
    const fitted = natural > colW ? Math.max(14, Math.floor(fontPx * (colW / natural))) : fontPx;
    ctx.font = `bold ${fitted}px 'Noto Sans', 'Segoe UI', sans-serif`;
    return {
      index: i,
      text,
      x: PAD_X + col * (colW + colGap),
      y: PAD_Y + row * rowH + rowH / 2 - fitted * 0.35,
      width: Math.min(ctx.measureText(text).width, colW),
      fontPx: fitted,
    };
  });
  return {
    items,
    cols,
    fontPx,
    width: cssWidth,
    height: PAD_Y * 2 + rows * rowH,
    padX: PAD_X,
    rowH,
    colW,
  };
}

/* ── background ───────────────────────────────────────────────────────── */

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: ShowcaseState,
  bgImage: HTMLImageElement | null,
): void {
  ctx.save();
  ctx.filter = "none";
  const { bg, overlay, overlayTone, blur } = state;

  // base
  if (bg.type === "white") {
    ctx.fillStyle = "#FFFFFF";
  } else if (bg.type === "dark") {
    ctx.fillStyle = "#1B1B1E";
  } else if (bg.type === "color") {
    ctx.fillStyle = bg.color || "#FFFFFF";
  } else if (bg.type === "gradient") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bg.color || "#FFFFFF");
    g.addColorStop(1, bg.color2 || "#1B1B1E");
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = "#FFFFFF";
  }
  ctx.fillRect(0, 0, w, h);

  // image (cover, no stretching) + blur
  if (bg.type === "image" && bgImage && bgImage.complete && bgImage.naturalWidth) {
    const iw = bgImage.naturalWidth;
    const ih = bgImage.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.filter = blur > 0 ? `blur(${blur}px)` : "none";
    ctx.drawImage(bgImage, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.filter = "none";
  }

  // overlay
  const a = Math.max(0, Math.min(100, overlay)) / 100;
  if (a > 0) {
    ctx.fillStyle = overlayTone === "dark"
      ? `rgba(0,0,0,${a})`
      : `rgba(255,255,255,${a})`;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/* ── gradient text ────────────────────────────────────────────────────── */

/** Repeating stops: [...colors, colors[0]] mapped twice over 2×textW so the
 *  horizontal offset can loop forever without any seam. */
function drawGradientText(
  ctx: CanvasRenderingContext2D,
  item: LayoutItem,
  colors: string[],
  offsetPx: number,
  colW: number,
): void {
  const loop = [...colors, colors[0]];
  const n = loop.length - 1; // periods of stops
  const period = item.width;
  const off = ((offsetPx % period) + period) % period;
  const gs = item.x - off;
  const ge = gs + period * 2;
  const g = ctx.createLinearGradient(gs, item.y, ge, item.y);
  // two identical periods across [0, 0.5] and [0.5, 1]
  for (let p = 0; p < 2; p++) {
    for (let i = 0; i <= n; i++) {
      g.addColorStop(Math.min(1, (p * n + i) / (n * 2)), loop[i]);
    }
  }
  ctx.save();
  ctx.font = `bold ${item.fontPx}px 'Noto Sans', 'Segoe UI', sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = g;
  // Clip so a long name never paints over the next column
  ctx.beginPath();
  ctx.rect(item.x - 4, 0, Math.min(item.width + 8, colW + 8), 100000);
  ctx.clip();
  ctx.fillText(item.text, item.x, item.y + item.fontPx * 0.8);
  ctx.restore();
}

/* ── contrast sampling + badges ────────────────────────────────────────── */

const sampler = typeof document !== "undefined" ? document.createElement("canvas") : null;
const samplerCtx = sampler ? sampler.getContext("2d", { willReadFrequently: true }) : null;

/** Average background color behind every text — computed once per
 *  background/overlay change (cached by the caller), never per frame. */
export function computeContrast(
  w: number,
  h: number,
  state: ShowcaseState,
  layout: ShowcaseLayout,
  bgImage: HTMLImageElement | null,
  dpr: number,
): Map<number, ContrastInfo> {
  const out = new Map<number, ContrastInfo>();
  if (!sampler || !samplerCtx) return out;
  const sw = Math.max(1, Math.round(w * dpr));
  const sh = Math.max(1, Math.round(h * dpr));
  sampler.width = sw;
  sampler.height = sh;
  samplerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground(samplerCtx, w, h, state, bgImage);

  for (const item of layout.items) {
    const g = state.gradients[item.index];
    if (!g) continue;
    const bx = item.x;
    const by = item.y - item.fontPx * 0.2;
    const bw = item.width;
    const bh = item.fontPx * 1.35;
    const x0 = Math.max(0, Math.round(bx * dpr));
    const y0 = Math.max(0, Math.round(by * dpr));
    const x1 = Math.min(sw, Math.round((bx + bw) * dpr));
    const y1 = Math.min(sh, Math.round((by + bh) * dpr));
    let r = 0;
    let gg = 0;
    let b = 0;
    let count = 0;
    if (x1 > x0 && y1 > y0) {
      // A background loaded WITHOUT CORS taints the canvas — getImageData
      // throws SecurityError. Skip sampling instead of killing the render.
      let data: Uint8ClampedArray;
      try {
        data = samplerCtx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      } catch {
        return out;
      }
      const stride = 8; // sample every 2px in each direction (RGBA * 4)
      for (let i = 0; i < data.length; i += stride) {
        r += data[i];
        gg += data[i + 1];
        b += data[i + 2];
        count++;
      }
    }
    if (!count) continue;
    const avg = `#${[r, gg, b].map((c) => Math.round(c / count).toString(16).padStart(2, "0")).join("")}`;
    // Worst contrast across first / middle / last gradient stops
    const stops = [...new Set([
      g.colors[0],
      g.colors[Math.floor((g.colors.length - 1) / 2)],
      g.colors[g.colors.length - 1],
    ])];
    let worst = Infinity;
    for (const c of stops) {
      const ratio = contrastRatio(c, avg);
      if (ratio < worst) worst = ratio;
    }
    out.set(item.index, { ratio: worst, level: levelOf(worst) });
  }
  return out;
}

/** Smallest dark-overlay value that makes every item readable (Auto-fix). */
export function autoFixOverlay(
  w: number,
  h: number,
  state: ShowcaseState,
  layout: ShowcaseLayout,
  bgImage: HTMLImageElement | null,
  dpr: number,
): number {
  // Sampling unavailable (tainted canvas) — touching the overlay would be
  // a blind guess, so leave it untouched.
  if (!computeContrast(w, h, state, layout, bgImage, dpr).size) return 0;
  for (let o = 0; o <= 100; o += 5) {
    const probe: ShowcaseState = { ...state, overlay: o, overlayTone: "dark" };
    const map = computeContrast(w, h, probe, layout, bgImage, dpr);
    const all = layout.items.every((it) => (map.get(it.index)?.level ?? "good") === "good");
    if (all && map.size === layout.items.length) return o;
  }
  return 100;
}

/* ── badges ───────────────────────────────────────────────────────────── */

function drawFrames(
  ctx: CanvasRenderingContext2D,
  layout: ShowcaseLayout,
  contrast: Map<number, ContrastInfo>,
): void {
  for (const item of layout.items) {
    const info = contrast.get(item.index);
    if (!info) continue;
    const label = `${info.ratio.toFixed(1)}:1`;
    const fs = Math.max(10, Math.round(item.fontPx * 0.26));
    ctx.save();
    ctx.font = `bold ${fs}px 'Noto Sans', 'Segoe UI', sans-serif`;
    const padX = fs * 0.7;
    const pillH = fs + fs * 0.9;
    const pillW = ctx.measureText(label).width + padX * 2 + fs * 1.2;
    const px = item.x;
    const py = item.y + item.fontPx * 1.05;
    const color = levelColor(info.level);
    // pill
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(ctx, px, py, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pillW, pillH, pillH / 2);
    ctx.stroke();
    // status dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px + padX + fs * 0.3, py + pillH / 2, fs * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // ratio text
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px + padX + fs * 0.95, py + pillH / 2 + 0.5);
    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ── frame composition ─────────────────────────────────────────────────── */

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  state: ShowcaseState,
  layout: ShowcaseLayout,
  bgImage: HTMLImageElement | null,
  offsetPx: number,
  contrast: Map<number, ContrastInfo>,
): void {
  const { width: w, height: h } = layout;
  drawBackground(ctx, w, h, state, bgImage);
  for (const item of layout.items) {
    const g = state.gradients[item.index];
    if (!g) continue;
    drawGradientText(ctx, item, g.colors, offsetPx, layout.colW);
  }
  if (state.showFrames) drawFrames(ctx, layout, contrast);
}

/** Clone of the layout where every item shares ONE gradient period — used by
 *  the GIF exporter so a single loop length animates every line seamlessly. */
export function withCommonLoopPeriod(layout: ShowcaseLayout, period: number): ShowcaseLayout {
  return {
    ...layout,
    items: layout.items.map((it) => ({ ...it, width: period })),
  };
}

/* ── engine (rAF loop, dpr, tab-visibility) ───────────────────────────── */

export class ShowcaseEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private raf = 0;
  private lastTs = 0;
  private phase = 0;
  private dpr = 1;
  private layout: ShowcaseLayout | null = null;
  private contrast: Map<number, ContrastInfo> = new Map();
  private contrastKey = "";
  private dirty = true;

  bgImage: HTMLImageElement | null = null;
  state: ShowcaseState;
  /** Optional callback fired whenever the cached contrast map is recomputed. */
  onContrast?: (map: Map<number, ContrastInfo>) => void;

  /** Latest cached contrast map (read-only view for React UI). */
  getContrast(): Map<number, ContrastInfo> {
    return this.contrast;
  }

  /** Smallest dark overlay that makes every item green — Auto-fix. */
  autoFix(): number {
    if (!this.ctx || !this.layout) return 0;
    return autoFixOverlay(
      this.layout.width,
      this.layout.height,
      this.state,
      this.layout,
      this.bgImage,
      this.dpr,
    );
  }

  constructor(state: ShowcaseState) {
    this.state = state;
    this.onVisibility = this.onVisibility.bind(this);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.onVisibility);
    }
  }

  destroy(): void {
    this.stop();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibility);
    }
  }

  private onVisibility(): void {
    if (document.hidden) {
      this.stopLoop();
    } else if (this.state.playing && this.state.speed > 0) {
      this.startLoop();
    }
  }

  attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dirty = true;
    this.measure();
    this.renderOnce();
    if (this.state.playing && this.state.speed > 0 && !document.hidden) this.startLoop();
  }

  detach(): void {
    this.stopLoop();
    this.canvas = null;
    this.ctx = null;
  }

  /** Call whenever state changes — recomputes layout + cached contrast. */
  update(state: ShowcaseState): void {
    const prev = this.state;
    this.state = state;
    // Palette grew/shrank → geometry changed, re-measure the canvas.
    if (JSON.stringify(prev.gradients) !== JSON.stringify(state.gradients)) {
      this.measure();
    }
    if (
      prev.speed !== state.speed ||
      prev.playing !== state.playing
    ) {
      if (state.playing && state.speed > 0 && !document.hidden) this.startLoop();
      else this.stopLoop();
    }
    this.dirty = true;
    this.renderOnce();
    if (state.playing && state.speed > 0) this.startLoop();
  }

  /** Notify that the background image element changed. */
  setBgImage(img: HTMLImageElement | null): void {
    this.bgImage = img;
    this.dirty = true;
    this.renderOnce();
  }

  private measure(): void {
    if (!this.canvas || !this.ctx) return;
    const parent = this.canvas.parentElement;
    const raw = Math.max(280, Math.floor(parent?.clientWidth || 600));
    const cssW = Math.min(raw, SHOWCASE_MAX_WIDTH);
    // Banner geometry on EVERY screen: phones render wider than their
    // container (min 680px → always 2 columns) and the browser scales the
    // canvas down via CSS — a miniature banner, same shape as desktop.
    const renderW = Math.max(cssW, SHOWCASE_MIN_RENDER_WIDTH);
    this.dpr = Math.min(2.5, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    this.layout = computeLayout(this.ctx, this.state.gradients, renderW);
    this.canvas.width = Math.round(renderW * this.dpr);
    this.canvas.height = Math.round(this.layout.height * this.dpr);
    // CSS size follows the CONTAINER (capped by max-w-full), height auto →
    // the intrinsic canvas ratio is preserved while scaling down.
    this.canvas.style.width = "100%";
    this.canvas.style.height = "auto";
  }

  /** Resize re-measure (ResizeObserver callback). */
  resize(): void {
    this.dirty = true;
    this.measure();
    this.renderOnce();
  }

  private contrastSignature(): string {
    return JSON.stringify([this.state.bg, this.state.overlay, this.state.overlayTone, this.state.blur, this.state.gradients, this.layout?.width, Math.round(this.layout?.height || 0)]);
  }

  private ensureContrast(): void {
    if (!this.ctx || !this.layout) return;
    const key = this.contrastSignature();
    if (key === this.contrastKey) return;
    this.contrastKey = key;
    try {
      this.contrast = computeContrast(
        this.layout.width,
        this.layout.height,
        this.state,
        this.layout,
        this.bgImage,
        this.dpr,
      );
    } catch {
      this.contrast = new Map();
    }
    this.onContrast?.(this.contrast);
  }

  private renderOnce(): void {
    if (!this.canvas || !this.ctx || !this.layout) return;
    this.ensureContrast();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    renderFrame(this.ctx, this.state, this.layout, this.bgImage, this.phase, this.contrast);
    this.dirty = false;
  }

  private loop = (ts: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.1, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const layout = this.layout;
    if (!layout || !this.ctx) return;
    const period = layout.items[0]?.width || 200;
    this.phase = (this.phase + this.state.speed * dt) % (period * 2);
    if (this.dirty) this.ensureContrast();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    renderFrame(this.ctx, this.state, layout, this.bgImage, this.phase, this.contrast);
    this.dirty = false;
  };

  private startLoop(): void {
    if (this.raf) return;
    this.lastTs = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  private stopLoop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  stop(): void {
    this.stopLoop();
  }
}

/** Contrast cache key helper for callers that manage their own cache. */
export function contrastCacheKey(state: ShowcaseState, w: number, h: number): string {
  return JSON.stringify([state.bg, state.overlay, state.overlayTone, state.blur, state.gradients, w, h]);
}
