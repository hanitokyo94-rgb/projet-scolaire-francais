import { PlusCircle } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Compass, FileText, MessageSquare, RefreshCw, Settings, Shield, Sparkles, User, Users } from "@/components/ui/glass-icons";
import type { ReactNode } from "react";

export type Lang = "en" | "ar";

export interface AuditLogEntry {
  _id: string;
  guildId: string;
  actorType: string;
  actorId: string;
  actorUsername: string;
  actorAvatar: string | null;
  action: string;
  timestamp: string;
  detail?: any;
  before?: any;
  ip?: string;
  userAgent?: string;
  success?: boolean;
}

export function getActionIcon(action: string): ReactNode {
  const act = action.toLowerCase();
  if (act.includes("protection"))
    return <Shield className="w-[18px] h-[18px] text-emerald-500 shrink-0" />;
  if (act.includes("welcome"))
    return <Users className="w-[18px] h-[18px] text-gray-500 shrink-0" />;
  if (act.includes("character"))
    return <Sparkles className="w-[18px] h-[18px] text-purple-500 shrink-0" />;
  if (act.includes("botprofile"))
    return <User className="w-[18px] h-[18px] text-pink-500 shrink-0" />;
  if (act.includes("level"))
    return <Compass className="w-[18px] h-[18px] text-amber-500 shrink-0" />;
  if (act.includes("ticket"))
    return <MessageSquare className="w-[18px] h-[18px] text-teal-500 shrink-0" />;
  if (act.includes("autorole"))
    return <User className="w-[18px] h-[18px] text-orange-500 shrink-0" />;
  if (
    act.includes("backup") ||
    act.includes("rollback") ||
    act.includes("restore")
  )
    return <RefreshCw className="w-[18px] h-[18px] text-orange-500 shrink-0" />;
  if (act.includes("create") || act.includes("added"))
    return <PlusCircle className="w-[18px] h-[18px] text-green-500 shrink-0" />;
  if (act.includes("delete") || act.includes("remove"))
    return <Trash2 className="w-[18px] h-[18px] text-red-500 shrink-0" />;
  return <Settings className="w-[18px] h-[18px] text-orange-500 shrink-0" />;
}

export function getAvatarUrl(entry: AuditLogEntry): string {
  if (entry.actorAvatar && entry.actorId) {
    return `https://cdn.discordapp.com/avatars/${entry.actorId}/${entry.actorAvatar}.png`;
  }
  return `https://cdn.discordapp.com/embed/avatars/${
    parseInt(entry.actorId || "0", 10) % 5
  }.png`;
}

export function formatDate(dateString: string, isAr: boolean): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleString(isAr ? "ar-EG" : "en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return dateString;
  }
}

export function formatDateLong(dateString: string, isAr: boolean): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleString(isAr ? "ar-EG" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return dateString;
  }
}

export function prettyKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function summarizeValue(v: any): string {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `Array(${v.length})`;
  if (v instanceof Date) return v.toISOString();
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}
