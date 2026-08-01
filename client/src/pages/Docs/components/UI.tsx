import { ORANGE, DARK, DARK_CARD, GRAY_CARD } from "../constants";
export function Badge({
  children,
  color = ORANGE,
}: {
  children: string;
  color?: string;
}) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: `${color}18`, color }}
    >
      {" "}
      {children}{" "}
    </span>
  );
}
export function CodeBlock({ code }: { code: string }) {
  return (
    <div
      className="rounded-2xl overflow-hidden my-5"
      style={{ background: DARK_CARD }}
    >
      {" "}
      <div
        className="flex items-center gap-1.5 px-4 py-2.5"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
      >
        {" "}
        {["#FF5F57", "#FFBD2E", "#28CA42"].map((c) => (
          <div
            key={c}
            className="w-2.5 h-2.5 rounded-full"
            style={{ background: c }}
          />
        ))}{" "}
      </div>{" "}
      <pre
        className="px-5 py-4 text-sm font-mono overflow-x-auto leading-relaxed"
        style={{ color: "#E2E8F0" }}
      >
        {" "}
        <code>{code}</code>{" "}
      </pre>{" "}
    </div>
  );
}
export function InfoBox({
  type = "info",
  children,
}: {
  type?: "info" | "warn" | "tip";
  children: any;
}) {
  const styles = {
    info: {
      bg: `${ORANGE}10`,
      border: `${ORANGE}30`,
      icon: "💡",
      color: ORANGE,
    },
    warn: {
      bg: "#F59E0B10",
      border: "#F59E0B40",
      icon: "⚠️",
      color: "#F59E0B",
    },
    tip: { bg: "#10B98110", border: "#10B98140", icon: "✅", color: "#10B981" },
  }[type];
  return (
    <div
      className="rounded-2xl p-4 my-5 flex gap-3"
      style={{ background: styles.bg, border: `1px solid ${styles.border}` }}
    >
      {" "}
      <span className="text-lg flex-shrink-0">{styles.icon}</span>{" "}
      <div className="text-sm leading-relaxed" style={{ color: DARK }}>
        {children}
      </div>{" "}
    </div>
  );
}
export function SectionTitle({ children }: { children: string }) {
  return (
    <h2
      className="text-xl font-bold mt-10 mb-3"
      style={{ color: DARK, letterSpacing: "-0.5px" }}
    >
      {children}
    </h2>
  );
}
export function Para({ children }: { children: any }) {
  return (
    <p className="text-sm leading-relaxed mb-4" style={{ color: `${DARK}B0` }}>
      {children}
    </p>
  );
}
import * as Icons from "lucide-react";
const EMOJI_MAP: Record<string, string> = {
  "🤖": "Bot",
  "⚡": "Zap",
  "🛡️": "Shield",
  "📊": "BarChart2",
  "🌐": "Globe",
  "💬": "MessageSquare",
  "⭐": "Star",
  "📝": "FileText",
  "🔊": "Volume2",
  "📁": "Folder",
  "🎭": "Drama",
  "🎨": "Palette",
  "🔑": "Key",
  "📌": "Pin",
  "🎙️": "Mic",
  "✏️": "Pencil",
  "📩": "Mail",
  "🆓": "Sparkles",
  "📍": "MapPin",
  "📨": "Send",
  "📣": "Megaphone",
  "🔕": "BellOff",
  "✅": "CheckCircle",
  "⚙️": "Settings",
  "🔒": "Lock",
  "🖼️": "Image",
  "⚠️": "AlertTriangle",
  "▶️": "Play",
  "⏭️": "SkipForward",
  "🏷️": "Tag",
  "✍️": "PenTool",
  "⬆️": "ArrowUp",
  "👋": "Hand",
  "🛡": "Shield",
  "🔧": "Wrench",
  "🔐": "Lock",
};
function EmojiIcon({
  emoji,
  className,
}: {
  emoji: string;
  className?: string;
}) {
  const iconName = EMOJI_MAP[emoji];
  if (!iconName) return <span className={className}>{emoji}</span>;
  const IconComp = (Icons as any)[iconName];
  if (!IconComp) return <span className={className}>{emoji}</span>;
  return <IconComp className={className} style={{ color: ORANGE }} />;
}
export function ActionCard({
  icon,
  title,
  desc,
  badge,
}: {
  icon: string;
  title: string;
  desc: string;
  badge?: string;
}) {
  return (
    <div
      className="rounded-2xl p-4 mb-3 flex gap-3 items-start"
      style={{ background: GRAY_CARD }}
    >
      {" "}
      <EmojiIcon emoji={icon} className="w-5 h-5 flex-shrink-0 mt-0.5" />{" "}
      <div>
        {" "}
        <div className="flex items-center gap-2 mb-1">
          {" "}
          <p className="font-bold text-sm" style={{ color: DARK }}>
            {title}
          </p>{" "}
          {badge && <Badge>{badge}</Badge>}{" "}
        </div>{" "}
        <p className="text-xs leading-relaxed" style={{ color: `${DARK}80` }}>
          {desc}
        </p>{" "}
      </div>{" "}
    </div>
  );
}
export function GridCards({
  items,
}: {
  items: { icon: string; title: string; desc: string }[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-5">
      {" "}
      {items.map((item, i) => (
        <div
          key={i}
          className="rounded-2xl p-4"
          style={{ background: GRAY_CARD }}
        >
          {" "}
          <EmojiIcon emoji={item.icon} className="w-5 h-5 mb-2" />{" "}
          <p className="font-bold text-sm mt-2 mb-1" style={{ color: DARK }}>
            {item.title}
          </p>{" "}
          <p className="text-xs leading-relaxed" style={{ color: `${DARK}80` }}>
            {item.desc}
          </p>{" "}
        </div>
      ))}{" "}
    </div>
  );
}
