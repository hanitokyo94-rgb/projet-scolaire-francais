import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Eye, Loader2, Lock, Plus, Search, Sparkles as SparklesIcon, Unlock } from "lucide-react";
import {
  Calendar,
  Clock,
  Crown,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Zap,
} from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
import { useToast } from "@/hooks/use-toast";
import { getSession } from "@/lib/auth";
import { useGatePreview, setGatePreview } from "@/hooks/use-gate-preview";
import { DateTimePicker } from "@/components/date-time";
import {
  GATE_PAGES,
  GATE_FEATURES,
  GATE_LIMITS,
  EMPTY_GATES_CONFIG,
  BADGE_COLORS,
  type PremiumGatesConfig,
  type PremiumEvent,
  type GateMode,
  type PageBadgeConfig,
  type PageLockState,
  type EventBannerBg,
} from "@/lib/premium-gates-types";

/* ─────────────────────────── helpers ─────────────────────────── */

const MODES: GateMode[] = ["default", "free", "pro", "max"];

const MODE_META: Record<GateMode, { short: string; full: string; badge: string; active: string; dot: string }> = {
  default: {
    short: "افتراضي", full: "افتراضي (زي ما هو)",
    badge: "bg-white/5 text-[var(--ap-muted)] border-white/10",
    active: "bg-white/10 text-[var(--ap-text)] border-white/25 ring-1 ring-white/20",
    dot: "bg-slate-400",
  },
  free: {
    short: "مجاني", full: "مجانية للجميع",
    badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    active: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40 ring-1 ring-emerald-500/30",
    dot: "bg-emerald-400",
  },
  pro: {
    short: "PRO", full: "PRO فقط",
    badge: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    active: "bg-amber-500/15 text-amber-400 border-amber-500/40 ring-1 ring-amber-500/30",
    dot: "bg-amber-400",
  },
  max: {
    short: "MAX", full: "MAX فقط",
    badge: "bg-violet-500/10 text-violet-400 border-violet-500/30",
    active: "bg-violet-500/15 text-violet-400 border-violet-500/40 ring-1 ring-violet-500/30",
    dot: "bg-violet-400",
  },
};

const FILTERS: { key: "all" | "modified" | GateMode; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "modified", label: "المخصص فقط" },
  { key: "free", label: "مجاني" },
  { key: "pro", label: "PRO" },
  { key: "max", label: "MAX" },
];

const EVENT_PRESETS: { label: string; ms: number }[] = [
  { label: "ساعة", ms: 3600_000 },
  { label: "6 ساعات", ms: 6 * 3600_000 },
  { label: "يوم", ms: 24 * 3600_000 },
  { label: "3 أيام", ms: 3 * 24 * 3600_000 },
  { label: "أسبوع", ms: 7 * 24 * 3600_000 },
  { label: "شهر", ms: 30 * 24 * 3600_000 },
];

function eventStatus(e: PremiumEvent): { label: string; cls: string; live: boolean } {
  const now = Date.now();
  const s = Date.parse(e.startAt);
  const en = Date.parse(e.endAt);
  if (!e.enabled) return { label: "متوقف", cls: "bg-white/5 text-[var(--ap-muted)]", live: false };
  if (now < s) return { label: "قادم", cls: "bg-orange-500/10 text-orange-400", live: false };
  if (now > en) return { label: "منتهي", cls: "bg-white/5 text-[var(--ap-muted)]", live: false };
  return { label: "نشط الآن", cls: "bg-emerald-500/15 text-emerald-400 animate-pulse", live: true };
}

function countdown(iso: string): string {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "انتهى";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 24) return `ينتهي بعد ${Math.floor(h / 24)} يوم و${h % 24} ساعة`;
  if (h >= 1) return `ينتهي بعد ${h} ساعة و${m} دقيقة`;
  return `ينتهي بعد ${m} دقيقة`;
}

function fmt(iso: string) {
  try { return new Date(iso).toLocaleString("ar", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return iso; }
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ───────────────────── mode segmented control ───────────────────── */

function ModeSegment({ value, onChange, label }: { value: GateMode; onChange: (m: GateMode) => void; label?: string }) {
  return (
    <div>
      {label && <div className="text-[10px] font-semibold text-[var(--ap-muted)] mb-1 sm:hidden">{label}</div>}
      <div className="grid grid-cols-4 gap-1 w-full sm:w-auto" role="group">
        {MODES.map((m) => (
          <button key={m} type="button" title={MODE_META[m].full} aria-pressed={value === m}
            onClick={() => onChange(m)}
            className={`min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] font-bold border transition-all whitespace-nowrap ${
              value === m ? MODE_META[m].active : "bg-white/[0.04] text-[var(--ap-muted)] border-white/10 hover:bg-white/10"}`}>
            {MODE_META[m].short}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── main tab ─────────────────────────── */

// Group structure: which pages have child sections (e.g. Welcome → Image/Goodbye/Greet/Boost)
// that should cascade-locked together when the parent page is locked.
const PAGE_GROUPS: { parentId: string; childIds: string[]; childLabel: string }[] = [
  { parentId: "welcome", childIds: ["welcome.image", "welcome.goodbye", "welcome.greet", "welcome.boost"], childLabel: "الأقسام الفرعية للترحيب" },
  { parentId: "suggestions", childIds: ["suggestions.overview", "suggestions.settings"], childLabel: "أقسام الاقتراحات" },
  { parentId: "tickets", childIds: ["tickets.overview"], childLabel: "أقسام التذاكر" },
  { parentId: "applications", childIds: ["applications.submissions", "applications.analytics"], childLabel: "أقسام الطلبات" },
];

/**
 * Section card: per-page lock + badge customizer using a select dropdown
 * per page (instead of separate inputs). When a parent page (e.g. Welcome)
 * is locked, its child sections are listed and individually toggleable.
 */
function PageLocksSection({
  cfg,
  setCfg,
  touch,
}: {
  cfg: PremiumGatesConfig;
  setCfg: React.Dispatch<React.SetStateAction<PremiumGatesConfig>>;
  touch: () => void;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Helpers — operate on the cfg state immutably
  const setLock = (pageId: string, locked: boolean) => {
    setCfg((c) => {
      const locks = [...(c.locks || [])];
      const idx = locks.findIndex((l) => l.pageId === pageId);
      if (idx >= 0) {
        locks[idx] = { ...locks[idx], locked };
      } else {
        locks.push({ pageId, locked });
      }
      // Cascade: when a parent page is locked, also lock its child sections
      // (and free them when the parent is unlocked, unless explicitly set).
      const pages = { ...c.pages };
      if (locked) pages[pageId] = "max";
      // else: keep the existing page mode (admin may still want max but unlocked)
      const group = PAGE_GROUPS.find((g) => g.parentId === pageId);
      if (group) {
        for (const childId of group.childIds) {
          const cidx = locks.findIndex((l) => l.pageId === childId);
          if (locked) {
            // Cascade-lock children that don't have an explicit "unlocked" entry
            if (cidx < 0) {
              locks.push({ pageId: childId, locked: true });
            } else if (locks[cidx].locked === false) {
              // Keep admin's explicit unlock — don't override
            } else {
              locks[cidx] = { ...locks[cidx], locked: true };
            }
          } else {
            // Cascade-unlock children when parent unlocked (unless admin explicitly locked them)
            if (cidx >= 0 && locks[cidx].locked) {
              locks[cidx] = { ...locks[cidx], locked: false };
            }
          }
        }
      }
      return { ...c, locks, pages };
    });
    touch();
  };

  const setLockBadge = (pageId: string, patch: Partial<PageBadgeConfig>) => {
    setCfg((c) => {
      const locks = [...(c.locks || [])];
      const idx = locks.findIndex((l) => l.pageId === pageId);
      if (idx < 0) {
        locks.push({ pageId, locked: true, badge: patch });
      } else {
        locks[idx] = {
          ...locks[idx],
          locked: true, // locking implicitly when customizing badge
          badge: { ...(locks[idx].badge || {}), ...patch },
        };
      }
      return { ...c, locks };
    });
    touch();
  };

  const setLockHint = (pageId: string, hint: string) => {
    setCfg((c) => {
      const locks = [...(c.locks || [])];
      const idx = locks.findIndex((l) => l.pageId === pageId);
      if (idx < 0) {
        locks.push({ pageId, locked: true, hint });
      } else {
        locks[idx] = { ...locks[idx], hint };
      }
      return { ...c, locks };
    });
    touch();
  };

  // Default MAX badge editor
  const setDefaultBadge = (patch: Partial<PageBadgeConfig>) => {
    setCfg((c) => ({ ...c, defaultMaxBadge: { ...(c.defaultMaxBadge || {}), ...patch } }));
    touch();
  };

  // Filtered pages by search
  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GATE_PAGES;
    return GATE_PAGES.filter((p) => p.ar.includes(q) || p.en.toLowerCase().includes(q) || p.id.includes(q));
  }, [query]);

  // Aggregate stats
  const lockedCount = cfg.locks?.filter((l) => l.locked).length ?? 0;
  const customizedCount = cfg.locks?.filter((l) => l.badge && Object.keys(l.badge).length > 0).length ?? 0;

  return (
    <div className="ap-card p-4 sm:p-5 border-2 border-violet-500/10">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h4 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2">
          <Lock size={16} className="text-violet-400" /> أقفال الصفحات والشارات المخصصة
        </h4>
        <span className="text-[10px] font-bold text-[var(--ap-muted)] px-2 py-1 rounded-full bg-white/5 border border-white/10">
          v2 — تخصيص لكل صفحة
        </span>
      </div>
      <p className="text-xs text-[var(--ap-muted)] mb-4">
        لكل صفحة في الـ sidebar تختار: مفتوحة / مقفلة / مخصصة. عند القفل، تقدر تخصص الشارت (نص، إيموجي، أيقونة قفل، لون، نبض).
        لما تقفل صفحة رئيسية فيها أقسام فرعية (مثل الترحيب)، الأقسام الفرعية تتقفل معاها تلقائياً — وتقدر تتحكم بكل قسم لوحده.
      </p>

      {/* Stats chips */}
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold mb-4">
        <span className="px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center gap-1">
          <Lock size={9} /> {lockedCount} مقفول
        </span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)] flex items-center gap-1">
          <SparklesIcon size={9} className="text-violet-400" /> {customizedCount} مخصصة الشارت
        </span>
      </div>

      {/* Default MAX badge editor */}
      <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.04] p-4 mb-4 space-y-3">
        <div className="text-[11px] font-bold text-violet-400 flex items-center gap-1.5">
          <Crown size={12} /> الشارت الافتراضي (ينطبق على كل صفحة MAX بدون تخصيص)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
            النص
            <input
              type="text"
              maxLength={12}
              value={cfg.defaultMaxBadge?.label ?? ""}
              onChange={(e) => setDefaultBadge({ label: e.target.value })}
              placeholder="MAX"
              className="mt-1 w-full min-h-[38px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-xs text-[var(--ap-text)] outline-none focus:border-violet-500/50"
            />
          </label>
          <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
            إيموجي
            <input
              type="text"
              maxLength={4}
              value={cfg.defaultMaxBadge?.emoji ?? ""}
              onChange={(e) => setDefaultBadge({ emoji: e.target.value })}
              placeholder="👑"
              className="mt-1 w-full min-h-[38px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-xs text-[var(--ap-text)] outline-none focus:border-violet-500/50"
            />
          </label>
          <div>
            <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1">اللون</div>
            <div className="grid grid-cols-5 gap-1">
              {(["purple", "amber", "emerald", "sky", "rose"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDefaultBadge({ color: c })}
                  title={c}
                  className={`min-h-[36px] rounded-[10px] border transition-all ${BADGE_COLORS[c].bg} ${BADGE_COLORS[c].border} ${
                    (cfg.defaultMaxBadge?.color ?? "purple") === c ? `ring-2 ${BADGE_COLORS[c].ring}` : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <span className={`block w-2.5 h-2.5 rounded-full mx-auto ${BADGE_COLORS[c].dot}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[11px] font-semibold text-[var(--ap-muted)] flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!cfg.defaultMaxBadge?.lockIcon}
                onChange={(e) => setDefaultBadge({ lockIcon: e.target.checked })}
                className="accent-violet-500"
              />
              أيقونة قفل 🔒
            </label>
            <label className="text-[11px] font-semibold text-[var(--ap-muted)] flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!cfg.defaultMaxBadge?.pulse}
                onChange={(e) => setDefaultBadge({ pulse: e.target.checked })}
                className="accent-violet-500"
              />
              أنيميشن نبضي
            </label>
          </div>
        </div>
        {/* Live preview */}
        <div className="flex items-center gap-2 pt-2 border-t border-white/5">
          <span className="text-[10px] text-[var(--ap-muted)]">معاينة:</span>
          <BadgePreview badge={cfg.defaultMaxBadge ?? null} fallback={{ label: "MAX", color: "purple" }} />
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-3">
        <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ap-muted)]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث عن صفحة…"
          className="w-full rounded-lg bg-black/20 border border-white/10 ps-9 pe-3 py-2.5 text-sm text-[var(--ap-text)] outline-none focus:border-violet-500/50 min-h-[42px]"
        />
      </div>

      {/* Per-page lock list — each row uses a select dropdown */}
      <div className="space-y-2">
        {filteredPages.map((p) => {
          const lockEntry = cfg.locks?.find((l) => l.pageId === p.id);
          const isLocked = lockEntry?.locked ?? cfg.pages[p.id] === "max";
          const isCustom = !!lockEntry?.badge && Object.keys(lockEntry.badge).length > 0;
          const group = PAGE_GROUPS.find((g) => g.parentId === p.id);
          const isOpen = !!expanded[p.id];
          return (
            <div
              key={p.id}
              className={`rounded-xl border transition-all ${
                isLocked ? "border-violet-500/30 bg-violet-500/[0.04]" : "border-white/5 bg-white/[0.03]"
              }`}
            >
              {/* Row header — page label + select */}
              <div className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[12.5px] font-semibold text-[var(--ap-text)] truncate">{p.ar}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold border bg-white/5 text-[var(--ap-muted)] border-white/10">
                      {p.id}
                    </span>
                    {isLocked && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30 flex items-center gap-1">
                        <Lock size={9} /> مقفول
                      </span>
                    )}
                    {isCustom && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                        <SparklesIcon size={9} /> مخصص
                      </span>
                    )}
                    {group && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-orange-500/10 text-orange-400 border border-orange-500/30">
                        {group.childIds.length} أقسام فرعية
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--ap-muted)] mt-0.5">{p.en}</div>
                </div>

                {/* Select dropdown — the main lock control */}
                <select
                  value={
                    !isLocked ? "open" : isCustom ? "custom" : "locked"
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "open") {
                      setLock(p.id, false);
                      setExpanded((ex) => ({ ...ex, [p.id]: false }));
                    } else if (v === "locked") {
                      setLock(p.id, true);
                      // Clear any custom badge → falls back to defaultMaxBadge
                      setCfg((c) => {
                        const locks = [...(c.locks || [])];
                        const idx = locks.findIndex((l) => l.pageId === p.id);
                        if (idx >= 0) {
                          locks[idx] = { pageId: p.id, locked: true };
                          // Drop badge to use default
                          delete locks[idx].badge;
                        }
                        return { ...c, locks };
                      });
                      setExpanded((ex) => ({ ...ex, [p.id]: false }));
                    } else if (v === "custom") {
                      setLock(p.id, true);
                      setExpanded((ex) => ({ ...ex, [p.id]: true }));
                    }
                  }}
                  className={`min-h-[34px] px-2 py-1.5 rounded-lg text-[11px] font-bold border outline-none cursor-pointer ${
                    isLocked
                      ? "bg-violet-500/15 text-violet-400 border-violet-500/30"
                      : "bg-white/5 text-[var(--ap-muted)] border-white/10"
                  }`}
                >
                  <option value="open">🔓 مفتوح</option>
                  <option value="locked">🔒 مقفول</option>
                  <option value="custom">✨ مخصص</option>
                </select>

                {/* Expand toggle when locked (for advanced options + child sections) */}
                {isLocked && (
                  <button
                    type="button"
                    onClick={() => setExpanded((ex) => ({ ...ex, [p.id]: !ex[p.id] }))}
                    className="p-2 rounded-[10px] bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] transition-all"
                    title={isOpen ? "طي" : "خيارات متقدمة"}
                  >
                    <ChevronDown size={14} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>

              {/* Expanded advanced options */}
              {isLocked && isOpen && (
                <div className="px-3 pb-3 space-y-3 border-t border-white/5 pt-3">
                  {/* Custom badge inputs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="text-[10.5px] font-semibold text-[var(--ap-muted)]">
                      النص
                      <input
                        type="text"
                        maxLength={12}
                        placeholder="MAX"
                        value={lockEntry?.badge?.label ?? ""}
                        onChange={(e) => setLockBadge(p.id, { label: e.target.value })}
                        className="mt-1 w-full min-h-[34px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-[11px] text-[var(--ap-text)] outline-none focus:border-violet-500/50"
                      />
                    </label>
                    <label className="text-[10.5px] font-semibold text-[var(--ap-muted)]">
                      إيموجي
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="👑"
                        value={lockEntry?.badge?.emoji ?? ""}
                        onChange={(e) => setLockBadge(p.id, { emoji: e.target.value })}
                        className="mt-1 w-full min-h-[34px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-[11px] text-[var(--ap-text)] outline-none focus:border-violet-500/50"
                      />
                    </label>
                    <label className="text-[10.5px] font-semibold text-[var(--ap-muted)] col-span-2">
                      تلميح (hover)
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="هذه الميزة متاحة لباقة MAX فقط"
                        value={lockEntry?.hint ?? ""}
                        onChange={(e) => setLockHint(p.id, e.target.value)}
                        className="mt-1 w-full min-h-[34px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-[11px] text-[var(--ap-text)] outline-none focus:border-violet-500/50"
                      />
                    </label>
                  </div>
                  {/* Color + toggles */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[var(--ap-muted)]">اللون:</span>
                      {(["purple", "amber", "emerald", "sky", "rose"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setLockBadge(p.id, { color: c })}
                          className={`w-5 h-5 rounded-full border transition-all ${BADGE_COLORS[c].bg} ${BADGE_COLORS[c].border} ${
                            (lockEntry?.badge?.color ?? cfg.defaultMaxBadge?.color ?? "purple") === c
                              ? "ring-2 ring-white/50"
                              : "opacity-60 hover:opacity-100"
                          }`}
                          title={c}
                        >
                          <span className={`block w-1.5 h-1.5 rounded-full mx-auto ${BADGE_COLORS[c].dot}`} />
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--ap-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!lockEntry?.badge?.lockIcon}
                        onChange={(e) => setLockBadge(p.id, { lockIcon: e.target.checked })}
                        className="accent-violet-500"
                      />
                      قفل 🔒
                    </label>
                    <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--ap-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!lockEntry?.badge?.pulse}
                        onChange={(e) => setLockBadge(p.id, { pulse: e.target.checked })}
                        className="accent-violet-500"
                      />
                      نبضي
                    </label>
                  </div>
                  {/* Live preview */}
                  <div className="flex items-center gap-2 pt-1.5 border-t border-white/5">
                    <span className="text-[10px] text-[var(--ap-muted)]">معاينة:</span>
                    <BadgePreview
                      badge={lockEntry?.badge ?? null}
                      fallback={cfg.defaultMaxBadge ?? { label: "MAX", color: "purple" }}
                    />
                    <span className="text-[10px] text-[var(--ap-muted)]">في الـ sidebar</span>
                  </div>

                  {/* Child sections — when this page is a parent */}
                  {group && (
                    <div className="pt-3 border-t border-white/5">
                      <div className="text-[10.5px] font-bold text-orange-400 mb-2 flex items-center gap-1.5">
                        <ChevronDown size={11} className="rotate-180" /> {group.childLabel}
                        <span className="text-[9.5px] font-normal text-[var(--ap-muted)]">— قفل الأقسام الفرعية (موروث من الأب)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {group.childIds.map((childId) => {
                          const childLock = cfg.locks?.find((l) => l.pageId === childId);
                          const childLocked = childLock?.locked ?? isLocked; // inherit if not set
                          return (
                            <div
                              key={childId}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 ${
                                childLocked ? "border-violet-500/20 bg-violet-500/[0.04]" : "border-white/5 bg-white/[0.02]"
                              }`}
                            >
                              <span className="text-[10.5px] font-semibold text-[var(--ap-text)] truncate">{childId}</span>
                              <select
                                value={childLocked ? "locked" : "open"}
                                onChange={(e) => setLock(childId, e.target.value === "locked")}
                                className="min-h-[28px] px-1.5 py-1 rounded text-[10px] font-bold border bg-black/20 border-white/10 text-[var(--ap-text)] outline-none cursor-pointer"
                              >
                                <option value="open">🔓 مفتوح</option>
                                <option value="locked">🔒 مقفول</option>
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick bulk actions */}
      <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setCfg((c) => {
              const locks: PageLockState[] = GATE_PAGES.flatMap((p) => {
                const group = PAGE_GROUPS.find((g) => g.parentId === p.id);
                const pageLock: PageLockState = {
                  pageId: p.id,
                  locked: true,
                  badge: { ...(c.defaultMaxBadge || {}) },
                };
                const childLocks: PageLockState[] = (group?.childIds || []).map((cid) => ({
                  pageId: cid,
                  locked: true,
                }));
                return [pageLock, ...childLocks];
              });
              const pages: Record<string, GateMode> = { ...c.pages };
              for (const p of GATE_PAGES) pages[p.id] = "max";
              return { ...c, locks, pages };
            });
            touch();
          }}
          className="px-3 py-2 min-h-[36px] rounded-lg text-[11px] font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30 hover:bg-violet-500/25 transition-all flex items-center gap-1.5"
        >
          <Lock size={12} /> قفل كل الصفحات + الأقسام
        </button>
        <button
          type="button"
          onClick={() => {
            setCfg((c) => ({ ...c, locks: [], pages: {} }));
            touch();
          }}
          className="px-3 py-2 min-h-[36px] rounded-[10px] text-[11px] font-bold bg-white/5 text-[var(--ap-muted)] border border-white/10 hover:bg-white/10 transition-all flex items-center gap-1.5"
        >
          <Unlock size={12} /> فتح الكل
        </button>
      </div>
    </div>
  );
}

/** Live badge preview — renders the chip exactly like the sidebar will show it. */
function BadgePreview({ badge, fallback }: { badge: PageBadgeConfig | null; fallback: PageBadgeConfig }) {
  const merged: PageBadgeConfig = { ...fallback, ...(badge || {}) };
  const color = BADGE_COLORS[merged.color ?? "purple"];
  return (
    <span
      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 ${color.bg} ${color.text} ${color.border} ${merged.pulse ? "animate-pulse" : ""}`}
    >
      {merged.lockIcon ? (
        <Lock size={10} />
      ) : (
        <>
          {merged.emoji ? <span>{merged.emoji}</span> : null}
          {merged.label || "MAX"}
        </>
      )}
    </span>
  );
}

/* Ready-made dashboard-banner backgrounds (default mesh + shadergradient-style
   presets) + admin upload — stored on the event as bannerBg. */
const BG_OPTIONS: { id: string; label: string; swatch: string; bg: EventBannerBg }[] = [
  { id: "default",  label: "تلقائي",   swatch: "linear-gradient(128deg,#030B2C,#0B3AA6 60%,#1668FF)", bg: { type: "default" } },
  { id: "aurora",   label: "Aurora",   swatch: "linear-gradient(128deg,#02120F,#0B5F4A 60%,#12B886)", bg: { type: "preset", id: "aurora" } },
  { id: "sunset",   label: "Sunset",   swatch: "linear-gradient(128deg,#1B0A2E,#A4267C 60%,#FF6B4A)", bg: { type: "preset", id: "sunset" } },
  { id: "ocean",    label: "Ocean",    swatch: "linear-gradient(128deg,#020D1F,#075E8A 60%,#0EA5E9)", bg: { type: "preset", id: "ocean" } },
  { id: "candy",    label: "Candy",    swatch: "linear-gradient(128deg,#2A0A3D,#C23CA0 60%,#FF8FD8)", bg: { type: "preset", id: "candy" } },
  { id: "midnight", label: "Midnight", swatch: "linear-gradient(128deg,#050526,#35239C 60%,#7C5CFF)", bg: { type: "preset", id: "midnight" } },
];

export function PremiumGatesTab() {
  const api = useAdminApi();
  const { toast } = useToast();
  const { data, isLoading } = api.usePremiumGatesConfig();
  const { tier: previewTier } = useGatePreview();

  const [cfg, setCfg] = useState<PremiumGatesConfig>(EMPTY_GATES_CONFIG);
  const [dirty, setDirty] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [bulk, setBulk] = useState<null | (GateMode | "clear")>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    name: "",
    startAt: "",
    endAt: "",
    scopeMode: "all" as "all" | "custom",
    pages: [] as string[],
    features: [] as string[],
    bannerBg: undefined as EventBannerBg | undefined,
  });
  const [uploadingBg, setUploadingBg] = useState(false);

  useEffect(() => {
    if (data) { setCfg({ ...EMPTY_GATES_CONFIG, ...data }); setDirty(false); }
  }, [data]);

  /* ── mutations ── */
  const touch = () => setDirty(true);

  const setPages = (k: string, v: GateMode) => {
    setCfg((c) => {
      const pages = { ...c.pages };
      if (v === "default") delete pages[k]; else pages[k] = v;
      return { ...c, pages };
    });
    touch();
  };

  const setFeature = (k: string, v: GateMode) => {
    setCfg((c) => {
      const features = { ...c.features };
      if (v === "default") delete features[k]; else features[k] = v;
      return { ...c, features };
    });
    touch();
  };

  const setLimit = (k: string, v: number) => {
    setCfg((c) => {
      const limits = { ...c.limits };
      if (!v || v === 0 || v === GATE_LIMITS.find((l) => l.key === k)?.builtin) delete limits[k];
      else limits[k] = v;
      return { ...c, limits };
    });
    touch();
  };

  const resetPage = (pageId: string) => {
    setCfg((c) => {
      const pages = { ...c.pages }; delete pages[pageId];
      const features = { ...c.features };
      for (const f of GATE_FEATURES.filter((x) => x.pageId === pageId)) delete features[f.id];
      const limits = { ...c.limits };
      for (const l of GATE_LIMITS.filter((x) => x.pageId === pageId)) delete limits[l.key];
      return { ...c, pages, features, limits };
    });
    touch();
  };

  const applyBulk = (mode: GateMode | "clear") => {
    setCfg((c) => {
      if (mode === "clear") {
        // Reset EVERY customization — pages, features, limits AND lock latches.
        return { ...c, pages: {}, features: {}, limits: {}, locks: [] };
      }
      const pages: Record<string, GateMode> = {};
      if (mode !== "default") {
        for (const p of GATE_PAGES) pages[p.id] = mode;
      }
      // Bulk applies to FEATURES too — freeing all pages while a stale
      // pro/max feature override survives used to keep features locked
      // (e.g. welcome.image stuck on PRO after "make everything free").
      const features: Record<string, GateMode> = { ...c.features };
      if (mode !== "default") {
        for (const f of GATE_FEATURES) features[f.id] = mode;
      }
      // "free" opens everything — clear the lock latches (and their sidebar
      // badges) too, otherwise freed pages keep showing locked chips.
      const locks = mode === "free" ? [] : c.locks;
      return { ...c, pages, features, locks };
    });
    setBulk(null);
    touch();
  };

  /* ── events ── */
  const addEvent = () => {
    if (!draft.name || !draft.startAt || !draft.endAt) {
      toast({ variant: "destructive", title: "أكمل بيانات الإيفنت", description: "الاسم والتاريخين مطلوبون." });
      return;
    }
    if (Date.parse(draft.endAt) <= Date.parse(draft.startAt)) {
      toast({ variant: "destructive", title: "تاريخ النهاية لازم يكون بعد البداية" });
      return;
    }
    const ev: PremiumEvent = {
      id: `ev_${Date.now().toString(36)}`,
      name: draft.name,
      startAt: new Date(draft.startAt).toISOString(),
      endAt: new Date(draft.endAt).toISOString(),
      scope: draft.scopeMode === "all"
        ? { mode: "all" }
        : { mode: "custom", pages: draft.pages, features: draft.features },
      enabled: true,
      ...(draft.bannerBg ? { bannerBg: draft.bannerBg } : {}),
    };
    setCfg((c) => ({ ...c, events: [...c.events, ev] }));
    setDirty(true);
    setAdding(false);
    setDraft({ name: "", startAt: "", endAt: "", scopeMode: "all", pages: [], features: [], bannerBg: undefined });
  };

  const removeEvent = (id: string) => {
    setCfg((c) => ({ ...c, events: c.events.filter((e) => e.id !== id) }));
    setDirty(true);
  };

  const toggleEvent = (id: string) => {
    setCfg((c) => ({ ...c, events: c.events.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)) }));
    setDirty(true);
  };

  const applyPreset = (ms: number) => {
    const start = draft.startAt ? new Date(draft.startAt) : new Date();
    const end = new Date(start.getTime() + ms);
    setDraft((d) => ({ ...d, startAt: toLocalInput(start.toISOString()), endAt: toLocalInput(end.toISOString()) }));
  };

  /** Upload an image/loop-video to use as the event banner background. */
  const uploadBannerBg = async (file: File) => {
    setUploadingBg(true);
    try {
      const session = getSession();
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/premium-gates/banner-bg", {
        method: "POST",
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : undefined,
        body: fd,
      });
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok || !data?.url) throw new Error(data?.error || "upload failed");
      setDraft((d) => ({ ...d, bannerBg: { type: "media", url: data.url, kind: data.kind === "video" ? "video" : "image" } }));
      toast({ title: "تم رفع الخلفية ✓", description: "اختيار جاهز — اضغط إنشاء الإيفنت وحفظ التغييرات." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "فشل رفع الخلفية", description: e?.message || "جرّب صورة أو فيديو أصغر (الحد 40MB)." });
    } finally {
      setUploadingBg(false);
    }
  };

  /** Update the custom badge on a per-page lock entry — merges partial config. */
  const updateLockBadge = (pageId: string, patch: Partial<PageBadgeConfig>) => {
    setCfg((c) => {
      const locks = [...(c.locks || [])];
      const idx = locks.findIndex((l) => l.pageId === pageId);
      if (idx < 0) {
        locks.push({ pageId, locked: true, badge: patch });
      } else {
        locks[idx] = {
          ...locks[idx],
          locked: locks[idx].locked !== false,
          badge: { ...(locks[idx].badge || {}), ...patch },
        };
      }
      return { ...c, locks };
    });
    touch();
  };

  /** Update the hover hint shown next to a lock badge. */
  const updateLockHint = (pageId: string, hint: string) => {
    setCfg((c) => {
      const locks = [...(c.locks || [])];
      const idx = locks.findIndex((l) => l.pageId === pageId);
      if (idx < 0) {
        locks.push({ pageId, locked: true, hint });
      } else {
        locks[idx] = { ...locks[idx], hint };
      }
      return { ...c, locks };
    });
    touch();
  };

  const handleSave = async () => {
    try {
      await api.updatePremiumGatesConfig.mutateAsync(cfg);
      toast({ title: "تم الحفظ ✅", description: "التخصيصات انطبقت على كل السيرفرات فوراً." });
      setDirty(false);
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحفظ", description: err.message });
    }
  };

  /* ── derived ── */
  const overriddenPages = useMemo(() => Object.keys(cfg.pages).length, [cfg.pages]);
  const overriddenFeatures = useMemo(() => Object.keys(cfg.features).length, [cfg.features]);
  const overriddenLimits = useMemo(() => Object.keys(cfg.limits).length, [cfg.limits]);
  const totalChanges = overriddenPages + overriddenFeatures + overriddenLimits;

  const pageIsModified = (pageId: string) =>
    cfg.pages[pageId] !== undefined ||
    GATE_FEATURES.some((f) => f.pageId === pageId && cfg.features[f.id] !== undefined) ||
    GATE_LIMITS.some((l) => l.pageId === pageId && cfg.limits[l.key] !== undefined);

  const visiblePages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GATE_PAGES.filter((p) => {
      if (q && !(p.ar.includes(q) || p.en.toLowerCase().includes(q))) return false;
      if (filter === "modified") return pageIsModified(p.id);
      if (filter === "all") return true;
      return (cfg.pages[p.id] ?? "default") === filter;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, query, filter]);

  const openAll = () => {
    const next: Record<string, boolean> = {};
    for (const p of GATE_PAGES) next[p.id] = true;
    setOpen(next);
  };
  const closeAll = () => setOpen({});

  const toggleOpen = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="ap-spinner" /></div>;
  }

  return (
    <div className="space-y-4 pb-4" dir="rtl">
      {/* ── header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ap-text)] flex items-center gap-2">
            <Sparkles size={18} className="text-amber-400" />
            التحكم بالمزايا المدفوعة
          </h3>
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            {GATE_PAGES.length} صفحات إدارة · {GATE_FEATURES.length} ميزة · {GATE_LIMITS.length} حد مجاني — افتح أي صفحة وشوف كل مزاياها قدامك.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          {dirty && (
            <button onClick={() => { if (data) { setCfg({ ...EMPTY_GATES_CONFIG, ...data }); setDirty(false); } }}
              className="px-3 py-2 text-xs font-semibold rounded-[10px] bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] flex items-center gap-1.5 transition-all">
              <RotateCcw size={14} /> تراجع
            </button>
          )}
          <button onClick={handleSave} disabled={!dirty || api.updatePremiumGatesConfig.isPending}
            className="px-4 py-2 text-xs font-bold rounded-[10px] bg-amber-500 hover:bg-amber-400 text-black disabled:opacity-40 flex items-center gap-1.5 transition-all">
            {api.updatePremiumGatesConfig.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            حفظ التخصيصات{totalChanges > 0 ? ` (${totalChanges})` : ""}
          </button>
        </div>
      </div>

      {/* ── stats chips ── */}
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenPages} صفحات مخصصة</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenFeatures} مزايا مخصصة</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenLimits} حدود معدلة</span>
        <span className="px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center gap-1">
          <Lock size={10} /> {cfg.locks?.filter((l) => l.locked).length ?? 0} صفحات مقفولة
        </span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{cfg.events.filter((e) => e.enabled).length} إيفنتات مفعلة</span>
      </div>

      {/* ── admin gate preview — see the locks exactly like Free/Pro users ── */}
      <div className="ap-card p-3 border border-violet-500/20 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Eye size={14} className="text-violet-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--ap-text)]">معاينة القيود</div>
            <div className="text-[10px] text-[var(--ap-muted)]">شوف السايدبار والبادجات زي ما يشوفها المستخدم — بدون تغيير اشتراكك (لك أنت فقط).</div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1 sm:w-auto" role="group">
          {([null, "free", "pro", "max"] as const).map((t) => (
            <button key={String(t)} type="button" aria-pressed={previewTier === t}
              onClick={() => setGatePreview(t)}
              className={`min-h-[34px] px-2.5 py-1.5 rounded-[10px] text-[11px] font-bold border transition-all ${
                previewTier === t
                  ? "bg-violet-500/15 text-violet-300 border-violet-500/40 ring-1 ring-violet-500/30"
                  : "bg-white/[0.04] text-[var(--ap-muted)] border-white/10 hover:bg-white/10"}`}>
              {t === null ? "إيقاف" : t === "free" ? "Free" : t === "pro" ? "PRO" : "MAX"}
            </button>
          ))}
        </div>
      </div>

      {/* ── search + filters ── */}
      <div className="ap-card p-3 border-2 border-white/5 space-y-3">
        <div className="relative">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ap-muted)]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن صفحة… (مثلاً: تذاكر، Tickets)"
            className="w-full rounded-lg bg-black/20 border border-white/10 ps-9 pe-3 py-2.5 text-sm text-[var(--ap-text)] outline-none focus:border-amber-500/50 min-h-[42px]" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all min-h-[32px] ${
                filter === f.key ? "bg-amber-500/15 text-amber-400 border-amber-500/40" : "bg-white/[0.04] text-[var(--ap-muted)] border-white/10 hover:bg-white/10"}`}>
              {f.label}
            </button>
          ))}
          <div className="flex-1" />
          <button onClick={openAll} className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/[0.04] border border-white/10 text-[var(--ap-muted)] hover:bg-white/10 transition-all min-h-[32px]">فتح الكل</button>
          <button onClick={closeAll} className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/[0.04] border border-white/10 text-[var(--ap-muted)] hover:bg-white/10 transition-all min-h-[32px]">طي الكل</button>
        </div>
        {/* bulk controls */}
        <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3 space-y-2">
          <div className="text-[11px] font-bold text-[var(--ap-muted)] flex items-center gap-1.5">
            <Zap size={12} className="text-amber-400" /> تحكم سريع على كل الصفحات
          </div>
          {!bulk ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(["free", "pro", "max"] as GateMode[]).map((m) => (
                <button key={m} onClick={() => setBulk(m)}
                  className={`min-h-[36px] px-2 py-1.5 rounded-[10px] text-[11px] font-bold border transition-all ${MODE_META[m].badge} hover:brightness-125`}>
                  كل الصفحات {MODE_META[m].short}
                </button>
              ))}
              <button onClick={() => setBulk("default")}
                className="min-h-[36px] px-2 py-1.5 rounded-[10px] text-[11px] font-bold border bg-white/5 text-[var(--ap-muted)] border-white/10 hover:bg-white/10 transition-all">
                كل الصفحات افتراضي
              </button>
              <button onClick={() => setBulk("clear")}
                className="min-h-[36px] px-2 py-1.5 rounded-[10px] text-[11px] font-bold border bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20 transition-all">
                تصفير كل التخصيصات
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-amber-400">
                {bulk === "clear" ? "متأكد؟ راح يتمسح كل تخصيص الصفحات والمزايا والحدود والأقفال" : bulk === "free" ? "متأكد؟ كل الصفحات والمزايا بتتحول مجاني وبيتفتح كل الأقفال" : `متأكد؟ كل الصفحات والمزايا بتتحول إلى ${bulk === "default" ? "افتراضي" : MODE_META[bulk].short}`}
              </span>
              <button onClick={() => applyBulk(bulk)} className="px-3 py-1.5 min-h-[32px] rounded-[10px] bg-red-500 hover:bg-red-400 text-white font-bold transition-all">نعم، تطبيق</button>
              <button onClick={() => setBulk(null)} className="px-3 py-1.5 min-h-[32px] rounded-[10px] bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] font-semibold transition-all">إلغاء</button>
            </div>
          )}
        </div>
      </div>

      {/* ── page accordions ── */}
      <div className="space-y-2">
        {visiblePages.length === 0 && (
          <div className="ap-card p-8 text-center text-xs text-[var(--ap-muted)]">ما فيه نتائج — جرب كلمة بحث ثانية أو فلتر "الكل".</div>
        )}
        {visiblePages.map((p) => {
          const feats = GATE_FEATURES.filter((f) => f.pageId === p.id);
          const lims = GATE_LIMITS.filter((l) => l.pageId === p.id);
          const mode = cfg.pages[p.id] ?? "default";
          const modified = pageIsModified(p.id);
          const isOpen = !!open[p.id];
          return (
            <div key={p.id} className={`ap-card border-2 overflow-hidden transition-all ${isOpen ? "border-white/15" : "border-white/5"}`}>
              {/* accordion header — big touch target */}
              <button type="button" onClick={() => toggleOpen(p.id)}
                className="w-full flex items-center gap-3 px-3 sm:px-4 py-3 text-start hover:bg-white/[0.03] transition-all min-h-[56px]">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${MODE_META[mode].dot} ${modified ? "ring-2 ring-white/20" : ""}`} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-bold text-[var(--ap-text)] truncate">{p.ar}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${MODE_META[mode].badge}`}>{MODE_META[mode].short}</span>
                    {modified && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">مخصص</span>}
                  </span>
                  <span className="block text-[10.5px] text-[var(--ap-muted)] mt-0.5">
                    {p.en} · {feats.length} ميزات{lims.length > 0 ? ` · ${lims.length} حدود` : ""}
                  </span>
                </span>
                <ChevronDown size={16} className={`text-[var(--ap-muted)] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <div className="px-3 sm:px-4 pb-4 pt-1 space-y-4 border-t border-white/5">
                  {/* page mode */}
                  <div className="pt-3">
                    <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1.5">وضع الصفحة كاملة</div>
                    <ModeSegment value={mode} onChange={(m) => setPages(p.id, m)} />
                  </div>

                  {/* features */}
                  {feats.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1.5">مزايا الصفحة — تقدر تتحكم بكل ميزة لوحدها</div>
                      <div className="space-y-1.5">
                        {feats.map((f) => {
                          const fm = cfg.features[f.id] ?? "default";
                          return (
                            <div key={f.id} className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
                              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                <span className="text-[12.5px] font-semibold text-[var(--ap-text)]">{f.ar}</span>
                                <ModeSegment value={fm} onChange={(m) => setFeature(f.id, m)} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* limits */}
                  {lims.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1.5">حدود الخطة المجانية — عدد العناصر، اكتب -1 = غير محدود</div>
                      <div className="space-y-1.5">
                        {lims.map((l) => {
                          const cur = cfg.limits[l.key];
                          const shown = cur === undefined ? "" : String(cur);
                          return (
                            <div key={l.key} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-semibold text-[var(--ap-text)]">{l.ar}</div>
                                <div className="text-[10px] text-[var(--ap-muted)]">الافتراضي: {l.builtin}</div>
                              </div>
                              <input type="number" inputMode="numeric" value={shown} placeholder="افتراضي" min={-1}
                                onChange={(e) => setLimit(l.key, e.target.value === "" ? Number.NaN : parseInt(e.target.value, 10))}
                                className="w-24 shrink-0 min-h-[38px] rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-xs text-[var(--ap-text)] text-center outline-none focus:border-amber-500/50" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* per-page reset */}
                  {modified && (
                    <button onClick={() => resetPage(p.id)}
                      className="w-full sm:w-auto px-3 py-2 min-h-[38px] rounded-[10px] text-[11px] font-bold bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] flex items-center justify-center gap-1.5 transition-all">
                      <RotateCcw size={13} /> إرجاع {p.ar} للوضع الافتراضي بالكامل
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── events ── */}
      <div className="ap-card p-4 sm:p-5 border-2 border-white/5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h4 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2">
            <Calendar size={16} className="text-amber-400" /> إيفنتات الفتح المجاني
          </h4>
          <button onClick={() => setAdding((a) => !a)}
            className="px-3 py-2 min-h-[36px] text-xs font-bold rounded-[10px] bg-amber-500 hover:bg-amber-400 text-black flex items-center gap-1.5 transition-all">
            <Plus size={14} /> إيفنت جديد
          </button>
        </div>
        <p className="text-xs text-[var(--ap-muted)] mb-4">
          مثلاً يوم تأسيس دروكس: من تاريخ لتاريخ المزايا المحددة تصير مجانية للجميع، ولما يخلص الوقت ترجع زي ما كانت تلقائياً.
        </p>

        {adding && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04] p-4 mb-4 space-y-3">
            <input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="اسم الإيفنت — مثلاً: ذكرى تأسيس دروكس"
              className="w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-amber-500/50" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
                من
                <DateTimePicker value={draft.startAt} onChange={(v) => setDraft((d) => ({ ...d, startAt: v }))}
                  placeholder="بداية الإيفنت" className="mt-1" />
              </label>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
                إلى
                <DateTimePicker value={draft.endAt} onChange={(v) => setDraft((d) => ({ ...d, endAt: v }))}
                  placeholder="نهاية الإيفنت" className="mt-1" />
              </label>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1.5 flex items-center gap-1.5"><Clock size={12} /> مدة سريعة (تحسب من وقت البداية)</div>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_PRESETS.map((pr) => (
                  <button key={pr.label} onClick={() => applyPreset(pr.ms)}
                    className="px-3 py-1.5 min-h-[32px] rounded-full text-[11px] font-bold bg-white/[0.04] border border-white/10 text-[var(--ap-muted)] hover:bg-amber-500/15 hover:text-amber-400 hover:border-amber-500/30 transition-all">
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              {(["all", "custom"] as const).map((m) => (
                <button key={m} onClick={() => setDraft((d) => ({ ...d, scopeMode: m }))}
                  className={`px-3 py-2 min-h-[36px] rounded-[10px] text-[11px] font-bold border transition-all ${
                    draft.scopeMode === m ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                  {m === "all" ? "كل المزايا والصفحات" : "تخصيص محدد"}
                </button>
              ))}
            </div>
            {draft.scopeMode === "custom" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1 flex items-center justify-between">
                    <span>صفحات ({draft.pages.length})</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => setDraft((d) => ({ ...d, pages: GATE_PAGES.map((p) => p.id) }))} className="text-emerald-400 hover:underline">تحديد الكل</button>
                      <span className="text-white/20">|</span>
                      <button type="button" onClick={() => setDraft((d) => ({ ...d, pages: [] }))} className="hover:underline">مسح</button>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto p-1 rounded-lg bg-black/20 border border-white/5">
                    {GATE_PAGES.map((p) => (
                      <button key={p.id} type="button"
                        onClick={() => setDraft((d) => ({ ...d, pages: d.pages.includes(p.id) ? d.pages.filter((x) => x !== p.id) : [...d.pages, p.id] }))}
                        className={`px-2 py-1.5 rounded-[10px] text-[10px] font-semibold border transition-all ${
                          draft.pages.includes(p.id) ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                        {p.ar}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1 flex items-center justify-between">
                    <span>مزايا ({draft.features.length})</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => setDraft((d) => ({ ...d, features: GATE_FEATURES.map((f) => f.id) }))} className="text-emerald-400 hover:underline">تحديد الكل</button>
                      <span className="text-white/20">|</span>
                      <button type="button" onClick={() => setDraft((d) => ({ ...d, features: [] }))} className="hover:underline">مسح</button>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto p-1 rounded-lg bg-black/20 border border-white/5">
                    {GATE_FEATURES.map((f) => (
                      <button key={f.id} type="button"
                        onClick={() => setDraft((d) => ({ ...d, features: d.features.includes(f.id) ? d.features.filter((x) => x !== f.id) : [...d.features, f.id] }))}
                        className={`px-2 py-1.5 rounded-[10px] text-[10px] font-semibold border transition-all ${
                          draft.features.includes(f.id) ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                        {f.ar}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {/* Dashboard banner background — default mesh, ready presets, or upload */}
            <div>
              <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1.5">خلفية بانر الداشبورد (تظهر للمستخدمين أثناء الإيفنت)</div>
              <div className="flex flex-wrap gap-1.5">
                {BG_OPTIONS.map((o) => {
                  const selected = draft.bannerBg ? (draft.bannerBg.type === o.bg.type && (o.bg.type !== "preset" || (draft.bannerBg.type === "preset" && draft.bannerBg.id === (o.bg as any).id))) : o.id === "default" && !draft.bannerBg;
                  return (
                    <button key={o.id} type="button" onClick={() => setDraft((d) => ({ ...d, bannerBg: o.bg }))}
                      className={`h-9 px-2 rounded-[10px] border text-[10px] font-bold flex items-center gap-1.5 transition-all ${
                        selected ? "bg-amber-500/15 text-amber-400 border-amber-500/40" : "bg-white/5 text-[var(--ap-muted)] border-white/10 hover:border-white/20"}`}>
                      <span className="w-5 h-5 rounded-md shrink-0 border border-white/10" style={{ background: o.swatch }} />
                      {o.label}
                    </button>
                  );
                })}
                <label className={`h-9 px-2 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  draft.bannerBg?.type === "media" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40" : "bg-white/5 text-[var(--ap-muted)] border-white/10 hover:border-white/20"}`}>
                  {uploadingBg ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                  {draft.bannerBg?.type === "media" ? (draft.bannerBg.kind === "video" ? "خلفية فيديو ✓" : "خلفية صورة ✓") : "رفع خلفية…"}
                  <input
                    type="file"
                    className="hidden"
                    accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                    disabled={uploadingBg}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadBannerBg(f);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
                {draft.bannerBg?.type === "media" && (
                  <button type="button" onClick={() => setDraft((d) => ({ ...d, bannerBg: { type: "default" } }))}
                    className="h-9 px-2 rounded-[10px] border border-white/10 bg-white/5 text-[10px] font-bold text-[var(--ap-muted)] hover:text-red-400 hover:border-red-500/30 transition-all">
                    إزالة
                  </button>
                )}
              </div>
              {draft.bannerBg?.type === "media" && (
                <div className="mt-2 text-[10px] text-[var(--ap-muted)] truncate">{draft.bannerBg.url}</div>
              )}
            </div>
            <button onClick={addEvent}
              className="px-4 py-2.5 min-h-[40px] text-xs font-bold rounded-[10px] bg-amber-500 hover:bg-amber-400 text-black flex items-center gap-1.5 transition-all">
              <Plus size={14} /> إنشاء الإيفنت
            </button>
          </div>
        )}

        {cfg.events.length === 0 && !adding && (
          <div className="text-center py-8 text-xs text-[var(--ap-muted)]">ما فيه إيفنتات بعد — سوي واحد وابدع</div>
        )}

        <div className="space-y-2">
          {cfg.events.map((e) => {
            const st = eventStatus(e);
            return (
              <div key={e.id} className={`rounded-xl border px-3 sm:px-4 py-3 transition-all ${st.live ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-white/5 bg-white/[0.03]"}`}>
                <div className="flex items-start sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-bold text-[var(--ap-text)]">{e.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls} flex items-center gap-1`}>
                        <Clock size={10} /> {st.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 text-[var(--ap-muted)]">
                        {e.scope.mode === "all" ? "الكل" : `مخصص: ${e.scope.pages.length} صفحات + ${e.scope.features.length} مزايا`}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--ap-muted)] mt-1">
                      {fmt(e.startAt)} ← {fmt(e.endAt)}
                      {st.live && <span className="text-emerald-400 font-semibold"> · {countdown(e.endAt)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => toggleEvent(e.id)} title={e.enabled ? "إيقاف" : "تفعيل"} aria-label={e.enabled ? "إيقاف" : "تفعيل"}
                      className={`relative w-10 h-6 rounded-full transition-all shrink-0 ${e.enabled ? "bg-emerald-500" : "bg-white/10"}`}>
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${e.enabled ? "start-[18px]" : "start-0.5"}`} />
                    </button>
                    <button onClick={() => removeEvent(e.id)} title="حذف" aria-label="حذف"
                      className="p-2 rounded-[10px] text-red-400 hover:bg-red-500/10 transition-all">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── PAGE LOCKS & CUSTOM BADGES (v2) ── */}
      <PageLocksSection cfg={cfg} setCfg={setCfg} touch={touch} />

      {/* ── sticky mobile save bar ── */}
      {dirty && (
        <>
          <div className="h-20 sm:hidden" />
          <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[var(--ap-bg,#0b0d12)]/90 backdrop-blur-lg border-t border-white/10">
            <div className="flex items-center gap-2">
              <button onClick={() => { if (data) { setCfg({ ...EMPTY_GATES_CONFIG, ...data }); setDirty(false); } }}
                className="px-3 py-3 min-h-[44px] rounded-[10px] bg-white/5 text-[var(--ap-muted)] flex items-center gap-1.5 text-xs font-semibold transition-all">
                <RotateCcw size={14} /> تراجع
              </button>
              <button onClick={handleSave} disabled={api.updatePremiumGatesConfig.isPending}
                className="flex-1 py-3 min-h-[44px] rounded-[10px] bg-amber-500 hover:bg-amber-400 text-black text-sm font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50">
                {api.updatePremiumGatesConfig.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                حفظ {totalChanges > 0 ? `(${totalChanges} تعديل)` : ""}
              </button>
            </div>
          </div>
        </>
      )}

    </div>
  );
}
