import { useEffect, useRef, useState } from "react";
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
import { authHeaders } from "../AdminPanel/hooks/core";
import {
  appendUserAgentTurn,
  createUserAgentChat,
  getUserAgentChat,
  useUserAgentChatsVersion,
  isUserAgentAllowed,
  type AgentTurn,
} from "./user-agent-chats";
import { getSessionUser } from "@/components/chat-assistant/chat-utils";
import { DrawScreen } from "@/components/draw/draw-screen";
import { X, ShieldAlert } from "lucide-react";
import droxBrandLogo from "@/pages/drox.png";

/* ── User Agent chat (/agent) ────────────────────────────────────────────
   The Admin Agent's full engine opened for ONE allowlisted user, rendered
   as a standalone personal chat page (NOT inside /admin):

   · Same live transport (server job + 350ms cursor polling — proxy-safe).
   · Same visual language: borderless messages, bare DROX mark turns, the
     "تنفيذات" collapsible, markdown-lite replies, change/preview/entity/
     image cards, candidate picker, streaming doc/blog editor.
   · Separate conversation store (drox.user-agent-chats.v1) listed under
     the sidebar's hidden "AGENT" category.
   · Server gate: /api/agent/* 403s everyone not on the allowlist; this
     page additionally renders a locked state for direct-URL visits. */

const PLACEHOLDERS = [
  "Décris ce que tu veux créer…",
  "Dessine-moi une bannière néon aux couleurs du couchant",
  "Génère une illustration de forêt enchantée avec brume rose",
  "Écris un poème court sur les étoiles",
  "Résume un sujet complexe en 5 points",
  "Traduis ce texte en anglais, garde le ton",
  "Propose 10 noms accrocheurs pour un projet créatif",
  "Dessine un logo minimaliste en forme de papillon",
  "Génère un fond d'écran abstrait or-rose",
  "Aide-moi à structurer une présentation en 3 parties",
  "Crée une image de citation inspirante à partager",
] as const;

/* Quick-start suggestions on the empty landing — one tap fills the
   composer so a first-time visitor always has somewhere to begin. */
const SUGGESTIONS = [
  "Dessine une bannière néon pour ma chaîne",
  "Génère une image de forêt enchantée",
  "Écris un haïku sur la pluie",
  "Résume-moi un sujet en 5 points",
] as const;

export default function UserAgentPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const chatId = new URLSearchParams(search).get("chat");

  const allowed = isUserAgentAllowed(getSessionUser()?.discordId);

  // Re-render whenever the conversation store changes (append / create /
  // delete) — this keeps the transcript AND the sidebar in sync instantly.
  useUserAgentChatsVersion();

  const chat = chatId ? getUserAgentChat(chatId) : null;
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
  // DROX Draw studio (full-screen live sketching) — opened from + → Draw.
  const [drawOpen, setDrawOpen] = useState(false);
  // OAuth return toast: /agent?canva=connected|error after the Canva flow.
  const [canvaToast, setCanvaToast] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(search);
    const v = params.get("canva");
    if (!v) return;
    const reason = params.get("reason");
    setCanvaToast(
      v === "connected"
        ? "Canva connecté — demande n'importe quel design, l'agent le crée et l'exporte"
        : reason === "access_denied"
          ? "Connexion Canva annulée"
          : "Échec de connexion Canva — vérifie les clés de l'application et réessaie",
    );
    params.delete("canva");
    params.delete("reason");
    const qs = params.toString();
    navigate(`/agent${qs ? `?${qs}` : ""}`, { replace: true });
    const t = window.setTimeout(() => setCanvaToast(null), 6000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    // The dashboard header's delete action stops any in-flight job first
    // (agent:abort-active) so a running turn can't resurrect the chat.
    const onAbort = () => abortRef.current?.abort();
    window.addEventListener("agent:abort-active", onAbort as EventListener);
    return () =>
      window.removeEventListener("agent:abort-active", onAbort as EventListener);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, live?.items.length, liveTail]);

  async function send(cmd?: string) {
    let command = (cmd ?? value).trim();
    if (!command || busy || !allowed) return;
    if (attachment) {
      try {
        setUploading(true);
        const res = await fetch("/api/agent/upload", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ name: attachment.name, dataUrl: attachment.dataUrl }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j?.url) throw new Error(j?.error || `Échec de l'envoi de l'image (HTTP ${res.status})`);
        command = `${command}\n\n[J'ai joint une image depuis mon appareil, disponible ici : ${j.url} — si ma demande concerne une image dans un article/document, utilise ce lien dans le champ image ou dans le contenu]`;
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
      if (!id || !getUserAgentChat(id)) {
        id = createUserAgentChat({ role: "user", text: command, at: Date.now() });
        navigate(`/agent?chat=${id}`, { replace: true });
      } else {
        appendUserAgentTurn(id, { role: "user", text: command, at: Date.now() });
      }

      // Short-term memory: send the recent turns so follow-up answers
      // ("yes, generate the banner") keep their context on the server.
      const history = (getUserAgentChat(id)?.turns ?? [])
        .slice(-11, -1)
        .map((t) => ({ role: t.role, text: t.text }));

      // ── LIVE: stream the agent's activity over the job buffer ──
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
        if (id) appendUserAgentTurn(id, turn);
      };

      /* ── Transport: job + cursor polling (proxy-safe live streaming) ──
         The preview gateway buffers SSE/chunked responses end-to-end (a
         stream arrives as ONE final burst after completion), so streaming
         over HTTP never feels live here. Instead the agent runs as a
         server-side JOB and the client pulls new events every 350ms with
         plain JSON GETs — which flow through any proxy — so tokens render
         in rapid bursts, live to the eye (ChatGPT-style chunking). */
      const jobRes = await fetch("/api/agent/jobs", {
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
          `/api/agent/jobs/${encodeURIComponent(jobId)}/events?cursor=${cursor}`,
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
            // live thinking block (like ChatGPT's "Thinking…" pane). Leaked
            // <thinking> tags are stripped as a client-side belt to the
            // server sanitizer (a tag split across deltas can slip through).
            const rawDelta = String(evt.delta ?? "").replace(/<\/?t(?:hink|hinking)>/gi, "");
            if (!rawDelta) continue;
            apply((s) => {
              const items = [...s.items];
              const lastIt = items[items.length - 1];
              const delta = rawDelta;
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
                    title: String(evt.title ?? "document"),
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
            // Persist exactly what the user watched: every streamed text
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
              text: liveText || r.reply || r.error || "Terminé.",
              steps: (Array.isArray(r.steps) ? r.steps : []).map((st: any) => ({
                fn: String(st.fn ?? ""),
                text: String(st.text ?? ""),
                status: st.status === "error" ? ("error" as const) : ("done" as const),
                error: st.error ? String(st.error) : undefined,
              })),
              changes: Array.isArray(r.changes) ? r.changes : [],
              ...(liveReasoning ? { reasoning: liveReasoning } : {}),
              error: r.ok ? undefined : r.error || "Échec de l'exécution",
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
              text: String(evt.error ?? "Échec de l'exécution"),
              steps: snapshot.items
                .flatMap((it) => (it.kind === "step" ? [{ ...it.step }] : []))
                .map((st) => ({
                  ...st,
                  status: st.status === "running" ? ("done" as const) : st.status,
                })),
              changes: snapshot.items.flatMap((it) => (it.kind === "change" ? [it.change] : [])),
              ...(liveReasoning ? { reasoning: liveReasoning } : {}),
              error: String(evt.error ?? "Échec de l'exécution"),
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
          text: liveText || "La diffusion s'est interrompue avant la fin.",
          steps: snapshot.items
            .flatMap((it) => (it.kind === "step" ? [{ ...it.step }] : []))
            .map((st) => ({
              ...st,
              status: st.status === "running" ? ("done" as const) : st.status,
            })),
          changes: snapshot.items.flatMap((it) => (it.kind === "change" ? [it.change] : [])),
          ...(liveReasoning ? { reasoning: liveReasoning } : {}),
          error: liveText ? undefined : "Diffusion interrompue",
          at: Date.now(),
        });
        setLive(null);
        setStatus("idle");
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        if (id) {
          appendUserAgentTurn(id, {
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
        <div className="agent-surface flex items-center gap-2 rounded-xl bg-muted/40 px-2.5 py-2">
          <img
            src={attachment.previewUrl}
            alt={attachment.name}
            className="h-9 w-9 shrink-0 rounded-lg object-cover shadow-sm"
            draggable={false}
          />
          <span className="min-w-0 flex-1 truncate text-[12px] text-foreground/85" dir="ltr">
            {attachment.name}
          </span>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground/8 text-muted-foreground transition-colors hover:bg-foreground/15 hover:text-foreground"
            title="Retirer l'image"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="agent-composer-float">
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
            onDraw={() => setDrawOpen(true)}
            aria-label="User agent prompt"
            textareaClassName={className}
          />
        </div>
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

  // DROX Draw studio — full-screen live sketching over a white paper sheet.
  const drawScreen = <DrawScreen open={drawOpen} onClose={() => setDrawOpen(false)} />;

  // Direct-URL visit by a non-allowlisted user: the server would 403 every
  // call anyway — show a quiet locked state instead of the console.
  if (!allowed) {
    return (
      <div dir="ltr" className="flex h-[calc(100dvh-64px)] flex-col items-center justify-center gap-3">
        <ShieldAlert className="h-8 w-8 text-muted-foreground/60" />
        <p className="text-[14px] font-light text-muted-foreground">
          This agent is private.
        </p>
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      className="flex h-[calc(100dvh-64px)] flex-col"
    >
      {drawScreen}
      {/* OAuth return toast (Canva connected / failed) */}
      {canvaToast ? (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-[100] flex justify-center px-4 md:top-20">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-400/30 bg-background/90 px-4 py-2 text-[13px] font-medium text-foreground shadow-xl backdrop-blur-xl">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span dir="auto">{canvaToast}</span>
            <button
              type="button"
              onClick={() => setCanvaToast(null)}
              aria-label="Fermer"
              className="ml-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
      {isEmpty ? (
        /* ── Landing: DROX mark + welcome line + suggestion chips + the
           framed composer — a first-time visitor lands on a page that
           invites them instead of a bare logo floating in the dark. ── */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 sm:px-6">
          <div className="w-full max-w-3xl">
            <div className="mb-4 flex flex-col items-center gap-3">
              <img
                src={droxBrandLogo}
                alt="DROX"
                className="agent-mark-glow h-11 w-11"
                draggable={false}
              />
              <p className="text-[15px] font-light tracking-tight text-muted-foreground">
                L'agent <span className="font-medium text-foreground">DROX</span> — parle-lui, il répond ; décris, il dessine.
              </p>
            </div>
            {composer(2, 10, "text-[15px] sm:text-base")}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setValue(s);
                    window.setTimeout(
                      () =>
                        document
                          .querySelector<HTMLTextAreaElement>(
                            ".agent-composer-float textarea",
                          )
                          ?.focus(),
                      0,
                    );
                  }}
                  className="rounded-full border border-border/60 bg-muted/30 px-3.5 py-1.5 text-[12.5px] text-muted-foreground transition-colors duration-200 hover:border-primary/40 hover:bg-muted/60 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* ── Conversation: transcript with the composer floating over it.
           Title / rename / delete live in the ORIGINAL dashboard header —
           no floating header is rendered inside the page. ── */
        <div className="relative min-h-0 flex-1">
          <div className="agent-chat-clip absolute inset-0 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-44 pt-5 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} onPick={send} />
              ))}

              {busy && live && <LiveAgentTurn live={live} onPick={send} />}
              {busy && !live && (
                <div className="agent-turn-in flex justify-start gap-3">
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
                    L'agent réfléchit…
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
