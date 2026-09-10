import { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { useLocation, useParams, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  Sun,
  Moon,
  FileText,
} from "lucide-react"; // micro-affordances + Sun/Moon pair (dashboard precedent)
import {
  Search as GlassSearch,
  CheckCircle,
  XCircle,
} from "@/components/ui/glass-icons";
import { AgentChartBlock, AgentSvgBlock, type ChartRow, type ChartType } from "@/components/agent-rich-content";
import droxLogo from "../drox.png";
import {
  DARK,
  BG,
  NAV,
  ALL_SECTIONS,
  DOCS_LIGHT,
  DOCS_DARK,
  paletteVars,
  type DocCategory,
} from "./constants";
import { CONTENT } from "./content";
import { DocsUIProvider } from "./components/UI";
import { SearchPalette } from "./components/SearchPalette";
import { SelectionToolbar } from "./components/SelectionToolbar";

/* ── Drox Docs — Mintlify-style rebuild ──────────────────────────────
   Top navbar with ⌘K palette + theme toggle · collapsible sidebar groups ·
   centered prose column · right "On this page" TOC with scroll-spy ·
   helpfulness row · prev/next cards · light + dark · RTL aware. */

interface TocItem {
  id: string;
  text: string;
}

/* Articles the Admin Agent added to /docs (served from /api/docs/articles). */
interface AgentArticle {
  slug: string;
  title: string;
  content: string;
  updatedAt: string;
  image?: string;
  fontSize?: string;
}

/* Markdown-lite renderer for agent articles: #/## headings, "-" bullets,
   "1." numbered lists, "---" rules, **bold**, paragraphs. Headings feed the
   right-hand TOC like native pages. */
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
      <ul className="list-disc ps-6 space-y-1.5 leading-relaxed" style={{ color: "var(--docs-text)" }}>
        {trimmed.map((l, j) => (
          <li key={j}>{renderInlineMd(l.replace(/^[-*]\s*/, ""))}</li>
        ))}
      </ul>
    );
  }
  if (trimmed.every((l) => /^\d+[.)]\s*/.test(l))) {
    return (
      <ol className="list-decimal ps-6 space-y-1.5 leading-relaxed" style={{ color: "var(--docs-text)" }}>
        {trimmed.map((l, j) => (
          <li key={j}>{renderInlineMd(l.replace(/^\d+[.)]\s*/, ""))}</li>
        ))}
      </ol>
    );
  }
  return (
    <p className="leading-[1.9]" style={{ color: "var(--docs-text)" }}>
      {renderInlineMd(trimmed.join(" "))}
    </p>
  );
}

/* ── Rich blocks the Admin Agent can add (stats / select / callout / cards /
   steps / image) — parsed from ::: fenced blocks and !image lines. ────── */

function AgentStatsBlock({ rows }: { rows: { value: string; label: string }[] }) {
  if (!rows.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" dir="rtl">
      {rows.map((s, i) => (
        <div
          key={i}
          className="rounded-xl px-3 py-4 text-center"
          style={{ background: "var(--docs-card, color-mix(in srgb, var(--docs-border) 35%, transparent))", border: "1px solid var(--docs-border)" }}
        >
          <div className="text-xl font-extrabold tracking-tight text-emerald-500 sm:text-2xl" dir="auto">{s.value}</div>
          <div className="mt-1 text-[11.5px] font-medium opacity-75" style={{ color: "var(--docs-text)" }} dir="auto">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

function AgentSelectBlock({ items }: { items: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--docs-border)" }}>
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className={i > 0 ? "border-t" : ""} style={{ borderColor: "var(--docs-border)" }}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-start transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
              aria-expanded={isOpen}
            >
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              />
              <span className="flex-1 text-[14px] font-semibold" style={{ color: "var(--docs-text)" }} dir="auto">
                {it.title}
              </span>
            </button>
            {isOpen && (
              <div className="px-3.5 pb-3 pe-10 text-[13.5px] leading-relaxed opacity-85" style={{ color: "var(--docs-text)" }} dir="auto">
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
    <div
      className="flex items-start gap-2.5 rounded-xl px-3.5 py-3"
      style={{ background: s.bg, border: `1px solid ${s.border}` }}
      dir="auto"
    >
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold" style={{ background: s.border, color: "#fff" }}>
        {s.icon}
      </span>
      <span className="text-[13.5px] leading-relaxed" style={{ color: "var(--docs-text)" }}>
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
        <div
          key={i}
          className="rounded-xl px-4 py-3.5"
          style={{ background: "var(--docs-card, color-mix(in srgb, var(--docs-border) 35%, transparent))", border: "1px solid var(--docs-border)" }}
        >
          <div className="text-[14px] font-bold" style={{ color: "var(--docs-text)" }} dir="auto">{c.title}</div>
          <div className="mt-1 text-[12.5px] leading-relaxed opacity-75" style={{ color: "var(--docs-text)" }} dir="auto">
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
          {i < steps.length - 1 && (
            <span className="absolute start-[11px] top-6 h-[calc(100%-16px)] w-px" style={{ background: "var(--docs-border)" }} />
          )}
          <span className="z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-[11px] font-bold text-sky-500">
            {i + 1}
          </span>
          <span className="pt-0.5 text-[13.5px] leading-relaxed" style={{ color: "var(--docs-text)" }} dir="auto">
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
        style={{ border: "1px solid var(--docs-border)", maxHeight: 420 }}
        loading="lazy"
        dir="auto"
      />
      {caption && (
        <figcaption className="mt-1.5 text-center text-[11.5px] opacity-65" style={{ color: "var(--docs-text)" }} dir="auto">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** Parse one `:::tag ... :::` fenced block body into its rich component. */
function parseAgentRichBlock(block: string, key: number): ReactNode | null {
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

function AgentArticleBody({ article }: { article: AgentArticle }) {
  const blocks = (article.content || "").replace(/\r/g, "").split(/\n{2,}/).filter((b) => b.trim());
  let h2Count = 0;
  const fontPx = article.fontSize === "sm" ? 13.5 : article.fontSize === "lg" ? 16 : article.fontSize === "xl" ? 18 : 14.5;
  return (
    <div className="space-y-4" style={{ fontSize: `${fontPx}px` }}>
      {article.image && (
        <img
          src={article.image}
          alt={article.title}
          className="mb-2 aspect-[21/9] w-full rounded-lg object-cover"
          style={{ border: "1px solid var(--docs-border)" }}
          loading="lazy"
        />
      )}
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const first = lines[0].trim();
        /* Rich fenced blocks: :::stats / :::select / :::callout / :::cards / :::steps */
        if (/^:::\s*[a-z]+/i.test(first)) {
          return parseAgentRichBlock(block, i);
        }
        /* Inline image: ![caption](url) or !url */
        const imgMd = first.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMd) {
          return <AgentImageBlock key={i} url={imgMd[2]} caption={imgMd[1] || undefined} />;
        }
        if (/^!\S+$/.test(first) && /^!https?:\/\//.test(first)) {
          return <AgentImageBlock key={i} url={first.slice(1)} />;
        }
        if (/^#{1,6}\s/.test(first)) {
          const id = `agent-h-${h2Count++}`;
          return (
            <div key={i} className={i > 0 ? "pt-3" : undefined}>
              <h2
                id={id}
                data-doc-toc
                className="mb-2 text-[21px] font-bold"
                style={{ color: "var(--docs-text)", letterSpacing: "-0.3px" }}
              >
                {renderInlineMd(first.replace(/^#+\s*/, ""))}
              </h2>
              <AgentLinesBlock lines={lines.slice(1)} />
            </div>
          );
        }
        if (/^(-{3,}|\*{3,})$/.test(first)) {
          return <hr key={i} style={{ borderColor: "var(--docs-border)" }} />;
        }
        return <AgentLinesBlock key={i} lines={lines} />;
      })}
    </div>
  );
}

export default function DocsPage() {
  const params = useParams<{ docId?: string }>();
  const [, navigate] = useLocation();
  const [activeId, setActiveId] = useState(params.docId || "intro");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeTocId, setActiveTocId] = useState<string | null>(null);
  const [helpful, setHelpful] = useState<"yes" | "no" | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [agentArticles, setAgentArticles] = useState<AgentArticle[]>([]);
  const [articlesLoaded, setArticlesLoaded] = useState(false);

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("app-theme") !== "light",
  );
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  const ChevronFwd = isAr ? ChevronLeft : ChevronRight;
  const ChevronBack = isAr ? ChevronRight : ChevronLeft;

  /* Language + theme sync (docs is a standalone page outside the shell). */
  useEffect(() => {
    const langHandler = () =>
      setLang(localStorage.getItem("ui-lang") || "en");
    const themeHandler = (e: Event) =>
      setIsDark((e as CustomEvent).detail?.theme !== "light");
    window.addEventListener("lang-change", langHandler);
    window.addEventListener("app-theme-change", themeHandler);
    return () => {
      window.removeEventListener("lang-change", langHandler);
      window.removeEventListener("app-theme-change", themeHandler);
    };
  }, []);

  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    localStorage.setItem("app-theme", next);
    if (next === "dark")
      document.documentElement.setAttribute("data-app-theme", "dark");
    else document.documentElement.removeAttribute("data-app-theme");
    window.dispatchEvent(
      new CustomEvent("app-theme-change", { detail: { theme: next } }),
    );
    setIsDark(next === "dark");
  };

  /* ⌘K / Ctrl+K opens the palette. */
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  useEffect(() => {
    if (params.docId) setActiveId(params.docId);
  }, [params.docId]);

  /* Agent-managed docs articles (Admin Agent → /api/docs/articles). */
  useEffect(() => {
    let alive = true;
    fetch("/api/docs/articles")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (alive) setAgentArticles(Array.isArray(data?.articles) ? data.articles : []);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setArticlesLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const agentSections = agentArticles.map((a) => ({
    id: `agent-${a.slug}`,
    title: a.title,
    icon: FileText,
  }));
  const mergedNav: DocCategory[] =
    agentSections.length > 0
      ? [...NAV, { label: isAr ? "مستندات الوكيل" : "Agent Docs", sections: agentSections }]
      : NAV;
  const mergedSections = [...ALL_SECTIONS, ...agentSections];

  /* Unknown slug → bounce to the intro page (only once agent articles loaded
     so deep-links to agent articles don't bounce during fetch). */
  useEffect(() => {
    if (articlesLoaded && !mergedSections.some((s) => s.id === activeId)) {
      setActiveId("intro");
      navigate("/docs/intro", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, navigate, articlesLoaded, agentArticles]);

  const activeSection = mergedSections.find((s) => s.id === activeId);
  const activeCategory = mergedNav.find((c) => c.sections.some((s) => s.id === activeId));

  /* Auto-expand the group that owns the active page. */
  useEffect(() => {
    if (activeCategory && closedGroups[activeCategory.label]) {
      setClosedGroups((g) => ({ ...g, [activeCategory.label]: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  function goTo(id: string) {
    setActiveId(id);
    navigate(`/docs/${id}`);
    setMobileMenuOpen(false);
    setHelpful(null);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }

  /* Build the right-hand TOC from the rendered h2 markers. The content
     swap runs inside AnimatePresence mode="wait" (~250ms exit), so wait
     for the new subtree before querying. */
  useEffect(() => {
    setToc([]);
    setActiveTocId(null);
    const t = window.setTimeout(() => {
      const headings = contentRef.current?.querySelectorAll<HTMLElement>(
        "h2[data-doc-toc]",
      );
      if (!headings) return;
      setToc(
        [...headings].map((h) => ({ id: h.id, text: h.textContent || "" })),
      );
    }, 340);
    return () => window.clearTimeout(t);
  }, [activeId]);

  /* Scroll-spy: the last heading above the top offset wins. */
  useEffect(() => {
    if (toc.length === 0) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let current: string | null = null;
        for (const h of toc) {
          const el = document.getElementById(h.id);
          if (el && el.getBoundingClientRect().top <= 128) current = h.id;
        }
        // At (or near) max scroll the last heading can never cross the top
        // threshold — light it up anyway, like Mintlify does.
        const doc = document.documentElement;
        if (
          window.innerHeight + window.scrollY >=
          doc.scrollHeight - 4
        ) {
          current = toc[toc.length - 1].id;
        }
        setActiveTocId(current);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [toc]);

  const scrollToHeading = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const palette = isDark ? DOCS_DARK : DOCS_LIGHT;

  const SidebarBody = (
    <div className="space-y-5">
      {mergedNav.map((cat) => {
        const collapsed = !!closedGroups[cat.label];
        return (
          <div key={cat.label}>
            <button
              onClick={() =>
                setClosedGroups((g) => ({ ...g, [cat.label]: !g[cat.label] }))
              }
              className="w-full flex items-center justify-between px-2 mb-1.5 group"
            >
              <span
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: "var(--docs-sub)" }}
              >
                {cat.label}
              </span>
              <ChevronDown
                className="w-3.5 h-3.5 transition-transform duration-200"
                style={{
                  color: "var(--docs-sub)",
                  transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)",
                }}
              />
            </button>
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-0.5 pb-1">
                    {cat.sections.map((section) => {
                      const Icon = section.icon;
                      const isActive = activeId === section.id;
                      return (
                        <button
                          key={section.id}
                          onClick={() => goTo(section.id)}
                          className="w-full flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13.5px] transition-colors duration-150"
                          style={{
                            background: isActive ? "var(--docs-accent-soft)" : "transparent",
                            color: isActive ? "var(--docs-accent)" : "var(--docs-sub)",
                            fontWeight: isActive ? 600 : 400,
                          }}
                          onMouseEnter={(e) => {
                            if (!isActive) e.currentTarget.style.background = "var(--docs-hover)";
                          }}
                          onMouseLeave={(e) => {
                            if (!isActive) e.currentTarget.style.background = "transparent";
                          }}
                        >
                          <Icon
                            className="w-4 h-4 flex-shrink-0"
                            style={{ color: isActive ? "var(--docs-accent)" : "var(--docs-sub)" }}
                          />
                          <span className="truncate">{section.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );

  const idx = mergedSections.findIndex((s) => s.id === activeId);
  const prev = idx > 0 ? mergedSections[idx - 1] : null;
  const next = idx >= 0 && idx < mergedSections.length - 1 ? mergedSections[idx + 1] : null;

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      style={{
        ...paletteVars(palette),
        background: BG,
        color: DARK,
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
      className="min-h-screen flex flex-col"
    >
      {/* ── Navbar ── */}
      <header
        className="sticky top-0 z-50"
        style={{
          background: "var(--docs-header-bg)",
          backdropFilter: "blur(18px) saturate(1.4)",
          WebkitBackdropFilter: "blur(18px) saturate(1.4)",
          borderBottom: "1px solid var(--docs-border)",
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 h-16 flex items-center gap-3">
          <Link href="/">
            <div className="flex items-center gap-2.5 cursor-pointer">
              <img
                src={droxLogo}
                alt="Drox"
                className="w-10 h-10 object-contain"
              />
              <span
                className="font-bold text-[15px] tracking-tight"
                style={{ color: DARK }}
              >
                Drox
              </span>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-md border"
                style={{ color: "var(--docs-sub)", borderColor: "var(--docs-border)" }}
              >
                Docs
              </span>
            </div>
          </Link>
          <div className="flex-1" />
          {/* ⌘K search pill */}
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden md:flex items-center gap-2.5 rounded-lg px-3 h-9 text-sm transition-colors hover:border-[var(--docs-accent)]"
            style={{
              border: "1px solid var(--docs-border)",
              color: "var(--docs-sub)",
              background: "var(--docs-card)",
              minWidth: 200,
            }}
          >
            <GlassSearch className="w-3.5 h-3.5" />
            <span className="flex-1 text-start">
              {isAr ? "ابحث في المستندات..." : "Search docs..."}
            </span>
            <kbd
              className="text-[10px] px-1.5 py-0.5 rounded-md border font-sans"
              style={{ borderColor: "var(--docs-border)" }}
            >
              ⌘K
            </kbd>
          </button>
          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Search"
            className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ border: "1px solid var(--docs-border)", color: "var(--docs-sub)" }}
          >
            <GlassSearch className="w-4 h-4" />
          </button>
          {/* theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:border-[var(--docs-accent)]"
            style={{ border: "1px solid var(--docs-border)", color: "var(--docs-sub)" }}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link href="/pricing">
            <span
              className="hidden sm:block text-sm cursor-pointer transition-colors hover:opacity-100 px-2"
              style={{ color: "var(--docs-sub)", opacity: 0.9 }}
            >
              {isAr ? "الأسعار" : "Pricing"}
            </span>
          </Link>
          <Link href="/">
            <button
              className="hidden sm:flex items-center gap-1.5 px-4 h-9 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: "var(--docs-accent)", color: "var(--docs-accent-contrast)" }}
            >
              {isAr ? "ابدأ مجاناً" : "Get started"} <ForwardIcon className="w-3.5 h-3.5" />
            </button>
          </Link>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center"
            style={{
              border: "1px solid var(--docs-border)",
              color: "var(--docs-text)",
            }}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <div className="flex flex-1 max-w-[1440px] mx-auto w-full">
        {/* ── Sidebar (desktop) ── */}
        <aside
          className="hidden lg:block w-[248px] flex-shrink-0 sticky top-16 h-[calc(100vh-64px)] overflow-y-auto py-8 px-4"
          style={{ borderInlineEnd: "1px solid var(--docs-border)" }}
        >
          {SidebarBody}
        </aside>

        {/* ── Mobile drawer ── */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[60] lg:hidden"
                style={{ background: "rgba(0,0,0,0.44)" }}
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.div
                initial={{ x: isAr ? 300 : -300 }}
                animate={{ x: 0 }}
                exit={{ x: isAr ? 300 : -300 }}
                transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                className="fixed inset-y-0 start-0 z-[61] lg:hidden w-[288px] overflow-y-auto py-6 px-4"
                style={{
                  background: "var(--docs-bg)",
                  borderInlineEnd: "1px solid var(--docs-border)",
                }}
              >
                <div className="flex items-center justify-between mb-5 px-2">
                  <img src={droxLogo} alt="Drox" className="w-9 h-9 object-contain" />
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ border: "1px solid var(--docs-border)", color: "var(--docs-text)" }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {SidebarBody}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* ── Content ── */}
        <main className="flex-1 min-w-0 flex justify-center">
          <div className="w-full max-w-[768px] px-6 lg:px-10 py-10">
            {/* Breadcrumb */}
            <div
              className="flex items-center gap-1.5 text-xs mb-7 flex-wrap"
              style={{ color: "var(--docs-sub)" }}
            >
              <Link href="/docs" onClick={() => goTo("intro")}>
                <span className="cursor-pointer transition-colors hover:text-[var(--docs-accent)]">
                  {isAr ? "المستندات" : "Docs"}
                </span>
              </Link>
              <ChevronFwd className="w-3 h-3" />
              <span>{activeCategory?.label}</span>
              <ChevronFwd className="w-3 h-3" />
              <span style={{ color: "var(--docs-text)", fontWeight: 600 }}>
                {activeSection?.title}
              </span>
            </div>

            {/* Page header */}
            <div
              className="mb-9 pb-7"
              style={{ borderBottom: "1px solid var(--docs-border)" }}
            >
              <h1
                className="text-[30px] font-bold leading-tight"
                style={{ letterSpacing: "-0.6px", color: DARK }}
              >
                {activeSection?.title}
              </h1>
            </div>

            {/* Content */}
            <div ref={contentRef}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <DocsUIProvider isAr={isAr} isDark={isDark}>
                    {activeId.startsWith("agent-") ? (
                      <AgentArticleBody
                        article={
                          agentArticles.find((a) => `agent-${a.slug}` === activeId) ?? {
                            slug: "",
                            title: "",
                            content: "",
                            updatedAt: "",
                          }
                        }
                      />
                    ) : (
                      CONTENT[activeId] || (
                        <p className="text-sm" style={{ color: "var(--docs-sub)" }}>
                          {isAr
                            ? "هذا المستند قيد الإعداد. تحقق مرة أخرى قريباً."
                            : "This page is being prepared. Check back soon."}
                        </p>
                      )
                    )}
                  </DocsUIProvider>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Feedback */}
            <div
              className="flex items-center gap-3 mt-14 pt-6 flex-wrap"
              style={{ borderTop: "1px solid var(--docs-border)" }}
            >
              {helpful === null ? (
                <>
                  <span className="text-[13px]" style={{ color: "var(--docs-sub)" }}>
                    {isAr ? "هل كانت هذه الصفحة مفيدة؟" : "Was this page helpful?"}
                  </span>
                  <button
                    onClick={() => setHelpful("yes")}
                    aria-label={isAr ? "نعم" : "Yes"}
                    className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:border-[var(--docs-accent)]"
                    style={{ border: "1px solid var(--docs-border)", color: "var(--docs-sub)" }}
                  >
                    <CheckCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setHelpful("no")}
                    aria-label={isAr ? "لا" : "No"}
                    className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:border-[var(--docs-accent)]"
                    style={{ border: "1px solid var(--docs-border)", color: "var(--docs-sub)" }}
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <span className="text-[13px]" style={{ color: "var(--docs-accent)", fontWeight: 600 }}>
                  {isAr ? "شكراً لردّك!" : "Thanks for your feedback!"}
                </span>
              )}
            </div>

            {/* Prev / Next */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
              {prev ? (
                <button
                  onClick={() => goTo(prev.id)}
                  className="group rounded-xl p-4 text-start border transition-colors duration-200 hover:border-[var(--docs-accent)]"
                  style={{ background: "var(--docs-card)", borderColor: "var(--docs-border)" }}
                >
                  <span
                    className="flex items-center gap-1 text-[11px] mb-1"
                    style={{ color: "var(--docs-sub)" }}
                  >
                    <ChevronBack className="w-3 h-3" />
                    {isAr ? "السابق" : "Previous"}
                  </span>
                  <span className="block text-sm font-semibold" style={{ color: DARK }}>
                    {prev.title}
                  </span>
                </button>
              ) : (
                <div />
              )}
              {next && (
                <button
                  onClick={() => goTo(next.id)}
                  className="group rounded-xl p-4 text-end border transition-colors duration-200 hover:border-[var(--docs-accent)]"
                  style={{ background: "var(--docs-card)", borderColor: "var(--docs-border)" }}
                >
                  <span
                    className="flex items-center gap-1 text-[11px] mb-1 justify-end"
                    style={{ color: "var(--docs-sub)" }}
                  >
                    {isAr ? "التالي" : "Next"}
                    <ChevronFwd className="w-3 h-3" />
                  </span>
                  <span className="block text-sm font-semibold" style={{ color: DARK }}>
                    {next.title}
                  </span>
                </button>
              )}
            </div>
          </div>
        </main>

        {/* ── Right TOC (wide screens) ── */}
        {toc.length > 0 && (
          <aside
            className="hidden 2xl:block w-[236px] flex-shrink-0 sticky top-16 h-[calc(100vh-64px)] overflow-y-auto py-10 pe-6"
          >
            <p
              className="text-[11px] font-bold uppercase tracking-widest mb-3"
              style={{ color: "var(--docs-sub)" }}
            >
              {isAr ? "في هذه الصفحة" : "On this page"}
            </p>
            <div className="space-y-0.5" style={{ borderInlineStart: "1px solid var(--docs-border)" }}>
              {toc.map((h) => {
                const isActive = activeTocId === h.id;
                return (
                  <button
                    key={h.id}
                    onClick={() => scrollToHeading(h.id)}
                    className="block w-full text-start text-[13px] leading-snug py-1.5 ps-3 transition-colors truncate"
                    style={{
                      color: isActive ? "var(--docs-accent)" : "var(--docs-sub)",
                      fontWeight: isActive ? 600 : 400,
                      borderInlineStart: `1px solid ${isActive ? "var(--docs-accent)" : "transparent"}`,
                      marginTop: -1,
                    }}
                  >
                    {h.text}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* ⌘K palette */}
      <SearchPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelect={goTo}
        isAr={isAr}
        isDark={isDark}
      />

      {/* select text → copy / send to AI */}
      <SelectionToolbar isAr={isAr} dark={isDark} />
    </div>
  );
}
