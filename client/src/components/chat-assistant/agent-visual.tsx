/* ── agent-visual.tsx — THE shared admin-agent chat visual language ──────
   Extracted verbatim from AdminAgentTab so EVERY agent chat surface (the
   /admin agent page AND the dashboard's Dorx AI Assistant sheet) renders
   the exact same design: bare DROX mark turns, borderless layout, the
   "تنفيذات" collapsible steps, markdown-lite replies, thinking blocks and
   the change/preview/entity/image cards. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  BadgePercent,
  BarChart3,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  CircleUserRound,
  Coins,
  Copy,
  Cpu,
  CreditCard,
  ExternalLink,
  Gavel,
  Gauge,
  Hash,
  Image as ImageIcon,
  KeyRound,
  Music,
  Newspaper,
  PenLine,
  ScrollText,
  Server,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { ImageGeneration } from "@/components/ui/image-generation";
import { Task, TaskTrigger, TaskContent, TaskItem } from "@/components/ai-elements/task";
import { Image as GeneratedImage } from "@/components/ai-elements/image";
import type { AgentChange, AgentStep, AgentTurn } from "@/pages/AdminPanel/agent-chats";
import droxBrandLogo from "@/pages/drox.png";

export function renderInlineMd(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/**
 * Markdown-lite block renderer for agent replies (live + persisted):
 * "### عنوان" → bold heading line, "* نص" / "- نص" → bullet line,
 * "1. نص" / "1) نص" → numbered line, everything else stays a plain line
 * with inline **bold** support.
 */
export function renderReply(text: string): ReactNode {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((raw, i) => {
        const heading = raw.match(/^\s*#{1,6}\s+(.*)$/);
        const bullet = raw.match(/^\s*[*-]\s+(.*)$/);
        const ordered = raw.match(/^\s*(\d{1,3})[.)]\s+(.*)$/);
        if (heading) {
          return (
            <span key={i} className="mt-1 block font-semibold text-foreground">
              {renderInlineMd(heading[1])}
            </span>
          );
        }
        if (ordered) {
          return (
            <span key={i} className="flex items-start gap-2">
              <span className="mt-px min-w-[1.2em] shrink-0 text-end font-medium text-muted-foreground">
                {ordered[1]}.
              </span>
              <span className="min-w-0 flex-1">{renderInlineMd(ordered[2])}</span>
            </span>
          );
        }
        if (bullet) {
          return (
            <span key={i} className="flex items-start gap-2">
              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
              <span className="min-w-0 flex-1">{renderInlineMd(bullet[1])}</span>
            </span>
          );
        }
        return raw.trim() ? (
          <span key={i} className="block">{renderInlineMd(raw)}</span>
        ) : (
          <span key={i} className="block h-2" />
        );
      })}
    </>
  );
}

/* ── Change-card metadata ─────────────────────────────────────────────── */
export const KIND_META: Partial<Record<AgentChange["kind"], { label: string; icon: LucideIcon }>> = {
  blog: { label: "مقال /blog", icon: Newspaper },
  doc: { label: "مستند /docs", icon: BookOpen },
  plan: { label: "خطة أسعار", icon: CreditCard },
  topup: { label: "حزمة شحن", icon: Wallet },
  discount: { label: "كود خصم", icon: BadgePercent },
  billing: { label: "تكوين الفوترة", icon: Settings2 },
  image: { label: "صورة مولدة", icon: ImageIcon },
  guild: { label: "سيرفر ديسكورد", icon: Server },
  user: { label: "مستخدم ديسكورد", icon: CircleUserRound },
  subscription: { label: "اشتراك", icon: KeyRound },
  admin: { label: "مدير اللوحة", icon: ShieldCheck },
  stats: { label: "إحصائيات المنصة", icon: BarChart3 },
  audit: { label: "سجل العمليات", icon: ScrollText },
  ticket: { label: "تذاكر الدعم", icon: Ticket },
  health: { label: "صحة النظام", icon: Activity },
  model: { label: "نموذج AI", icon: Cpu },
  provider: { label: "مزود AI", icon: Cpu },
  lavalink: { label: "لافالينك", icon: Music },
  botConfig: { label: "إعدادات البوت", icon: SlidersHorizontal },
  opCost: { label: "تكلفة استهلاك", icon: Gauge },
  creditCode: { label: "كود رصيد", icon: Coins },
  balance: { label: "رصيد سيرفر", icon: Wallet },
  channel: { label: "قناة ديسكورد", icon: Hash },
  role: { label: "رول ديسكورد", icon: ShieldCheck },
  moderation: { label: "إجراء إشرافي", icon: Gavel },
};

export const ACTION_META: Record<AgentChange["action"], { label: string; cls: string }> = {
  add: { label: "إضافة", cls: "bg-emerald-500/10 text-emerald-500" },
  update: { label: "تعديل", cls: "bg-amber-500/10 text-amber-500" },
  delete: { label: "حذف", cls: "bg-red-500/10 text-red-500" },
  info: { label: "نتيجة", cls: "bg-orange-500/10 text-orange-500" },
};

/* ── Preview card: blog/doc/article → opens the real page ─────────────── */
export function AgentPreviewCard({ change }: { change: AgentChange }) {
  const meta = KIND_META[change.kind] ?? KIND_META.billing!;
  const action = ACTION_META[change.action] ?? ACTION_META.update;
  const KindIcon = meta.icon;
  const [showContent, setShowContent] = useState(false);
  const content = (change.content ?? "").trim();

  return (
    <div className="overflow-hidden rounded-xl bg-muted/40 transition-colors hover:bg-muted/70">
      <a
        href={change.viewUrl}
        target="_blank"
        rel="noreferrer"
        className="flex w-full items-center gap-2 px-3 py-2.5 text-start"
        title={`فتح المعاينة — ${change.viewUrl}`}
      >
        <KindIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-[11px] text-muted-foreground">{meta.label}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ${action.cls}`}>
          {action.label}
        </span>
        <span
          dir="auto"
          className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground"
          title={change.title}
        >
          {change.title}
        </span>
        <span className="shrink-0 text-[10.5px] text-muted-foreground/70">معاينة</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      </a>
      {content && (
        <div className="border-t border-border/40 px-3 py-2">
          <button
            type="button"
            onClick={() => setShowContent((v) => !v)}
            className="flex w-full items-center gap-1.5 text-start text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            aria-expanded={showContent}
          >
            <PenLine className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">المحتوى المكتوب ({content.length} حرفاً)</span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${showContent ? "rotate-180" : ""}`} />
          </button>
          {showContent && (
            <div
              dir="auto"
              className="agent-chat-clip mt-2 max-h-64 overflow-y-auto rounded-lg border border-border/40 bg-background/60 px-3 py-2 text-[12.5px] leading-relaxed text-foreground/85"
            >
              {renderReply(content)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Changes card: collapsible, plain-text explained lines — no JSON ──── */
export function AgentChangesCard({ change }: { change: AgentChange }) {
  const meta = KIND_META[change.kind] ?? KIND_META.billing!;
  const action = ACTION_META[change.action] ?? ACTION_META.update;
  const KindIcon = meta.icon;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const lines = (change.lines ?? []).filter(Boolean);

  async function copyCode() {
    if (!change.code) return;
    try {
      await navigator.clipboard.writeText(change.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="rounded-xl bg-muted/40 transition-colors hover:bg-muted/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-start"
        aria-expanded={open}
      >
        <KindIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-[11px] text-muted-foreground">{meta.label}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ${action.cls}`}>
          {action.label}
        </span>
        <span
          dir="auto"
          className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground"
          title={change.title}
        >
          {change.title}
        </span>
        <span className="shrink-0 text-[10.5px] text-muted-foreground/70">التغييرات</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && change.code && (
        <div className="px-3 pb-2 pt-0.5">
          <button
            type="button"
            onClick={copyCode}
            dir="ltr"
            className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-border/60 bg-background/60 px-3 py-2 text-start transition-colors hover:bg-background"
            title="نسخ الكود"
          >
            <span className="font-mono text-[14px] font-semibold tracking-wider text-foreground">
              {change.code}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10.5px] text-muted-foreground">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "تم النسخ" : "نسخ"}
            </span>
          </button>
        </div>
      )}
      {open && lines.length > 0 && (
        <ul className="space-y-1.5 px-3 pb-3 pt-0.5">
          {lines.map((line, j) => (
            <li key={j} dir="auto" className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
              <span className="min-w-0 flex-1">{renderInlineMd(line)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Entity card: a Discord guild or user with its real identity ──────── */
export function AgentEntityCard({ change }: { change: AgentChange }) {
  const isGuild = change.kind === "guild";
  const meta = KIND_META[change.kind] ?? KIND_META.billing!;
  const action = ACTION_META[change.action] ?? ACTION_META.info;
  const [open, setOpen] = useState(false);
  const lines = (change.lines ?? []).filter(Boolean);
  const img = isGuild ? change.iconUrl : change.avatarUrl;
  const fallbackIcon = isGuild ? Server : CircleUserRound;
  const FallbackIcon = fallbackIcon;
  const sub = isGuild
    ? change.memberCount
      ? `${change.memberCount.toLocaleString("en-US")} عضو`
      : undefined
    : change.username
      ? `@${change.username}`
      : undefined;

  return (
    <div className="rounded-xl bg-muted/40 transition-colors hover:bg-muted/70">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        {img ? (
          <img
            src={img}
            alt={change.title}
            className="h-8 w-8 shrink-0 rounded-full object-cover"
            draggable={false}
          />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
            <FallbackIcon className="h-4 w-4 text-muted-foreground" />
          </span>
        )}
        <span className="shrink-0 text-[11px] text-muted-foreground">{meta.label}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ${action.cls}`}>
          {action.label}
        </span>
        <span
          dir="auto"
          className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground"
          title={change.title}
        >
          {change.title}
        </span>
        {sub && (
          <span dir="ltr" className="shrink-0 font-mono text-[10.5px] text-muted-foreground/70">
            {sub}
          </span>
        )}
        {lines.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 text-muted-foreground/60 transition-colors hover:text-muted-foreground"
            aria-expanded={open}
            title="التفاصيل"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
      {open && lines.length > 0 && (
        <ul className="space-y-1.5 px-3 pb-3 pt-0.5">
          {lines.map((line, j) => (
            <li key={j} dir="auto" className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
              <span className="min-w-0 flex-1">{renderInlineMd(line)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Candidate picker: similar guilds/users — the admin picks one ──────── */
export function AgentCandidatesCard({
  change,
  onPick,
}: {
  change: AgentChange;
  onPick: (command: string) => void;
}) {
  const items = (change.items ?? []).filter((c) => c.id);
  if (items.length === 0) return <AgentChangesCard change={change} />;

  return (
    <div className="overflow-hidden rounded-xl bg-muted/40">
      <div
        dir="auto"
        className="flex items-center gap-2 border-b border-border/40 px-3 py-2 text-[11.5px] font-medium text-muted-foreground"
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-orange-500/15 text-[9px] font-bold text-orange-500">
          {items.length}
        </span>
        {change.title}
      </div>
      <ul className="divide-y divide-border/30">
        {items.map((c) => {
          const img = c.type === "guild" ? c.iconUrl : c.avatarUrl;
          const FallbackIcon = c.type === "guild" ? Server : CircleUserRound;
          return (
            <li key={c.id} className="flex items-center gap-2.5 px-3 py-2 transition-colors hover:bg-muted/40">
              {img ? (
                <img
                  src={img}
                  alt={c.name}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                  draggable={false}
                />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                  <FallbackIcon className="h-3.5 w-3.5 text-muted-foreground" />
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <span dir="auto" className="truncate text-[13px] font-medium text-foreground">
                  {c.name}
                </span>
                <span dir="ltr" className="truncate font-mono text-[10px] text-muted-foreground/60">
                  {c.username ? `@${c.username} · ` : ""}
                  {c.id}
                </span>
              </span>
              {c.meta && (
                <span dir="ltr" className="hidden shrink-0 text-[10.5px] text-muted-foreground/70 sm:block">
                  {c.meta}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  onPick(
                    c.type === "guild"
                      ? `اخترت السيرفر ذا المعرف ${c.id} (${c.name}) — أكمل التنفيذ عليه`
                      : `اخترت المستخدم ذا المعرف ${c.id} (${c.name}) — أكمل التنفيذ عليه`,
                  )
                }
                className="shrink-0 rounded-full bg-foreground/8 px-2.5 py-1 text-[10.5px] font-medium text-foreground transition-colors hover:bg-foreground/15"
              >
                تحديد
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Generated image card: renders the actual image ───────────────────── */
export function AgentImageCard({ change }: { change: AgentChange }) {
  const size = change.size?.replace("x", " × ") ?? "1024 × 1024";
  if (!change.imageUrl) return null;
  return (
    <a
      href={change.imageUrl}
      target="_blank"
      rel="noreferrer"
      className="block w-full overflow-hidden rounded-xl bg-muted/40 transition-colors hover:bg-muted/70"
      title={change.prompt || "صورة مولدة"}
    >
      <div className="w-full">
        <GeneratedImage
          src={change.imageUrl}
          alt={change.prompt || "Generated image"}
          className="max-h-80 w-full rounded-b-none object-cover"
        />
      </div>
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="shrink-0 text-[11px] text-muted-foreground">صورة مولدة</span>
        <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ${ACTION_META.add.cls}`}>
          إضافة
        </span>
        <span dir="auto" className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">
          {change.prompt}
        </span>
        <span dir="ltr" className="shrink-0 font-mono text-[10px] text-muted-foreground/60">
          {size}
        </span>
      </div>
    </a>
  );
}

/* ── ONE collapsible: "تنفيذات" — the steps that actually happened ─────── */
export function AgentSteps({ steps }: { steps: AgentStep[] }) {
  const ok = steps.filter((s) => s.status === "done").length;
  const failed = steps.filter((s) => s.status === "error").length;
  const label = steps.length === 1 ? "تنفيذ واحد" : steps.length === 2 ? "تنفيذان" : `${steps.length} تنفيذات`;

  return (
    <Task className="border-0 bg-muted/40 backdrop-blur-none">
      <TaskTrigger title="">
        {label}
        {failed > 0 ? ` · ${failed} فشل` : ok > 0 ? ` · ${ok} ناجح` : ""}
      </TaskTrigger>
      <TaskContent className="space-y-0.5">
        {steps.map((s, j) => (
          <TaskItem key={j} status={s.status === "done" ? "completed" : s.status === "error" ? "error" : "pending"}>
            <span dir="auto">{s.status === "error" ? s.error || "فشل التنفيذ" : s.text || s.fn}</span>
          </TaskItem>
        ))}
      </TaskContent>
    </Task>
  );
}

/** Render one change as the right card for its kind. */
export function AgentChangeCard({ change, onPick }: { change: AgentChange; onPick?: (command: string) => void }) {
  return change.kind === "image" ? (
    <AgentImageCard change={change} />
  ) : change.kind === "candidates" && onPick ? (
    <AgentCandidatesCard change={change} onPick={onPick} />
  ) : change.viewUrl ? (
    <AgentPreviewCard change={change} />
  ) : change.kind === "guild" || change.kind === "user" ? (
    <AgentEntityCard change={change} />
  ) : (
    <AgentChangesCard change={change} />
  );
}

/** The bare DROX mark that precedes every agent turn (no chip/background). */
export function DroxMark({ className }: { className?: string }) {
  return (
    <img
      src={droxBrandLogo}
      alt="DROX"
      className={`mt-0.5 h-7 w-7 shrink-0 ${className ?? ""}`}
      draggable={false}
    />
  );
}

/** Live reasoning payload (the fields the thinking box needs). */
export type ThinkingState = {
  text: string;
  open: boolean;
  startedAt: number;
  endedAt?: number;
};

/**
 * AgentThinkingBlock — the agent's visible chain-of-thought, ChatGPT-style.
 * While the model is thinking the block is expanded and the reasoning text
 * streams in word-by-word with a blinking caret under a shimmering "يفكر
 * الآن…" header; as soon as the real answer starts it collapses to a one-
 * line "فكّر لمدة N ثانية" chip the admin can click to re-read the thought.
 */
export function AgentThinkingBlock({ state }: { state: ThinkingState }) {
  const [expanded, setExpanded] = useState(state.open);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpanded(state.open);
  }, [state.open]);

  useEffect(() => {
    if (expanded && state.open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [state.text, expanded, state.open]);

  const secs = Math.max(1, Math.round(((state.endedAt ?? Date.now()) - state.startedAt) / 1000));

  return (
    <div className="overflow-hidden rounded-xl bg-muted/30">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start"
        aria-expanded={expanded}
      >
        <Brain className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {state.open ? (
          <TextShimmer as="span" className="text-[11.5px] font-light tracking-tight" duration={2}>
            يفكر الآن...
          </TextShimmer>
        ) : (
          <span className="text-[11.5px] text-muted-foreground">فكّر لمدة {secs} ثانية</span>
        )}
        <ChevronDown
          className={`ms-auto h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <div
          ref={bodyRef}
          dir="auto"
          className="agent-chat-clip max-h-56 overflow-y-auto border-t border-border/40 px-3.5 py-2.5 text-[12.5px] leading-6 text-muted-foreground"
        >
          {state.text.trim() ? (
            <div className="relative">
              {renderReply(state.text)}
              {state.open && (
                <span
                  aria-hidden
                  className="ms-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] animate-pulse rounded-full bg-muted-foreground/70"
                />
              )}
            </div>
          ) : (
            <span className="text-[12px] text-muted-foreground/60">يخطط الخطوات…</span>
          )}
        </div>
      )}
    </div>
  );
}

/** Persisted chain-of-thought on saved turns — collapsed by default. */
export function PersistedReasoning({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl bg-muted/30">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start"
        aria-expanded={expanded}
      >
        <Brain className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="text-[11.5px] text-muted-foreground">سلسلة التفكير</span>
        <ChevronDown
          className={`ms-auto h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <div
          dir="auto"
          className="agent-chat-clip max-h-64 overflow-y-auto border-t border-border/40 px-3.5 py-2.5 text-[12.5px] leading-6 text-muted-foreground"
        >
          {renderReply(text)}
        </div>
      )}
    </div>
  );
}

/* ── LIVE broadcast types + rendering (ChatGPT-style ordered flow) ────── */
export type LiveItem =
  | { kind: "text"; text: string; open: boolean }
  | { kind: "reasoning"; text: string; open: boolean; startedAt: number; endedAt?: number }
  | { kind: "step"; idx: number; step: AgentStep & { prompt?: string } }
  | { kind: "change"; change: AgentChange }
  | { kind: "editor"; editor: LiveEditor };

export type LiveEditor = {
  key: string;
  kind: "doc" | "blog";
  title: string;
  action: "add" | "update";
  before?: string;
  text: string;
  done: boolean;
  finalLength: number | null;
};

export type LiveTurn = {
  thinking: boolean;
  items: LiveItem[];
};

/**
 * Live text-editor pane: the admin literally watches the agent writing the
 * article/document — content streams in with a blinking caret, the previous
 * version collapses above when it exists, and a live badge pulses while
 * typing. Like watching a real editor session, not just a final card.
 */
function LiveEditorCard({ editor }: { editor: LiveEditor }) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const typed = editor.text;

  useEffect(() => {
    if (!editor.done && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [typed, editor.done]);

  const kindLabel = editor.kind === "blog" ? "مقال /blog" : "مستند /docs";
  const fileName = editor.kind === "blog" ? "article.md" : `${editor.title.replace(/\s+/g, "-").slice(0, 28)}.md`;

  return (
    <div className="overflow-hidden rounded-xl border border-border/50 bg-muted/30">
      {/* editor title bar */}
      <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2">
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span dir="ltr" className="truncate font-mono text-[10.5px] text-muted-foreground">{fileName}</span>
        <span className="shrink-0 rounded-full bg-foreground/6 px-1.5 py-px text-[9.5px] text-muted-foreground">{kindLabel}</span>
        <span className="min-w-0 flex-1 truncate text-start text-[11px] text-foreground/80" dir="auto">{editor.title}</span>
        {editor.done ? (
          <span className="flex shrink-0 items-center gap-1 text-[10px] text-emerald-500">
            <Check className="h-3 w-3" /> حُفظ{editor.finalLength != null ? ` · ${editor.finalLength} حرفاً` : ""}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-amber-500">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
            </span>
            يكتب الآن
          </span>
        )}
      </div>

      {/* previous version (updates) — collapses once new text arrives */}
      {editor.before && (
        <div
          className={`overflow-hidden border-b border-border/30 transition-all duration-500 ${typed ? "max-h-16 opacity-50" : "max-h-40"}`}
        >
          <div dir="auto" className="max-h-40 overflow-hidden px-3 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <span className="mb-1 block text-[9.5px] font-medium text-red-400">النسخة السابقة</span>
            <span className="line-clamp-3">{editor.before.slice(0, 400)}{editor.before.length > 400 ? "…" : ""}</span>
          </div>
        </div>
      )}

      {/* typing area */}
      <div
        ref={bodyRef}
        dir="auto"
        className="agent-chat-clip max-h-72 min-h-[76px] overflow-y-auto px-3.5 py-2.5 text-[13px] leading-7 text-foreground/90"
      >
        {typed ? (
          <div className="relative">
            {renderReply(typed)}
            {!editor.done && (
              <span
                aria-hidden
                className="ms-0.5 inline-block h-4 w-[2px] translate-y-[3px] animate-pulse rounded-full bg-emerald-500"
              />
            )}
          </div>
        ) : (
          <span className="text-[12px] text-muted-foreground/60">يفتح الملف ويبدأ الكتابة…</span>
        )}
      </div>
    </div>
  );
}

export function LiveAgentTurn({
  live,
  onPick,
}: {
  live: LiveTurn;
  onPick: (command: string) => void;
}) {
  const items = live.items;
  const last = items[items.length - 1];
  const igEntry = items.find(
    (i) => i.kind === "step" && i.step.status === "running" && i.step.fn === "generate_image",
  );
  const igStep = igEntry?.kind === "step" ? igEntry.step : undefined;

  /* Consecutive step items collapse into one compact box; text / editor /
     change blocks break the group — everything stays in true event order
     (text → tools → text), exactly like ChatGPT renders tool use. */
  const groups: LiveItem[][] = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    if (it.kind === "step" && g && g[0]?.kind === "step") g.push(it);
    else groups.push([it]);
  }

  return (
    <div className="flex w-full justify-start gap-3">
      {/* bare DROX mark — no chip, no background */}
      <DroxMark />
      <div className="min-w-0 w-full space-y-3">
        {groups.map((g, gi) => {
          const head = g[0];
          if (!head) return null;

          if (head.kind === "reasoning") {
            return <AgentThinkingBlock key={gi} state={head} />;
          }

          if (head.kind === "step") {
            return (
              <div key={gi} className="space-y-0.5 rounded-xl bg-muted/40 px-3 py-2">
                {g.map((it, j) =>
                  it.kind === "step" ? (
                    <TaskItem
                      key={j}
                      status={
                        it.step.status === "done"
                          ? "completed"
                          : it.step.status === "error"
                            ? "error"
                            : "pending"
                      }
                    >
                      <span dir="auto" className={it.step.status === "running" ? "text-foreground/90" : undefined}>
                        {it.step.status === "error" ? it.step.error || "فشل التنفيذ" : it.step.text || it.step.fn}
                      </span>
                    </TaskItem>
                  ) : null,
                )}
              </div>
            );
          }

          if (head.kind === "editor") {
            return <LiveEditorCard key={gi} editor={head.editor} />;
          }

          if (head.kind === "change") {
            const c = head.change;
            return (
              <div key={gi} className="space-y-2">
                <AgentChangeCard change={c} onPick={onPick} />
              </div>
            );
          }

          /* text block — caret pulses only while THIS block is the one
             currently receiving tokens */
          const streaming = head.open && gi === groups.length - 1;
          return (
            <p key={gi} dir="auto" className="text-[14px] leading-relaxed text-foreground">
              {renderReply(head.text)}
              {streaming && (
                <span
                  aria-hidden
                  className="ms-0.5 inline-block h-4 w-[2px] translate-y-[3px] animate-pulse rounded-full bg-foreground/70"
                />
              )}
            </p>
          );
        })}

        {igStep && (
          <div className="min-w-0 pt-1">
            <ImageGeneration
              prompt={igStep.prompt || igStep.text || "the user's image request"}
              resolution="1024 × 1024"
            />
          </div>
        )}

        {live.thinking &&
          !(
            (last?.kind === "text" && last.open) || (last?.kind === "reasoning" && last.open)
          ) && (
          <TextShimmer
            as="span"
            className="text-[14px] font-light tracking-tight"
            duration={2}
          >
            الوكيل يفكر...
          </TextShimmer>
        )}
      </div>
    </div>
  );
}

/** Persisted agent turn bubble — identical rendering in every agent chat. */
export function AgentTurnBubble({ turn, onPick }: { turn: AgentTurn; onPick: (command: string) => void }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          dir="auto"
          className="max-w-[85%] rounded-2xl rounded-ee-md border border-border/30 bg-muted/70 px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  const changes = turn.changes ?? [];
  return (
    <div className="flex w-full justify-start gap-3">
      <DroxMark />
      <div className="min-w-0 w-full space-y-3">
        {turn.reasoning?.trim() && <PersistedReasoning text={turn.reasoning.trim()} />}

        {turn.steps.length > 0 && <AgentSteps steps={turn.steps} />}

        {changes.length > 0 && (
          <div className="space-y-2">
            {changes.map((c, j) => (
              <AgentChangeCard key={j} change={c} onPick={onPick} />
            ))}
          </div>
        )}

        <p
          dir="auto"
          className={
            turn.error
              ? "whitespace-pre-wrap text-[14px] leading-relaxed text-red-500"
              : "text-[14px] leading-relaxed text-foreground"
          }
        >
          {turn.error ? turn.text : renderReply(turn.text)}
        </p>
      </div>
    </div>
  );
}
