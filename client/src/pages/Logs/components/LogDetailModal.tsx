import { useMemo, useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverAnchor } from "@/components/ui/popover";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Plus, Minus, X as XIcon } from "lucide-react";
import { Copy } from "@/components/ui/glass-icons";
import {
  AuditLogEntry,
  formatDate,
  getActionIcon,
  getAvatarUrl,
} from "./log-utils";
import { narrateChange, narrateGroup, labelForKey } from "./labels";

type Lang = "en" | "ar";

interface Narration {
  key: string;
  label: string;
  sentences: string[];
  changed: boolean;
  tone: "added" | "removed" | "unchanged" | "modified";
}

function toneFor(before: any, after: any): Narration["tone"] {
  const hasB = before !== undefined && before !== null;
  const hasA = after !== undefined && after !== null;
  if (!hasB && hasA) return "added";
  if (hasB && !hasA) return "removed";
  if (JSON.stringify(before) === JSON.stringify(after)) return "unchanged";
  return "modified";
}

function NarrationCard({ n }: { n: Narration }) {
  const { isDark, colors } = useAppTheme();
  const iconColor = n.tone === "added"
    ? (isDark ? "#86efac" : "#047857")
    : n.tone === "removed"
    ? (isDark ? "#fca5a5" : "#b91c1c")
    : colors.sub;
  const Icon = n.tone === "added" ? Plus : n.tone === "removed" ? Minus : null;
  return (
    <div className="space-y-0.5 py-1">
      <div className="flex items-center gap-1.5">
        {Icon ? (
          <Icon className="w-3 h-3 shrink-0" style={{ color: iconColor }} />
        ) : (
          <span
            className="w-1.5 h-1.5 shrink-0 inline-block rounded-full"
            style={{ background: colors.sub, opacity: 0.5 }}
          />
        )}
        <span
          className="text-[10px] font-semibold uppercase tracking-wider truncate"
          style={{ color: colors.sub }}
        >
          {n.label}
        </span>
      </div>
      {n.sentences.map((s, i) => (
        <p
          key={i}
          className="text-[12px] leading-snug"
          style={{
            color: n.tone === "unchanged" ? colors.sub : colors.text,
            textDecoration: n.tone === "removed" ? "line-through" : "none",
            opacity: n.tone === "unchanged" ? 0.65 : 1,
          }}
        >
          {s}
        </p>
      ))}
    </div>
  );
}

function LogDetailBody({ log }: { log: AuditLogEntry }) {
  const { isDark, colors } = useAppTheme();
  const { isAr } = useTranslation();
  const userLang: Lang = isAr ? "ar" : "en";

  const narrations = useMemo<Narration[]>(() => {
    const detail =
      log.detail && typeof log.detail === "object" ? log.detail : { value: log.detail };
    const before =
      log.before && typeof log.before === "object" ? log.before : null;
    const keys = Array.from(
      new Set([...Object.keys(detail), ...(before ? Object.keys(before) : [])])
    ).filter((k) => k !== "success" && k !== "ip" && k !== "userAgent");
    const out: Narration[] = [];
    for (const k of keys) {
      const b = before ? before[k] : undefined;
      const a = detail[k];
      const tone = toneFor(b, a);
      // Hide fields that didn't actually change
      if (tone === "unchanged") continue;
      // If this is a whole-config object, prefer a single-sentence summary
      // instead of expanding every nested key.
      if (
        a !== null &&
        typeof a === "object" &&
        !Array.isArray(a) &&
        (b === null || typeof b !== "object" || Array.isArray(b))
      ) {
        const groupSentences = narrateGroup(k, b, a, userLang);
        if (groupSentences && groupSentences.length) {
          out.push({
            key: k,
            label: labelForKey(k, userLang),
            sentences: groupSentences,
            changed: true,
            tone: "modified",
          });
          continue;
        }
      }
      const sentences = narrateChange(k, b, a, userLang);
      if (!sentences || sentences.length === 0) continue;
      out.push({
        key: k,
        label: labelForKey(k, userLang),
        sentences,
        changed: tone !== "unchanged",
        tone,
      });
    }
    return out;
  }, [log, userLang]);

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ detail: log.detail, before: log.before }, null, 2)
      );
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Header: action + close */}
      <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
        <span className="shrink-0">{getActionIcon(log.action)}</span>
        <span
          className="text-[12px] font-semibold truncate flex-1"
          style={{ color: colors.text }}
          title={log.action}
        >
          {log.action}
        </span>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); copyJson(); }}
          className="shrink-0 rounded-[10px] p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: colors.sub }}
          aria-label="Copy"
          title="Copy"
        >
          <Copy className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          }}
          className="shrink-0 rounded-[10px] p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: colors.sub }}
          aria-label="Close"
          title="Close"
        >
          <XIcon className="w-3 h-3" />
        </button>
      </div>

      {/* User + time */}
      <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}>
        <img
          src={getAvatarUrl(log)}
          alt={log.actorUsername}
          className="w-5 h-5 rounded-full object-cover shrink-0"
          style={{ border: `1px solid ${colors.border}` }}
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              `https://cdn.discordapp.com/embed/avatars/0.png`;
          }}
        />
        <span
          className="text-[11px] font-semibold truncate"
          style={{ color: colors.text }}
          title={log.actorUsername}
        >
          {log.actorUsername}
        </span>
        <span className="text-[10px]" style={{ color: colors.sub, opacity: 0.6 }}>·</span>
        <span className="text-[10px] truncate" style={{ color: colors.sub }}>
          {formatDate(log.timestamp, isAr)}
        </span>
      </div>

      {/* Sentences */}
      {narrations.length === 0 ? (
        <div
          className="text-[11px] text-center py-2"
          style={{ color: colors.sub }}
        >
          {isAr ? "لا توجد تفاصيل" : "No details"}
        </div>
      ) : (
        <div className="space-y-2">
          {narrations.map((n) => (
            <NarrationCard key={n.key} n={n} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function LogDetailPopover({
  log,
  open,
  onOpenChange,
  children,
}: {
  log: AuditLogEntry | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  const { isDark, colors } = useAppTheme();
  const { isAr } = useTranslation();

  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 639px)");
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const side = isMobile ? "bottom" : isAr ? "left" : "right";
  const sideOffset = isMobile ? 6 : 8;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent
        side={side}
        align="center"
        sideOffset={sideOffset}
        collisionPadding={12}
        className="p-3 border-0 outline-none"
        style={{
          width: "min(360px, calc(100vw - 32px))",
          maxWidth: "calc(100vw - 32px)",
          maxHeight: "min(70vh, 480px)",
          overflowY: "auto",
          background: isDark
            ? "rgba(20, 20, 23, 0.78)"
            : "rgba(255, 255, 255, 0.82)",
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
          border: `1px solid ${
            isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)"
          }`,
          boxShadow: isDark
            ? "0 16px 48px -8px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.04) inset"
            : "0 16px 48px -8px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,255,255,0.6) inset",
          borderRadius: "1rem",
          color: colors.text,
        }}
        dir={isAr ? "rtl" : "ltr"}
      >
        {log && <LogDetailBody log={log} />}
      </PopoverContent>
    </Popover>
  );
}
