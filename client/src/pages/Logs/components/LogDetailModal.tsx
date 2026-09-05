import { useMemo, useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverAnchor } from "@/components/ui/popover";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Copy, Plus, Minus, X as XIcon } from "lucide-react";
import {
  AuditLogEntry,
  formatDate,
  getActionIcon,
  getAvatarUrl,
} from "./log-utils.tsx";
import { humanizeValue, labelForKey, type Lang } from "./labels";

const MAX_ARRAY_PREVIEW = 4;
const MAX_VALUE_CHARS = 80;

function truncate(s: string, max = MAX_VALUE_CHARS): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + "…";
}

function DiffField({
  keyName,
  before,
  after,
  lang,
}: {
  keyName: string;
  before: any;
  after: any;
  lang: Lang;
}) {
  const { isDark, colors } = useAppTheme();
  const hasBefore = before !== undefined && before !== null;
  const hasAfter = after !== undefined && after !== null;
  const changed = JSON.stringify(before) !== JSON.stringify(after);
  const label = labelForKey(keyName, lang);

  // Array diff
  if (Array.isArray(after) || Array.isArray(before)) {
    const beforeArr: any[] = Array.isArray(before) ? before : [];
    const afterArr: any[] = Array.isArray(after) ? after : [];
    const beforeSet = new Set(beforeArr.map((v) => JSON.stringify(v)));
    const afterSet = new Set(afterArr.map((v) => JSON.stringify(v)));
    const added = afterArr.filter((v) => !beforeSet.has(JSON.stringify(v)));
    const removed = beforeArr.filter((v) => !afterSet.has(JSON.stringify(v)));

    return (
      <div className="space-y-1">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider truncate"
          style={{ color: colors.sub }}
        >
          {label}
        </div>
        {added.length === 0 && removed.length === 0 ? (
          <div
            className="flex items-start gap-1.5 text-[11px] leading-snug"
            dir={lang === "ar" ? "rtl" : "ltr"}
          >
            <span
              className="w-2 h-2 mt-1.5 shrink-0 inline-block rounded-full"
              style={{ background: colors.sub, opacity: 0.5 }}
            />
            <span className="font-mono break-all" style={{ color: colors.text }}>
              {lang === "ar" ? "بدون تغيير" : "No change"}
            </span>
          </div>
        ) : (
          <>
            {added.slice(0, MAX_ARRAY_PREVIEW).map((v, i) => (
              <div
                key={`a${i}`}
                className="flex items-start gap-1.5 text-[11px] leading-snug"
              >
                <Plus
                  className="w-3 h-3 mt-0.5 shrink-0"
                  style={{ color: isDark ? "#86efac" : "#047857" }}
                />
                <span
                  className="font-mono break-all"
                  style={{ color: isDark ? "#86efac" : "#047857" }}
                >
                  {truncate(humanizeValue(v, lang))}
                </span>
              </div>
            ))}
            {removed.slice(0, MAX_ARRAY_PREVIEW).map((v, i) => (
              <div
                key={`r${i}`}
                className="flex items-start gap-1.5 text-[11px] leading-snug"
              >
                <Minus
                  className="w-3 h-3 mt-0.5 shrink-0"
                  style={{ color: isDark ? "#fca5a5" : "#b91c1c" }}
                />
                <span
                  className="font-mono break-all"
                  style={{
                    color: isDark ? "#fca5a5" : "#b91c1c",
                    textDecoration: "line-through",
                    opacity: 0.85,
                  }}
                >
                  {truncate(humanizeValue(v, lang))}
                </span>
              </div>
            ))}
            {added.length > MAX_ARRAY_PREVIEW && (
              <div className="text-[10px]" style={{ color: colors.sub }}>
                {lang === "ar"
                  ? `+${added.length - MAX_ARRAY_PREVIEW} المزيد`
                  : `+${added.length - MAX_ARRAY_PREVIEW} more`}
              </div>
            )}
            {removed.length > MAX_ARRAY_PREVIEW && (
              <div className="text-[10px]" style={{ color: colors.sub }}>
                {lang === "ar"
                  ? `−${removed.length - MAX_ARRAY_PREVIEW} المزيد`
                  : `−${removed.length - MAX_ARRAY_PREVIEW} more`}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Object diff — flatten and recurse one level deep
  if (
    typeof after === "object" &&
    after !== null &&
    !Array.isArray(after) &&
    typeof before === "object" &&
    before !== null &&
    !Array.isArray(before)
  ) {
    const allKeys = Array.from(
      new Set([...Object.keys(before), ...Object.keys(after)])
    );
    return (
      <div className="space-y-1.5">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider truncate"
          style={{ color: colors.sub }}
        >
          {label}
        </div>
        <div
          className="rounded-lg p-2 space-y-1"
          style={{
            background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
            border: `1px solid ${colors.border}`,
          }}
        >
          {allKeys.map((k) => (
            <DiffField
              key={k}
              keyName={`${keyName}.${k}`}
              before={before[k]}
              after={after[k]}
              lang={lang}
            />
          ))}
        </div>
      </div>
    );
  }

  // Scalar diff (changed with both)
  if (changed && hasBefore && hasAfter) {
    return (
      <div className="space-y-1">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider truncate"
          style={{ color: colors.sub }}
        >
          {label}
        </div>
        <div className="flex items-start gap-1.5 text-[11px] leading-snug">
          <Minus
            className="w-3 h-3 mt-0.5 shrink-0"
            style={{ color: isDark ? "#fca5a5" : "#b91c1c" }}
          />
          <span
            className="font-mono break-all"
            style={{
              color: isDark ? "#fca5a5" : "#b91c1c",
              textDecoration: "line-through",
              opacity: 0.85,
            }}
          >
            {truncate(humanizeValue(before, lang))}
          </span>
        </div>
        <div className="flex items-start gap-1.5 text-[11px] leading-snug">
          <Plus
            className="w-3 h-3 mt-0.5 shrink-0"
            style={{ color: isDark ? "#86efac" : "#047857" }}
          />
          <span
            className="font-mono break-all"
            style={{ color: isDark ? "#86efac" : "#047857" }}
          >
            {truncate(humanizeValue(after, lang))}
          </span>
        </div>
      </div>
    );
  }

  // No change OR no before — single line
  return (
    <div className="space-y-1">
      <div
        className="text-[10px] font-semibold uppercase tracking-wider truncate"
        style={{ color: colors.sub }}
      >
        {label}
      </div>
      <div className="flex items-start gap-1.5 text-[11px] leading-snug">
        {changed ? (
          <Plus
            className="w-3 h-3 mt-0.5 shrink-0"
            style={{ color: isDark ? "#86efac" : "#047857" }}
          />
        ) : (
          <span
            className="w-2 h-2 mt-1.5 shrink-0 inline-block rounded-full"
            style={{ background: colors.sub, opacity: 0.5 }}
          />
        )}
        <span
          className="font-mono break-all"
          style={{
            color: changed ? (isDark ? "#86efac" : "#047857") : colors.text,
          }}
        >
          {truncate(humanizeValue(hasAfter ? after : before, lang))}
        </span>
      </div>
    </div>
  );
}

function LogDetailBody({ log }: { log: AuditLogEntry }) {
  const { isDark, colors } = useAppTheme();
  const { isAr, lang } = useTranslation();
  const userLang: Lang = isAr ? "ar" : "en";

  const fields = useMemo(() => {
    const detail =
      log.detail && typeof log.detail === "object" ? log.detail : { value: log.detail };
    const before =
      log.before && typeof log.before === "object" ? log.before : null;
    const keys = Array.from(
      new Set([...Object.keys(detail), ...(before ? Object.keys(before) : [])])
    );
    return keys
      .filter((k) => k !== "success" && k !== "ip" && k !== "userAgent")
      .map((k) => ({
        key: k,
        before: before ? before[k] : undefined,
        after: detail[k],
      }));
  }, [log]);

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
      <div
        className={`flex items-center gap-2 ${
          isAr ? "flex-row-reverse" : "flex-row"
        }`}
      >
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
          onClick={(e) => {
            e.stopPropagation();
            copyJson();
          }}
          className="shrink-0 rounded-md p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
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
          className="shrink-0 rounded-md p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: colors.sub }}
          aria-label="Close"
          title="Close"
        >
          <XIcon className="w-3 h-3" />
        </button>
      </div>

      <div
        className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : "flex-row"}`}
      >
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
        <span className="text-[10px]" style={{ color: colors.sub, opacity: 0.6 }}>
          ·
        </span>
        <span className="text-[10px] truncate" style={{ color: colors.sub }}>
          {formatDate(log.timestamp, isAr)}
        </span>
      </div>

      {fields.length === 0 ? (
        <div
          className="text-[11px] text-center py-2"
          style={{ color: colors.sub }}
        >
          {isAr ? "لا توجد تفاصيل" : "No details"}
        </div>
      ) : (
        <div className="space-y-2.5">
          {fields.map((f) => (
            <DiffField
              key={f.key}
              keyName={f.key}
              before={f.before}
              after={f.after}
              lang={userLang}
            />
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
