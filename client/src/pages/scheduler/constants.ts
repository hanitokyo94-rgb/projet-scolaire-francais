import { MinusCircle } from "lucide-react";
import { AlertTriangle, CheckCircle2, XCircle } from "@/components/ui/glass-icons";
import type { RunStatus } from "./types";

export const COMMON_ACTIONS = [
  "say", "create_embed", "announce_to_all", "clear_messages",
  "lock_channel", "unlock_channel", "create_poll", "generate_image",
  "member_count", "boosters_count", "start_giveaway",
];

export const WEEKDAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const RUN_STATUS: Record<RunStatus, { icon: any; color: string; ar: string; en: string }> = {
  success: { icon: CheckCircle2, color: "#16a34a", ar: "نجحت", en: "Success" },
  partial: { icon: AlertTriangle, color: "#d97706", ar: "نجاح جزئي", en: "Partial" },
  failed: { icon: XCircle, color: "#dc2626", ar: "فشلت", en: "Failed" },
  error: { icon: XCircle, color: "#dc2626", ar: "خطأ", en: "Error" },
  no_action: { icon: MinusCircle, color: "#6b7280", ar: "بدون إجراء", en: "No action" },
};
