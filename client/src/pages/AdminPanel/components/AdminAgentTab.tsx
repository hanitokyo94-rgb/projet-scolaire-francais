import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { ImageGeneration } from "@/components/ui/image-generation";
import { Task, TaskTrigger, TaskContent, TaskItem } from "@/components/ai-elements/task";
import { Image as GeneratedImage } from "@/components/ai-elements/image";
import { authHeaders } from "../hooks/core";
import {
  appendAgentTurn,
  createAgentChat,
  getAgentChat,
  useAgentChatsVersion,
  type AgentChange,
  type AgentStep,
  type AgentTurn,
} from "../agent-chats";
import {
  Newspaper,
  BookOpen,
  CreditCard,
  Wallet,
  BadgePercent,
  Settings2,
  ExternalLink,
  ChevronDown,
  Image as ImageIcon,
  Server,
  CircleUserRound,
  ShieldCheck,
  KeyRound,
  Copy,
  Check,
  BarChart3,
  ScrollText,
  Ticket,
  Activity,
  Cpu,
  Music,
  Coins,
  Gauge,
  Hash,
  Gavel,
  SlidersHorizontal,
  PenLine,
  X,
  Brain,
  type LucideIcon,
} from "lucide-react";
import droxBrandLogo from "@/pages/drox.png";

/* ── Admin Agent chat ────────────────────────────────────────────────────
   A full-screen, chrome-free AI chat page that follows the dashboard
   background/theme tokens.

   Design (per user):
   · The dashboard header stays FULLY transparent on this page — no glass,
     no gray fill, ever.
   · Messages carry NO borders; agent turns are preceded by the bare DROX
     mark (no chip/background).
   · ONE collapsible per agent turn titled "تنفيذات" — opened it lists the
     steps that actually happened as plain Arabic sentences (no JSON):
     "تم فتح ملف test.json" style.
   · Result cards: blog/doc/article cards open the real preview page
     (/blog, /docs). Discord entities (guild / user) render identity cards
     with the real icon/avatar, display name and @username. Subscription
     codes show a copyable code chip. Everything else is a collapsible
     card listing the changes as explained plain text lines — no JSON.
     Generated images render as real image cards.
   · When a fuzzy search returns multiple similar guilds/users, a candidate
     picker card appears — each row has a "تحديد" button that sends the
     admin's choice back into the conversation.
   · The composer keeps its rounded frame with the fill INSIDE it —
     everything outside the frame stays transparent.
   · While the user's command looks like an image request, the thinking
     row renders the animated ImageGeneration block. */

const PLACEHOLDERS = [
  "Describe what you want to build or paste...",
  "عدّل خطة PRO: السعر الشهري 9$ وميزة أولوية الدعم",
  "اكتب مقالاً كاملاً في /blog عن الرايد مع صور ورسم بياني ورسم SVG",
  "ارفع لي صورة من جهازي واجعلها خلفية مقال وداخل محتواه",
  "أنشئ كود اشتراك ماكس لمدة سنة وكود رصيد 500",
  "أضف نموذج AI جديد على مزود OpenRouter واختبره",
  "حدّث مزود لافالينك وأعد تحميل العُقد على البوت",
  "ضيف رسم بياني donut وإنفوجرافيك SVG لمستند الأسئلة الشائعة",
  "أعرض لي أرصدة السيرفرات وتكاليف الاستهلاك",
  "احظر العضو بالمعرف 123... من سيرفر (اكتب اسمه أو معرفه)",
  "أعرض لي إحصائيات المنصة وسجل العمليات الأخير",
] as const;

function renderInlineMd(text: string): ReactNode[] {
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
function renderReply(text: string): ReactNode {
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
const KIND_META: Partial<Record<AgentChange["kind"], { label: string; icon: LucideIcon }>> = {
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

const ACTION_META: Record<AgentChange["action"], { label: string; cls: string }> = {
  add: { label: "إضافة", cls: "bg-emerald-500/10 text-emerald-500" },
  update: { label: "تعديل", cls: "bg-amber-500/10 text-amber-500" },
  delete: { label: "حذف", cls: "bg-red-500/10 text-red-500" },
  info: { label: "نتيجة", cls: "bg-sky-500/10 text-sky-500" },
};

/* ── Preview card: blog/doc/article → opens the real page ─────────────── */
function AgentPreviewCard({ change }: { change: AgentChange }) {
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
function AgentChangesCard({ change }: { change: AgentChange }) {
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
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-start transition-colors hover:bg-background"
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
function AgentEntityCard({ change }: { change: AgentChange }) {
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
function AgentCandidatesCard({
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
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-sky-500/15 text-[9px] font-bold text-sky-500">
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
function AgentImageCard({ change }: { change: AgentChange }) {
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
function AgentSteps({ steps }: { steps: AgentStep[] }) {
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

function AgentTurnBubble({ turn, onPick }: { turn: AgentTurn; onPick: (command: string) => void }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          dir="auto"
          className="max-w-[85%] rounded-2xl bg-muted/50 px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  const changes = turn.changes ?? [];
  return (
    <div className="flex w-full justify-start gap-3">
      {/* bare DROX mark — no chip, no background */}
      <img
        src={droxBrandLogo}
        alt="DROX"
        className="mt-0.5 h-7 w-7 shrink-0"
        draggable={false}
      />
      <div className="min-w-0 w-full space-y-3">
        {turn.reasoning?.trim() && <PersistedReasoning text={turn.reasoning.trim()} />}

        {turn.steps.length > 0 && <AgentSteps steps={turn.steps} />}

        {changes.length > 0 && (
          <div className="space-y-2">
            {changes.map((c, j) =>
              c.kind === "image" ? (
                <AgentImageCard key={j} change={c} />
              ) : c.kind === "candidates" ? (
                <AgentCandidatesCard key={j} change={c} onPick={onPick} />
              ) : c.viewUrl ? (
                <AgentPreviewCard key={j} change={c} />
              ) : c.kind === "guild" || c.kind === "user" ? (
                <AgentEntityCard key={j} change={c} />
              ) : (
                <AgentChangesCard key={j} change={c} />
              ),
            )}
          </div>
        )}

        <p
          dir="auto"
          className={
            turn.error
              ? "whitespace-pre-wrap text-[14px] leading-relaxed text-red-500"
              : "text-[14px] leading-relaxed text-foreground/90"
          }
        >
          {turn.error ? turn.text : renderReply(turn.text)}
        </p>
      </div>
    </div>
  );
}

/* ── LIVE broadcast: the agent's activity streamed as it happens ────────
   The user watches the agent think, execute every tool (spinner → check)
   and write its answer token-by-token — like a live broadcast — instead of
   waiting for one final response. Persisted afterwards as a normal turn.

   The live turn is an ORDERED list of items (ChatGPT-style flow): every
   token the model writes BEFORE calling a tool stays visible as its own
   text block above the tool card — a new thinking round never erases what
   was already streamed, it just closes the block so the next tokens open
   a fresh one. */
type LiveItem =
  | { kind: "text"; text: string; open: boolean }
  | { kind: "reasoning"; text: string; open: boolean; startedAt: number; endedAt?: number }
  | { kind: "step"; idx: number; step: AgentStep & { prompt?: string } }
  | { kind: "change"; change: AgentChange }
  | { kind: "editor"; editor: LiveEditor };

/** Live reasoning payload (the fields the thinking box needs). */
type ThinkingState = {
  text: string;
  open: boolean;
  startedAt: number;
  endedAt?: number;
};

type LiveTurn = {
  thinking: boolean;
  items: LiveItem[];
};

type LiveEditor = {
  key: string;
  kind: "doc" | "blog";
  title: string;
  action: "add" | "update";
  before?: string;
  text: string;
  done: boolean;
  finalLength: number | null;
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

/**
 * AgentThinkingBlock — the agent's visible chain-of-thought, ChatGPT-style.
 * While the model is thinking the block is expanded and the reasoning text
 * streams in word-by-word with a blinking caret under a shimmering "يفكر
 * الآن…" header; as soon as the real answer starts it collapses to a one-
 * line "فكّر لمدة N ثانية" chip the admin can click to re-read the thought.
 */
function AgentThinkingBlock({ state }: { state: ThinkingState }) {
  const [expanded, setExpanded] = useState(state.open);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  // Follow the stream while thinking; collapse to the summary chip once the
  // answer starts (open flips false), exactly like ChatGPT.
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
function PersistedReasoning({ text }: { text: string }) {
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

function LiveAgentTurn({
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
      <img
        src={droxBrandLogo}
        alt="DROX"
        className="mt-0.5 h-7 w-7 shrink-0"
        draggable={false}
      />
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
                {c.kind === "image" ? (
                  <AgentImageCard change={c} />
                ) : c.kind === "candidates" ? (
                  <AgentCandidatesCard change={c} onPick={onPick} />
                ) : c.viewUrl ? (
                  <AgentPreviewCard change={c} />
                ) : c.kind === "guild" || c.kind === "user" ? (
                  <AgentEntityCard change={c} />
                ) : (
                  <AgentChangesCard change={c} />
                )}
              </div>
            );
          }

          /* text block — caret pulses only while THIS block is the one
             currently receiving tokens */
          const streaming = head.open && gi === groups.length - 1;
          return (
            <p key={gi} dir="auto" className="text-[14px] leading-relaxed text-foreground/90">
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

export function AdminAgentTab() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const chatId = new URLSearchParams(search).get("chat");

  // Re-render whenever the conversation store changes (append / create /
  // delete) — this keeps the transcript AND the sidebar in sync instantly.
  useAgentChatsVersion();

  const chat = chatId ? getAgentChat(chatId) : null;
  const turns = chat?.turns ?? [];

  const [value, setValue] = useState("");
  const [status, setStatus] = useState<AiPromptSendStatus>("idle");
  const busy = status === "loading";
  const [live, setLive] = useState<LiveTurn | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const [attachment, setAttachment] = useState<{ name: string; dataUrl: string; previewUrl: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  function onPickFile() {
    fileInputRef.current?.click();
  }

  function onFileSelected(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > 8 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      setAttachment({ name: file.name, dataUrl, previewUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    const timers = timersRef.current;
    const ac = abortRef;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      ac.current?.abort();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, live?.items.length, live?.thinking]);

  // Tail signature: changes on every streamed token / step flip so the
  // transcript keeps following the broadcast as it grows.
  const liveTail = (() => {
    if (!live) return 0;
    const lastIt = live.items[live.items.length - 1];
    if (!lastIt) return live.thinking ? 1 : 0;
    if (lastIt.kind === "text") return 10000 + lastIt.text.length;
    if (lastIt.kind === "reasoning") return 15000 + lastIt.text.length;
    if (lastIt.kind === "step") return 20000 + (lastIt.step.status === "running" ? 1 : 0);
    return 30000;
  })();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, live?.items.length, liveTail]);

  async function send(cmd?: string) {
    let command = (cmd ?? value).trim();
    if (!command || busy) return;
    if (attachment) {
      try {
        setUploading(true);
        const res = await fetch("/api/admin/agent/upload", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ name: attachment.name, dataUrl: attachment.dataUrl }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j?.url) throw new Error(j?.error || `فشل رفع الصورة (HTTP ${res.status})`);
        command = `${command}\n\n[أرفقتُ صورة من جهازي وهي متاحة الآن على الرابط: ${j.url} — إذا كان طلبي يتعلق بصورة في مقال/مستند استخدم هذا الرابط في حقل image أو داخل المحتوى]`;
      } catch {
        // Upload failed — continue without the attachment rather than
        // blocking the command; the agent will reply without the image.
      } finally {
        setUploading(false);
      }
    }
    setValue("");
    setAttachment(null);
    setStatus("loading");

    let id = chatId;
    try {
      if (!id || !getAgentChat(id)) {
        id = createAgentChat({ role: "user", text: command, at: Date.now() });
        navigate(`/admin?tab=agent&chat=${id}`, { replace: true });
      } else {
        appendAgentTurn(id, { role: "user", text: command, at: Date.now() });
      }

      // Short-term memory: send the recent turns so follow-up answers
      // ("yes, generate the banner") keep their context on the server.
      const history = (getAgentChat(id)?.turns ?? [])
        .slice(-11, -1)
        .map((t) => ({ role: t.role, text: t.text }));

      // ── LIVE: stream the agent's activity over SSE ──
      // A local mutable snapshot mirrors the React state so the error /
      // disconnect paths can persist what was already shown.
      const snapshot: LiveTurn = { thinking: true, items: [] };
      const apply = (fn: (s: LiveTurn) => LiveTurn) => {
        Object.assign(snapshot, fn(snapshot));
        setLive({ ...snapshot });
      };
      setLive({ ...snapshot });

      const ac = new AbortController();
      abortRef.current = ac;
      let finished = false;

      const persistAgentTurn = (turn: Extract<AgentTurn, { role: "agent" }>) => {
        if (id) appendAgentTurn(id, turn);
      };

      /* ── Transport: job + cursor polling (proxy-safe live streaming) ──
         The preview gateway buffers SSE/chunked responses end-to-end (a
         stream arrives as ONE final burst after completion), so streaming
         over HTTP never feels live here. Instead the agent runs as a
         server-side JOB and the client pulls new events every 350ms with
         plain JSON GETs — which flow through any proxy — so tokens render
         in rapid bursts, live to the eye (ChatGPT-style chunking). */
      const jobRes = await fetch("/api/admin/agent/jobs", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ command, history }),
        signal: ac.signal,
      });
      if (!jobRes.ok) {
        let msg = `HTTP ${jobRes.status}`;
        try {
          const j = await jobRes.json();
          msg = j.error || j.message || msg;
        } catch {}
        throw new Error(msg);
      }
      const jobStart = await jobRes.json();
      const jobId = String(jobStart?.jobId ?? "");

      // Pull the job's event buffer until it finishes; every new event runs
      // through the same live handlers (thinking → reasoning → steps →
      // changes → reply tokens).
      let cursor = 0;
      let jobDone = false;
      while (!jobDone) {
        await new Promise((r) => setTimeout(r, 350));
        const evRes = await fetch(
          `/api/admin/agent/jobs/${encodeURIComponent(jobId)}/events?cursor=${cursor}`,
          { headers: authHeaders(), signal: ac.signal },
        );
        if (!evRes.ok) break; // job lost (e.g. server restart) → persist what was shown
        const data = await evRes.json();
        for (const evt of data.events ?? []) {
          cursor++;
          if (evt.type === "thinking") {
            // New model round → close the open text/reasoning blocks (they
            // STAY visible above what comes next, ChatGPT-style) and go back
            // to thinking.
            apply((s) => ({
              ...s,
              thinking: true,
              items: s.items.map((it) =>
                (it.kind === "text" || it.kind === "reasoning") && it.open
                  ? {
                      ...it,
                      open: false,
                      ...(it.kind === "reasoning" ? { endedAt: Date.now() } : {}),
                    }
                  : it,
              ),
            }));
          } else if (evt.type === "reasoning_delta") {
            // The agent's chain-of-thought, streamed word-by-word into the
            // live thinking block (like ChatGPT's "Thinking…" pane).
            apply((s) => {
              const items = [...s.items];
              const lastIt = items[items.length - 1];
              const delta = String(evt.delta ?? "");
              if (lastIt && lastIt.kind === "reasoning" && lastIt.open) {
                items[items.length - 1] = { ...lastIt, text: lastIt.text + delta };
                return { ...s, thinking: false, items };
              }
              items.push({ kind: "reasoning", text: delta, open: true, startedAt: Date.now() });
              return { ...s, thinking: false, items };
            });
          } else if (evt.type === "reasoning_done") {
            // Model finished thinking → collapse the block (re-openable).
            apply((s) => ({
              ...s,
              items: s.items.map((it) =>
                it.kind === "reasoning" && it.open
                  ? { ...it, open: false, endedAt: Date.now() }
                  : it,
              ),
            }));
          } else if (evt.type === "reply_delta") {
            // Token-by-token: close any open thinking block, then append into
            // the currently open text block, or open a fresh one after a tool
            // round / thinking phase.
            apply((s) => {
              const items = s.items.map((it) =>
                it.kind === "reasoning" && it.open
                  ? { ...it, open: false, endedAt: Date.now() }
                  : it,
              );
              const lastIt = items[items.length - 1];
              const delta = String(evt.delta ?? "");
              if (lastIt && lastIt.kind === "text" && lastIt.open) {
                items[items.length - 1] = { ...lastIt, text: lastIt.text + delta };
                return { ...s, thinking: false, items };
              }
              items.push({ kind: "text", text: delta, open: true });
              return { ...s, thinking: false, items };
            });
          } else if (evt.type === "step_started") {
            // A tool call arrives in the stream → show its live card
            // (spinner + present-tense Arabic) exactly where it happens.
            const step = {
              fn: String(evt.fn ?? ""),
              text: String(evt.text ?? evt.fn ?? ""),
              status: "running" as const,
              ...(evt.prompt ? { prompt: String(evt.prompt) } : {}),
            };
            apply((s) => ({
              ...s,
              thinking: false,
              items: [
                ...s.items.map((it) =>
                  (it.kind === "text" || it.kind === "reasoning") && it.open
                    ? {
                        ...it,
                        open: false,
                        ...(it.kind === "reasoning" ? { endedAt: Date.now() } : {}),
                      }
                    : it,
                ),
                { kind: "step" as const, idx: Number(evt.index ?? s.items.filter((i) => i.kind === "step").length), step },
              ],
            }));
          } else if (evt.type === "step_done") {
            const idx = Number(evt.index);
            apply((s) => ({
              ...s,
              items: s.items.map((it) =>
                it.kind === "step" && it.idx === idx
                  ? {
                      ...it,
                      step: {
                        ...it.step,
                        status: evt.status === "error" ? ("error" as const) : ("done" as const),
                        text: typeof evt.text === "string" && evt.text ? evt.text : it.step.text,
                        error: evt.error ? String(evt.error) : undefined,
                      },
                    }
                  : it,
              ),
            }));
          } else if (evt.type === "change") {
            if (evt.change) {
              apply((s) => ({ ...s, items: [...s.items, { kind: "change" as const, change: evt.change }] }));
            }
          } else if (evt.type === "editor_open") {
            apply((s) => ({
              ...s,
              items: [
                ...s.items,
                {
                  kind: "editor" as const,
                  editor: {
                    key: String(evt.key ?? ""),
                    kind: evt.kind === "blog" ? "blog" as const : "doc" as const,
                    title: String(evt.title ?? "مستند"),
                    action: evt.action === "update" ? "update" as const : "add" as const,
                    ...(evt.before ? { before: String(evt.before) } : {}),
                    text: "",
                    done: false,
                    finalLength: null,
                  },
                },
              ],
            }));
          } else if (evt.type === "editor_delta") {
            apply((s) => ({
              ...s,
              items: s.items.map((it) =>
                it.kind === "editor" && it.editor.key === String(evt.key ?? "")
                  ? { ...it, editor: { ...it.editor, text: it.editor.text + String(evt.delta ?? "") } }
                  : it,
              ),
            }));
          } else if (evt.type === "editor_close") {
            apply((s) => ({
              ...s,
              items: s.items.map((it) =>
                it.kind === "editor" && it.editor.key === String(evt.key ?? "")
                  ? { ...it, editor: { ...it.editor, done: true, finalLength: Number(evt.finalLength ?? 0) } }
                  : it,
              ),
            }));
          } else if (evt.type === "done") {
            finished = true;
            const r = evt.result ?? {};
            // Persist exactly what the admin watched: every streamed text
            // block (including notes written before tool calls) joined, plus
            // the visible chain-of-thought for later review.
            const liveText = snapshot.items
              .flatMap((it) => (it.kind === "text" ? [it.text] : []))
              .join("\n\n")
              .trim();
            const liveReasoning = snapshot.items
              .flatMap((it) => (it.kind === "reasoning" ? [it.text.trim()] : []))
              .filter(Boolean)
              .join("\n\n")
              .trim();
            persistAgentTurn({
              role: "agent",
              text: liveText || r.reply || r.error || "تم.",
              steps: (Array.isArray(r.steps) ? r.steps : []).map((st: any) => ({
                fn: String(st.fn ?? ""),
                text: String(st.text ?? ""),
                status: st.status === "error" ? ("error" as const) : ("done" as const),
                error: st.error ? String(st.error) : undefined,
              })),
              changes: Array.isArray(r.changes) ? r.changes : [],
              ...(liveReasoning ? { reasoning: liveReasoning } : {}),
              error: r.ok ? undefined : r.error || "فشل التنفيذ",
              at: Date.now(),
            });
            setLive(null);
            setStatus("success");
            timersRef.current.push(window.setTimeout(() => setStatus("idle"), 900));
          } else if (evt.type === "error") {
            finished = true;
            const liveReasoning = snapshot.items
              .flatMap((it) => (it.kind === "reasoning" ? [it.text.trim()] : []))
              .filter(Boolean)
              .join("\n\n")
              .trim();
            persistAgentTurn({
              role: "agent",
              text: String(evt.error ?? "فشل التنفيذ"),
              steps: snapshot.items
                .flatMap((it) => (it.kind === "step" ? [{ ...it.step }] : []))
                .map((st) => ({
                  ...st,
                  status: st.status === "running" ? ("done" as const) : st.status,
                })),
              changes: snapshot.items.flatMap((it) => (it.kind === "change" ? [it.change] : [])),
              ...(liveReasoning ? { reasoning: liveReasoning } : {}),
              error: String(evt.error ?? "فشل التنفيذ"),
              at: Date.now(),
            });
            setLive(null);
            setStatus("idle");
          }
        }

        if (data.done) jobDone = true;
      }

      if (!finished) {
        // The job ended without a done/error event (job lost / server
        // restart / polling aborted) — persist what was already shown.
        const liveText = snapshot.items
          .flatMap((it) => (it.kind === "text" ? [it.text] : []))
          .join("\n\n")
          .trim();
        const liveReasoning = snapshot.items
          .flatMap((it) => (it.kind === "reasoning" ? [it.text.trim()] : []))
          .filter(Boolean)
          .join("\n\n")
          .trim();
        persistAgentTurn({
          role: "agent",
          text: liveText || "انقطع البث قبل اكتمال التنفيذ.",
          steps: snapshot.items
            .flatMap((it) => (it.kind === "step" ? [{ ...it.step }] : []))
            .map((st) => ({
              ...st,
              status: st.status === "running" ? ("done" as const) : st.status,
            })),
          changes: snapshot.items.flatMap((it) => (it.kind === "change" ? [it.change] : [])),
          ...(liveReasoning ? { reasoning: liveReasoning } : {}),
          error: liveText ? undefined : "انقطع البث",
          at: Date.now(),
        });
        setLive(null);
        setStatus("idle");
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        if (id) {
          appendAgentTurn(id, {
            role: "agent",
            text: e?.message || "Request failed",
            steps: [],
            error: e?.message || "request failed",
            at: Date.now(),
          });
        }
        setStatus("idle");
      }
      setLive(null);
    } finally {
      abortRef.current = null;
    }
  }

  const isEmpty = turns.length === 0;

  const composer = (minRows: number, maxRows: number, className?: string) => (
    <div className="space-y-2">
      {attachment && (
        <div className="flex items-center gap-2 rounded-xl bg-muted/40 px-2.5 py-2">
          <img
            src={attachment.previewUrl}
            alt={attachment.name}
            className="h-9 w-9 shrink-0 rounded-lg object-cover"
            draggable={false}
          />
          <span className="min-w-0 flex-1 truncate text-[12px] text-foreground/85" dir="ltr">
            {attachment.name}
          </span>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground/8 text-muted-foreground transition-colors hover:bg-foreground/15 hover:text-foreground"
            title="إزالة الصورة"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="agent-composer-bare">
        <AiPromptInput
          value={value}
          onChange={setValue}
          onSubmit={(v) => send(v)}
          status={status}
          placeholders={PLACEHOLDERS}
          minRows={minRows}
          maxRows={maxRows}
          onUploadFile={onPickFile}
          aria-label="Admin agent prompt"
          textareaClassName={className}
        />
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={onFileSelected}
      />
    </div>
  );

  return (
    <div
      dir="ltr"
      className="flex h-[calc(100dvh-80px)] flex-col md:h-[calc(100dvh-96px)]"
    >
      {isEmpty ? (
        /* ── Landing: DROX mark + framed composer, nothing else ── */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 sm:px-6">
          <div className="w-full max-w-3xl">
            <div className="mb-7 flex justify-center">
              <img
                src={droxBrandLogo}
                alt="DROX"
                className="h-11 w-11"
                draggable={false}
              />
            </div>
            {composer(2, 10, "text-[15px] sm:text-base")}
          </div>
        </div>
      ) : (
        /* ── Conversation: transcript with the composer floating over it ── */
        <div className="relative min-h-0 flex-1">
          <div className="agent-chat-clip absolute inset-0 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-44 pt-2 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} onPick={send} />
              ))}

              {busy && live && <LiveAgentTurn live={live} onPick={send} />}
              {busy && !live && (
                <div className="flex justify-start gap-3">
                  <img
                    src={droxBrandLogo}
                    alt="DROX"
                    className="mt-0.5 h-7 w-7 shrink-0"
                    draggable={false}
                  />
                  <TextShimmer
                    as="span"
                    className="pt-1 text-[14px] font-light tracking-tight"
                    duration={2}
                  >
                    الوكيل يفكر...
                  </TextShimmer>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer floats over the transcript: rounded frame, NO fill,
              no fade strip — messages simply pass behind it. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
            <div className="pointer-events-auto px-4 pb-5 pt-1 sm:px-6">
              <div className="mx-auto max-w-3xl">{composer(1, 8)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
