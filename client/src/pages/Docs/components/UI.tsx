import React, { createContext, useContext, useState } from "react";
import { ChevronDown } from "lucide-react"; // micro-affordance only (dashboard precedent)
import {
  Info, AlertTriangle, Flame, Copy, CheckCircle2, CheckCircle, XCircle,
  Lock, InfinityIcon,
} from "@/components/ui/glass-icons";
import { ORANGE, DARK, GRAY_CARD, DARK_CARD } from "../constants";

/* ── Docs UI context ──────────────────────────────────────────────
   The docs shell (index.tsx) wraps page content with <DocsUIProvider>
   so shared primitives can localize titles without prop drilling. */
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
export const useDocsUI = () => useContext(DocsUIContext);

/* ── Icon tile — the one and only way icons appear in docs ────────
   Glass icon on a soft neutral canvas, exactly like dashboard cards. */
export function IconTile({
  icon: Icon,
  size = 36,
}: {
  icon: any;
  size?: number;
}) {
  return (
    <div
      className="rounded-lg flex items-center justify-center flex-shrink-0"
      style={{
        width: size,
        height: size,
        background: "var(--docs-accent-soft)",
        border: "1px solid var(--docs-border)",
      }}
    >
      <Icon className="w-[18px] h-[18px]" style={{ color: "var(--docs-accent)" }} />
    </div>
  );
}

export function Badge({
  children,
  strong = false,
}: {
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border"
      style={{
        color: strong ? "var(--docs-accent-contrast)" : "var(--docs-text)",
        background: strong ? "var(--docs-accent)" : "var(--docs-accent-soft)",
        borderColor: "var(--docs-border)",
      }}
    >
      {children}
    </span>
  );
}

/* MAX-gated badge with the glass crown-free lock glyph. */
export function ProBadge({ label = "PRO" }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border"
      style={{
        color: "var(--docs-accent)",
        background: "var(--docs-accent-soft)",
        borderColor: "var(--docs-border)",
      }}
    >
      <Lock className="w-3 h-3" /> {label}
    </span>
  );
}

/* Mintlify-style code block: dark canvas in both themes, header with the
   language label and a copy button (glass copy/check glyphs). */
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
      style={{ background: "var(--docs-code-bg)", borderColor: "var(--docs-border)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{
          background: "var(--docs-code-header)",
          borderBottom: "1px solid var(--docs-border)",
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
          style={{ color: copied ? "#FFFFFF" : "rgba(255,255,255,0.55)" }}
        >
          {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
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

/* Mintlify admonitions — strictly achromatic: neutral canvas, glass glyph,
   the tone comes from the icon + title, never from color. */
export function InfoBox({
  type = "info",
  children,
}: {
  type?: "info" | "warn" | "tip";
  children: any;
}) {
  const { isAr } = useDocsUI();
  const styles = {
    info: { icon: Info, title: isAr ? "معلومة" : "Note", border: "var(--docs-border)" },
    warn: { icon: AlertTriangle, title: isAr ? "تنبيه" : "Warning", border: "var(--docs-border)" },
    tip: { icon: Flame, title: isAr ? "نصيحة" : "Tip", border: "var(--docs-border)" },
  }[type] || { icon: Info, title: isAr ? "معلومة" : "Note", border: "var(--docs-border)" };
  const Icon = styles.icon;
  return (
    <div
      className="rounded-xl p-4 my-5 flex gap-3"
      style={{
        background: "var(--docs-card)",
        border: `1px solid ${styles.border}`,
        borderInlineStartWidth: 3,
      }}
    >
      <Icon
        className="w-[18px] h-[18px] flex-shrink-0 mt-0.5"
        style={{ color: "var(--docs-accent)" }}
      />
      <div className="text-sm leading-relaxed min-w-0">
        <p className="font-semibold mb-1" style={{ color: "var(--docs-text)" }}>
          {styles.title}
        </p>
        <div style={{ color: "var(--docs-sub)" }}>{children}</div>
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

/* Bold lead sentence under the H1 — a Mintlify signature. */
export function Lead({ children }: { children: any }) {
  return (
    <p className="text-[15px] leading-relaxed mb-5 font-medium" style={{ color: "var(--docs-text)" }}>
      {children}
    </p>
  );
}

/* Numbered steps with glass number chips. */
export function Steps({
  items,
}: {
  items: { title: string; desc: string }[];
}) {
  return (
    <div className="my-5 space-y-0">
      {items.map((s, i) => (
        <div key={i} className="flex gap-3.5">
          {/* rail */}
          <div className="flex flex-col items-center">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold flex-shrink-0"
              style={{
                background: "var(--docs-accent)",
                color: "var(--docs-accent-contrast)",
              }}
            >
              {i + 1}
            </div>
            {i < items.length - 1 && (
              <div
                className="w-px flex-1 min-h-[26px] my-1"
                style={{ background: "var(--docs-border)" }}
              />
            )}
          </div>
          <div className="pb-6 min-w-0">
            <p className="font-bold text-sm mb-1" style={{ color: DARK }}>
              {s.title}
            </p>
            <p className="text-[13px] leading-relaxed" style={{ color: "var(--docs-sub)" }}>
              {s.desc}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* Bordered list-row card: glass icon tile + title + optional badge. */
export function ActionCard({
  icon,
  title,
  desc,
  badge,
}: {
  icon: any;
  title: string;
  desc: string;
  badge?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl p-4 mb-3 flex gap-3 items-start border transition-colors duration-200 hover:border-[var(--docs-accent)]"
      style={{ background: GRAY_CARD, borderColor: "var(--docs-border)" }}
    >
      <IconTile icon={icon} />
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <p className="font-bold text-sm" style={{ color: DARK }}>
            {title}
          </p>
          {badge}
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
  cols = 2,
}: {
  items: { icon: any; title: string; desc: string; badge?: React.ReactNode }[];
  cols?: 1 | 2 | 3;
}) {
  const colClass =
    cols === 1 ? "grid-cols-1" : cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
  return (
    <div className={`grid grid-cols-1 ${colClass} gap-3 my-5`}>
      {items.map((item, i) => (
        <div
          key={i}
          className="rounded-xl p-4 border transition-colors duration-200 hover:border-[var(--docs-accent)]"
          style={{ background: GRAY_CARD, borderColor: "var(--docs-border)" }}
        >
          <IconTile icon={item.icon} />
          <div className="flex items-center gap-2 mt-3 mb-1 flex-wrap">
            <p className="font-bold text-sm" style={{ color: DARK }}>
              {item.title}
            </p>
            {item.badge}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--docs-sub)" }}>
            {item.desc}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ── Data table — monochrome hairline grid ──────────────────────── */
export function DocTable({
  head,
  rows,
}: {
  head: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <div
      className="rounded-xl overflow-hidden my-5 border text-[13px]"
      style={{ borderColor: "var(--docs-border)" }}
    >
      <table className="w-full border-collapse">
        <thead>
          <tr style={{ background: "var(--docs-card)" }}>
            {head.map((h, i) => (
              <th
                key={i}
                className="text-start font-bold px-3.5 py-2.5 whitespace-nowrap"
                style={{ color: "var(--docs-text)", borderBottom: "1px solid var(--docs-border)" }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ borderTop: i ? "1px solid var(--docs-border)" : "none" }}>
              {r.map((c, j) => (
                <td
                  key={j}
                  className="px-3.5 py-2.5 align-middle"
                  style={{ color: j === 0 ? "var(--docs-text)" : "var(--docs-sub)", fontWeight: j === 0 ? 600 : 400 }}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Cell helpers for DocTable — glass yes / no / locked / unlimited marks. */
export function Yes({ text }: { text?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--docs-text)" }}>
      <CheckCircle className="w-4 h-4" /> {text ?? "نعم"}
    </span>
  );
}
export function No() {
  return (
    <span className="inline-flex items-center gap-1.5" style={{ color: "var(--docs-sub)" }}>
      <XCircle className="w-4 h-4" /> لا
    </span>
  );
}
export function Locked({ text }: { text?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" style={{ color: "var(--docs-sub)" }}>
      <Lock className="w-3.5 h-3.5" /> {text ?? "مقفل"}
    </span>
  );
}
export function Unlimited({ text = "غير محدود" }: { text?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--docs-text)" }}>
      <InfinityIcon className="w-4 h-4" /> {text}
    </span>
  );
}

/* ── FAQ accordion (glass chevron, monochrome) ──────────────────── */
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="my-5 space-y-2.5">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={i}
            className="rounded-xl border overflow-hidden transition-colors duration-200"
            style={{
              background: GRAY_CARD,
              borderColor: isOpen ? "var(--docs-accent)" : "var(--docs-border)",
            }}
          >
            <button
              onClick={() => setOpen(isOpen ? null : i)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-start"
            >
              <span className="font-bold text-[13.5px]" style={{ color: DARK }}>
                {item.q}
              </span>
              <ChevronDown
                className="w-4 h-4 flex-shrink-0 transition-transform duration-200"
                style={{
                  color: "var(--docs-sub)",
                  transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                }}
              />
            </button>
            {isOpen && (
              <div
                className="px-4 pb-4 text-[13px] leading-relaxed"
                style={{ color: "var(--docs-sub)" }}
              >
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* Inline keyboard hint. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      className="inline-block text-[11px] px-1.5 py-0.5 rounded-md border font-mono mx-0.5"
      style={{ borderColor: "var(--docs-border)", color: "var(--docs-text)", background: "var(--docs-card)" }}
    >
      {children}
    </kbd>
  );
}

/* Big call-to-action strip used at the end of onboarding pages. */
export function CtaStrip({
  title,
  desc,
  href,
  label,
  external = false,
}: {
  title: string;
  desc: string;
  href: string;
  label: string;
  external?: boolean;
}) {
  return (
    <div
      className="rounded-2xl p-6 my-6 flex flex-col sm:flex-row items-center gap-4 border"
      style={{
        background: "var(--docs-accent)",
        borderColor: "var(--docs-border)",
      }}
    >
      <div className="flex-1 text-center sm:text-start">
        <p className="font-bold text-base mb-1" style={{ color: "var(--docs-accent-contrast)" }}>
          {title}
        </p>
        <p className="text-sm opacity-70" style={{ color: "var(--docs-accent-contrast)" }}>
          {desc}
        </p>
      </div>
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="flex-shrink-0 px-6 py-3 rounded-full font-bold text-sm transition-all hover:opacity-90"
        style={{
          background: "var(--docs-accent-contrast)",
          color: "var(--docs-accent)",
          textDecoration: "none",
        }}
      >
        {label}
      </a>
    </div>
  );
}

export { DARK_CARD };
