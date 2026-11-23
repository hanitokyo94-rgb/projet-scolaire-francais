import { LineChart, Line, ResponsiveContainer } from "recharts";

export const PERIOD_OPTS = [
  { key: "1d", label: "1d" },
  { key: "7d", label: "7d" },
  { key: "1m", label: "1m" },
  { key: "all", label: "كل" },
];

export const GROUP_OPTS = ["يوم", "أسبوع", "شهر"];

export const ACTIVITY_FILTERS = [
  { key: "all", label: "الكل", color: "#F97316" },
  { key: "AI_CHAT", label: "دردشة", color: "#F97316" },
  { key: "ACTION_EXECUTION", label: "إجراءات", color: "#F97316" },
  { key: "IMAGE_GEN", label: "توليد صور", color: "#FBBF24" },
  { key: "MEMBER_JOIN", label: "دخول", color: "#22c55e" },
  { key: "MEMBER_LEAVE", label: "خروج", color: "#ef4444" },
];

export function classifyActivity(item: any) {
  if (item.action === "AI_CHAT") return "AI_CHAT";
  if (item.action === "MEMBER_JOIN") return "MEMBER_JOIN";
  if (item.action === "MEMBER_LEAVE") return "MEMBER_LEAVE";
  if (item.action === "ACTION_EXECUTION") {
    if ((item.detail || "").toLowerCase().includes("generate_image") || (item.detail || "").toLowerCase().includes("droxy_generate"))
      return "IMAGE_GEN";
    return "ACTION_EXECUTION";
  }
  return item.action || "OTHER";
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("ar-SA", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function getActivityColor(type: string) {
  const map: Record<string, string> = {
    AI_CHAT: "#F97316", ACTION_EXECUTION: "#F97316", IMAGE_GEN: "#FBBF24",
    MEMBER_JOIN: "#22c55e", MEMBER_LEAVE: "#ef4444",
  };
  return map[type] || "#F97316";
}

export function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const pts = data.map((v, i) => ({ v, i }));
  return (
    <div style={{ height: 32, width: 80 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={pts}>
          <Line type="monotone" dataKey="v" stroke={color} dot={false} strokeWidth={1.5} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function getActivityLabel(type: string) {
  const map: Record<string, string> = {
    AI_CHAT: "دردشة", ACTION_EXECUTION: "إجراء", IMAGE_GEN: "توليد صورة",
    MEMBER_JOIN: "دخول عضو", MEMBER_LEAVE: "خروج عضو",
  };
  return map[type] || type;
}
