import React, { createContext, useContext, useState } from "react";
import { Check, Copy, Info, TriangleAlert, Lightbulb } from "lucide-react";
import { ORANGE, DARK, DARK_CARD, GRAY_CARD } from "../constants";

/* ── Docs UI context ──────────────────────────────────────────────
   The docs shell (index.tsx) wraps page content with <DocsUIProvider>
   so the shared primitives below can localize callout titles without
   any section file knowing about them. */
interface DocsUIState {
  isAr: boolean;
  isDark: boolean;
}
const DocsUIContext = createContext<DocsUIState>({ isAr: false, isDark: true });
export function DocsUIProvider({
  isAr,
  isDark,
  children,
}: DocsUIState & { children: React.ReactNode }) {
  return (
    <DocsUIContext.Provider value={{ isAr, isDark }}>
      {children}
    </DocsUIContext.Provider>
  );
}

export function Badge({
  children,
  color = ORANGE,
}: {
  children: string;
  color?: string;
}) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border"
      style={{
        color,
        background: "color-mix(in srgb, currentColor 10%, transparent)",
        borderColor: "color-mix(in srgb, currentColor 26%, transparent)",
      }}
    >
      {children}
    </span>
  );
}

/* Mintlify-style code block: dark canvas in both themes, header with the
   language label and a copy button, hairline separators. */
export function CodeBlock({
  code,
  lang = "bash",
}: {
  code: string;
  lang?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div
      className="rounded-xl overflow-hidden my-5 border"
      style={{ background: "var(--docs-code-bg)", borderColor: "rgba(255,255,255,0.08)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{
          background: "var(--docs-code-header)",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <span
          className="text-[11px] font-medium tracking-wide"
          style={{ color: "rgba(255,255,255,0.45)" }}
        >
          {lang}
        </span>
        <button
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy"}
          className="flex items-center gap-1.5 text-[11px] font-medium transition-colors hover:text-white"
          style={{ color: copied ? "#4ADE80" : "rgba(255,255,255,0.55)" }}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        className="px-5 py-4 text-[13px] font-mono overflow-x-auto leading-relaxed text-start"
        dir="ltr"
        style={{ color: "var(--docs-code-text)" }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* Mintlify admonitions: soft tinted canvas, colored lucide icon, bold title. */
export function InfoBox({
  type = "info",
  children,
}: {
  type?: "info" | "warn" | "tip";
  children: any;
}) {
  const { isAr } = useContext(DocsUIContext);
  const styles = {
    info: { color: "#3B82F6", icon: Info, title: isAr ? "معلومة" : "Note" },
    warn: { color: "#F59E0B", icon: TriangleAlert, title: isAr ? "تنبيه" : "Warning" },
    tip: { color: "#10B981", icon: Lightbulb, title: isAr ? "نصيحة" : "Tip" },
  }[type] || { color: "#3B82F6", icon: Info, title: isAr ? "معلومة" : "Note" };
  const Icon = styles.icon;
  return (
    <div
      className="rounded-xl p-4 my-5 flex gap-3"
      style={{
        background: `color-mix(in srgb, ${styles.color} 8%, transparent)`,
        border: `1px solid color-mix(in srgb, ${styles.color} 26%, transparent)`,
      }}
    >
      <Icon
        className="w-[18px] h-[18px] flex-shrink-0 mt-0.5"
        style={{ color: styles.color }}
      />
      <div className="text-sm leading-relaxed min-w-0">
        <p className="font-semibold mb-1" style={{ color: styles.color }}>
          {styles.title}
        </p>
        <div style={{ color: "var(--docs-text)" }}>{children}</div>
      </div>
    </div>
  );
}

/* h2 with a stable id + data marker — the docs shell queries these to
   build the right-hand "On this page" table of contents. */
export function SectionTitle({ children }: { children: string }) {
  const id = React.useId().replace(/[^a-zA-Z0-9-]/g, "h");
  return (
    <h2
      id={id}
      data-doc-toc=""
      className="group text-xl font-bold mt-10 mb-3 scroll-mt-24"
      style={{ color: DARK, letterSpacing: "-0.3px" }}
    >
      {children}
    </h2>
  );
}

export function Para({ children }: { children: any }) {
  return (
    <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--docs-sub)" }}>
      {children}
    </p>
  );
}

import * as Icons from "lucide-react";
const EMOJI_MAP: Record<string, string> = {
  "🤖": "Bot",
  "⚡": "Zap",
  "🛡️": "Shield",
  "📊": "BarChart2",
  "🌐": "Globe",
  "💬": "MessageSquare",
  "⭐": "Star",
  "📝": "FileText",
  "🔊": "Volume2",
  "📁": "Folder",
  "🎭": "Drama",
  "🎨": "Palette",
  "🔑": "Key",
  "📌": "Pin",
  "🎙️": "Mic",
  "✏️": "Pencil",
  "📩": "Mail",
  "🆓": "Sparkles",
  "📍": "MapPin",
  "📨": "Send",
  "📣": "Megaphone",
  "🔕": "BellOff",
  "✅": "CheckCircle",
  "⚙️": "Settings",
  "🔒": "Lock",
  "🖼️": "Image",
  "⚠️": "AlertTriangle",
  "▶️": "Play",
  "⏭️": "SkipForward",
  "🏷️": "Tag",
  "✍️": "PenTool",
  "⬆️": "ArrowUp",
  "👋": "Hand",
  "🛡": "Shield",
  "🔧": "Wrench",
  "🔐": "Lock",
};
function EmojiIcon({
  emoji,
  className,
}: {
  emoji: string;
  className?: string;
}) {
  const iconName = EMOJI_MAP[emoji];
  if (!iconName) return <span className={className}>{emoji}</span>;
  const IconComp = (Icons as any)[iconName];
  if (!IconComp) return <span className={className}>{emoji}</span>;
  return <IconComp className={className} style={{ color: ORANGE }} />;
}

/* Bordered list-row card (Mintlify "card" style): quiet canvas, hairline
   border, icon tile, hover glides the border to the accent. */
export function ActionCard({
  icon,
  title,
  desc,
  badge,
}: {
  icon: string;
  title: string;
  desc: string;
  badge?: string;
}) {
  return (
    <div
      className="rounded-xl p-4 mb-3 flex gap-3 items-start border transition-colors duration-200 hover:border-[var(--docs-accent)]"
      style={{ background: GRAY_CARD, borderColor: "var(--docs-border)" }}
    >
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: "var(--docs-accent-soft)" }}
      >
        <EmojiIcon emoji={icon} className="w-[18px] h-[18px] flex-shrink-0" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <p className="font-bold text-sm" style={{ color: DARK }}>
            {title}
          </p>
          {badge && <Badge>{badge}</Badge>}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "var(--docs-sub)" }}>
          {desc}
        </p>
      </div>
    </div>
  );
}

export function GridCards({
  items,
}: {
  items: { icon: string; title: string; desc: string }[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-5">
      {items.map((item, i) => (
        <div
          key={i}
          className="rounded-xl p-4 border transition-colors duration-200 hover:border-[var(--docs-accent)]"
          style={{ background: GRAY_CARD, borderColor: "var(--docs-border)" }}
        >
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ background: "var(--docs-accent-soft)" }}
          >
            <EmojiIcon emoji={item.icon} className="w-[18px] h-[18px]" />
          </div>
          <p className="font-bold text-sm mt-3 mb-1" style={{ color: DARK }}>
            {item.title}
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--docs-sub)" }}>
            {item.desc}
          </p>
        </div>
      ))}
    </div>
  );
}

export { DARK_CARD };
