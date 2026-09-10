// glass-icons.tsx — lucide-react drop-in replacements backed by the Nucleo
// frosted-glass icon set (sidebar/nucleoIcons.tsx, generated from
// nucleoapp.com/svg-glass-icons).
//
// Each export matches the lucide export name it replaces, so a file can swap
// its import source without touching any JSX:
//
//   import { Search, Settings } from "@/components/ui/glass-icons";
//
// Props: size, className, style, onClick ... (anything SVGProps accepts) are
// forwarded; lucide-only props like strokeWidth/color are accepted and
// ignored — the glass artwork carries its own baked gradient shading.
//
// Deliberately NOT mapped (keep them on lucide-react): Loader2 (spinner),
// chevrons/arrows, X (close), Plus/Minus steppers, Check ticks, drag grips,
// window controls, Sun/Moon theme pair — stroke micro-affordances that must
// stay thin line glyphs.
// Custom glyphs (logout/trash/ticket/shield/crown/mic/globe) are hand-designed
// in client/src/components/sidebar/glassCustom.tsx and merged into the Nucleo
// lookup by nucleoIcons.tsx.
import React from "react";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";

export type GlassIconProps = {
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
} & Omit<React.SVGProps<SVGSVGElement>, "width" | "height">;

// ForwardRefExoticComponent keeps these structurally compatible with lucide's
// `LucideIcon` type (icon tables typed Record<string, LucideIcon>, etc.).
export type GlassIconComponent = React.ForwardRefExoticComponent<
  GlassIconProps & React.RefAttributes<SVGSVGElement>
>;

const toSize = (s: unknown): number => {
  const n = typeof s === "number" ? s : Number(s);
  return Number.isFinite(n) && n > 0 ? n : 18;
};

const make = (name: string): GlassIconComponent =>
  React.forwardRef<SVGSVGElement, GlassIconProps>(function GlassIcon(props, _ref) {
    const { size, className, style, ...rest } = props;
    return (
      <NucleoIcon name={name} size={toSize(size)} className={className} style={style} {...rest} />
    );
  });

export const Activity = make("circle-chart-line");
export const AlertCircle = make("triangle-warning");
export const AlertOctagon = make("triangle-warning");
export const AlertTriangle = make("triangle-warning");
export const ArrowRightLeft = make("swap");
export const AtSign = make("user");
export const Award = make("award");
export const BadgeCheck = make("clipboard-check");
export const Ban = make("lock");
export const BarChart2 = make("square-chart-line");
export const BarChart3 = make("square-chart-line");
export const Bell = make("bell");
export const BellRing = make("bell");
export const BookOpen = make("book-open");
export const BookmarkIcon = make("pin");
export const Bot = make("magic-wand-sparkle");
export const Braces = make("code-editor");
export const Brain = make("magic-wand-sparkle");
export const Bug = make("bug");
export const Calendar = make("calendar");
export const CalendarCheck = make("calendar");
export const Camera = make("camera");
export const CheckCircle = make("clipboard-check");
export const CheckCircle2 = make("clipboard-check");
export const ClipboardList = make("clipboard");
export const Clock = make("dial");
export const Code = make("code-editor");
export const Coins = make("circle-coin");
export const Compass = make("location");
export const Copy = make("copies");
export const Cpu = make("cube");
export const CreditCard = make("credit-cards");
export const Crown = make("crown");
export const Database = make("box-archive");
export const DollarSign = make("money-bill");
export const Download = make("cloud-download");
export const Edit2 = make("pen");
export const ExternalLink = make("link");
export const Eye = make("eye");
export const EyeOff = make("eye");
export const FileCode = make("code-editor");
export const FileDown = make("cloud-download");
export const FileIcon = make("file");
export const FileJson = make("code-editor");
export const FileSpreadsheet = make("file");
export const FileText = make("file");
export const FileUp = make("cloud-upload");
export const Flame = make("flame");
export const FolderTree = make("folders");
export const Footprints = make("roadmap");
export const Gamepad2 = make("ufo");
export const Gauge = make("gauge");
export const Ghost = make("ufo");
export const Gift = make("shopping");
export const Globe = make("globe");
export const Hand = make("thumbs-up");
export const Handshake = make("thumbs-up");
export const Hash = make("grid");
export const Heart = make("heart");
export const HeartPulse = make("heart");
export const Hearts = make("hearts");
export const HelpCircle = make("circle-question");
export const History = make("roadmap");
export const Image = make("image");
export const ImageIcon = make("image");
export const ImagePlus = make("image");
export const Inbox = make("inbox");
export const InfinityIcon = make("sparkle");
export const Info = make("circle-question");
export const Key = make("lock");
export const Languages = make("book-open");
export const Layout = make("rect-layout-grid");
export const LayoutDashboard = make("rect-layout-grid");
export const LayoutPanelLeft = make("rect-layout-grid");
export const LayoutTemplate = make("rect-layout-grid");
export const LifeBuoy = make("circle-question");
export const Link2 = make("link");
export const LinkIcon = make("link");
export const List = make("tasks");
export const ListFilter = make("slider");
export const ListOrdered = make("tasks");
export const Lock = make("lock");
export const LogIn = make("connect");
export const LogOut = make("logout");
export const Mail = make("msgs");
export const MailMinus = make("msgs");
export const MessageCircle = make("msgs");
export const MessageSquare = make("msgs");
export const Mic = make("mic");
export const MousePointerClick = make("button");
export const Music = make("headphones");
export const MusicIcon = make("headphones");
export const Palette = make("color-palette");
export const Paperclip = make("pin");
export const PenLine = make("pen");
export const Pencil = make("pen");
export const Percent = make("gauge");
export const Play = make("video");
export const Plug = make("connect");
export const PowerOff = make("toggle");
export const Radio = make("bolt");
export const Receipt = make("money-bill");
export const RefreshCw = make("swap");
export const RotateCcw = make("circle-arrow-left");
export const Save = make("clipboard-check");
export const ScrollText = make("book-open");
export const Search = make("magnifier");
export const Send = make("paper-plane");
export const Server = make("cube");
export const Settings = make("gear");
export const Settings2 = make("slider");
export const SettingsIcon = make("gear");
export const Shield = make("shield");
export const ShieldAlert = make("triangle-warning");
export const ShieldCheck = make("clipboard-check");
export const ShieldOff = make("lock");
export const ShoppingBag = make("shopping");
export const Signal = make("progress-bar");
export const SlidersHorizontal = make("slider");
export const Smile = make("face-grin");
export const Sparkles = make("sparkle");
export const Star = make("star");
export const Tag = make("pin");
export const Terminal = make("code-editor");
export const Ticket = make("ticket");
export const Timer = make("progress-bar");
export const Trash2 = make("trash");
export const TrendingUp = make("circle-chart-line");
export const Trophy = make("award");
export const Type = make("pen");
export const Unlock = make("lock");
export const Upload = make("cloud-upload");
export const User = make("user");
export const UserCheck = make("users");
export const UserCog = make("users");
export const UserMinus = make("users");
export const UserPlus = make("users");
export const UserX = make("users");
export const Users = make("users");
export const Video = make("video");
export const VideoIcon = make("video");
export const Wallet = make("wallet-content");
export const Volume2 = make("headphones");
export const Vote = make("thumbs-up");
export const Wifi = make("connect");
export const Workflow = make("roadmap");
export const XCircle = make("triangle-warning");
export const Zap = make("bolt");
export const ZoomIn = make("magnifier");
