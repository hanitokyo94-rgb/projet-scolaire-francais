import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { Task, TaskTrigger, TaskContent, TaskItem } from "@/components/ai-elements/task";
import {
  Reasoning,
  ReasoningTrigger,
  ReasoningContent,
} from "@/components/ai-elements/reasoning";
import { apiFetch } from "../hooks/core";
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
  Copy,
  Check,
  type LucideIcon,
} from "lucide-react";
import droxBrandLogo from "@/pages/drox.png";

/* ── Admin Agent chat ────────────────────────────────────────────────────
   A full-screen, chrome-free AI chat page that follows the dashboard
   background/theme tokens (no fixed dark card, no glow, no hero).

   · Landing (New chat): the DROX mark + the Motoko AiPromptInput — nothing
     else above or below the composer frame.
   · Conversation: transcript + pinned composer filling the viewport; the
     chat name renders as plain text (with the user's avatar) inside the
     dashboard's main header, next to its New-chat / Delete icons.

   Agent turns are rendered with the AI-elements kit:
   · Task          → the tool calls (executed actions) as a collapsible list
   · Reasoning     → per-step arguments/results (execution details)
   · Change cards  → every site mutation with Code / JSON / diff tabs and a
                     real preview link (/blog, /docs, /pricing)
   · TextShimmer   → the "thinking" state while the agent executes. */

const PLACEHOLDERS = [
  "Describe what you want to build or paste...",
  "عدّل خطة PRO: السعر الشهري 9$ وميزة أولوية الدعم",
  "ضيف مستند جديد في /docs عن نظام الحماية",
  "ضيف مقال في /blog عن حماية السيرفرات من الرايد",
  "أعرض لي أحدث المستخدمين المسجلين وخططهم",
  "لخّص لي حالة المنصة والخطط وأكواد الخصم",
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

/* ── Change-card metadata ─────────────────────────────────────────────── */
const KIND_META: Record<
  AgentChange["kind"],
  { label: string; icon: LucideIcon }
> = {
  blog: { label: "مقال /blog", icon: Newspaper },
  doc: { label: "مستند /docs", icon: BookOpen },
  plan: { label: "خطة أسعار", icon: CreditCard },
  topup: { label: "حزمة شحن", icon: Wallet },
  discount: { label: "كود خصم", icon: BadgePercent },
  billing: { label: "تكوين الفوترة", icon: Settings2 },
};

const ACTION_META: Record<
  AgentChange["action"],
  { label: string; cls: string }
> = {
  add: { label: "إضافة", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500" },
  update: { label: "تعديل", cls: "border-amber-500/30 bg-amber-500/10 text-amber-500" },
  delete: { label: "حذف", cls: "border-red-500/30 bg-red-500/10 text-red-500" },
};

function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? "";
  } catch {
    return String(value);
  }
}

function shortValue(value: unknown): string {
  const s = typeof value === "string" ? value : pretty(value);
  return s.length > 400 ? `${s.slice(0, 400)}…` : s;
}

function fieldDiff(
  before: unknown,
  after: unknown,
): { key: string; before: string; after: string; changed: boolean }[] {
  const b = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).filter(
    (k) => k !== "updatedAt",
  );
  return keys.map((key) => {
    const beforeStr = key in b ? shortValue(b[key]) : "—";
    const afterStr = key in a ? shortValue(a[key]) : "—";
    return { key, before: beforeStr, after: afterStr, changed: beforeStr !== afterStr };
  });
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title="نسخ"
      aria-label="نسخ"
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border/60 bg-background/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1200);
        } catch {}
      }}
    >
      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

/* ── Change card: Code / JSON / diff + real preview link ──────────────── */
function AgentChangeCard({ change }: { change: AgentChange }) {
  const meta = KIND_META[change.kind] ?? KIND_META.billing;
  const action = ACTION_META[change.action] ?? ACTION_META.update;
  const KindIcon = meta.icon;

  const hasCode = change.kind === "doc" && !!(change.payload as any)?.content;
  const diffRows = useMemo(
    () => (change.before !== undefined ? fieldDiff(change.before, change.payload) : []),
    [change.before, change.payload],
  );

  type Tab = "code" | "json" | "diff";
  const tabs: { id: Tab; label: string }[] = [
    ...(hasCode ? [{ id: "code" as Tab, label: "الكود" }] : []),
    ...(change.payload !== undefined && change.payload !== null
      ? [{ id: "json" as Tab, label: "JSON" }]
      : []),
    ...(diffRows.length > 0 ? [{ id: "diff" as Tab, label: "التغييرات" }] : []),
  ];
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? "json");

  const payloadJson = useMemo(() => pretty(change.payload), [change.payload]);
  const codeText =
    change.kind === "doc" ? String((change.payload as any)?.content ?? "") : payloadJson;

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card/60">
      {/* header: kind + action badge + title + real preview link */}
      <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
        <KindIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-[11px] text-muted-foreground">{meta.label}</span>
        <span
          className={`shrink-0 rounded-full border px-1.5 py-px text-[10px] font-medium ${action.cls}`}
        >
          {action.label}
        </span>
        <span
          dir="auto"
          className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground"
          title={change.title}
        >
          {change.title}
        </span>
        {change.viewUrl && (
          <a
            href={change.viewUrl}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border/60 bg-background/60 px-1.5 py-1 text-[10.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={`فتح ${change.viewUrl}`}
          >
            <ExternalLink className="h-3 w-3" />
            {change.viewUrl}
          </a>
        )}
      </div>

      {/* tabs */}
      {tabs.length > 0 && (
        <>
          <div className="flex items-center gap-1 px-3 pt-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={
                  tab === t.id
                    ? "rounded-md border border-border/70 bg-muted/60 px-2 py-1 text-[11px] font-medium text-foreground"
                    : "rounded-md border border-transparent px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                }
              >
                {t.label}
              </button>
            ))}
            <div className="flex-1" />
            <CopyButton text={tab === "code" ? codeText : tab === "json" ? payloadJson : pretty(diffRows)} />
          </div>

          <div className="px-3 pb-3 pt-1.5">
            {tab === "code" && (
              <pre
                dir="ltr"
                className="max-h-72 overflow-auto rounded-lg border border-border/50 bg-background/60 p-3 text-left font-mono text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap"
              >
                {codeText}
              </pre>
            )}
            {tab === "json" && (
              <pre
                dir="ltr"
                className="max-h-72 overflow-auto rounded-lg border border-border/50 bg-background/60 p-3 text-left font-mono text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap"
              >
                {payloadJson}
              </pre>
            )}
            {tab === "diff" && (
              <div className="max-h-72 overflow-auto rounded-lg border border-border/50 bg-background/60 p-2">
                {diffRows.map((row) => (
                  <div
                    key={row.key}
                    className="border-b border-border/40 px-1 py-1.5 last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono text-[10.5px] text-muted-foreground">
                        {row.key}
                      </span>
                      {row.changed && (
                        <span className="rounded-full bg-amber-500/10 px-1.5 text-[9.5px] font-medium text-amber-500">
                          تغيّر
                        </span>
                      )}
                    </div>
                    {row.changed ? (
                      <div className="mt-1 space-y-0.5">
                        <p dir="auto" className="whitespace-pre-wrap break-words rounded bg-red-500/5 px-1.5 py-0.5 text-[11px] leading-relaxed text-red-400/90 line-through decoration-red-400/40">
                          {row.before}
                        </p>
                        <p dir="auto" className="whitespace-pre-wrap break-words rounded bg-emerald-500/5 px-1.5 py-0.5 text-[11px] leading-relaxed text-emerald-400/90">
                          {row.after}
                        </p>
                      </div>
                    ) : (
                      <p dir="auto" className="mt-0.5 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-foreground/80">
                        {row.after}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ── Tool steps → Task list + Reasoning details ───────────────────────── */
function AgentSteps({ steps, defaultOpen }: { steps: AgentStep[]; defaultOpen: boolean }) {
  const hasDetails = steps.some((s) => s.args || s.result);
  return (
    <div className="space-y-2">
      <Task defaultOpen={defaultOpen}>
        <TaskTrigger title="المهام المنفذة">
          {steps.length === 1
            ? "إجراء واحد"
            : steps.length === 2
              ? "إجراءان"
              : `${steps.length} إجراءات`}{" "}
          · {steps.filter((s) => s.status === "done").length} ناجح
          {steps.some((s) => s.status === "error")
            ? ` · ${steps.filter((s) => s.status === "error").length} فشل`
            : ""}
        </TaskTrigger>
        <TaskContent>
          {steps.map((s, j) => (
            <TaskItem key={j} status={s.status === "done" ? "completed" : "error"}>
              <span dir="ltr" className="font-mono text-[11px]">{s.fn}</span>
              <span className="mx-1 text-muted-foreground/50">—</span>
              <span dir="auto">{s.error || s.label}</span>
            </TaskItem>
          ))}
        </TaskContent>
      </Task>

      {hasDetails && (
        <Reasoning title="تفاصيل التنفيذ">
          <ReasoningTrigger title="تفاصيل التنفيذ" />
          <ReasoningContent>
            <div className="space-y-2">
              {steps.map((s, j) => (
                <div key={j} className="rounded-lg border border-border/40 bg-background/40 p-2">
                  <p dir="ltr" className="text-left font-mono text-[10.5px] font-medium text-foreground/80">
                    {j + 1}. {s.fn}
                  </p>
                  {s.args && (
                    <pre
                      dir="ltr"
                      className="mt-1 max-h-40 overflow-auto rounded border border-border/40 bg-background/60 p-1.5 text-left font-mono text-[10px] leading-relaxed text-muted-foreground whitespace-pre-wrap"
                    >
                      {s.args}
                    </pre>
                  )}
                  {s.result && (
                    <pre
                      dir="ltr"
                      className="mt-1 max-h-40 overflow-auto rounded border border-border/40 bg-background/60 p-1.5 text-left font-mono text-[10px] leading-relaxed text-muted-foreground/80 whitespace-pre-wrap"
                    >
                      → {s.result}
                    </pre>
                  )}
                  {s.error && (
                    <p className="mt-1 text-[10.5px] text-red-500">{s.error}</p>
                  )}
                </div>
              ))}
            </div>
          </ReasoningContent>
        </Reasoning>
      )}
    </div>
  );
}

function AgentTurnBubble({ turn, isLatest }: { turn: AgentTurn; isLatest: boolean }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          dir="auto"
          className="max-w-[85%] rounded-2xl border border-border bg-muted/50 px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  const changes = turn.changes ?? [];
  return (
    <div className="flex justify-start">
      <div className="w-full space-y-2.5 rounded-2xl border border-border/70 bg-muted/25 p-4">
        {turn.steps.length > 0 && (
          <AgentSteps steps={turn.steps} defaultOpen={isLatest} />
        )}

        {changes.length > 0 && (
          <div className="space-y-2">
            {changes.map((c, j) => (
              <AgentChangeCard key={j} change={c} />
            ))}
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

    let id = chatId;
    try {
      if (!id || !getAgentChat(id)) {
        id = createAgentChat({ role: "user", text: command, at: Date.now() });
        navigate(`/admin?tab=agent&chat=${id}`, { replace: true });
      } else {
        appendAgentTurn(id, { role: "user", text: command, at: Date.now() });
      }

      const res = await apiFetch("/api/admin/agent/command", {
        method: "POST",
        body: JSON.stringify({ command }),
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
    }
  }

  const isEmpty = turns.length === 0;
  const lastAgentIdx = (() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].role === "agent") return i;
    }
    return -1;
  })();

  return (
    <div
      dir="ltr"
      className="flex h-[calc(100dvh-80px)] flex-col md:h-[calc(100dvh-96px)]"
    >
      {isEmpty ? (
        /* ── Landing: DROX mark + composer, nothing else ── */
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

            <AiPromptInput
              value={value}
              onChange={setValue}
              onSubmit={(v) => send(v)}
              status={status}
              placeholders={PLACEHOLDERS}
              minRows={2}
              maxRows={10}
              aria-label="Admin agent prompt"
              textareaClassName="text-[15px] sm:text-base"
            />
          </div>
        </div>
      ) : (
        /* ── Conversation: scrolling transcript + pinned composer ── */
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-6 pt-2 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} isLatest={i === lastAgentIdx} />
              ))}

              {busy && (
                <div className="flex justify-start">
                  <div className="w-full rounded-2xl border border-border/70 bg-muted/25 px-4 py-3.5">
                    <TextShimmer as="span" className="text-[14px] font-light tracking-tight" duration={2}>
                      الوكيل يفكر...
                    </TextShimmer>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="shrink-0 px-4 pb-5 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <AiPromptInput
                value={value}
                onChange={setValue}
                onSubmit={(v) => send(v)}
                status={status}
                placeholders={PLACEHOLDERS}
                minRows={1}
                maxRows={8}
                aria-label="Admin agent prompt"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
