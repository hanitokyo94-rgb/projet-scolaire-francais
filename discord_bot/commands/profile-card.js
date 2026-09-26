/**
 * ═══════════════════════════════════════════════════════════════════
 *  /profile — Rank Card renderer (pure Canvas, no image templates)
 *  1254×1254 · black bg · every icon drawn with raw Canvas paths
 *  (no emoji, no icon fonts, no stock assets)
 * ═══════════════════════════════════════════════════════════════════
 */
'use strict';

const CANVAS_SIZE = 1254;
const MARGIN      = 76;
const CARD_R      = 24;

// ── Palette ──────────────────────────────────────────────────────────────────
const C = {
  bg:        '#000000',
  border:    '#2c2c33',
  white:     '#ffffff',
  subGray:   '#c7c8cc',
  labelGray: '#8a8a94',
  faintGray: '#7a7a84',
  plusLight: '#d8d8dc',
  green:     '#2ee66b',
  purple:    '#8a3ffc',
  pink:      '#ff4fa3',
  orange:    '#ff7a30',
};

const FONT_BOLD = 'DejaVu Sans';
const f = (px, weight = 'bold') => `${weight} ${px}px "${FONT_BOLD}", sans-serif`;

// ── Per-render skin state ─────────────────────────────────────────────────────
// renderProfileCard sets these AFTER every await and BEFORE any drawing, so a
// render can never leak into a concurrent one (all drawing is synchronous).
const DEFAULT_STOPS = [C.purple, C.pink, C.orange];
let activeStops     = null;   // 1–3 color stops of the equipped color skin
let activeHasBgImg  = false;  // a background image is drawn behind the card

function resolveStops(color) {
  const hex = (s) => (/^#?[0-9a-fA-F]{6}$/.test(String(s || '').trim())
    ? (String(s).startsWith('#') ? String(s) : `#${s}`).toLowerCase()
    : null);
  const stops = (Array.isArray(color && color.colors) ? color.colors : []).map(hex).filter(Boolean);
  if (!stops.length) return DEFAULT_STOPS;
  if (stops.length === 1) return stops;
  if (stops.length === 2) return [stops[0], stops[1]];
  return [stops[0], stops[1], stops[2]];
}

// ── Gradient helper: equipped color stops (default: purple → pink → orange) ──
function brandGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  const s = activeStops || DEFAULT_STOPS;
  if (s.length === 1) {
    g.addColorStop(0, s[0]);
    g.addColorStop(1, s[0]);
  } else if (s.length === 2) {
    g.addColorStop(0, s[0]);
    g.addColorStop(1, s[1]);
  } else {
    g.addColorStop(0, s[0]);
    g.addColorStop(0.5, s[1]);
    g.addColorStop(1, s[2]);
  }
  return g;
}

// ── roundRectPath — custom arcTo implementation (old node-canvas safe) ───────
function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y,     x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x,     y + h, r);
  ctx.arcTo(x,     y + h, x,     y,     r);
  ctx.arcTo(x,     y,     x + w, y,     r);
  ctx.closePath();
}

// ── cardBase — thin dark border + brand-gradient accent on top & right edges ─
// The purple→pink→orange gradient runs only along the RIGHT edge and the TOP
// edge (hottest at the top-right corner), matching the avatar frame & TOTAL XP
// slash; the remaining sides keep the subtle dark border.
function cardBase(ctx, x, y, w, h, r = CARD_R) {
  // glass fill keeps text readable when a background image is active
  if (activeHasBgImg) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(8, 8, 12, 0.62)';
    ctx.fill();
  }

  // base: thin dark border around the whole card
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = C.border;
  ctx.lineWidth   = 2;
  ctx.stroke();

  ctx.save();
  ctx.lineCap   = 'round';
  ctx.lineWidth = 3;

  // right edge + top-right corner: purple at the bottom → orange at the corner
  ctx.beginPath();
  ctx.moveTo(x + w, y + h - r);
  ctx.lineTo(x + w, y + r);
  ctx.arc(x + w - r, y + r, r, 0, Math.PI * 1.5, true);
  ctx.strokeStyle = brandGradient(ctx, x + w, y + h, x + w, y);
  ctx.stroke();

  // top edge + top-left corner: orange at the right → purple at the left
  ctx.beginPath();
  ctx.moveTo(x + w - r, y);
  ctx.lineTo(x + r, y);
  ctx.arc(x + r, y + r, r, Math.PI * 1.5, Math.PI, true);
  ctx.strokeStyle = brandGradient(ctx, x, y, x + w, y);
  ctx.stroke();

  ctx.restore();
}

// ── drawTopRightRibbons — two 45° stripes hugging the top-right corner ───────
function drawTopRightRibbons(ctx) {
  const s = activeStops || DEFAULT_STOPS;
  ctx.save();
  ctx.lineCap  = 'round';
  ctx.lineWidth = 16;

  ctx.strokeStyle = s[0];
  ctx.beginPath();
  ctx.moveTo(1082, 92);
  ctx.lineTo(1174, 0);
  ctx.stroke();

  ctx.strokeStyle = s[s.length - 1];
  ctx.beginPath();
  ctx.moveTo(1170, 94);
  ctx.lineTo(1250, 14);
  ctx.stroke();
  ctx.restore();
}

// ── drawCover — cover-fit an image into a rect (like CSS object-fit: cover) ──
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// ── drawAvatar — cover-crop into rounded clip + 6px brand gradient frame ─────
function drawAvatar(ctx, img, x, y, size, radius, fallbackLetter) {
  // Gradient frame (6px) behind the rounded image
  ctx.save();
  roundRectPath(ctx, x - 6, y - 6, size + 12, size + 12, radius + 6);
  ctx.fillStyle = brandGradient(ctx, x, y + size, x + size, y);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  if (img) {
    // cover-crop: take the largest centered square from the source
    const sw = img.width, sh = img.height;
    const side = Math.min(sw, sh);
    const sx = (sw - side) / 2, sy = (sh - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, x, y, size, size);
  } else {
    // placeholder tile + first letter
    ctx.fillStyle = '#17171c';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = C.subGray;
    ctx.font = f(96);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letter = (fallbackLetter || '?').toUpperCase();
    ctx.fillText(letter, x + size / 2, y + size / 2 + 4);
  }
  ctx.restore();
}

// ── drawOnlineBadge — pill whose width comes from measureText ────────────────
function drawOnlineBadge(ctx, x, y, online) {
  const text    = online ? 'Online' : 'Offline';
  ctx.font      = f(30, 'bold');
  const tw      = ctx.measureText(text).width;
  const padX    = 24, dotR = 7, dotGap = 14, h = 46;
  const w       = padX * 2 + dotR * 2 + dotGap + tw;

  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle   = 'rgba(16,16,20,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth   = 2;
  ctx.stroke();

  // green dot
  ctx.beginPath();
  ctx.arc(x + padX + dotR, y + h / 2, dotR, 0, Math.PI * 2);
  ctx.fillStyle = C.green;
  ctx.fill();

  // label
  ctx.fillStyle    = C.subGray;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX + dotR * 2 + dotGap, y + h / 2 + 1);
  return w;
}

// ── drawTotalXP — right-aligned label + big number + gradient slash ─────────
function drawTotalXP(ctx, rightX, totalXP) {
  const text = Number(totalXP || 0).toLocaleString('en-US');

  ctx.textAlign    = 'right';
  ctx.textBaseline = 'alphabetic';

  ctx.font    = f(26, 'bold');
  ctx.fillStyle = C.labelGray;
  ctx.fillText('TOTAL XP', rightX, 160);

  ctx.font    = f(44);
  ctx.fillStyle = C.white;
  ctx.fillText(text, rightX, 214);

  // short gradient diagonal line beside the value
  const tw = ctx.measureText(text).width;
  ctx.save();
  ctx.strokeStyle = brandGradient(ctx, rightX - tw - 64, 226, rightX - tw - 16, 178);
  ctx.lineWidth   = 8;
  ctx.lineCap     = 'round';
  ctx.beginPath();
  ctx.moveTo(rightX - tw - 56, 222);
  ctx.lineTo(rightX - tw - 20, 186);
  ctx.stroke();
  ctx.restore();
}

// ── drawXPBar — lightning icon (raw path) + counts + gradient progress ──────
function drawXPBar(ctx, x, y, w, h, currentXP, maxXP) {
  cardBase(ctx, x, y, w, h);

  // lightning bolt — pure path zigzag, filled with pink→orange gradient
  ctx.save();
  const bx = x + 34, by = y + 30, bw = 34, bh = 54;
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.62, by);
  ctx.lineTo(bx,                 by + bh * 0.58);
  ctx.lineTo(bx + bw * 0.40, by + bh * 0.58);
  ctx.lineTo(bx + bw * 0.30, by + bh);
  ctx.lineTo(bx + bw,         by + bh * 0.36);
  ctx.lineTo(bx + bw * 0.42, by + bh * 0.36);
  ctx.closePath();
  ctx.fillStyle = brandGradient(ctx, bx, by + bh, bx + bw, by);
  ctx.fill();
  ctx.restore();

  // current XP (in-level)
  ctx.font         = f(40);
  ctx.fillStyle    = C.white;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${Number(currentXP || 0).toLocaleString('en-US')} XP`, bx + bw + 22, y + 78);

  // max XP needed for the next level — right aligned, gray
  ctx.font        = f(34, 'normal');
  ctx.fillStyle   = C.faintGray;
  ctx.textAlign   = 'right';
  ctx.fillText(Number(maxXP || 0).toLocaleString('en-US'), x + w - 34, y + 76);

  // progress track + gradient fill
  const tx = x + 34, tw = w - 68, ty = y + h - 62, th = 28;
  roundRectPath(ctx, tx, ty, tw, th, th / 2);
  ctx.fillStyle = '#17171d';
  ctx.fill();

  const pct   = maxXP > 0 ? Math.max(0, Math.min(1, currentXP / maxXP)) : 0;
  const fillW = Math.max(th, Math.round(tw * pct)); // minimum = dot width
  if (fillW > 0) {
    ctx.save();
    roundRectPath(ctx, tx, ty, fillW, th, th / 2);
    ctx.clip();
    ctx.fillStyle = brandGradient(ctx, tx, ty, tx + tw, ty);
    ctx.fillRect(tx, ty, fillW, th);
    ctx.restore();
  }
}

// ── drawStatCard — text-only: small gray label over big white value ─────────
function drawStatCard(ctx, x, y, w, h, label, value) {
  cardBase(ctx, x, y, w, h);
  const px = x + 34;

  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.font    = f(26, 'bold');
  ctx.fillStyle = C.labelGray;
  ctx.fillText(label, px, y + 64);

  ctx.font    = f(40);
  ctx.fillStyle = C.white;
  ctx.fillText(String(value), px, y + 120);
}

// ── drawHexBadge — manual hexagon (60° vertices) + "+" or lock icon ─────────
function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (60 * i + 30); // pointy-top hexagon
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function traceHexPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// ── drawHexImage — equipped custom badge: image clipped INSIDE the same
//    hexagon shape, in the same slot (frame stays the light hexagon outline)
function drawHexImage(ctx, cx, cy, r, img) {
  const pts = hexPoints(cx, cy, r);
  ctx.save();
  traceHexPath(ctx, pts);
  ctx.clip();
  // cover-fit the badge art inside the hexagon bounding box
  const side = r * 2;
  const scale = Math.max(side / img.width, side / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();

  // same light frame as unlocked hexagons → identical shape/place
  traceHexPath(ctx, pts);
  ctx.strokeStyle = C.plusLight;
  ctx.lineWidth   = 4;
  ctx.stroke();
}

function drawHexBadge(ctx, cx, cy, r, unlocked) {
  const pts = hexPoints(cx, cy, r);

  traceHexPath(ctx, pts);

  if (unlocked) {
    ctx.strokeStyle = C.plusLight;              // light frame
    ctx.lineWidth   = 4;
    ctx.stroke();

    // "+" — two crossing round-capped lines
    const s = r * 0.44;
    ctx.strokeStyle = C.plusLight;
    ctx.lineWidth   = 5;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s, cy); ctx.lineTo(cx + s, cy);
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s);
    ctx.stroke();
  } else {
    ctx.strokeStyle = C.faintGray;              // fainter frame
    ctx.lineWidth   = 3;
    ctx.stroke();

    // lock — semicircle shackle over a rounded-rect body (raw paths)
    ctx.save();
    ctx.strokeStyle = C.faintGray;
    ctx.lineWidth   = 4;
    const bw = r * 0.72, bh = r * 0.52;
    const bx = cx - bw / 2, by = cy - r * 0.02;
    // shackle: half-circle arc
    ctx.beginPath();
    ctx.arc(cx, by, bw * 0.30, Math.PI, 0, false);
    ctx.stroke();
    // body: rounded rect
    roundRectPath(ctx, bx, by, bw, bh, 6);
    ctx.stroke();
    ctx.restore();
  }
}

// ── drawBadgesSection — full-width card, title + dynamic hex row ─────────────
// badgeImg (optional) — the user's equipped custom badge; drawn in the FIRST
// hexagon slot, same place & same hexagon shape as the built-in badges.
function drawBadgesSection(ctx, x, y, w, h, badges, badgeImg) {
  cardBase(ctx, x, y, w, h);

  ctx.font         = f(34);
  ctx.fillStyle    = C.white;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('BADGES', x + 34, y + 58);

  const list  = Array.isArray(badges) && badges.length ? badges : new Array(6).fill({ unlocked: false });
  const count = Math.max(1, Math.min(8, list.length));
  // Bigger hexagons — user asked for clearly visible badges (was 42).
  // 8 hexes at r=52 still fit: 8*104 + 7*gap = 1034px inner width.
  const r     = 52;
  const inner = w - 68;
  const gap   = count > 1 ? (inner - count * r * 2) / (count - 1) : 0;
  const cy    = y + 118 + (h - 118) / 2;

  for (let i = 0; i < count; i++) {
    const cx = x + 34 + r + i * (r * 2 + gap);
    if (i === 0 && badgeImg) drawHexImage(ctx, cx, cy, r, badgeImg);
    else drawHexBadge(ctx, cx, cy, r, !!list[i].unlocked);
  }
}

// ── Avatar fetch with cache + graceful failure ───────────────────────────────
const avatarCache = new Map(); // url → { buf, at }
const AVATAR_TTL  = 10 * 60 * 1000;

async function fetchAvatar(url) {
  if (!url) return null;
  const hit = avatarCache.get(url);
  if (hit && Date.now() - hit.at < AVATAR_TTL) return hit.buf;

  try {
    const ctrl = new AbortController();
    const t    = setTimeout(() => ctrl.abort(), 6000);
    const res  = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (avatarCache.size > 100) avatarCache.clear();
    avatarCache.set(url, { buf, at: Date.now() });
    return buf;
  } catch {
    return null; // never fail the command over an avatar
  }
}

// ── truncate to width ────────────────────────────────────────────────────────
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}

/**
 * renderProfileCard(userData) → PNG Buffer
 * userData: { name, username, status, avatarUrl, totalXP, currentXP, maxXP,
 *             level, rep, rank, badges: [{ unlocked }],
 *             backgroundUrl?, color?: { type, colors[1..3] }, badgeImage? }
 * backgroundUrl — optional image drawn behind the card (dark overlay applied)
 * color         — optional equipped color skin; replaces the brand gradient
 * badgeImage    — optional equipped badge art; fills the FIRST hexagon slot
 */
async function renderProfileCard(userData) {
  const { createCanvas, loadImage } = require('canvas');
  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx    = canvas.getContext('2d');

  // 0 — fetch every remote image FIRST (all awaits before any drawing, so
  //     the per-render skin state can never leak between concurrent renders)
  let bgImg = null;
  if (userData.backgroundUrl) {
    try {
      const bgBuf = await fetchAvatar(userData.backgroundUrl);
      if (bgBuf) bgImg = await loadImage(bgBuf);
    } catch { bgImg = null; } // background failure never fails the card
  }

  let badgeImg = null;
  if (userData.badgeImage) {
    try {
      const bBuf = await fetchAvatar(userData.badgeImage);
      if (bBuf) badgeImg = await loadImage(bBuf);
    } catch { badgeImg = null; } // badge failure never fails the card
  }

  let img = null;
  try {
    const buf = await fetchAvatar(userData.avatarUrl);
    if (buf) img = await loadImage(buf);
  } catch { img = null; }

  // activate the skin, then draw (synchronous from here on)
  activeStops    = resolveStops(userData.color);
  activeHasBgImg = !!bgImg;

  // 1 — background: equipped image (cover + dark overlay) or full black
  if (bgImg) {
    drawCover(ctx, bgImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.60)';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const shade = ctx.createLinearGradient(0, 0, 0, CANVAS_SIZE);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.15)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.40)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  } else {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }

  // 2 — decorative diagonal ribbons (top-right corner only)
  drawTopRightRibbons(ctx);

  // 3 — avatar (230×230 @ 76,76, 22px radius, 6px brand gradient frame)
  //     (image was already fetched in step 0 — before the skin was activated)
  drawAvatar(ctx, img, MARGIN, MARGIN, 230, 22, (userData.name || userData.username || 'U').trim().charAt(0));

  // 4 — name (bold, white) + username subtitle
  const nameX = 380, nameMaxW = 1178 - nameX - 300;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = f(68);
  ctx.fillStyle = C.white;
  ctx.fillText(fitText(ctx, userData.name || userData.username || 'Unknown', nameMaxW), nameX, 168);
  ctx.font = f(34, 'normal');
  ctx.fillStyle = C.subGray;
  ctx.fillText(fitText(ctx, userData.username ? `@${userData.username}` : '', nameMaxW), nameX, 220);

  // 5 — online pill (dynamic width)
  drawOnlineBadge(ctx, nameX, 244, userData.status === 'online');

  // 6 — TOTAL XP block (right aligned)
  drawTotalXP(ctx, 1178, userData.totalXP);

  // 7 — XP bar card
  drawXPBar(ctx, MARGIN, 360, 1178 - MARGIN, 158, userData.currentXP, userData.maxXP);

  // 8 — stat cards: LEVEL + REP row, then RANK full width
  const rowY = 556, cardH = 150, gap = 30;
  const halfW = (1178 - MARGIN - gap) / 2;
  drawStatCard(ctx, MARGIN, rowY, halfW, cardH, 'LEVEL', Number(userData.level || 0));
  drawStatCard(ctx, MARGIN + halfW + gap, rowY, halfW, cardH, 'REP', Number(userData.rep || 0));
  drawStatCard(ctx, MARGIN, rowY + cardH + 38, 1178 - MARGIN, cardH, 'RANK',
    userData.rank ? `#${Number(userData.rank)}` : '—');

  // 9 — badges section (dynamic unlocked/locked + optional equipped badge art)
  drawBadgesSection(ctx, MARGIN, 932, 1178 - MARGIN, 1178 - 932, userData.badges, badgeImg);

  return canvas.toBuffer('image/png');
}

module.exports = { renderProfileCard };
