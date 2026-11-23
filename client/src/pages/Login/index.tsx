import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Settings as SettingsIcon,
} from "lucide-react";
import { useLogin } from "./hooks/useLogin";
import { clearSession, getSession, isAuthenticated } from "@/lib/auth";
import { BrandDiscord } from "@/components/brand-icons";
import droxBrandLogo from "@/pages/drox.png";

/**
 * Landing page (route "/") — also the Discord OAuth entry point.
 * Rebuilt from scratch as ONE self-contained file, after the reference
 * screenshot: dark, minimal, premium SaaS.
 *
 * ── Sections (only these six, on purpose) ──────────────────────────────
 *   1. Header  — fully transparent at rest; scrolling down docks it
 *                into a floating glass pill (rounded corners, blur,
 *                subtle border). Logo on one side, [user area → menu
 *                button] on the other.
 *   2. Hero     — 2-line centered headline with a gradient fade at the
 *                bottom of the letters, white "Add to Discord" pill +
 *                dark "View Dashboard" pill wrapped in a rotating
 *                orange/purple/magenta/blue gradient border.
 *   3. Preview  — framed dashboard screenshot with a soft glow, 3D tilt,
 *                scroll parallax and a bottom that melts into the page.
 *   4. Servers  — "Trusted by these servers": slow marquee on phones,
 *                centered grid on desktop, partner badge next to the
 *                name, member count stacked underneath (small + thin).
 *   5. Features — "Every job. One bot. All on the free plan.": split
 *                stage — numbered accordion on the left, a synced
 *                isometric blueprint scene de-blurring on the right
 *                (adapted from cue122; pure CSS motion).
 *   6. Security — "Locked down, day and night. Five layers of
 *                protection.": dark cards, orange tag chips, animated
 *                isometric scenes (radar sweep, sealed padlock, portal)
 *                in faint line art with brand-colored glows.
 *
 * ── One place to edit ───────────────────────────────────────────────────
 *   The "EDIT ME" block below holds every string, path and list on the
 *   page — tweak values there; no need to dig through the JSX.
 *
 * RTL-ready: the layout uses CSS logical utilities (ms-/me-/ps-/pe-,
 * start-/end-) and the marquee is forced dir="ltr" with dir="auto" names,
 * so everything mirrors cleanly if the app flips to Arabic.
 *
 * The mobile sheet and dropdown are portaled nowhere — they render inline
 * (fixed-position), keeping the whole page copy-paste-ready in one file.
 */

/* ═══════════════════════════ EDIT ME ═════════════════════════════════
   Copy, paths, login override and the servers list — all in one block. */

const BOT_NAME = "Drox";
const HEADLINE_L1 = "Drox: Your server,"; // headline line 1 — white, fades at its bottom
const HEADLINE_L2 = "on autopilot."; // headline line 2 — vivid animated gradient
const TRUST_LINE = "Trusted by 1,000+ servers"; // ← عدّل الرقم
const INVITE_URL = "https://invite.droxbot.online/";
const SUPPORT_URL = "https://discord.gg";

/* Product screenshot — drop your file at client/public/dashboard.png */
const DASHBOARD_IMAGE = "dashboard.png";
/* Partner badge — the logo you uploaded, saved at
   client/public/discord-partner.webp (244×182 → keep object-contain on it) */
const PARTNER_BADGE_SRC = "discord-partner.webp";

/* null = follow the real Discord session · set true/false to force a demo state */
const FORCE_LOGIN_STATE: boolean | null = null;

const SERVERS_HEADING = "Trusted by these servers";

/* ── features list — العنوان بلونين: البداية أبيض والنهاية رمادي ── */
const FEATURES_HEAD = {
  lead: "Every job. One bot.",
  tail: "All on the free plan.",
};
const FEATURES = [
  { num: "01", art: 0, title: "Moderation", answer: "Filters spam, invites, links and bad words the moment they are sent, so chat stays clean around the clock. Every action is logged, so you can always double-check the bot's judgment." },
  { num: "02", art: 1, title: "Leveling", answer: "Members earn XP as they chat and climb through roles you define. Set the rates, the rewards and the announce channel once — the ladder builds itself." },
  { num: "03", art: 2, title: "Welcome images", answer: "Every newcomer gets a generated welcome card with their name and avatar the second they join. Pick the background and wording once, and every future member is greeted in style." },
  { num: "04", art: 3, title: "Forms", answer: "Clean application forms members fill in, with the answers delivered straight to a staff panel to approve or reject. Perfect for staff apps, appeals and anything in between." },
  { num: "05", art: 4, title: "Giveaways", answer: "Prize drops with entry rules, bonus entries and automatic winner drawing. The bot runs the countdown, picks the winner and announces it — no spreadsheet needed." },
];

/* ── security cards — tag = الشارة البرتقالية جنب العنوان (زي "Basic") ── */
const SECURITY_HEAD = {
  lead: "Locked down, day and night.",
  tail: "Five layers of protection.",
};
const SECURITY = [
  { art: 0, title: "Protection", tag: null, desc: "Stops a hijacked or rogue account from tearing down your channels and roles, and leaves the people you trust alone." },
  { art: 1, title: "Anti-Raid", tag: "Basic", desc: "Spots a flood of new accounts the moment it starts, shuts it down and tells your staff." },
  { art: 2, title: "Auto-Moderation", tag: null, desc: "Catches spam, invite links, mass pings and bad words as they are sent, so chat stays clean without a moderator watching." },
  { art: 3, title: "Quarantine", tag: null, desc: "Locks the whole server down in one tap the moment something looks off." },
  { art: 4, title: "Verification", tag: null, desc: "Gates new joins behind a quick check, so bots and raiders never get in." },
];

/* ═══════════════════════════ END OF EDIT ME ═══════════════════════════ */

/* ── Self-contained stylesheet ───────────────────────────────────────────
   Everything the landing needs beyond Tailwind lives in this one <style>
   tag (rendered once by the page), so the whole page stays a single file. */
const LANDING_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

/* angle that drives the rotating gradient border below */
@property --drx-angle { syntax: "<angle>"; initial-value: 0deg; inherits: false; }

/* — "View Dashboard": dark core wrapped in a slowly rotating conic
     gradient (orange → purple → magenta → blue). Browsers without
     @property support keep a static gradient ring — still pretty. */
.drx-grad-border {
  position: relative;
  display: inline-flex;
  border-radius: 9999px;
  padding: 1.5px;
  background: conic-gradient(from var(--drx-angle),
    #ff6900, #a855f7, #d946ef, #3b82f6, #ff6900);
  animation: drx-rotate 5s linear infinite;
}
.drx-grad-core {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  border-radius: 9999px;
  background: #0a0a0f;
  padding: 0 26px;
}
@keyframes drx-rotate { to { --drx-angle: 360deg; } }

/* — "Login": gradient border + a gentle shimmer sweeping across it */
.drx-shimmer { position: relative; overflow: hidden; }
.drx-shimmer::after {
  content: "";
  position: absolute;
  inset: -60%;
  background: linear-gradient(105deg, transparent 42%, rgba(255,255,255,.16) 50%, transparent 58%);
  transform: translateX(-70%);
  animation: drx-shimmer 3.4s ease-in-out infinite;
  pointer-events: none;
}
@keyframes drx-shimmer { 60%, 100% { transform: translateX(70%); } }

/* — hero line 2: vivid gradient (orange → purple → magenta → blue, the
     same palette as the rotating border) that drifts slowly and glows.
     NOTE: background-clip:text must be explicit here — a "background"
     shorthand would reset it and leave a textless gradient block. */
.drx-headline-grad {
  background-image: linear-gradient(90deg, #ff8a3d, #c084fc 45%, #f0abfc 70%, #7dd3fc);
  background-size: 220% 100%;
  background-clip: text;
  -webkit-background-clip: text;
  animation: drx-grad-drift 7s ease-in-out infinite;
  filter: drop-shadow(0 0 26px rgba(192, 132, 252, 0.22));
}
@keyframes drx-grad-drift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }

/* — servers marquee (phones): two copies of the row glide left forever;
     the wrapper's mask fades the row at both edges */
.drx-marquee {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
}
.drx-marquee-track { display: flex; width: max-content; animation: drx-marquee 45s linear infinite; }
@keyframes drx-marquee { to { transform: translateX(-50%); } }

/* — the dashboard screenshot melts into the page background at its bottom */
.drx-fade-bottom {
  -webkit-mask-image: linear-gradient(to bottom, #000 70%, transparent 99%);
  mask-image: linear-gradient(to bottom, #000 70%, transparent 99%);
}

/* — fade-up on scroll, applied to every section */
.drx-reveal { opacity: 0; transform: translateY(26px); transition: opacity .7s ease, transform .7s cubic-bezier(.22,.61,.36,1); }
.drx-reveal.drx-in { opacity: 1; transform: none; }

/* — hamburger ⇄ X morph */
.drx-bar {
  position: absolute; left: 50%; top: 50%;
  width: 18px; height: 2px; border-radius: 2px;
  background: #fff;
  transform: translate(-50%, -50%);
  transition: transform .3s cubic-bezier(.32,.72,0,1), opacity .25s ease;
}
.drx-bar-top { transform: translate(-50%, -50%) translateY(-5px); }
.drx-bar-end { transform: translate(-50%, -50%) translateY(5px); }
.drx-open .drx-bar-top { transform: translate(-50%, -50%) rotate(45deg); }
.drx-open .drx-bar-mid { opacity: 0; transform: translate(-50%, -50%) scaleX(.2); }
.drx-open .drx-bar-end { transform: translate(-50%, -50%) rotate(-45deg); }

/* — mobile sheet slides down behind the bar */
@keyframes drx-sheet-in { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }
.drx-sheet-in { animation: drx-sheet-in .32s cubic-bezier(.32,.72,0,1) both; }

/* ── security card illustrations: life in the line art ──────────────────
   Rotating sweeps, bobbing cubes, pulsing LEDs, flowing cables… every
   class here is applied to an SVG element and disabled wholesale by the
   prefers-reduced-motion block below. */
.drx-iso-spin, .drx-iso-spin-slow, .drx-iso-ring, .drx-iso-twinkle {
  transform-box: fill-box; transform-origin: center;
}
@keyframes drx-iso-rot { to { transform: rotate(360deg); } }
.drx-iso-spin { animation: drx-iso-rot 5s linear infinite; }
.drx-iso-spin-slow { animation: drx-iso-rot 16s linear infinite; }
.drx-iso-sweep { animation: drx-iso-rot 5s linear infinite; } /* origin set inline, in user units */
.drx-iso-float { animation: drx-iso-float 5.5s ease-in-out infinite; }
@keyframes drx-iso-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
.drx-iso-bob { animation: drx-iso-bob 2.1s ease-in-out infinite; }
@keyframes drx-iso-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.5px); } }
.drx-iso-dash { stroke-dasharray: 5 9; animation: drx-iso-dash 1.4s linear infinite; }
@keyframes drx-iso-dash { to { stroke-dashoffset: -28; } }
.drx-iso-led { animation: drx-iso-led 2.4s ease-in-out infinite; }
@keyframes drx-iso-led { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }
.drx-iso-ring { animation: drx-iso-ring 3s cubic-bezier(.2,.6,.35,1) infinite; }
@keyframes drx-iso-ring { 0% { transform: scale(.55); opacity: .9; } 100% { transform: scale(1.7); opacity: 0; } }
.drx-iso-scan { animation: drx-iso-scan 3.6s ease-in-out infinite; }
@keyframes drx-iso-scan { 0%, 100% { transform: translateX(0); opacity: 0; } 12%, 88% { opacity: 1; } 50% { transform: translateX(122px); } }
.drx-iso-twinkle { animation: drx-iso-twinkle 3s ease-in-out infinite; }
@keyframes drx-iso-twinkle { 0%, 100% { opacity: .15; transform: scale(.7); } 50% { opacity: 1; transform: scale(1.2); } }
.drx-iso-fall { animation: drx-iso-fall 1.8s ease-in infinite; }
@keyframes drx-iso-fall { 0% { transform: translateY(0); opacity: 0; } 18% { opacity: .9; } 100% { transform: translateY(38px); opacity: 0; } }
.drx-iso-sheen { animation: drx-iso-sheen 4.8s ease-in-out infinite; }
@keyframes drx-iso-sheen { 0% { transform: translateX(0); opacity: 0; } 10% { opacity: 1; } 45% { transform: translateX(35px); opacity: 1; } 55%, 100% { transform: translateX(35px); opacity: 0; } }
.drx-iso-travel { animation: drx-iso-travel 3.2s linear infinite; }
@keyframes drx-iso-travel { 0% { offset-distance: 0%; opacity: 0; } 8% { opacity: 1; } 92% { opacity: 1; } 100% { offset-distance: 100%; opacity: 0; } }
.drx-iso-breath { animation: drx-iso-breath 4.2s ease-in-out infinite; }
@keyframes drx-iso-breath { 0%, 100% { opacity: .35; } 50% { opacity: .65; } }
.drx-iso-reticle { animation: drx-iso-reticle 2.8s ease-in-out infinite; }
@keyframes drx-iso-reticle { 0%, 100% { opacity: .35; } 50% { opacity: .95; } }

/* ── features split stage (adapted from cue122) ─────────────────────────
   Left: numbered single-open accordion (grid-rows height animation,
   +/× morph). Right: the matching isometric blueprint scene de-blurs
   into place. Pure CSS motion; reduced-motion shortens everything. */
.drx-fa-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px; font-weight: 700;
  letter-spacing: .08em; text-transform: uppercase;
  color: #fff;
}
.drx-fa-item { border-bottom: 1px solid rgba(255, 255, 255, .18); }
.drx-fa-row {
  appearance: none; background: none; border: 0;
  width: 100%;
  display: grid; grid-template-columns: 40px 1fr 22px; column-gap: 20px;
  align-items: center;
  padding: 20px 0;
  cursor: pointer; text-align: left; color: #fff;
  font: inherit;
  opacity: .3;
  transition: opacity .35s cubic-bezier(.22, 1, .36, 1);
}
.drx-fa-item.open .drx-fa-row { opacity: 1; }
.drx-fa-item:not(.open):hover .drx-fa-row { opacity: .55; }
.drx-fa-num {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px; font-weight: 700; letter-spacing: -.02em;
}
.drx-fa-q { font-size: 17px; font-weight: 500; letter-spacing: -.01em; line-height: 1.2; }
.drx-fa-icon { position: relative; width: 14px; height: 14px; justify-self: end; }
.drx-fa-icon .v, .drx-fa-icon .h {
  position: absolute; background: #fff;
  transition: transform .35s cubic-bezier(.22, 1, .36, 1);
}
.drx-fa-icon .v { left: 50%; top: 0; width: 1.5px; height: 100%; transform: translateX(-50%); }
.drx-fa-icon .h { left: 0; top: 50%; width: 100%; height: 1.5px; transform: translateY(-50%); }
.drx-fa-item.open .drx-fa-icon .v { transform: translateX(-50%) rotate(90deg); }
.drx-fa-item.open .drx-fa-icon .h { transform: translateY(-50%) rotate(180deg); }
.drx-fa-body { display: grid; grid-template-columns: 40px 1fr 22px; column-gap: 20px; }
.drx-fa-wrap { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .5s cubic-bezier(.22, 1, .36, 1); }
.drx-fa-item.open .drx-fa-wrap { grid-template-rows: 1fr; }
.drx-fa-content { overflow: hidden; min-height: 0; }
.drx-fa-content p {
  margin: 0; padding: 0 0 24px;
  font-size: 14.5px; line-height: 1.55; letter-spacing: -.005em;
  color: rgba(255, 255, 255, .6);
}

/* right panel — stacked blueprint scenes, cross-fade + de-blur */
.drx-fa-right::after {
  content: ""; position: absolute; inset: 0;
  background: radial-gradient(80% 60% at 55% 40%,
    rgba(255, 255, 255, .10) 0%, rgba(255, 255, 255, .02) 55%, rgba(0, 0, 0, .25) 100%);
  mix-blend-mode: overlay; pointer-events: none;
}
.drx-fa-art {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  padding: 4% 5%;
  opacity: 0;
  filter: blur(18px) saturate(1.1);
  transform: scale(1.06);
  transition:
    opacity   .7s  cubic-bezier(.22, 1, .36, 1),
    transform 1.1s cubic-bezier(.22, 1, .36, 1),
    filter    .7s  cubic-bezier(.22, 1, .36, 1);
}
.drx-fa-art.active { opacity: 1; filter: none; transform: none; }
.drx-fa-art svg { width: 100%; max-width: 620px; height: auto; }

/* blueprint stroke system — themeable via CSS vars */
.drx-fa-art svg { --bp-ink: #e8e8ea; --bp-dim: #6b6b70; --bp-acc: #ff7a18; }
.drx-bp path, .drx-bp rect, .drx-bp circle, .drx-bp ellipse, .drx-bp line {
  vector-effect: non-scaling-stroke;
  fill: none;
  stroke-width: 1.5;
  stroke-linecap: round; stroke-linejoin: round;
}
.drx-bp .bp-fill { fill: #1a1a1c; }
.drx-bp .bp-ink { stroke: var(--bp-ink); }
.drx-bp .bp-dim { stroke: var(--bp-dim); }
.drx-bp .bp-acc { stroke: var(--bp-acc); }
.drx-bp .bp-accf { fill: rgba(255, 122, 24, .08); }
.drx-bp .bp-dot { fill: var(--bp-dim); stroke: none; }
.drx-bp .bp-acc-dot { fill: var(--bp-acc); stroke: none; }
.drx-bp .bp-hi { animation: bp-glow 3.5s ease-in-out infinite; }
@keyframes bp-glow {
  0%, 100% { filter: drop-shadow(0 0 2px rgba(255, 122, 24, .2)); }
  50% { filter: drop-shadow(0 0 9px rgba(255, 122, 24, .55)); }
}

@media (prefers-reduced-motion: reduce) {
  .drx-grad-border, .drx-shimmer::after, .drx-headline-grad, .drx-marquee-track, .drx-sheet-in,
  .drx-iso-spin, .drx-iso-spin-slow, .drx-iso-sweep, .drx-iso-float, .drx-iso-bob, .drx-iso-dash,
  .drx-iso-led, .drx-iso-ring, .drx-iso-scan, .drx-iso-twinkle, .drx-iso-fall, .drx-iso-sheen,
  .drx-iso-travel, .drx-iso-breath, .drx-iso-reticle { animation: none; }
  .drx-fa-row, .drx-fa-icon .v, .drx-fa-icon .h, .drx-fa-wrap, .drx-fa-art { transition-duration: .15s !important; }
  .drx-bp .bp-hi { animation: none; }
  .drx-reveal { opacity: 1; transform: none; transition: none; }
}
`;

/* — faint film-grain texture (inline SVG noise, zero requests) — */
const GRAIN_IMAGE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E\")";

/* Placeholder server icons — tiny generated SVGs (gradient + letter) so the
   row looks finished before you swap in real server icons. */
function makeAvatar(letter: string, hue: number) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue} 85% 58%)"/>` +
    `<stop offset="1" stop-color="hsl(${(hue + 55) % 360} 75% 34%)"/>` +
    `</linearGradient></defs>` +
    `<rect width="48" height="48" fill="url(#g)"/>` +
    `<text x="24" y="32" font-family="Inter, sans-serif" font-size="23" font-weight="700" fill="#fff" text-anchor="middle">${letter}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/* Servers row — الأعداد placeholders، بدّلها بأعداد أعضاء سيرفراتك */
const SERVERS = [
  { name: "Nova Community", icon: makeAvatar("N", 25), members: "84K", partner: true },
  { name: "Arab Legends", icon: makeAvatar("A", 265), members: "21K", partner: true },
  { name: "Pixel Lounge", icon: makeAvatar("P", 200), members: "132K", partner: false },
  { name: "Gulf Gamers", icon: makeAvatar("G", 150), members: "12K", partner: false },
  { name: "Sky Hub", icon: makeAvatar("S", 300), members: "47K", partner: true },
  { name: "Night City RP", icon: makeAvatar("C", 330), members: "96K", partner: false },
];

/* Mobile sheet — accordion groups of links with one-line descriptions */
const NAV_GROUPS = [
  {
    title: "Product",
    links: [
      { title: "Dashboard", desc: "Configure every module", href: "/dashboard" },
      { title: "Pricing", desc: "Free now, fair later", href: "/pricing" },
      { title: "Docs", desc: "Guides & command list", href: "/docs" },
    ],
  },
  {
    title: "Resources",
    links: [
      { title: "Blog", desc: "Updates & changelogs", href: "/blog" },
      { title: "Support", desc: "Join the help server", href: SUPPORT_URL },
      { title: "Add bot", desc: `Invite ${BOT_NAME} now`, href: INVITE_URL },
    ],
  },
];

/* ── fade-up on scroll ─────────────────────────────────────────────────
   IntersectionObserver flips the class once, then disconnects. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, shown };
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  /** stagger delay in ms (also works without motion — instant when reduced) */
  delay?: number;
}) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={`drx-reveal ${shown ? "drx-in" : ""} ${className ?? ""}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/* ── one server item — intentionally plain: icon, then a stacked column
   (name + partner badge / member count underneath, small + thin font).
   No frame, no background, no hover/click effects (per design feedback). ── */
function ServerItem({ server }: { server: (typeof SERVERS)[number] }) {
  const [badgeOk, setBadgeOk] = useState(true);
  return (
    <div className="flex select-none items-center gap-3">
      <img
        src={server.icon}
        alt=""
        loading="lazy"
        className="h-11 w-11 rounded-full border border-white/15 object-cover"
      />
      <div className="flex flex-col items-start leading-tight">
        <span className="flex items-center gap-1.5">
          <span dir="auto" className="whitespace-nowrap text-sm font-medium text-white">
            {server.name}
          </span>
          {server.partner && badgeOk && (
            <img
              src={PARTNER_BADGE_SRC}
              alt="Discord Partner"
              title="Discord Partner"
              className="h-5 w-5 shrink-0 object-contain"
              onError={() => setBadgeOk(false)}
            />
          )}
        </span>
        <span className="mt-0.5 whitespace-nowrap text-[11px] font-light text-zinc-500">
          {server.members} members
        </span>
      </div>
    </div>
  );
}

/* ── security card illustrations — isometric scenes that quietly come
   alive: a live server tower under a floating shield, a radar feeding
   a glowing gate, spam dropping into a filter funnel, a sealed room
   behind a padlock, a verifying portal. Thin strokes + brand-colored
   glows on the shared iso grid; every animation class used here is
   disabled by the prefers-reduced-motion block in LANDING_STYLES. ── */
const ISO_STROKE = "rgba(255,255,255,0.32)";
const ISO_DIM = "rgba(255,255,255,0.13)";
const ISO_RED = "rgba(239,68,68,0.55)";
const ISO_CUBE = "M0 20 L14 12 L28 20 L28 34 L14 42 L0 34 Z M0 20 L14 28 L28 20 M14 28 V42";
const ISO_HEX = "M14 0 L7 -12.1 L-7 -12.1 L-14 0 L-7 12.1 L7 12.1 Z";
const ISO_STAR = "M0 -6 L1.7 -1.7 L6 0 L1.7 1.7 L0 6 L-1.7 1.7 L-6 0 L-1.7 -1.7 Z";

function IsoArt({ variant }: { variant: number }) {
  return (
    <svg viewBox="0 0 340 190" className="block w-full" aria-hidden>
      <rect width="340" height="190" fill="url(#drx-isogrid)" />

      {variant === 0 && (
        /* Protection — a live server tower under a floating shield, its
           data streaming out along dashed cables as a packet rides one */
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="160" cy="88" rx="132" ry="74" fill="url(#drx-gv)" opacity=".2" />
          <path d="M84 150 L170 186 L256 150 L170 114 Z" stroke={ISO_DIM} />
          <path d="M112 142 L170 172 L228 142" stroke="rgba(255,255,255,0.05)" />
          <path d="M140 134 L170 150 L200 134" stroke="rgba(255,255,255,0.05)" />
          {/* the tower: top + left + right faces, vents + status LEDs */}
          <path d="M124 78 L150 64 L176 78 L150 92 Z" fill="url(#drx-panel)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M124 78 L124 122 L150 136 L150 92 Z" fill="url(#drx-panel)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M176 78 L176 122 L150 136 L150 92 Z" fill="url(#drx-panel-v)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M150 92 L150 136" stroke={ISO_DIM} />
          <path d="M156 96 h13 M156 104 h13 M156 112 h13" stroke="rgba(255,255,255,0.2)" />
          <circle cx="132" cy="96" r="1.4" fill="#22C55E" className="drx-iso-led" />
          <circle cx="132" cy="104" r="1.4" fill="#FF6900" className="drx-iso-led" style={{ animationDelay: ".8s" }} />
          <circle cx="132" cy="112" r="1.4" fill="#3B82F6" className="drx-iso-led" style={{ animationDelay: "1.6s" }} />
          {/* floating shield + pulse ring + check */}
          <g className="drx-iso-float">
            <path d="M150 16 c10 4.5 18 4.5 28 0 v18 c0 12 -12 19 -28 26 c-16 -7 -28 -14 -28 -26 V16 c10 4.5 18 4.5 28 0 Z" fill="url(#drx-shield)" opacity=".28" stroke={ISO_STROKE} strokeWidth="1.5" filter="url(#drx-glow)" />
            <path d="M138 36 l8 8 15 -16" stroke="#fff" strokeWidth="2" opacity=".9" />
          </g>
          <circle cx="150" cy="38" r="20" stroke="#A855F7" className="drx-iso-ring" />
          {/* dashed cables + a packet riding the top one */}
          <path d="M180 96 C 216 90 258 92 306 98" stroke={ISO_DIM} className="drx-iso-dash" />
          <path d="M182 110 C 222 116 262 118 304 114" stroke={ISO_DIM} className="drx-iso-dash" style={{ animationDirection: "reverse" }} />
          <circle r="1.8" fill="#FF6900" filter="url(#drx-glow)" className="drx-iso-travel" style={{ offsetPath: "path('M180 96 C 216 90 258 92 306 98')" }} />
        </g>
      )}

      {variant === 1 && (
        /* Anti-Raid — the radar spots the red horde; the glowing gate
           bounces it back with rippling pulses */
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="240" cy="110" rx="120" ry="80" fill="url(#drx-go)" opacity=".14" />
          <path d="M186 150 L252 180 L318 150 L252 120 Z" stroke={ISO_DIM} />
          <path d="M14 143 H150" stroke={ISO_DIM} />
          {/* radar dish: rings, ticks, rotating sweep + blips */}
          <circle cx="288" cy="54" r="15" stroke={ISO_STROKE} strokeWidth="1.5" />
          <circle cx="288" cy="54" r="7.5" stroke={ISO_DIM} />
          <path d="M288 36 v-5 M288 72 v5 M270 54 h-5 M306 54 h5" stroke={ISO_DIM} />
          <g className="drx-iso-sweep" style={{ transformOrigin: "288px 54px" }}>
            <path d="M288 54 L288 39 A15 15 0 0 1 301 61 Z" fill="#FF6900" opacity=".22" />
            <path d="M288 54 L301 61" stroke="#FF6900" strokeWidth="1.5" filter="url(#drx-glow)" />
          </g>
          <circle cx="282" cy="50" r="1.4" fill="#3B82F6" className="drx-iso-twinkle" />
          <circle cx="293" cy="58" r="1.4" fill="#3B82F6" className="drx-iso-twinkle" style={{ animationDelay: "1.2s" }} />
          {/* what the radar sees feeds the gate */}
          <path d="M272 62 C 248 58 226 70 214 84" stroke={ISO_DIM} className="drx-iso-dash" />
          {/* the horde marching in — one already bounced off the wall */}
          {[18, 46, 74, 102].map((x, i) => (
            <g key={x} transform={`translate(${x} 120) scale(.5)`}>
              <g className="drx-iso-bob" style={{ animationDelay: `${i * 0.35}s` }}>
                <path d={ISO_CUBE} fill="rgba(239,68,68,.12)" stroke={ISO_RED} strokeWidth="1.5" />
              </g>
            </g>
          ))}
          <g transform="translate(136 128) scale(.5) rotate(24 14 28)">
            <path d={ISO_CUBE} fill="rgba(239,68,68,.12)" stroke={ISO_RED} strokeWidth="1.5" />
          </g>
          <path d="M148 104 l8 8 M156 104 l-8 8" stroke={ISO_RED} />
          {/* the glowing gate + ripple pulses */}
          <path d="M196 148 L218 137 L218 58 L196 69 Z" fill="#FF6900" fillOpacity=".12" stroke="#FF6900" strokeWidth="1.5" filter="url(#drx-glow)" />
          <path d="M200 142 L214 135 M200 128 L214 121 M200 114 L214 107 M200 100 L214 93 M200 86 L214 79" stroke="#FF6900" opacity=".3" />
          <path d="M196 69 L207 63.5 L218 69 L207 74.5 Z" fill="#FF6900" fillOpacity=".2" stroke="#FF6900" strokeWidth="1.5" />
          <path d="M203 69 l4 4 7 -8" stroke="#fff" strokeWidth="1.8" opacity=".9" />
          <circle cx="207" cy="104" r="16" stroke="#FF6900" className="drx-iso-ring" />
          <circle cx="207" cy="104" r="16" stroke="#FF6900" className="drx-iso-ring" style={{ animationDelay: "1.5s" }} />
        </g>
      )}

      {variant === 2 && (
        /* Auto-Moderation — a scanner sweeps the chat, flags the bad
           word, drops it into the funnel; only clean text gets the green */
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="120" cy="70" rx="110" ry="70" fill="url(#drx-gv)" opacity=".16" />
          <ellipse cx="240" cy="140" rx="110" ry="60" fill="url(#drx-go)" opacity=".12" />
          {/* chat bubble + text bars, one word flagged */}
          <rect x="64" y="38" width="130" height="66" rx="16" fill="#fff" fillOpacity=".03" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M96 103 L88 122 L112 105" stroke={ISO_STROKE} strokeWidth="1.5" />
          <rect x="80" y="52" width="58" height="6" rx="3" fill="#fff" fillOpacity=".18" />
          <rect x="80" y="66" width="94" height="6" rx="3" fill="#fff" fillOpacity=".15" />
          <rect x="132" y="66" width="26" height="6" rx="3" fill="rgba(239,68,68,.6)" />
          <path d="M130 69 h30" stroke="#EF4444" opacity=".7" />
          <rect x="80" y="80" width="44" height="6" rx="3" fill="#fff" fillOpacity=".18" />
          {/* the scanner beam sweeping the bubble */}
          <rect x="68" y="34" width="2.5" height="74" rx="1.25" fill="url(#drx-scan)" className="drx-iso-scan" />
          <circle cx="69" cy="34" r="2" fill="#FF6900" className="drx-iso-led" />
          <circle cx="69" cy="108" r="2" fill="#FF6900" className="drx-iso-led" style={{ animationDelay: "1.2s" }} />
          {/* flagged bits fall into the filter funnel */}
          <rect x="184" y="70" width="4" height="4" rx="1" fill="rgba(239,68,68,.7)" className="drx-iso-fall" />
          <rect x="196" y="78" width="4" height="4" rx="1" fill="rgba(239,68,68,.7)" className="drx-iso-fall" style={{ animationDelay: ".6s" }} />
          <rect x="190" y="62" width="4" height="4" rx="1" fill="rgba(239,68,68,.7)" className="drx-iso-fall" style={{ animationDelay: "1.2s" }} />
          <path d="M170 112 h44 l-16 38 h-12 Z" fill="url(#drx-panel)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M176 118 l10 -6 M204 118 l-10 -6" stroke="rgba(255,255,255,0.15)" />
          {/* clean output: the green check */}
          <g className="drx-iso-twinkle">
            <circle cx="192" cy="160" r="8" stroke="#22C55E" strokeWidth="1.5" fill="rgba(34,197,94,.12)" />
            <path d="M188 160 l3 3 6 -6" stroke="#22C55E" strokeWidth="1.8" />
          </g>
        </g>
      )}
      {variant === 3 && (
        /* Quarantine — the whole room sealed: reticle brackets, a
           rotating containment ring and a big floating padlock */
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="170" cy="120" rx="130" ry="80" fill="url(#drx-gv)" opacity=".22" className="drx-iso-breath" />
          {/* the room: top + left + right faces, door + lit slits */}
          <path d="M118 86 L170 58 L222 86 L170 114 Z" fill="url(#drx-panel)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M118 86 L118 142 L170 168 L170 114 Z" fill="url(#drx-panel)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M222 86 L222 142 L170 168 L170 114 Z" fill="url(#drx-panel-v)" stroke={ISO_STROKE} strokeWidth="1.5" />
          <path d="M170 114 L170 168" stroke={ISO_DIM} />
          <path d="M196 138 L212 130 L212 106 L196 114 Z" stroke="#A855F7" strokeWidth="1.2" fill="rgba(168,85,247,.08)" />
          <path d="M128 98 l26 13 M128 112 l26 13" stroke="#A855F7" strokeWidth="2" opacity=".55" filter="url(#drx-glow)" />
          {/* containment rings, one slowly rotating */}
          <circle cx="170" cy="120" r="62" stroke={ISO_DIM} />
          <circle cx="170" cy="120" r="62" stroke="rgba(168,85,247,.5)" strokeDasharray="3 10" className="drx-iso-spin-slow" />
          {/* corner brackets locking onto the room */}
          <path d="M106 56 H96 V66 M234 56 H244 V66 M106 158 H96 V148 M244 158 H234 V148" stroke="#FF6900" strokeWidth="1.5" className="drx-iso-reticle" />
          {/* the padlock: gradient shackle, body, keyhole, light sweep */}
          <g className="drx-iso-float">
            <path d="M154 122 v-12 a16 16 0 0 1 32 0 v12" stroke="url(#drx-shield)" strokeWidth="4" filter="url(#drx-glow)" />
            <rect x="146" y="122" width="48" height="34" rx="8" fill="#0d0d13" stroke={ISO_STROKE} strokeWidth="1.5" />
            <rect x="146" y="122" width="48" height="34" rx="8" fill="url(#drx-shield)" opacity=".16" />
            <circle cx="170" cy="135" r="3" stroke="#fff" strokeWidth="1.5" opacity=".85" />
            <path d="M170 138 v7" stroke="#fff" strokeWidth="1.5" opacity=".85" />
            <rect x="150" y="124" width="9" height="30" rx="4.5" fill="url(#drx-sheen)" className="drx-iso-sheen" clipPath="url(#drx-clip-lock)" />
          </g>
        </g>
      )}

      {variant === 4 && (
        /* Verification — a member cube walks up with its ticket; the
           portal checks it under a rotating hex seal */
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="210" cy="120" rx="130" ry="80" fill="url(#drx-gb)" opacity=".18" />
          <path d="M160 152 L232 184 L304 152 L232 120 Z" stroke={ISO_DIM} />
          {/* the portal: pillars, beam, shimmer field, glowing threshold */}
          <rect x="196" y="52" width="10" height="92" rx="5" fill="url(#drx-portal)" fillOpacity=".35" stroke="rgba(59,130,246,.55)" strokeWidth="1.5" />
          <rect x="258" y="52" width="10" height="92" rx="5" fill="url(#drx-portal)" fillOpacity=".35" stroke="rgba(59,130,246,.55)" strokeWidth="1.5" />
          <path d="M188 52 L232 36 L276 52 L232 68 Z" fill="url(#drx-portal)" fillOpacity=".3" stroke="rgba(59,130,246,.55)" strokeWidth="1.5" />
          <rect x="206" y="58" width="52" height="80" fill="rgba(139,92,246,.07)" />
          <path d="M206 72 h52 M206 86 h52 M206 100 h52 M206 114 h52 M206 128 h52" stroke="rgba(139,92,246,.14)" />
          <ellipse cx="232" cy="150" rx="40" ry="9" stroke="rgba(34,197,94,.4)" fill="rgba(34,197,94,.07)" />
          {/* rotating hex seal; the check stays upright */}
          <g transform="translate(232 20)">
            <g className="drx-iso-spin-slow">
              <path d={ISO_HEX} stroke="url(#drx-shield)" strokeWidth="1.5" fill="rgba(168,85,247,.06)" />
            </g>
            <path d="M-6 0 l4.5 4.5 L7 -6" stroke="#22C55E" strokeWidth="2" filter="url(#drx-glow)" />
          </g>
          {/* the member cube + ghost trail + its ticket */}
          <path d={ISO_CUBE} transform="translate(28 122) scale(.55)" stroke="rgba(59,130,246,.18)" />
          <path d={ISO_CUBE} transform="translate(48 122) scale(.55)" stroke="rgba(59,130,246,.28)" />
          <g transform="translate(84 122) scale(.55)">
            <g className="drx-iso-bob">
              <path d={ISO_CUBE} fill="rgba(59,130,246,.14)" stroke="rgba(59,130,246,.6)" strokeWidth="1.5" />
            </g>
          </g>
          <g className="drx-iso-float">
            <rect x="106" y="92" width="18" height="12" rx="3" stroke="rgba(255,255,255,.6)" fill="rgba(255,255,255,.05)" />
            <path d="M110 98 l3.5 3.5 L121 94.5" stroke="#22C55E" strokeWidth="1.6" />
          </g>
          <path d="M102 112 C 104 106 106 102 108 100" stroke={ISO_DIM} className="drx-iso-dash" />
          <path d="M128 128 l10 5 -10 5 M146 128 l10 5 -10 5" stroke={ISO_DIM} />
          {/* sparkles */}
          <g transform="translate(150 64)"><path d={ISO_STAR} fill="rgba(168,85,247,.8)" className="drx-iso-twinkle" /></g>
          <g transform="translate(290 84)"><path d={ISO_STAR} fill="rgba(255,255,255,.7)" className="drx-iso-twinkle" style={{ animationDelay: "1s" }} /></g>
          <g transform="translate(180 30)"><path d={ISO_STAR} fill="rgba(59,130,246,.7)" className="drx-iso-twinkle" style={{ animationDelay: "2s" }} /></g>
        </g>
      )}
    </svg>
  );
}

/* ── one security card — title (+ optional orange tag chip), description
   and the isometric illustration underneath ──────────────────────────── */
function SecurityCard({ card }: { card: (typeof SECURITY)[number] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#101014]">
      <div className="p-6 pb-4">
        <div className="flex items-center gap-2.5">
          <h3 className="text-lg font-semibold text-white">{card.title}</h3>
          {card.tag && (
            <span className="rounded-md bg-[#3A2E1A] px-2 py-0.5 text-[11px] font-semibold text-[#E8A33D]">
              {card.tag}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500">{card.desc}</p>
      </div>
      <IsoArt variant={card.art} />
    </div>
  );
}

/* ── features split stage (adapted from cue122) ─────────────────────────
   Left: numbered single-open accordion (grid-rows height animation, a
   +/× icon morph). Right: the open item's isometric blueprint scene
   de-blurs into place. The art follows the blueprint style guide:
   #1a1a1c fills hide lines behind solids, 1.5px strokes (ink #e8e8ea,
   dim #6b6b70) with one orange #ff7a18 accent, true 30° isometric face
   matrices, non-scaling strokes and a faint grid floor that fades out. */
function FeatureStage() {
  const [active, setActive] = useState<number | null>(0);
  const [lastArt, setLastArt] = useState(0);

  const onClick = (i: number) => {
    if (active === i) {
      setActive(null);
      return;
    }
    setActive(i);
    setLastArt(i);
  };

  return (
    <div className="mx-auto mt-10 grid max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-[#0c0c0e] sm:mx-4 lg:grid-cols-2 xl:mx-auto">
      {/* left — the accordion */}
      <div className="border-b border-white/10 px-6 py-8 sm:px-10 lg:border-b-0 lg:border-e lg:px-12 lg:py-12">
        <span className="drx-fa-eyebrow">features</span>
        <div className="mt-5">
          {FEATURES.map((f, i) => (
            <div key={f.num} className={`drx-fa-item${active === i ? " open" : ""}`}>
              <button
                type="button"
                className="drx-fa-row"
                aria-expanded={active === i}
                onClick={() => onClick(i)}
              >
                <span className="drx-fa-num">{f.num}</span>
                <span className="drx-fa-q">{f.title}</span>
                <span className="drx-fa-icon">
                  <span className="v" />
                  <span className="h" />
                </span>
              </button>
              <div className="drx-fa-body">
                <span />
                <div className="drx-fa-wrap">
                  <div className="drx-fa-content">
                    <p>{f.answer}</p>
                  </div>
                </div>
                <span />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* right — the synced blueprint scene */}
      <div className="drx-fa-right relative min-h-[320px] overflow-hidden bg-[#0e0f12] lg:min-h-[520px]">
        {FEATURES.map((f, i) => (
          <div
            key={f.num}
            className={`drx-fa-art${lastArt === i ? " active" : ""}`}
            aria-hidden={lastArt !== i}
          >
            <BlueprintArt variant={f.art} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* isometric face matrices: left = recede down-right, right = recede
   up-right, top = the diamond plane. Local 2D shapes go in, iso faces
   come out. */
const BP_L = (tx: number, ty: number) => `matrix(0.866 0.5 0 1 ${tx} ${ty})`;
const BP_R = (tx: number, ty: number) => `matrix(0.866 -0.5 0 1 ${tx} ${ty})`;
const BP_T = (tx: number, ty: number) => `matrix(0.866 0.5 -0.866 0.5 ${tx} ${ty})`;

/* a small isometric cube: three filled faces around front corner p,
   edge length s — used for the items moving through the scenes */
function BpCube({ p, s = 15, cls = "bp-dim" }: { p: [number, number]; s?: number; cls?: string }) {
  const c = `bp-fill ${cls}`;
  return (
    <>
      <g transform={BP_R(p[0], p[1] - s)}>
        <rect className={c} x="0" y="0" width={s} height={s} />
      </g>
      <g transform={BP_L(p[0], p[1] - s)}>
        <rect className={c} x="0" y="0" width={s} height={s} />
      </g>
      <g transform={BP_T(p[0], p[1] - s)}>
        <rect className={c} x="0" y={-s} width={s} height={s} />
      </g>
    </>
  );
}

function BlueprintArt({ variant }: { variant: number }) {
  return (
    <svg viewBox="0 0 400 300" className="drx-bp" aria-hidden>
      {/* faint 30° grid floor, dissolving at the edges */}
      <g id="grid">
        <rect width="400" height="300" fill="url(#bp-grid)" mask="url(#bp-fade)" />
      </g>

      {variant === 0 && (
        /* Moderation — a scanner gate over a conveyor lane: clean cubes
           pass through, one is rejected off to the side */
        <g id="base">
          <ellipse cx="180" cy="242" rx="115" ry="22" fill="url(#bp-shadow)" />
          {/* conveyor slab: top + two front faces */}
          <g transform={BP_T(120, 150)}><rect className="bp-fill bp-dim" x="0" y="0" width="160" height="56" /></g>
          <g transform={BP_L(71.5, 178)}><rect className="bp-fill bp-dim" x="0" y="0" width="160" height="10" /></g>
          <g transform={BP_R(210, 258)}><rect className="bp-fill bp-dim" x="0" y="0" width="56" height="10" /></g>
          {/* lane chevrons on the slab top */}
          <g transform={BP_T(120, 150)}>
            <path className="bp-dim" d="M52 20 l14 8 -14 8 M84 20 l14 8 -14 8" opacity=".7" />
          </g>
          {/* scanner frame: two pillars + top beam */}
          <g transform={BP_R(133, 108)}><rect className="bp-fill bp-ink" x="0" y="0" width="14" height="64" /></g>
          <g transform={BP_L(133, 108)}><rect className="bp-fill bp-ink" x="0" y="0" width="14" height="64" /></g>
          <g transform={BP_T(133, 108)}><rect className="bp-fill bp-ink" x="0" y="-14" width="14" height="14" /></g>
          <circle className="bp-dot" cx="140" cy="122" r="1.6" />
          <circle className="bp-dot" cx="140" cy="158" r="1.6" />
          <g transform={BP_R(211.8, 153)}><rect className="bp-fill bp-ink" x="0" y="0" width="14" height="64" /></g>
          <g transform={BP_L(211.8, 153)}><rect className="bp-fill bp-ink" x="0" y="0" width="14" height="64" /></g>
          <g transform={BP_T(211.8, 153)}><rect className="bp-fill bp-ink" x="0" y="-14" width="14" height="14" /></g>
          <circle className="bp-dot" cx="218" cy="167" r="1.6" />
          <circle className="bp-dot" cx="218" cy="203" r="1.6" />
          <g transform={BP_T(133, 100)}><rect className="bp-fill bp-ink" x="0" y="-14" width="91" height="14" /></g>
          <g transform={BP_L(133, 100)}><rect className="bp-fill bp-ink" x="0" y="0" width="91" height="8" /></g>
          <g transform={BP_R(211.8, 145)}><rect className="bp-fill bp-ink" x="0" y="0" width="14" height="8" /></g>
        </g>
      )}

      {variant === 0 && (
        <g id="highlight">
          <g className="bp-hi">
            {/* the scan field between the pillars */}
            <g transform={BP_L(147, 108)}>
              <rect className="bp-accf" x="0" y="0" width="78" height="64" fill="rgba(255,122,24,.15)" stroke="rgba(255,122,24,.9)" />
              <path className="bp-acc" d="M0 16 h78 M0 32 h78 M0 48 h78" strokeWidth="1" opacity=".7" />
            </g>
          </g>
        </g>
      )}

      {variant === 0 && (
        <g id="items">
          <BpCube p={[150, 198]} />
          <BpCube p={[236, 232]} cls="bp-ink" />
          {/* the rejected one, off the lane */}
          <BpCube p={[84, 212]} />
          <path className="bp-acc" d="M64 174 l11 11 M75 174 l-11 11" />
        </g>
      )}

      {variant === 1 && (
        /* Leveling — three podium steps climbing to the right with a
           level-up arrow, and an XP bar filling along the front */
        <>
          <ellipse cx="185" cy="280" rx="120" ry="16" fill="url(#bp-shadow)" />
          <g id="base">
            {/* steps, back to front */}
            <g transform={BP_L(206.6, 132)}><rect className="bp-fill bp-ink" x="0" y="0" width="70" height="58" /></g>
            <g transform={BP_R(206.6, 132)}><rect className="bp-fill bp-dim" x="0" y="0" width="40" height="58" /></g>
            <g transform={BP_T(206.6, 132)}><rect className="bp-fill bp-ink" x="0" y="-40" width="70" height="40" /></g>
            <g transform={BP_L(163.3, 175)}><rect className="bp-fill bp-ink" x="0" y="0" width="70" height="40" /></g>
            <g transform={BP_R(163.3, 175)}><rect className="bp-fill bp-dim" x="0" y="0" width="40" height="40" /></g>
            <g transform={BP_T(163.3, 175)}><rect className="bp-fill bp-ink" x="0" y="-40" width="70" height="40" /></g>
            <g transform={BP_L(120, 218)}><rect className="bp-fill bp-ink" x="0" y="0" width="70" height="22" /></g>
            <g transform={BP_R(120, 218)}><rect className="bp-fill bp-dim" x="0" y="0" width="40" height="22" /></g>
            <g transform={BP_T(120, 218)}><rect className="bp-fill bp-ink" x="0" y="-40" width="70" height="40" /></g>
            <circle className="bp-dot" cx="136" cy="228" r="1.6" />
            <circle className="bp-dot" cx="156" cy="235" r="1.6" />
            {/* the XP bar along the front */}
            <g transform={BP_L(90, 240)}><rect className="bp-fill bp-dim" x="0" y="0" width="90" height="8" /></g>
            <g transform={BP_T(90, 240)}><rect className="bp-fill bp-dim" x="0" y="-16" width="90" height="16" /></g>
            <g transform={BP_R(167.9, 240)}><rect className="bp-fill bp-dim" x="0" y="0" width="16" height="8" /></g>
          </g>
          <g id="highlight">
            <g className="bp-hi">
              <g transform={BP_L(90, 240)}>
                <rect className="bp-accf" x="0" y="1" width="38" height="6" stroke="rgba(255,122,24,.8)" />
              </g>
              <path className="bp-acc" d="M241 106 v-22 m0 0 l-8 9 m8 -9 l8 9" />
            </g>
          </g>
        </>
      )}

      {variant === 2 && (
        /* Welcome images — an upright framed card on a plinth, a dimmer
           card behind it, an accent heart on the front */
        <>
          <ellipse cx="185" cy="274" rx="100" ry="18" fill="url(#bp-shadow)" />
          <g id="base">
            {/* plinth */}
            <g transform={BP_L(150, 226)}><rect className="bp-fill bp-ink" x="0" y="0" width="88" height="12" /></g>
            <g transform={BP_R(150, 226)}><rect className="bp-fill bp-ink" x="0" y="0" width="30" height="12" /></g>
            <g transform={BP_T(150, 226)}><rect className="bp-fill bp-ink" x="0" y="-30" width="88" height="30" /></g>
            <circle className="bp-dot" cx="162" cy="232" r="1.6" />
            {/* the dimmer card behind */}
            <g transform={BP_L(196, 122)}>
              <rect className="bp-fill bp-dim" x="0" y="0" width="60" height="104" rx="8" opacity=".5" />
            </g>
            {/* the main card */}
            <g transform={BP_L(150, 120)}>
              <rect className="bp-fill bp-ink" x="0" y="0" width="68" height="112" rx="8" />
              <rect className="bp-dim" x="7" y="7" width="54" height="98" rx="5" opacity=".55" />
              <rect className="bp-dim" x="14" y="16" width="40" height="40" rx="4" opacity=".8" />
              <circle className="bp-ink" cx="34" cy="34" r="9" />
              <rect className="bp-dot" x="14" y="64" width="40" height="4" rx="2" opacity=".5" />
              <rect className="bp-dot" x="14" y="72" width="28" height="4" rx="2" opacity=".5" />
            </g>
          </g>
          <g id="highlight">
            <g className="bp-hi">
              <g transform={BP_L(150, 120)}>
                <path
                  className="bp-acc"
                  d="M34 86 c-2.5 -5 -10 -3.5 -10 2.5 c0 5 6.5 7.5 10 11 c3.5 -3.5 10 -6 10 -11 c0 -6 -7.5 -7.5 -10 -2.5 Z"
                />
              </g>
              <circle className="bp-acc-dot" cx="120" cy="100" r="2.2" />
              <circle className="bp-acc-dot" cx="262" cy="210" r="1.8" />
              <circle className="bp-dot" cx="252" cy="88" r="1.8" />
              <circle className="bp-dot" cx="112" cy="186" r="1.8" />
            </g>
          </g>
        </>
      )}

      {variant === 3 && (
        /* Forms — a clipboard standing on a plinth: dim field rows, one
           highlighted row with an orange check, a pen beside it */
        <>
          <ellipse cx="185" cy="272" rx="95" ry="16" fill="url(#bp-shadow)" />
          <g id="base">
            {/* plinth */}
            <g transform={BP_L(150, 232)}><rect className="bp-fill bp-ink" x="0" y="0" width="84" height="12" /></g>
            <g transform={BP_R(150, 232)}><rect className="bp-fill bp-ink" x="0" y="0" width="28" height="12" /></g>
            <g transform={BP_T(150, 232)}><rect className="bp-fill bp-ink" x="0" y="-28" width="84" height="28" /></g>
            <circle className="bp-dot" cx="160" cy="238" r="1.6" />
            {/* the dimmer board behind */}
            <g transform={BP_L(196, 124)}>
              <rect className="bp-fill bp-dim" x="0" y="0" width="60" height="104" rx="6" opacity=".5" />
            </g>
            {/* the clipboard */}
            <g transform={BP_L(148, 118)}>
              <rect className="bp-fill bp-ink" x="0" y="0" width="70" height="112" rx="7" />
              <rect className="bp-dim" x="6" y="6" width="58" height="100" rx="4" opacity=".55" />
              <rect className="bp-fill bp-ink" x="23" y="-10" width="24" height="14" rx="4" />
              <circle className="bp-dot" cx="35" cy="-3" r="1.8" />
              <rect className="bp-dim" x="14" y="22" width="42" height="5" rx="2.5" opacity=".7" />
              <rect className="bp-dim" x="14" y="36" width="42" height="5" rx="2.5" opacity=".7" />
              <rect className="bp-dim" x="14" y="50" width="30" height="5" rx="2.5" opacity=".7" />
            </g>
            {/* pen lying on the plinth */}
            <g transform={BP_T(150, 232)}>
              <rect className="bp-dim" x="18" y="-16" width="34" height="5" rx="2.5" />
              <rect className="bp-acc-dot" x="50" y="-16" width="6" height="5" rx="2" opacity=".85" />
            </g>
          </g>
          <g id="highlight">
            <g className="bp-hi">
              <g transform={BP_L(148, 118)}>
                <rect className="bp-accf" x="14" y="64" width="42" height="16" rx="4" stroke="rgba(255,122,24,.85)" />
                <path className="bp-acc" d="M22 72 l5 5 9 -10" strokeWidth="2" />
              </g>
            </g>
          </g>
        </>
      )}

      {variant === 4 && (
        /* Giveaways — an iso gift box with an overhanging lid, an
           orange ribbon band and a bow, confetti in the air */
        <>
          <ellipse cx="190" cy="252" rx="105" ry="22" fill="url(#bp-shadow)" />
          <g id="base">
            {/* the box */}
            <g transform={BP_R(150, 191)}><rect className="bp-fill bp-ink" x="0" y="0" width="56" height="44" /></g>
            <g transform={BP_L(150, 191)}><rect className="bp-fill bp-ink" x="0" y="0" width="80" height="44" /></g>
            <g transform={BP_T(150, 191)}><rect className="bp-fill bp-ink" x="0" y="-56" width="80" height="56" /></g>
            {/* ribbon down the front-left face */}
            <g transform={BP_L(150, 191)}>
              <rect className="bp-accf" x="26" y="0" width="16" height="44" stroke="rgba(255,122,24,.7)" />
            </g>
          </g>
          <g id="highlight">
            <g className="bp-hi">
              {/* lid: overhang plate + front bands */}
              <g transform={BP_T(150, 191)}>
                <rect className="bp-fill bp-ink" x="-7" y="-63" width="94" height="70" />
              </g>
              <g transform={BP_L(137.8, 191)}><rect className="bp-fill bp-ink" x="0" y="0" width="92" height="10" /></g>
              <g transform={BP_R(219.2, 238)}><rect className="bp-fill bp-ink" x="0" y="0" width="68" height="10" /></g>
              {/* ribbon across the lid top + bow */}
              <g transform={BP_T(150, 191)}>
                <rect className="bp-accf" x="26" y="-63" width="16" height="70" stroke="rgba(255,122,24,.8)" />
                <path className="bp-acc" d="M20 -49 l7 -7 7 7 -7 7 Z M34 -49 l7 -7 7 7 -7 7 Z" />
                <path className="bp-acc-dot" d="M30.5 -45.5 l3.5 -3.5 3.5 3.5 -3.5 3.5 Z" />
              </g>
              {/* confetti */}
              <circle className="bp-acc-dot" cx="110" cy="120" r="2.2" />
              <circle className="bp-acc-dot" cx="285" cy="170" r="1.8" />
              <circle className="bp-dot" cx="272" cy="106" r="2" />
              <circle className="bp-dot" cx="115" cy="175" r="1.8" />
              <rect className="bp-dot" x="252" y="128" width="6" height="6" transform="rotate(20 255 131)" opacity=".6" />
              <rect className="bp-dot" x="102" y="142" width="6" height="6" transform="rotate(-15 105 145)" opacity=".6" />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}

/* ── one row inside the avatar dropdown ───────────────────────────────── */
function DropItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        danger
          ? "text-red-400 hover:bg-red-500/10"
          : "text-white/80 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon size={15} />
      {label}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════ */

export default function LoginPage() {
  const { navigate, loading, handleLogin } = useLogin();
  const [session] = useState(() => getSession());

  /* the single login switch — see EDIT ME (real session by default) */
  const loggedIn = FORCE_LOGIN_STATE ?? isAuthenticated();
  const user = session?.user;

  /* Discord avatar: full URL or a hash → build the CDN URL */
  const rawAvatar = user?.avatar;
  const avatarUrl =
    !rawAvatar
      ? null
      : /^https?:/i.test(rawAvatar)
        ? rawAvatar
        : `https://cdn.discordapp.com/avatars/${user!.discordId}/${rawAvatar}.png?size=64`;

  /* sheet + dropdown state */
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(
    NAV_GROUPS[0].title,
  );

  /* dashboard screenshot: placeholder until you drop dashboard.png */
  const [imgFailed, setImgFailed] = useState(false);

  /* scrolling down docks the transparent bar into a floating glass pill */
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* internal routes via the SPA router; external links in a new tab */
  const go = (href: string) => {
    if (href.startsWith("http")) {
      window.open(href, "_blank", "noreferrer");
      return;
    }
    navigate(href);
  };

  const logout = () => {
    clearSession();
    window.location.href = "/";
  };

  /* Escape closes whichever layer is open */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      setUserMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* lock page scroll while the mobile sheet is open */
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  /* tap outside closes the avatar dropdown */
  const avatarWrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!avatarWrapRef.current?.contains(e.target as Node))
        setUserMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [userMenuOpen]);

  /* dashboard preview: subtle parallax — the frame levels out (rotateX
     7° → ~1°) and rises 16px as it travels through the viewport. */
  const tiltRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tiltRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = Math.min(
        1,
        Math.max(
          0,
          (window.innerHeight - r.top) / (window.innerHeight + r.height),
        ),
      );
      el.style.transform = `perspective(1200px) rotateX(${(7 - p * 6).toFixed(2)}deg) translateY(${((1 - p) * 16).toFixed(1)}px)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      className="relative min-h-screen bg-[#050507] text-white"
      style={{
        fontFamily:
          "'Inter', 'Geist Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
      }}
    >
      <style>{LANDING_STYLES}</style>

      {/* ── ambient background — orange/purple/magenta mesh + film grain ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 -start-40 h-[34rem] w-[34rem] rounded-full bg-[#FF6900]/[0.13] blur-[130px]" />
        <div className="absolute -top-52 -end-32 h-[38rem] w-[38rem] rounded-full bg-[#6D28D9]/[0.16] blur-[140px]" />
        <div className="absolute -top-10 left-1/2 h-72 w-[46rem] -translate-x-1/2 rounded-full bg-[#D946EF]/[0.07] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.05] mix-blend-soft-light"
          style={{ backgroundImage: GRAIN_IMAGE, backgroundSize: "160px 160px" }}
        />
      </div>

      {/* ═══ 1 · HEADER — transparent at rest · glass pill when scrolled ═══ */}
      <header
        className="fixed inset-x-0 z-50"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div
          className={`mx-auto flex h-16 w-full items-center justify-between border transition-all duration-500 ${
            scrolled
              ? "mt-2.5 mx-3 max-w-2xl rounded-full border-white/10 bg-[#0a0a0d]/70 px-6 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:mx-auto"
              : "max-w-6xl border-transparent ps-4 pe-3"
          }`}
        >
          {/* logo — one side (mark only, no wordmark) */}
          <button
            type="button"
            onClick={() => go("/")}
            aria-label={`${BOT_NAME} home`}
            className="flex h-11 items-center rounded-[10px] px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <img
              src={droxBrandLogo}
              alt={BOT_NAME}
              className="h-9 w-9 rounded-lg object-contain"
            />
          </button>

          {/* the other side — [user area] then [menu button] */}
          <div className="flex items-center gap-2">
            {/* ── user area ── */}
            {loggedIn ? (
              <div className="relative" ref={avatarWrapRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                  aria-label="Account menu"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6900] via-[#A855F7] to-[#3B82F6] p-[2px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050507]"
                >
                  <img
                    src={avatarUrl ?? droxBrandLogo}
                    alt=""
                    className="h-full w-full rounded-full border-2 border-[#0b0b10] object-cover"
                  />
                </button>

                {userMenuOpen && (
                  <div className="absolute end-0 top-[calc(100%+10px)] z-50 w-56 rounded-2xl border border-white/10 bg-[#0b0b10]/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl">
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-white">
                        {user?.username ?? "Guest"}
                      </p>
                      <p className="text-[11px] text-white/40">
                        Discord account
                      </p>
                    </div>
                    <div className="my-1 h-px bg-white/10" />
                    <DropItem
                      icon={LayoutDashboard}
                      label="Dashboard"
                      onClick={() => {
                        setUserMenuOpen(false);
                        go("/dashboard");
                      }}
                    />
                    <DropItem
                      icon={SettingsIcon}
                      label="Settings"
                      onClick={() => {
                        setUserMenuOpen(false);
                        go("/settings");
                      }}
                    />
                    <div className="my-1 h-px bg-white/10" />
                    <DropItem
                      icon={LogOut}
                      label="Logout"
                      danger
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              /* Login — pill with a gradient border + shimmer sweep */
              <button
                type="button"
                onClick={() => handleLogin()}
                disabled={loading}
                className="rounded-full bg-gradient-to-r from-[#FF6900] to-[#A855F7] p-px transition- duration-300 hover:shadow-[0_0_28px_-6px_rgba(255,105,0,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050507] disabled:opacity-50"
              >
                <span className="drx-shimmer flex h-11 items-center gap-2 rounded-full bg-[#0b0b10] px-5 text-[13px] font-semibold text-white">
                  <BrandDiscord className="h-4 w-4 shrink-0" />
                  Login
                </span>
              </button>
            )}

            {/* ── menu button — hamburger ⇄ X ── */}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className={`relative flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/10 bg-white/5 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                menuOpen ? "drx-open" : ""
              }`}
            >
              <span className="drx-bar drx-bar-top" />
              <span className="drx-bar drx-bar-mid" />
              <span className="drx-bar drx-bar-end" />
            </button>
          </div>
        </div>
      </header>

      {/* ═══ mobile sheet — slides down behind the transparent bar ═══ */}
      {menuOpen && (
        <>
          {/* dim overlay — tap to close (sits UNDER the header so the
              burger stays visible and clickable) */}
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div
            className="drx-sheet-in fixed inset-x-0 top-0 z-40 max-h-[86dvh] overflow-y-auto rounded-b-3xl border-b border-white/10 bg-[#0b0b10]/95 backdrop-blur-xl"
            style={{
              paddingTop: "calc(5rem + env(safe-area-inset-top))",
              paddingBottom: "calc(env(safe-area-inset-bottom) + 1.5rem)",
            }}
          >
            <div className="mx-auto w-full max-w-xl px-5">
              {/* featured card — orange-purple mesh */}
              <div className="relative overflow-hidden rounded-2xl border border-white/10 p-5">
                <div
                  aria-hidden
                  className="absolute -start-10 -top-12 h-40 w-40 rounded-full bg-[#FF6900]/50 blur-3xl"
                />
                <div
                  aria-hidden
                  className="absolute -end-8 -bottom-14 h-44 w-44 rounded-full bg-[#6D28D9]/60 blur-3xl"
                />
                <div className="relative">
                  <p className="text-base font-semibold text-white">
                    Add {BOT_NAME} to Discord
                  </p>
                  <p className="mt-0.5 text-[12px] text-white/55">
                    Free forever · 2-minute setup
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      go(INVITE_URL);
                    }}
                    className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#050507] transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    Add to Discord
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* accordion groups */}
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="mt-5">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenGroup((g) => (g === group.title ? null : group.title))
                    }
                    className="flex h-11 w-full items-center justify-between rounded-[10px] px-2 text-[12px] font-semibold uppercase tracking-widest text-white/50 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    {group.title}
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-300 ${
                        openGroup === group.title ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openGroup === group.title && (
                    <div className="grid gap-1 pt-1">
                      {group.links.map((link) => (
                        <button
                          key={link.title}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            go(link.href);
                          }}
                          className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 rounded-[10px] px-2 py-2 text-start transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        >
                          <span className="text-sm font-medium text-white">
                            {link.title}
                          </span>
                          <span className="text-xs text-white/40">
                            {link.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <main className="relative z-10">
        {/* ═══ 2 · HERO ═══ */}
        <section className="pt-32 text-center sm:pt-44">
          <Reveal>
            <h1
              dir="ltr"
              className="mx-auto max-w-3xl px-4 text-[clamp(2.5rem,8vw,4.75rem)] font-extrabold leading-[1.06] tracking-[-0.035em]"
            >
              <span className="bg-gradient-to-b from-white via-white to-white/50 bg-clip-text text-transparent">
                {HEADLINE_L1}
              </span>
              <br />
              {/* line 2 — the vivid animated gradient (see .drx-headline-grad) */}
              <span className="drx-headline-grad text-transparent">
                {HEADLINE_L2}
              </span>
            </h1>
          </Reveal>

          <Reveal delay={140}>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 px-4 sm:flex-row">
              {/* primary — white pill */}
              <button
                type="button"
                onClick={() => go(INVITE_URL)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-[#050507] shadow-[0_0_40px_-12px_rgba(255,255,255,0.45)] transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050507] sm:w-auto"
              >
                Add to Discord
                <ArrowRight size={16} />
              </button>

              {/* secondary — rotating gradient border */}
              <button
                type="button"
                onClick={() => (loggedIn ? go("/dashboard") : handleLogin())}
                disabled={loading}
                className="drx-grad-border h-12 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050507] disabled:opacity-50 sm:w-auto"
              >
                <span className="drx-grad-core text-[15px] font-semibold text-white">
                  View Dashboard
                </span>
              </button>
            </div>
          </Reveal>

          <Reveal delay={260}>
            <p dir="auto" className="mt-6 px-4 text-[13px] font-medium text-zinc-500">
              {TRUST_LINE}
            </p>
          </Reveal>
        </section>

        {/* ═══ 3 · DASHBOARD PREVIEW ═══ */}
        <section className="relative mt-12 sm:mt-16">
          {/* soft purple-orange glow behind the frame */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-10 h-[26rem] w-[min(56rem,92vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(168,85,247,0.25),rgba(255,105,0,0.10)_55%,transparent_80%)] blur-3xl"
          />

          {/* tilt wrapper — parallax eases rotateX 7° → ~1° on scroll */}
          <div
            ref={tiltRef}
            className="relative z-10 mx-auto w-[min(72rem,92vw)] will-change-transform"
            style={{ transform: "perspective(1200px) rotateX(7deg)" }}
          >
            <Reveal className="drx-fade-bottom">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0f] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]">
                {imgFailed ? (
                  /* placeholder until dashboard.png exists (see EDIT ME) —
                     a faux window chrome so it reads as "shot goes here" */
                  <div
                    className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0d0d14] via-[#0a0a0f] to-[#120a1a]"
                    style={{
                      backgroundImage:
                        "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)",
                      backgroundSize: "24px 24px",
                    }}
                  >
                    <div className="absolute inset-x-0 top-0 flex h-9 items-center gap-1.5 border-b border-white/5 px-4">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                    </div>
                    <div className="flex flex-col items-center gap-2 pt-4">
                      <LayoutDashboard size={26} className="text-zinc-600" />
                      <p className="text-xs font-medium text-zinc-600">
                        {DASHBOARD_IMAGE}
                      </p>
                    </div>
                  </div>
                ) : (
                  <img
                    src={DASHBOARD_IMAGE}
                    alt={`${BOT_NAME} dashboard preview`}
                    draggable={false}
                    onError={() => setImgFailed(true)}
                    className="block w-full select-none"
                  />
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {/* ═══ 4 · TRUSTED SERVERS ═══ */}
        <section className="pb-6 pt-20 sm:pt-24">
          <Reveal>
            <p
              dir="auto"
              className="text-center text-[13px] font-medium tracking-wide text-zinc-500"
            >
              {SERVERS_HEADING}
            </p>
          </Reveal>

          {/* desktop — centered grid */}
          <Reveal delay={140} className="hidden md:block">
            <div className="mx-auto mt-10 flex max-w-4xl flex-wrap items-center justify-center gap-x-10 gap-y-5 px-4">
              {SERVERS.map((server) => (
                <ServerItem key={server.name} server={server} />
              ))}
            </div>
          </Reveal>

          {/* phones — slow infinite marquee with faded edges */}
          <Reveal delay={140} className="md:hidden">
            <div className="drx-marquee mt-9 overflow-hidden">
              <div className="drx-marquee-track" dir="ltr">
                {[0, 1].map((copy) => (
                  <div
                    key={copy}
                    aria-hidden={copy === 1}
                    className="flex shrink-0 items-center gap-10 pe-10"
                  >
                    {SERVERS.map((server) => (
                      <ServerItem key={server.name} server={server} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </section>

        {/* ═══ 5 · FEATURES — "Every job. One bot. All on the free plan." ═══ */}
        <section className="pt-16 sm:pt-20">
          <Reveal>
            <h2 className="mx-auto max-w-3xl px-6 text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.15] tracking-tight">
              <span className="text-white">{FEATURES_HEAD.lead}</span>{" "}
              <span className="text-zinc-500">{FEATURES_HEAD.tail}</span>
            </h2>
          </Reveal>

          <Reveal delay={120}>
            <FeatureStage />
          </Reveal>
        </section>

        {/* ═══ 6 · SECURITY — "Locked down, day and night." ═══ */}
        <section className="pb-28 pt-20 sm:pt-28">
          <Reveal>
            <h2 className="mx-auto max-w-3xl px-6 text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.15] tracking-tight">
              <span className="text-white">{SECURITY_HEAD.lead}</span>{" "}
              <span className="text-zinc-500">{SECURITY_HEAD.tail}</span>
            </h2>
          </Reveal>

          <Reveal delay={120}>
            {/* shared defs for the card illustrations: iso grid, ambient
                glows, faces/accents, the soft-glow filter, the lock clip */}
            <svg width="0" height="0" aria-hidden>
              <defs>
                <pattern
                  id="drx-isogrid"
                  width="26"
                  height="26"
                  patternUnits="userSpaceOnUse"
                  patternTransform="matrix(0.866 0.5 -0.866 0.5 0 0)"
                >
                  <path
                    d="M26 0H0v26"
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                  />
                </pattern>
                {/* ambient washes behind each scene */}
                <radialGradient id="drx-gv">
                  <stop offset="0" stopColor="#A855F7" stopOpacity=".5" />
                  <stop offset="1" stopColor="#A855F7" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="drx-go">
                  <stop offset="0" stopColor="#FF6900" stopOpacity=".4" />
                  <stop offset="1" stopColor="#FF6900" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="drx-gb">
                  <stop offset="0" stopColor="#3B82F6" stopOpacity=".4" />
                  <stop offset="1" stopColor="#3B82F6" stopOpacity="0" />
                </radialGradient>
                {/* iso faces + brand accents */}
                <linearGradient id="drx-panel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity=".09" />
                  <stop offset="1" stopColor="#fff" stopOpacity=".02" />
                </linearGradient>
                <linearGradient id="drx-panel-v" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#A855F7" stopOpacity=".14" />
                  <stop offset="1" stopColor="#A855F7" stopOpacity=".04" />
                </linearGradient>
                <linearGradient id="drx-shield" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#FF6900" />
                  <stop offset="1" stopColor="#A855F7" />
                </linearGradient>
                <linearGradient id="drx-portal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3B82F6" stopOpacity=".35" />
                  <stop offset="1" stopColor="#3B82F6" stopOpacity=".06" />
                </linearGradient>
                <linearGradient id="drx-scan" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#FF6900" stopOpacity="0" />
                  <stop offset=".5" stopColor="#FF6900" stopOpacity=".9" />
                  <stop offset="1" stopColor="#FF6900" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="drx-sheen" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity="0" />
                  <stop offset=".5" stopColor="#fff" stopOpacity=".45" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
                {/* soft glow, roomy region so nothing clips */}
                <filter id="drx-glow" x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="2.2" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <clipPath id="drx-clip-lock">
                  <rect x="146" y="122" width="48" height="34" rx="8" />
                </clipPath>
                {/* blueprint art (features stage): 30° grid floor with a
                    radial fade mask + a soft elliptical shadow */}
                <pattern id="bp-grid" width="40" height="23.1" patternUnits="userSpaceOnUse">
                  <path
                    d="M0 23.1 L40 0 M0 0 L40 23.1"
                    fill="none"
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="1"
                  />
                </pattern>
                <radialGradient id="bp-fadegrad" cx=".5" cy=".45" r=".65">
                  <stop offset="0" stopColor="#fff" />
                  <stop offset=".65" stopColor="#fff" stopOpacity=".45" />
                  <stop offset="1" stopColor="#000" />
                </radialGradient>
                <mask id="bp-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="300">
                  <rect width="400" height="300" fill="url(#bp-fadegrad)" />
                </mask>
                <radialGradient id="bp-shadow" cx=".5" cy=".5" r=".5">
                  <stop offset="0" stopColor="#000" stopOpacity=".5" />
                  <stop offset="1" stopColor="#000" stopOpacity="0" />
                </radialGradient>
              </defs>
            </svg>
            <div className="mx-auto mt-10 grid max-w-5xl gap-4 px-6 sm:grid-cols-2 lg:grid-cols-3">
              {SECURITY.map((card) => (
                <SecurityCard key={card.title} card={card} />
              ))}
            </div>
          </Reveal>
        </section>
      </main>
    </div>
  );
}
