import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { TextShimmer } from "@/components/ui/shimmer-text";
import {
  AgentTurnBubble,
  LiveAgentTurn,
  type LiveTurn,
} from "@/components/chat-assistant/agent-visual";
import { authHeaders } from "../hooks/core";
import { AgentChatHeader } from "@/components/chat-assistant/agent-chat-header";
import {
  appendAgentTurn,
  createAgentChat,
  getAgentChat,
  renameAgentChat,
  deleteAgentChat,
  useAgentChatsVersion,
  type AgentTurn,
} from "../agent-chats";
import { X } from "lucide-react";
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
          {/* Floating header: conversation title (click to rename) + delete */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
            <div className="pointer-events-auto px-4 pt-3 sm:px-6">
              <div className="mx-auto max-w-3xl">
                <AgentChatHeader
                  title={chat?.title ?? "New chat"}
                  busy={busy}
                  onRename={(t) => chatId && renameAgentChat(chatId, t)}
                  onNewChat={() => navigate("/admin?tab=agent")}
                  onDelete={() => {
                    if (!chatId) return;
                    abortRef.current?.abort();
                    deleteAgentChat(chatId);
                    navigate("/admin?tab=agent");
                  }}
                />
              </div>
            </div>
          </div>
          <div className="agent-chat-clip absolute inset-0 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-44 pt-16 sm:px-6">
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
