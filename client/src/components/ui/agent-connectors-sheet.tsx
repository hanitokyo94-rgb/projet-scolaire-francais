// agent-connectors-sheet.tsx — iOS-style Connectors sheet for the agent chats.
//
// Pressing "+ → Connectors" in the agent composer opens a TRUE iOS bottom
// sheet: it springs up from the BOTTOM EDGE of the screen and docks there
// occupying roughly HALF the screen height (top edge lands at mid-screen),
// with rounded top corners, a grab handle and a dimmed backdrop — exactly
// like a native iOS sheet. It lists the apps that can be linked to the DROX
// agent. Each app renders as an iOS home-screen squircle tile (brand-colored
// gradient + gloss + white glyph); tapping "ربط" connects it with a springy
// check pulse. Discord is permanently connected — the agent IS the bot.
//
// CANVA is a REAL connector: "ربط" starts the Canva Connect OAuth flow
// (/api/canva/connect → callback → tokens in Mongo). Once connected, the
// agent can actually design/autofill/export anything the user asks for.
// The other apps remain cosmetic toggles (localStorage) until their
// integrations ship.
//
// Connection state persists in localStorage (drox.agent-connectors.v1) and is
// purely cosmetic for the non-OAuth apps; there is no real OAuth backend
// behind those toggles yet (footer says so).

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND_COLORS, BRAND_PATHS } from "@/components/brand-icons";
import { authHeaders } from "@/pages/AdminPanel/hooks/core";

const STORAGE_KEY = "drox.agent-connectors.v1";

type ConnectorApp = {
  id: string;
  name: string;
  /** One-line Arabic tagline shown under the name. */
  tagline: string;
  /** SVG path (24×24 simple-icons) drawn white on the brand tile. */
  path: string;
  /** Brand accent color for the tile gradient. */
  color: string;
  /** Permanently connected (Discord — the agent lives there). */
  locked?: boolean;
  /** Real OAuth-backed connector (Canva) — ربط starts the connect flow. */
  oauth?: boolean;
};

/* Paths for apps whose official marks live inline in brand-icons.tsx
   (Spotify / GitHub / Telegram were dropped from the notifications set, so
   they never made it into BRAND_PATHS — mirror them here). */
const EXTRA_PATHS = {
  spotify:
    "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z",
  github:
    "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  telegram:
    "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
} as const;

const CONNECTORS: ConnectorApp[] = [
  {
    id: "discord",
    name: "Discord",
    tagline: "الوكيل يعيش داخل البوت",
    path: BRAND_PATHS.discord,
    color: BRAND_COLORS.discord,
    locked: true,
  },
  {
    id: "canva",
    name: "Canva",
    tagline: "تصاميم حقيقية يصممها الوكيل لك",
    path: BRAND_PATHS.canva,
    color: BRAND_COLORS.canva,
    oauth: true,
  },
  {
    id: "youtube",
    name: "YouTube",
    tagline: "أفكار ونصوص للفيديوهات",
    path: BRAND_PATHS.youtube,
    color: BRAND_COLORS.youtube,
  },
  {
    id: "twitch",
    name: "Twitch",
    tagline: "تنبيهات البث واللقطات",
    path: BRAND_PATHS.twitch,
    color: BRAND_COLORS.twitch,
  },
  {
    id: "kick",
    name: "Kick",
    tagline: "تفاعل البث المباشر",
    path: BRAND_PATHS.kick,
    color: BRAND_COLORS.kick,
  },
  {
    id: "tiktok",
    name: "TikTok",
    tagline: "سكربتات قصيرة وفيروسية",
    path: BRAND_PATHS.tiktok,
    color: BRAND_COLORS.tiktok,
  },
  {
    id: "reddit",
    name: "Reddit",
    tagline: "متابعة المجتمعات",
    path: BRAND_PATHS.reddit,
    color: BRAND_COLORS.reddit,
  },
  {
    id: "bluesky",
    name: "Bluesky",
    tagline: "منشورات وتحديثات",
    path: BRAND_PATHS.bluesky,
    color: BRAND_COLORS.bluesky,
  },
  {
    id: "steam",
    name: "Steam",
    tagline: "أخبار الألعاب والمتجر",
    path: BRAND_PATHS.steam,
    color: BRAND_COLORS.steam,
  },
  {
    id: "podcasts",
    name: "Podcasts",
    tagline: "حلقات وإصدارات جديدة",
    path: BRAND_PATHS.podcasts,
    color: BRAND_COLORS.podcasts,
  },
  {
    id: "spotify",
    name: "Spotify",
    tagline: "قوائم الموسيقى والبودكاست",
    path: EXTRA_PATHS.spotify,
    color: BRAND_COLORS.spotify,
  },
  {
    id: "github",
    name: "GitHub",
    tagline: "مستودعات وتحديثات الكود",
    path: EXTRA_PATHS.github,
    color: BRAND_COLORS.github,
  },
  {
    id: "telegram",
    name: "Telegram",
    tagline: "قنوات وإشعارات فورية",
    path: EXTRA_PATHS.telegram,
    color: BRAND_COLORS.telegram,
  },
];

function readConnected(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x: unknown) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeConnected(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* storage full / private mode — state stays for the session only */
  }
}

/* ── iOS squircle-ish brand tile ─────────────────────────────────────────
   Continuous-corner look at this size: 24% radius + top gloss layer + inner
   bottom shade + a tinted glow shadow in the brand color. */
function ConnectorTile({ app, size = 56 }: { app: ConnectorApp; size?: number }) {
  const c = app.color;
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: size,
        height: size,
        borderRadius: "24%",
        background: `linear-gradient(165deg, color-mix(in srgb, ${c} 72%, white) 0%, ${c} 42%, color-mix(in srgb, ${c} 72%, black) 100%)`,
        boxShadow: `0 10px 24px -10px color-mix(in srgb, ${c} 55%, transparent), inset 0 1px 0 rgba(255,255,255,0.35)`,
      }}
    >
      {/* top gloss — the iOS glass sheen */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: "24%",
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.10) 36%, rgba(255,255,255,0) 58%)",
        }}
      />
      <svg
        viewBox="0 0 24 24"
        className="absolute inset-0 m-auto"
        style={{ width: size * 0.52, height: size * 0.52 }}
        fill="#fff"
        aria-hidden="true"
      >
        <path d={app.path} />
      </svg>
    </div>
  );
}

const spring = { type: "spring" as const, stiffness: 380, damping: 34 };

export function AgentConnectorsSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [connected, setConnected] = useState<string[]>([]);
  const [justLinked, setJustLinked] = useState<string | null>(null);
  // Real OAuth connector state (Canva) — fetched fresh on every open.
  const [canvaStatus, setCanvaStatus] = useState<{ configured: boolean; connected: boolean } | null>(null);
  const [canvaBusy, setCanvaBusy] = useState(false);

  // Fresh read on every open so multiple tabs stay honest.
  useEffect(() => {
    if (!open) return;
    setConnected(readConnected());
    // Live status for the OAuth-backed connector (Canva).
    setCanvaStatus(null);
    fetch("/api/canva/status", { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setCanvaStatus({ configured: !!j.configured, connected: !!j.connected });
      })
      .catch(() => setCanvaStatus({ configured: false, connected: false }));
  }, [open]);

  // Esc closes — same as native sheets.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock body scroll while the sheet is up.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  function toggle(app: ConnectorApp) {
    if (app.locked) return;
    // Real OAuth connector → hand off to the Canva Connect flow.
    if (app.oauth) {
      void connectCanva(app);
      return;
    }
    setConnected((prev) => {
      const next = prev.includes(app.id)
        ? prev.filter((id) => id !== app.id)
        : [...prev, app.id];
      writeConnected(next);
      if (!prev.includes(app.id)) {
        setJustLinked(app.id);
        window.setTimeout(() => setJustLinked((cur) => (cur === app.id ? null : cur)), 900);
      }
      return next;
    });
  }

  async function connectCanva(app: ConnectorApp) {
    if (canvaBusy) return;
    setCanvaBusy(true);
    try {
      const status = canvaStatus ?? (await fetch("/api/canva/status", { headers: authHeaders() }).then((r) => (r.ok ? r.json() : null)).then((j) => ({ configured: !!j?.configured, connected: !!j?.connected })))!;
      setCanvaStatus(status);
      if (status.connected) {
        // Already connected → disconnect (فصل).
        const res = await fetch("/api/canva/disconnect", { method: "POST", headers: authHeaders() });
        if (res.ok) setCanvaStatus({ configured: true, connected: false });
      } else if (status.configured) {
        // Full-page redirect to Canva's authorize screen — the callback
        // returns to /agent?canva=connected and the agent is Canva-powered.
        window.location.href = "/api/canva/connect";
        return;
      } else {
        // Credentials not set yet — pulse the tile so the footer note (and
        // the admin's to-do) is discoverable.
        setJustLinked(null);
      }
    } catch {
      setCanvaStatus({ configured: false, connected: false });
    } finally {
      setCanvaBusy(false);
    }
  }

  if (typeof document === "undefined") return null;

  const canvaConnected = canvaStatus?.connected === true;
  // Canva credentials missing server-side → the sheet explains the to-do.
  const needsSetup = canvaStatus?.configured === false;
  const connectedCount = CONNECTORS.filter(
    (c) => c.locked || (c.oauth ? canvaConnected : connected.includes(c.id)),
  ).length;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div key="connectors-sheet" className="fixed inset-0 z-[120]">
          {/* Backdrop */}
          <motion.button
            type="button"
            aria-label="إغلاق"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[6px]"
          />

          {/* Sheet — springs up from the bottom edge and DOCKS there,
              occupying about half the screen (iOS bottom sheet). */}
          <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Connectors"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={spring}
              className="pointer-events-auto relative flex h-[52vh] min-h-[400px] w-[min(560px,100%)] flex-col overflow-hidden rounded-t-[30px] border border-b-0 border-white/12 bg-background/78 shadow-[0_-16px_70px_-12px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
            >
              {/* top glass highlight */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-28"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 60%, rgba(255,255,255,0) 100%)",
                }}
              />

              {/* grab handle */}
              <div className="relative flex justify-center pt-3">
                <div className="h-1.5 w-10 rounded-full bg-foreground/25" />
              </div>

              {/* header */}
              <div className="relative flex shrink-0 items-start gap-3 px-6 pb-3 pt-4">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[19px] font-semibold tracking-tight text-foreground">
                    Connectors
                  </h2>
                  <p className="mt-0.5 text-[13px] font-light text-muted-foreground">
                    اربط تطبيقاتك مع وكيل DROX — {connectedCount} متصلة
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/50 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="إغلاق"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* app grid — scrolls inside the half-screen sheet */}
              <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-2 pt-1">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CONNECTORS.map((app) => {
                    const isConnected = app.oauth
                      ? canvaConnected
                      : app.locked || connected.includes(app.id);
                    const pulse = justLinked === app.id;
                    const tileNeedsSetup = app.oauth && needsSetup;
                    return (
                      <div
                        key={app.id}
                        className={cn(
                          "group relative flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-colors",
                          isConnected
                            ? "border-emerald-400/30 bg-emerald-400/[0.06]"
                            : "border-border/60 bg-muted/25 hover:border-border hover:bg-muted/45",
                        )}
                      >
                        <div className="relative">
                          <motion.div
                            animate={pulse ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                            transition={{ duration: 0.55, ease: "easeInOut" }}
                          >
                            <ConnectorTile app={app} />
                          </motion.div>
                          {isConnected ? (
                            <motion.span
                              initial={pulse ? { scale: 0 } : false}
                              animate={{ scale: 1 }}
                              transition={spring}
                              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-background"
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </motion.span>
                          ) : null}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-foreground">
                            {app.name}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] font-light text-muted-foreground">
                            {app.id === "discord"
                              ? "الوكيل يعيش داخل البوت"
                              : app.tagline}
                          </p>
                        </div>

                        {app.locked ? (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-500">
                            متصل دائماً
                          </span>
                        ) : app.oauth && !canvaStatus ? (
                          <span className="rounded-full bg-muted/70 px-3 py-1 text-[11.5px] font-medium text-muted-foreground">
                            …جارٍ التحقق
                          </span>
                        ) : tileNeedsSetup ? (
                          <span
                            className="rounded-full bg-amber-500/12 px-3 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400"
                            title="أضف CANVA_CLIENT_ID و CANVA_CLIENT_SECRET إلى .env ثم أعد التشغيل"
                          >
                            يحتاج إعداد الإدارة
                          </span>
                        ) : isConnected ? (
                          <button
                            type="button"
                            onClick={() => toggle(app)}
                            className="rounded-full bg-muted/70 px-3 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                          >
                            متصل — فصل؟
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggle(app)}
                            className="rounded-full bg-foreground px-3.5 py-1 text-[11.5px] font-medium text-background transition-transform hover:opacity-90 active:scale-95"
                          >
                            {app.oauth ? "ربط بحساب Canva" : "ربط"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* footer note */}
              <div className="relative shrink-0 border-t border-border/50 px-6 py-3">
                <p className="text-center text-[11.5px] font-light leading-relaxed text-muted-foreground">
                  {needsSetup
                    ? "ربط Canva يحتاج مفاتيح التطبيق (CANVA_CLIENT_ID / CANVA_CLIENT_SECRET) — أنشئ تطبيقاً على canva.com/dev وأضفها إلى .env ثم أعد التشغيل."
                    : "Canva ربط حقيقي عبر OAuth — بعد الربط اطلب من الوكيل أي تصميم وسينشئه ويصدّره لك. بقية التطبيقات تُحفظ على جهازك لتخصيص اقتراحات الوكيل."}
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
