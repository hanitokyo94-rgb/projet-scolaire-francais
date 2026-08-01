import { Image as ImageIcon } from "lucide-react";
import { YOUTUBE, TIKTOK, TWITCH, KICK } from "./theme";

// Hex equivalent of CSS --brand (hsl 215 100% 50%) — used in SVG fills where alpha
// appending (e.g. `${ORANGE}40`) is required. Keep in sync with index.css --brand.
const ORANGE = "#006BFF";

export const IconDashboard = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="3"
      width="8"
      height="8"
      rx="2"
      fill={active ? ORANGE : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="13"
      y="3"
      width="8"
      height="5"
      rx="2"
      fill={active ? `${ORANGE}40` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="3"
      y="13"
      width="5"
      height="8"
      rx="2"
      fill={active ? `${ORANGE}40` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="10"
      y="10"
      width="11"
      height="11"
      rx="2"
      fill={active ? `${ORANGE}25` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
  </svg>
);
export const IconSetup = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
      fill={active ? `${ORANGE}30` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconUsage = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="12"
      width="4"
      height="9"
      rx="1.5"
      fill={active ? `${ORANGE}40` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="10"
      y="7"
      width="4"
      height="14"
      rx="1.5"
      fill={active ? ORANGE : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="17"
      y="3"
      width="4"
      height="18"
      rx="1.5"
      fill={active ? `${ORANGE}25` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
  </svg>
);
export const IconBilling = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="2"
      y="5"
      width="20"
      height="14"
      rx="2.5"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M2 10h20"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M6 15h4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.8}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconProtection = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <path
      d="M9 12l2 2 4-4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconRollback = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="12"
      cy="13"
      r="7"
      fill={active ? `${ORANGE}15` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M12 10v3.5l2.5 1.5"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <path
      d="M7.5 4.5C8.9 3.6 10.4 3 12 3"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M5.5 6l2-1.5-1.5-2"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconTickets = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <circle cx="8.5" cy="10" r="1" fill={active ? ORANGE : "currentColor"} />{" "}
    <circle cx="12" cy="10" r="1" fill={active ? ORANGE : "currentColor"} />{" "}
    <circle
      cx="15.5"
      cy="10"
      r="1"
      fill={active ? ORANGE : "currentColor"}
    />{" "}
  </svg>
);
export const IconTempVoice = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="9"
      y="2"
      width="6"
      height="11"
      rx="3"
      fill={active ? `${ORANGE}25` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M5 10a7 7 0 0 0 14 0M12 17v4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconScheduler = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="12"
      cy="13"
      r="8"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M12 9v4l2.5 2M9 2h6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconLevels = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <path
      d="M9 14l1.5 1.5L15 10"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconMembership = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="2"
      y="5"
      width="20"
      height="14"
      rx="3"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M2 10h20"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <circle
      cx="7"
      cy="15.5"
      r="1.5"
      fill={active ? ORANGE : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
    />{" "}
    <path
      d="M11 15h6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M11 17.5h4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
      strokeLinecap="round"
      opacity="0.5"
    />{" "}
  </svg>
);
export const IconHome = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <path
      d="M9 21V13h6v8"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconLogout = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="w-[18px] h-[18px]"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {" "}
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />{" "}
    <polyline points="16 17 21 12 16 7" />{" "}
    <line x1="21" y1="12" x2="9" y2="12" />{" "}
  </svg>
);
export const IconAutoRole = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="9"
      cy="7"
      r="3"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M3 20c0-3.3 2.7-6 6-6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M16 11l1.5 1.5L21 9"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <circle
      cx="18"
      cy="13"
      r="4"
      fill={active ? `${ORANGE}15` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.5}
    />{" "}
  </svg>
);
export const IconBotProfile = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="12"
      cy="8"
      r="4"
      fill={active ? `${ORANGE}25` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="3"
      y="18"
      width="18"
      height="4"
      rx="2"
      fill={active ? `${ORANGE}15` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M6 18c0-3.3 2.7-6 6-6s6 2.7 6 6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M14 5.5c.5.5 1 1.5 1 2.5"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
      strokeLinecap="round"
      opacity="0.6"
    />{" "}
    <path
      d="M17 4c1 1 1.5 2.5 1.5 4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
      strokeLinecap="round"
      opacity="0.35"
    />{" "}
  </svg>
);
export const IconCharacterAI = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="12"
      cy="9"
      r="4"
      fill={active ? `${ORANGE}25` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M9 9h6M10 7.5h4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.3}
      strokeLinecap="round"
      opacity="0.6"
    />{" "}
    <path
      d="M5 19c0-3.3 3.1-6 7-6s7 2.7 7 6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M17 3l1 2M19 2l-1.5 2.5"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
      strokeLinecap="round"
      opacity="0.5"
    />{" "}
    <circle
      cx="19.5"
      cy="5.5"
      r="1"
      fill={active ? ORANGE : "currentColor"}
      opacity="0.5"
    />{" "}
  </svg>
);
export const IconCustomActions = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="5"
      width="18"
      height="14"
      rx="3"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="6"
      y="9"
      width="4"
      height="3"
      rx="1"
      fill={active ? `${ORANGE}40` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
    />{" "}
    <rect
      x="11"
      y="9"
      width="4"
      height="3"
      rx="1"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
    />{" "}
    <path
      d="M9 15h6"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.4}
      strokeLinecap="round"
      opacity="0.6"
    />{" "}
  </svg>
);
export const IconWelcome = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"
      fill={active ? `${ORANGE}18` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <circle
      cx="9"
      cy="7"
      r="4"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
    <path
      d="M20 8l1.5 1.5L23 8"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconYouTube = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
      fill={active ? YOUTUBE : "currentColor"}
    />{" "}
  </svg>
);
export const IconTikTok = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"
      fill={active ? TIKTOK : "currentColor"}
    />{" "}
  </svg>
);
export const IconTwitch = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"
      fill={active ? TWITCH : "currentColor"}
    />{" "}
  </svg>
);
export const IconKick = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z"
      fill={active ? KICK : "currentColor"}
    />{" "}
  </svg>
);
export const IconPermissions = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <circle
      cx="9"
      cy="8"
      r="3.5"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M3 19c0-3.3 2.7-6 6-6 1.2 0 2.3.35 3.2.95"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <path
      d="M14 14l4 4 4-5"
      fill="none"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconLogs = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="2"
      fill={active ? `${ORANGE}20` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <line
      x1="7"
      y1="9"
      x2="17"
      y2="9"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <line
      x1="7"
      y1="13"
      x2="17"
      y2="13"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <line
      x1="7"
      y1="17"
      x2="13"
      y2="17"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconServerLogs = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="3"
      width="18"
      height="18"
      rx="2"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <circle cx="8" cy="8" r="1.5" fill={active ? ORANGE : "currentColor"} />{" "}
    <circle cx="8" cy="12" r="1.5" fill={active ? ORANGE : "currentColor"} />{" "}
    <circle cx="8" cy="16" r="1.5" fill={active ? ORANGE : "currentColor"} />{" "}
    <line
      x1="12"
      y1="8"
      x2="17"
      y2="8"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <line
      x1="12"
      y1="12"
      x2="17"
      y2="12"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
    <line
      x1="12"
      y1="16"
      x2="17"
      y2="16"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconAutoSystems = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="3"
      y="3"
      width="7"
      height="7"
      rx="2"
      fill={active ? ORANGE : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="14"
      y="3"
      width="7"
      height="7"
      rx="2"
      fill={active ? `${ORANGE}30` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <rect
      x="3"
      y="14"
      width="7"
      height="7"
      rx="2"
      fill={active ? `${ORANGE}30` : "none"}
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M14 17.5h7M17.5 14v7"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconCustomizeMsg = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <path
      d="M12 20h9M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />{" "}
  </svg>
);
export const IconApplications = ({ active }: { active?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" className="w-[18px] h-[18px]">
    {" "}
    <rect
      x="4"
      y="4"
      width="16"
      height="16"
      rx="2"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
    />{" "}
    <path
      d="M9 9h6M9 13h6M9 17h4"
      stroke={active ? ORANGE : "currentColor"}
      strokeWidth={1.6}
      strokeLinecap="round"
    />{" "}
  </svg>
);
export const IconImageLibrary = ({ active }: { active?: boolean }) => (
  <ImageIcon
    className="w-[18px] h-[18px]"
    style={{ color: active ? ORANGE : "currentColor" }}
  />
);
