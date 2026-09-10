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
import { apiFetch } from "../hooks/core";
import {
  appendAgentTurn,
  createAgentChat,
  getAgentChat,
  useAgentChatsVersion,
  type AgentChange,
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
  "ضيف مقال في /blog عن حماية السيرفرات من الرايد",
  "أنشئ كود اشتراك ماكس لمدة سنة",
  "فعّل اشتراك برو لسيرفر (اكتب اسمه أو معرفه)",
  "ابحث عن سيرفر بالاسم واعرض لي أعضاءه",
  "أضف المستخدم بالمعرف 123... كمدير للوحة الإدارة",
] as const;

/** Commands that look like image-generation work → animated IG block. */
const IMAGE_INTENT_RE = /(صور[ةه]|صورة|بنر|خلفي[ةه]|banner|background|image|cover|thumbnail)/i;

function renderInlineMd(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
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

  return (
    <a
      href={change.viewUrl}
      target="_blank"
      rel="noreferrer"
      className="flex w-full items-center gap-2 rounded-xl bg-muted/40 px-3 py-2.5 text-start transition-colors hover:bg-muted/70"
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
function AgentSteps({ steps }: { steps: { fn: string; text?: string; status: string; error?: string }[] }) {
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
          <TaskItem key={j} status={s.status === "done" ? "completed" : "error"}>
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
              : "whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/90"
          }
        >
          {turn.error ? turn.text : renderInlineMd(turn.text)}
        </p>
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
  const [busyImage, setBusyImage] = useState(false);
  const busyPromptRef = useRef("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy]);

  async function send(cmd?: string) {
    const command = (cmd ?? value).trim();
    if (!command || busy) return;
    setValue("");
    setStatus("loading");
    busyPromptRef.current = command;
    setBusyImage(IMAGE_INTENT_RE.test(command));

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

      const res = await apiFetch("/api/admin/agent/command", {
        method: "POST",
        body: JSON.stringify({ command, history }),
      });

      appendAgentTurn(id, {
        role: "agent",
        text: res.reply || res.error || "تم.",
        steps: res.steps || [],
        changes: res.changes || [],
        error: res.ok ? undefined : res.error || "فشل التنفيذ",
        at: Date.now(),
      });
      setStatus("success");
      setBusyImage(false);
      timersRef.current.push(window.setTimeout(() => setStatus("idle"), 900));
    } catch (e: any) {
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
      setBusyImage(false);
    }
  }

  const isEmpty = turns.length === 0;

  const composer = (minRows: number, maxRows: number, className?: string) => (
    <div className="agent-composer-bare">
      <AiPromptInput
        value={value}
        onChange={setValue}
        onSubmit={(v) => send(v)}
        status={status}
        placeholders={PLACEHOLDERS}
        minRows={minRows}
        maxRows={maxRows}
        aria-label="Admin agent prompt"
        textareaClassName={className}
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
          <div className="absolute inset-0 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-44 pt-2 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} onPick={send} />
              ))}

              {busy && (
                <div className="flex justify-start gap-3">
                  <img
                    src={droxBrandLogo}
                    alt="DROX"
                    className="mt-0.5 h-7 w-7 shrink-0"
                    draggable={false}
                  />
                  {busyImage ? (
                    <div className="min-w-0 pt-1">
                      <ImageGeneration
                        prompt={busyPromptRef.current || "the user's image request"}
                        resolution="1024 × 1024"
                      />
                    </div>
                  ) : (
                    <TextShimmer
                      as="span"
                      className="text-[14px] font-light tracking-tight"
                      duration={2}
                    >
                      الوكيل يفكر...
                    </TextShimmer>
                  )}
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
