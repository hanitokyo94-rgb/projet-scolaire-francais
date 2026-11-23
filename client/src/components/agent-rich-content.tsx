import { useId, useState, type ReactNode } from "react";

/* ── Agent rich content renderer ─────────────────────────────────────────
   Shared renderer for the Admin Agent's markdown-lite + rich blocks:
   :::stats / :::select / :::callout / :::cards / :::steps / :::chart /
   :::svg plus ![caption](url) images, headings, bullets and paragraphs.
   Used by the /blog reader page; chart + svg blocks are also imported by
   the /docs renderer. Styling falls back gracefully via currentColor when
   the --docs-* variables are not defined. ────────────────────────────── */

const BORDER = "var(--docs-border, color-mix(in srgb, currentColor 16%, transparent))";
const TEXT = "var(--docs-text, currentColor)";
const CARD = "var(--docs-card, color-mix(in srgb, currentColor 6%, transparent))";

const CHART_COLORS = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ef4444", "#06b6d4", "#84cc16", "#ec4899"];

function renderInlineMd(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function AgentLinesBlock({ lines }: { lines: string[] }) {
  const trimmed = lines.map((l) => l.trim()).filter(Boolean);
  if (trimmed.length === 0) return null;
  if (trimmed.every((l) => /^[-*]\s+/.test(l))) {
    return (
      <ul className="list-disc space-y-1.5 ps-6 leading-relaxed" style={{ color: TEXT }}>
        {trimmed.map((l, j) => (
          <li key={j}>{renderInlineMd(l.replace(/^[-*]\s*/, ""))}</li>
        ))}
      </ul>
    );
  }
  if (trimmed.every((l) => /^\d+[.)]\s*/.test(l))) {
    return (
      <ol className="list-decimal space-y-1.5 ps-6 leading-relaxed" style={{ color: TEXT }}>
        {trimmed.map((l, j) => (
          <li key={j}>{renderInlineMd(l.replace(/^\d+[.)]\s*/, ""))}</li>
        ))}
      </ol>
    );
  }
  return (
    <p className="leading-[1.9]" style={{ color: TEXT }}>
      {renderInlineMd(trimmed.join(" "))}
    </p>
  );
}

function AgentStatsBlock({ rows }: { rows: { value: string; label: string }[] }) {
  if (!rows.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" dir="rtl">
      {rows.map((s, i) => (
        <div key={i} className="rounded-xl px-3 py-4 text-center" style={{ background: CARD, border: `1px solid ${BORDER}` }}>
          <div className="text-xl font-extrabold tracking-tight text-emerald-500 sm:text-2xl" dir="auto">
            {s.value}
          </div>
          <div className="mt-1 text-[11.5px] font-medium opacity-75" style={{ color: TEXT }} dir="auto">
            {s.label}
          </div>
        </div>
      ))}
    </div>
  );
}

function AgentSelectBlock({ items }: { items: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <div className="overflow-hidden rounded-xl" style={{ border: `1px solid ${BORDER}` }}>
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className={i > 0 ? "border-t" : ""} style={{ borderColor: BORDER }}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-start transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
              aria-expanded={isOpen}
            >
              <span
                className={`text-[11px] opacity-60 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                aria-hidden
              >
                ▾
              </span>
              <span className="flex-1 text-[14px] font-semibold" style={{ color: TEXT }} dir="auto">
                {it.title}
              </span>
            </button>
            {isOpen && (
              <div className="px-3.5 pb-3 pe-10 text-[13.5px] leading-relaxed opacity-85" style={{ color: TEXT }} dir="auto">
                {renderInlineMd(it.body)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const CALLOUT_STYLES: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  info: { bg: "rgba(56,132,255,0.08)", border: "rgba(56,132,255,0.35)", text: "#4f9cf9", icon: "ℹ" },
  warn: { bg: "rgba(245,158,11,0.09)", border: "rgba(245,158,11,0.4)", text: "#f59e0b", icon: "⚠" },
  success: { bg: "rgba(16,185,129,0.09)", border: "rgba(16,185,129,0.4)", text: "#10b981", icon: "✓" },
  danger: { bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.4)", text: "#ef4444", icon: "✕" },
};

function AgentCalloutBlock({ type, text }: { type: string; text: string }) {
  const s = CALLOUT_STYLES[type] ?? CALLOUT_STYLES.info;
  return (
    <div className="flex items-start gap-2.5 rounded-xl px-3.5 py-3" style={{ background: s.bg, border: `1px solid ${s.border}` }} dir="auto">
      <span
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
        style={{ background: s.border, color: "#fff" }}
      >
        {s.icon}
      </span>
      <span className="text-[13.5px] leading-relaxed" style={{ color: TEXT }}>
        {renderInlineMd(text)}
      </span>
    </div>
  );
}

function AgentCardsBlock({ cards }: { cards: { title: string; desc: string }[] }) {
  if (!cards.length) return null;
  return (
    <div className="grid gap-2.5 sm:grid-cols-2" dir="rtl">
      {cards.map((c, i) => (
        <div key={i} className="rounded-xl px-4 py-3.5" style={{ background: CARD, border: `1px solid ${BORDER}` }}>
          <div className="text-[14px] font-bold" style={{ color: TEXT }} dir="auto">
            {c.title}
          </div>
          <div className="mt-1 text-[12.5px] leading-relaxed opacity-75" style={{ color: TEXT }} dir="auto">
            {renderInlineMd(c.desc)}
          </div>
        </div>
      ))}
    </div>
  );
}

function AgentStepsBlock({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return (
    <div className="space-y-0" dir="rtl">
      {steps.map((st, i) => (
        <div key={i} className="relative flex gap-3 pb-4 last:pb-0">
          {i < steps.length - 1 && <span className="absolute start-[11px] top-6 h-[calc(100%-16px)] w-px" style={{ background: BORDER }} />}
          <span className="z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-[11px] font-bold text-orange-500">
            {i + 1}
          </span>
          <span className="pt-0.5 text-[13.5px] leading-relaxed" style={{ color: TEXT }} dir="auto">
            {renderInlineMd(st)}
          </span>
        </div>
      ))}
    </div>
  );
}

function AgentImageBlock({ url, caption }: { url: string; caption?: string }) {
  return (
    <figure className="m-0">
      <img
        src={url}
        alt={caption || "صورة توضيحية"}
        className="w-full rounded-xl object-cover"
        style={{ border: `1px solid ${BORDER}`, maxHeight: 460 }}
        loading="lazy"
        dir="auto"
      />
      {caption && (
        <figcaption className="mt-1.5 text-center text-[11.5px] opacity-65" style={{ color: TEXT }} dir="auto">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/* ── Chart block: real SVG charts from :::chart <type> <title> + rows ──── */

export type ChartRow = { label: string; value: number };
export type ChartType = "bar" | "line" | "area" | "pie" | "donut" | "progress";

const CHART_TYPE_LABEL: Record<ChartType, string> = {
  bar: "أعمدة",
  line: "خط",
  area: "مساحة",
  pie: "دائري",
  donut: "حلقي",
  progress: "نسب",
};

function fmtNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 100) / 100);
}

function ChartFrame({ type, title, children }: { type: ChartType; title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl px-4 py-4" style={{ background: CARD, border: `1px solid ${BORDER}` }} dir="rtl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="text-[13.5px] font-bold" style={{ color: TEXT }} dir="auto">
          {title || `رسم ${CHART_TYPE_LABEL[type]}`}
        </div>
        <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-medium text-orange-600 dark:text-orange-400">
          {CHART_TYPE_LABEL[type]}
        </span>
      </div>
      {children}
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function BarChart({ rows }: { rows: ChartRow[] }) {
  const W = 560;
  const H = 300;
  const padL = 44;
  const padR = 12;
  const padT = 26;
  const padB = 44;
  const max = Math.max(...rows.map((r) => r.value), 1) * 1.12;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const step = iw / rows.length;
  const barW = Math.min(46, step * 0.58);
  const ticks = 4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (max / ticks) * i;
        const y = padT + ih - (v / max) * ih;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} stroke={BORDER} strokeDasharray={i === 0 ? undefined : "3 4"} />
            <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill={TEXT} opacity="0.55">
              {fmtNum(Math.round(v * 100) / 100)}
            </text>
          </g>
        );
      })}
      {rows.map((r, i) => {
        const h = (r.value / max) * ih;
        const x = padL + step * i + (step - barW) / 2;
        const y = padT + ih - h;
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={Math.max(h, 2)} rx={5} fill={CHART_COLORS[i % CHART_COLORS.length]} opacity="0.92" />
            <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={TEXT} opacity="0.85">
              {fmtNum(r.value)}
            </text>
            <text x={x + barW / 2} y={H - padB + 16} textAnchor="middle" fontSize="10.5" fill={TEXT} opacity="0.7">
              {truncate(r.label, 12)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LineAreaChart({ rows, area }: { rows: ChartRow[]; area: boolean }) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const W = 560;
  const H = 300;
  const padL = 44;
  const padR = 16;
  const padT = 22;
  const padB = 40;
  const max = Math.max(...rows.map((r) => r.value), 1) * 1.15;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const pts = rows.map((r, i) => ({
    x: padL + (rows.length === 1 ? iw / 2 : (i / (rows.length - 1)) * iw),
    y: padT + ih - (r.value / max) * ih,
    r,
  }));
  const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `M ${padL},${padT + ih} L ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ")} L ${padL + iw},${padT + ih} Z`;
  const ticks = 4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      <defs>
        <linearGradient id={`ag-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={CHART_COLORS[1]} stopOpacity="0.35" />
          <stop offset="100%" stopColor={CHART_COLORS[1]} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (max / ticks) * i;
        const y = padT + ih - (v / max) * ih;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} stroke={BORDER} strokeDasharray={i === 0 ? undefined : "3 4"} />
            <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill={TEXT} opacity="0.55">
              {fmtNum(Math.round(v * 100) / 100)}
            </text>
          </g>
        );
      })}
      {area && <path d={areaPath} fill={`url(#ag-${gid})`} />}
      <polyline points={poly} fill="none" stroke={CHART_COLORS[1]} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4" fill={CHART_COLORS[1]} stroke="var(--docs-card, transparent)" strokeWidth="2" />
          <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={TEXT} opacity="0.85">
            {fmtNum(p.r.value)}
          </text>
          <text x={p.x} y={H - padB + 16} textAnchor="middle" fontSize="10.5" fill={TEXT} opacity="0.7">
            {truncate(p.r.label, 12)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function PieDonutChart({ rows, donut }: { rows: ChartRow[]; donut: boolean }) {
  const total = rows.reduce((m, r) => m + Math.max(r.value, 0), 0) || 1;
  const cx = 130;
  const cy = 125;
  const R = 92;
  const inner = donut ? 56 : 0;
  let acc = -90;
  const wedges = rows.map((r, i) => {
    const frac = Math.max(r.value, 0) / total;
    const a0 = acc;
    const a1 = acc + frac * 360;
    acc = a1;
    const rad = (a: number) => (a * Math.PI) / 180;
    const x0 = cx + R * Math.cos(rad(a0));
    const y0 = cy + R * Math.sin(rad(a0));
    const x1 = cx + R * Math.cos(rad(a1));
    const y1 = cy + R * Math.sin(rad(a1));
    const large = a1 - a0 > 180 ? 1 : 0;
    const path =
      inner > 0
        ? `M ${cx + inner * Math.cos(rad(a0))} ${cy + inner * Math.sin(rad(a0))} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} L ${cx + inner * Math.cos(rad(a1))} ${cy + inner * Math.sin(rad(a1))} Z`
        : `M ${cx} ${cy} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`;
    return { path, color: CHART_COLORS[i % CHART_COLORS.length], r, frac };
  });
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row" dir="rtl">
      <svg viewBox="0 0 260 250" className="w-full max-w-[240px] shrink-0" role="img">
        {wedges.map((w, i) => (
          <path key={i} d={w.path} fill={w.color} stroke="var(--docs-card, transparent)" strokeWidth="2" opacity="0.93" />
        ))}
        {donut && (
          <text x={cx} y={cy + 5} textAnchor="middle" fontSize="18" fontWeight="800" fill={TEXT}>
            {fmtNum(Math.round(total * 100) / 100)}
          </text>
        )}
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {wedges.map((w, i) => (
          <li key={i} className="flex items-center gap-2 text-[12.5px]" style={{ color: TEXT }}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: w.color }} />
            <span className="min-w-0 flex-1 truncate" dir="auto">
              {w.r.label}
            </span>
            <span className="shrink-0 font-bold" dir="ltr">
              {fmtNum(w.r.value)}
            </span>
            <span className="w-11 shrink-0 text-end opacity-60" dir="ltr">
              {Math.round(w.frac * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProgressChart({ rows }: { rows: ChartRow[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-3" dir="rtl">
      {rows.map((r, i) => (
        <div key={i}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[12.5px]" style={{ color: TEXT }}>
            <span className="min-w-0 truncate" dir="auto">
              {r.label}
            </span>
            <span className="shrink-0 font-bold" dir="ltr">
              {fmtNum(r.value)}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full" style={{ background: BORDER }}>
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{ width: `${Math.max((r.value / max) * 100, 2)}%`, background: CHART_COLORS[i % CHART_COLORS.length] }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AgentChartBlock({ type, title, rows }: { type: ChartType; title?: string; rows: ChartRow[] }) {
  if (!rows.length) return null;
  return (
    <ChartFrame type={type} title={title}>
      {type === "bar" && <BarChart rows={rows} />}
      {type === "line" && <LineAreaChart rows={rows} area={false} />}
      {type === "area" && <LineAreaChart rows={rows} area />}
      {(type === "pie" || type === "donut") && <PieDonutChart rows={rows} donut={type === "donut"} />}
      {type === "progress" && <ProgressChart rows={rows} />}
    </ChartFrame>
  );
}

/* ── SVG block: agent-crafted vector art, sanitized before rendering ───── */

export function sanitizeClientSvg(raw: string): string {
  let svg = String(raw ?? "").trim();
  const start = svg.indexOf("<svg");
  if (start === -1) return "";
  svg = svg.slice(start);
  const end = svg.lastIndexOf("</svg>");
  if (end !== -1) svg = svg.slice(0, end + 6);
  return svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script[^>]*\/?\s*>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"');
}

export function AgentSvgBlock({ svg, caption }: { svg: string; caption?: string }) {
  const clean = sanitizeClientSvg(svg);
  if (!clean) return null;
  return (
    <figure className="m-0">
      <div
        className="overflow-hidden rounded-xl px-4 py-5 [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-h-[440px] [&>svg]:max-w-full"
        style={{ background: CARD, border: `1px solid ${BORDER}` }}
        dangerouslySetInnerHTML={{ __html: clean }}
      />
      {caption && (
        <figcaption className="mt-1.5 text-center text-[11.5px] opacity-65" style={{ color: TEXT }} dir="auto">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/* ── Block parsing + the full article body renderer ────────────────────── */

/** Split markdown-lite content into blocks on blank lines, but never inside
    ::: fences (charts / svg / stats … survive their internal newlines). */
export function splitRichBlocks(content: string): string[] {
  const lines = String(content ?? "").replace(/\r/g, "").split("\n");
  const blocks: string[] = [];
  let cur: string[] = [];
  let inFence = false;
  const flush = () => {
    if (cur.length) {
      blocks.push(cur.join("\n"));
      cur = [];
    }
  };
  for (const line of lines) {
    const t = line.trim();
    const fenceStart = !inFence && /^:::\s*\S/.test(t);
    const fenceEnd = inFence && /^:::\s*$/.test(t);
    if (fenceStart) {
      flush();
      inFence = true;
      cur.push(line);
      continue;
    }
    if (fenceEnd) {
      cur.push(line);
      inFence = false;
      flush();
      continue;
    }
    if (!inFence && !t) {
      flush();
      continue;
    }
    cur.push(line);
  }
  flush();
  return blocks.map((b) => b.trim()).filter(Boolean);
}

function parseFenceBlock(block: string, key: number): ReactNode | null {
  const lines = block.split("\n");
  const open = (lines[0] ?? "").trim();
  const m = open.match(/^:::\s*([a-z]+)(?:\s+(\S+))?(?:\s+(.*))?$/i);
  if (!m) return null;
  const tag = m[1].toLowerCase();
  const arg = m[2]?.toLowerCase();
  const rest = (m[3] ?? "").trim();
  const body = lines.slice(1).filter((l) => !/^\s*:::\s*$/.test(l));

  if (tag === "stats") {
    const rows = body
      .map((l) => l.split("|").map((p) => p.trim()))
      .filter((p) => p[0])
      .map((p) => ({ value: p[0], label: p[1] ?? "" }));
    return <AgentStatsBlock key={key} rows={rows} />;
  }
  if (tag === "select") {
    const items: { title: string; body: string }[] = [];
    let cur: { title: string; body: string } | null = null;
    for (const l of body) {
      const q = l.trim().match(/^\?\?\s*(.*)$/);
      if (q) {
        if (cur) items.push(cur);
        cur = { title: q[1], body: "" };
      } else if (cur && l.trim()) {
        cur.body = cur.body ? `${cur.body} ${l.trim()}` : l.trim();
      }
    }
    if (cur) items.push(cur);
    return <AgentSelectBlock key={key} items={items} />;
  }
  if (tag === "callout") {
    return <AgentCalloutBlock key={key} type={arg ?? "info"} text={body.join(" ").trim()} />;
  }
  if (tag === "cards") {
    const cards = body
      .map((l) => l.split("|").map((p) => p.trim()))
      .filter((p) => p[0])
      .map((p) => ({ title: p[0], desc: p[1] ?? "" }));
    return <AgentCardsBlock key={key} cards={cards} />;
  }
  if (tag === "steps") {
    return <AgentStepsBlock key={key} steps={body.map((l) => l.trim()).filter(Boolean)} />;
  }
  if (tag === "chart") {
    const type: ChartType = ["bar", "line", "area", "pie", "donut", "progress"].includes(arg ?? "")
      ? (arg as ChartType)
      : "bar";
    const rows: ChartRow[] = body
      .map((l) => l.split("|").map((p) => p.trim()))
      .filter((p) => p[0])
      .map((p) => ({ label: p[0], value: Number(p[1]?.replace(/[^\d.-]/g, "")) || 0 }));
    return <AgentChartBlock key={key} type={type} title={rest || undefined} rows={rows} />;
  }
  if (tag === "svg") {
    const caption = open.replace(/^:::\s*svg\s*/i, "").trim();
    return <AgentSvgBlock key={key} svg={body.join("\n")} caption={caption || undefined} />;
  }
  return null;
}

export function AgentRichContent({ content, fontSize = 14.5 }: { content: string; fontSize?: number }) {
  const blocks = splitRichBlocks(content);
  return (
    <div className="space-y-4" style={{ fontSize: `${fontSize}px` }}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const first = lines[0].trim();
        if (/^:::\s*[a-z]+/i.test(first)) {
          return parseFenceBlock(block, i);
        }
        const imgMd = first.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMd) {
          return <AgentImageBlock key={i} url={imgMd[2]} caption={imgMd[1] || undefined} />;
        }
        if (/^!https?:\/\/\S+$/.test(first)) {
          return <AgentImageBlock key={i} url={first.slice(1)} />;
        }
        if (/^#{1,6}\s/.test(first)) {
          const level = first.match(/^#+/)?.[0].length ?? 2;
          return (
            <div key={i} className={i > 0 ? "pt-3" : undefined}>
              <h2
                className={`mb-2 font-bold ${level <= 1 ? "text-[24px]" : level === 2 ? "text-[20px]" : "text-[17px]"}`}
                style={{ color: TEXT, letterSpacing: "-0.3px" }}
                dir="auto"
              >
                {renderInlineMd(first.replace(/^#+\s*/, ""))}
              </h2>
              <AgentLinesBlock lines={lines.slice(1)} />
            </div>
          );
        }
        if (/^(-{3,}|\*{3,})$/.test(first)) {
          return <hr key={i} style={{ borderColor: BORDER }} />;
        }
        return <AgentLinesBlock key={i} lines={lines} />;
      })}
    </div>
  );
}
