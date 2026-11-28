/* ── agent-visual.tsx — THE shared admin-agent chat visual language ──────
   Extracted verbatim from AdminAgentTab so EVERY agent chat surface (the
   /admin agent page AND the dashboard's Dorx AI Assistant sheet) renders
   the exact same design: bare DROX mark turns, borderless layout, the
   "executions" collapsible steps, markdown-lite replies, thinking blocks and
   the change/preview/entity/image cards. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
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
import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { Task, TaskTrigger, TaskContent, TaskItem } from "@/components/ai-elements/task";
import type { AgentChange, AgentStep, AgentTurn } from "@/pages/AdminPanel/agent-chats";
import droxBrandLogo from "@/pages/drox.png";

/* ── Inline markdown ────────────────────────────────────────────────────
   **bold**, *italic*, `code`, [links](url) — plain spans for the rest.
   Escaped quotes inside link titles are not supported (models rarely emit
   them) and fall back to plain text, which stays readable. */
export function renderInlineMd(text: string): ReactNode[] {
  const parts = text.split(
    /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\))/g,
  );
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={i} className="italic text-foreground/90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          dir="auto"
          className="rounded-[5px] bg-muted px-1 py-px font-mono text-[0.86em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
    if (link) {
      return (
        <a
          key={i}
          href={link[2]}
          target="_blank"
          rel="noreferrer"
          dir="auto"
          className="break-all text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
        >
          {link[1]}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

/** Strip model artifacts that must never render: leaked <thinking> tags. */
function stripThinking(text: string): string {
  return text.replace(/<\/?thinking>/gi, "").replace(/<\/?think>/gi, "");
}

/**
 * Markdown-lite block renderer for agent replies (live + persisted):
 * "### heading" → bold heading line, "> quote" → quoted line,
 * "* text" / "- text" → bullet line, "1. text" / "1) text" → numbered line,
 * ``` fences → pre block, everything else stays a plain line with inline
 * **bold** / *italic* / `code` / [links](url) support.
 */
export function renderReply(text: string): ReactNode {
  const clean = stripThinking(text);
  const segments = clean.split(/```/);
  return (
    <>
      {segments.map((segment, si) => {
        if (si % 2 === 1) {
          const lines = segment.replace(/^\n+|\n+$/g, "").split("\n");
          const first = lines[0] ?? "";
          const isLang = /^[a-zA-Z0-9+#-]{1,12}$/.test(first.trim());
          const body = (isLang ? lines.slice(1) : lines).join("\n");
          return (
            <pre
              key={`code-${si}`}
              dir="auto"
              className="agent-chat-clip my-1.5 overflow-x-auto rounded-lg border border-border/50 bg-muted/60 px-3 py-2 font-mono text-[12px] leading-5 text-foreground/90"
            >
              {body}
            </pre>
          );
        }
        const lines = segment.split("\n");
        return lines.map((raw, i) => {
          const key = `s${si}-l${i}`;
          const heading = raw.match(/^\s*#{1,6}\s+(.*)$/);
          const quote = raw.match(/^\s*>\s?(.*)$/);
          const bullet = raw.match(/^\s*[*-]\s+(.*)$/);
          const ordered = raw.match(/^\s*(\d{1,3})[.)]\s+(.*)$/);
          if (heading) {
            return (
              <span key={key} className="mt-1 block font-semibold text-foreground">
                {renderInlineMd(heading[1])}
              </span>
            );
          }
          if (quote) {
            return (
              <span key={key} className="my-0.5 flex items-start gap-2">
                <span className="mt-1 h-3.5 w-[2px] shrink-0 rounded-full bg-primary/50" />
                <span className="min-w-0 flex-1 text-foreground/80 italic">
                  {renderInlineMd(quote[1])}
                </span>
              </span>
            );
          }
          if (ordered) {
            return (
              <span key={key} className="flex items-start gap-2">
                <span className="mt-px min-w-[1.2em] shrink-0 text-end font-medium text-primary/80">
                  {ordered[1]}.
                </span>
                <span className="min-w-0 flex-1">{renderInlineMd(ordered[2])}</span>
              </span>
            );
          }
          if (bullet) {
            return (
              <span key={key} className="flex items-start gap-2">
                <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                <span className="min-w-0 flex-1">{renderInlineMd(bullet[1])}</span>
              </span>
            );
          }
          return raw.trim() ? (
            <span key={key} className="block">{renderInlineMd(raw)}</span>
          ) : (
            <span key={key} className="block h-2" />
          );
        });
      })}
    </>
  );
}

/* ── Change-card metadata ─────────────────────────────────────────────── */
export const KIND_META: Partial<Record<AgentChange["kind"], { label: string; icon: LucideIcon }>> = {
  blog: { label: "Article /blog", icon: Newspaper },
  doc: { label: "Document /docs", icon: BookOpen },
  plan: { label: "Plan tarifaire", icon: CreditCard },
  topup: { label: "Pack de recharge", icon: Wallet },
  discount: { label: "Code promo", icon: BadgePercent },
  billing: { label: "Configuration facturation", icon: Settings2 },
  image: { label: "Image générée", icon: ImageIcon },
  guild: { label: "Serveur Discord", icon: Server },
  user: { label: "Utilisateur Discord", icon: CircleUserRound },
  subscription: { label: "Abonnement", icon: KeyRound },
  admin: { label: "Admin du panneau", icon: ShieldCheck },
  stats: { label: "Statistiques plateforme", icon: BarChart3 },
  audit: { label: "Journal des opérations", icon: ScrollText },
  ticket: { label: "Tickets d'assistance", icon: Ticket },
  health: { label: "Santé du système", icon: Activity },
  model: { label: "Modèle IA", icon: Cpu },
  provider: { label: "Fournisseur IA", icon: Cpu },
  lavalink: { label: "Lavalink", icon: Music },
  botConfig: { label: "Réglages du bot", icon: SlidersHorizontal },
  opCost: { label: "Coût d'exploitation", icon: Gauge },
  creditCode: { label: "Code de crédit", icon: Coins },
  balance: { label: "Solde serveur", icon: Wallet },
  channel: { label: "Salon Discord", icon: Hash },
  role: { label: "Rôle Discord", icon: ShieldCheck },
  moderation: { label: "Action de modération", icon: Gavel },
};

export const ACTION_META: Record<AgentChange["action"], { label: string; cls: string }> = {
  add: { label: "Ajout", cls: "bg-emerald-500/10 text-emerald-500" },
  update: { label: "Modification", cls: "bg-sky-500/10 text-sky-400" },
  delete: { label: "Suppression", cls: "bg-red-500/10 text-red-500" },
  info: { label: "Résultat", cls: "bg-sky-500/10 text-sky-400" },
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
        title={`Ouvrir l'aperçu — ${change.viewUrl}`}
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
        <span className="shrink-0 text-[10.5px] text-muted-foreground/70">Aperçu</span>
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
            <span className="flex-1">Contenu rédigé ({content.length} caractères)</span>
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
        <span className="shrink-0 text-[10.5px] text-muted-foreground/70">Changements</span>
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
            title="Copier le code"
          >
            <span className="font-mono text-[14px] font-semibold tracking-wider text-foreground">
              {change.code}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10.5px] text-muted-foreground">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copié" : "Copier"}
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
      ? `${change.memberCount.toLocaleString("en-US")} membres`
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
            title="Détails"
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
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/15 text-[9px] font-bold text-primary">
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
                      ? `Serveur ${c.id} (${c.name}) sélectionné — continue l'exécution dessus`
                      : `Utilisateur ${c.id} (${c.name}) sélectionné — continue l'exécution dessus`,
                  )
                }
                className="shrink-0 rounded-full bg-foreground/8 px-2.5 py-1 text-[10.5px] font-medium text-foreground transition-colors hover:bg-foreground/15"
              >
                Choisir
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Lightbox DANS le chat : la générée s'ouvre sur place, en grand ──────
   Clic sur l'image → voile sombre flouté, l'image grandit avec un ressort,
   cadre lumineux rose DROX, légende (prompt + résolution), boutons
   Télécharger / Fermer. Échap ou clic sur le voile = retour au chat. */
function AgentImageLightbox({
  imageUrl,
  prompt,
  size,
  onClose,
}: {
  imageUrl: string;
  prompt?: string;
  size: string;
  onClose: () => void;
}) {
  /* Échap ferme, et on gèle le scroll du chat derrière le voile. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const download = async () => {
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "drox-image.png";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(imageUrl, "_blank", "noopener");
    }
  };

  return (
    <motion.div
      dir="ltr"
      /* PAS de classe items-center : le système « iOS sheet » global index.css
         (div.fixed.inset-0.items-center) prendrait le contrôle du voile et
         transformerait le contenu en sheet solide — on centre en inline. */
      className="fixed inset-0 z-[90] flex justify-center p-4 sm:p-8"
      style={{
        alignItems: "center",
        background: "rgba(10,5,12,0.86)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onClose}
    >
      <motion.div
        className="flex max-h-full flex-col items-center gap-4"
        initial={{ scale: 0.8, opacity: 0, y: 28 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.88, opacity: 0, y: 14 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* cadre lumineux rose autour de l'image */}
        <div
          className="rounded-2xl p-[2px]"
          style={{
            background:
              "linear-gradient(135deg, rgba(244,168,200,0.95), rgba(224,90,154,0.6), rgba(244,168,200,0.95))",
            boxShadow: "0 0 70px rgba(224,90,154,0.4), 0 24px 60px rgba(0,0,0,0.5)",
          }}
        >
          <img
            src={imageUrl}
            alt={prompt || "Image générée par DROX"}
            className="max-h-[68vh] max-w-[86vw] rounded-2xl bg-black/40 object-contain sm:max-w-[70vw]"
          />
        </div>

        {/* légende + actions */}
        <div className="flex w-full max-w-[86vw] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-left">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#f4a8c8]">
              DROX · {size}
            </p>
            {prompt && (
              <p dir="auto" className="mt-1 max-w-md truncate text-[13px] text-white/70">
                {prompt}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={download}
              className="flex items-center gap-2 rounded-full bg-[#f4a8c8] px-4 py-2 text-[13px] font-semibold text-[#1b0d15] transition-transform hover:scale-[1.03] active:scale-95"
            >
              <Download size={15} /> Télécharger
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 py-2 text-[13px] font-medium text-white/85 transition-colors hover:bg-white/15"
            >
              <X size={15} /> Fermer
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ── Generated image card: renders the actual image ───────────────────── */
export function AgentImageCard({ change }: { change: AgentChange }) {
  const size = change.size?.replace("x", " × ") ?? "1024 × 1024";
  const [zoom, setZoom] = useState(false);
  if (!change.imageUrl) return null;
  return (
    <>
      {/* Clic → la lightbox s'ouvre À L'INTÉRIEUR du chat (plus de _blank) */}
      <button
        type="button"
        onClick={() => setZoom(true)}
        className="block w-full cursor-zoom-in text-left"
        title="Agrandir l'image dans le chat"
      >
        <ImageGeneration
          status="complete"
          prompt={change.prompt}
          resolution={size}
          statusText="Image prête"
          className="max-w-64"
          mediaClassName="rounded-xl"
        >
          <img
            src={change.imageUrl}
            alt={change.prompt || "Generated image"}
            loading="lazy"
          />
        </ImageGeneration>
      </button>
      {/* Portal vers document.body : un ancêtre animé (framer-motion,
          .agent-turn-in) transforme l'ancêtre et « piègerait » le
          position:fixed du voile dans la rangée du message. */}
      {createPortal(
        <AnimatePresence>
          {zoom && (
            <AgentImageLightbox
              imageUrl={change.imageUrl}
              prompt={change.prompt}
              size={size}
              onClose={() => setZoom(false)}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

/* ── Live image-generation block: replaces the raw tool chip ────────────
   While the generate_image tool runs, the only thing on screen is the
   dither-animation component (no tool row — just the component). The
   completed image takes over via the change card right after. */
function AgentImageGenerationLive({
  step,
}: {
  step: { fn: string; status: string; prompt?: string; error?: string };
}) {
  if (step.status === "running") {
    return (
      <ImageGeneration
        status="generating"
        prompt={step.prompt}
        statusText="Génération de l'image"
        className="max-w-64"
        mediaClassName="rounded-xl"
      />
    );
  }
  if (step.status === "error") {
    return (
      <p dir="auto" className="text-[12px] text-destructive">
        Échec de génération d'image{step.error ? ` : ${step.error}` : ""}
      </p>
    );
  }
  /* done → the image change card arrives right after and takes over */
  return null;
}

/* ── ONE collapsible: "exécutions" — the steps that actually happened ───── */
export function AgentSteps({ steps }: { steps: AgentStep[] }) {
  /* generate_image is shown as the ImageGeneration component itself, not a
     tool row (user request: no tool chip, just the component). */
  const list = steps.filter((s) => s.fn !== "generate_image");
  if (list.length === 0) return null;
  const ok = list.filter((s) => s.status === "done").length;
  const failed = list.filter((s) => s.status === "error").length;
  const label = list.length === 1 ? "1 exécution" : list.length === 2 ? "2 exécutions" : `${list.length} exécutions`;

  return (
    <Task className="agent-surface border-0 bg-muted/40 backdrop-blur-none">
      <TaskTrigger title="">
        {label}
        {failed > 0 ? ` · ${failed} échec(s)` : ok > 0 ? ` · ${ok} réussi(s)` : ""}
      </TaskTrigger>
      <TaskContent className="space-y-0.5">
        {list.map((s, j) => (
          <TaskItem key={j} status={s.status === "done" ? "completed" : s.status === "error" ? "error" : "pending"}>
            <span dir="auto">{s.status === "error" ? s.error || "Échec de l'exécution" : s.text || s.fn}</span>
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
      className={`agent-mark-glow mt-0.5 h-7 w-7 shrink-0 ${className ?? ""}`}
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
 * streams in word-by-word with a blinking caret under a shimmering "Réfléchit…"
 * header; as soon as the real answer starts it collapses to a one-line
 * "A réfléchi pendant N s" chip the admin can click to re-read the thought.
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
    <div className="agent-surface overflow-hidden rounded-xl bg-muted/30">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start"
        aria-expanded={expanded}
      >
        <Brain className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {state.open ? (
          <TextShimmer as="span" className="text-[11.5px] font-light tracking-tight" duration={2}>
            Réfléchit…
          </TextShimmer>
        ) : (
          <span className="text-[11.5px] text-muted-foreground">A réfléchi pendant {secs} s</span>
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
            <span className="text-[12px] text-muted-foreground/60">Planifie les étapes…</span>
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
    <div className="agent-surface overflow-hidden rounded-xl bg-muted/30">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start"
        aria-expanded={expanded}
      >
        <Brain className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="text-[11.5px] text-muted-foreground">Chaîne de réflexion</span>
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

  const kindLabel = editor.kind === "blog" ? "Article /blog" : "Document /docs";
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
            <Check className="h-3 w-3" /> Enregistré{editor.finalLength != null ? ` · ${editor.finalLength} caractères` : ""}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-primary">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
            </span>
            écrit actuellement
          </span>
        )}
      </div>

      {/* previous version (updates) — collapses once new text arrives */}
      {editor.before && (
        <div
          className={`overflow-hidden border-b border-border/30 transition-all duration-500 ${typed ? "max-h-16 opacity-50" : "max-h-40"}`}
        >
          <div dir="auto" className="max-h-40 overflow-hidden px-3 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <span className="mb-1 block text-[9.5px] font-medium text-red-400">Version précédente</span>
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
                className="ms-0.5 inline-block h-4 w-[2px] translate-y-[3px] animate-pulse rounded-full bg-primary"
              />
            )}
          </div>
        ) : (
          <span className="text-[12px] text-muted-foreground/60">Ouvre le fichier et commence à écrire…</span>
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
    <div className="agent-turn-in flex w-full justify-start gap-3">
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
            /* generate_image steps render as the ImageGeneration component
               itself — no tool chip (user request: only the component). */
            const igSteps = g.filter(
              (it): it is Extract<LiveItem, { kind: "step" }> =>
                it.kind === "step" && it.step.fn === "generate_image",
            );
            const otherSteps = g.filter(
              (it) => !(it.kind === "step" && it.step.fn === "generate_image"),
            );
            return (
              <div key={gi} className="space-y-2">
                {igSteps.map((it, j) => (
                  <AgentImageGenerationLive key={`ig-${j}`} step={it.step} />
                ))}
                {otherSteps.length > 0 ? (
                  <div className="agent-surface space-y-0.5 rounded-xl bg-muted/40 px-3 py-2">
                    {otherSteps.map((it, j) =>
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
                            {it.step.status === "error" ? it.step.error || "Échec de l'exécution" : it.step.text || it.step.fn}
                          </span>
                        </TaskItem>
                      ) : null,
                    )}
                  </div>
                ) : null}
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

        {/* generate_image est déjà rendu DANS son groupe (AgentImageGeneration
            Live) — aucun bloc « épinglé » ici : c'était la cause du doublon
            « Génération de l'image » affiché deux fois. */}

        {live.thinking &&
          !(
            (last?.kind === "text" && last.open) || (last?.kind === "reasoning" && last.open)
          ) && (
          <TextShimmer
            as="span"
            className="text-[14px] font-light tracking-tight"
            duration={2}
          >
            L'agent réfléchit…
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
      <div className="agent-turn-in flex justify-end">
        <div
          dir="auto"
          className="agent-user-bubble max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-ee-md px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  const changes = turn.changes ?? [];
  return (
    <div className="agent-turn-in flex w-full justify-start gap-3">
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
