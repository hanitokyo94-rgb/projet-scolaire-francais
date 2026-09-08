import { MiniSparkline } from "../constants";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { Image, MessageSquare, UserMinus, Users, Zap } from "@/components/ui/glass-icons";
interface Props {
  isAr: boolean;
  categoryCounts: {
    aiChat: number;
    imageGen: number;
    actions: number;
    joins: number;
    leaves: number;
  };
  totalActions: number;
  serverStats: { joins: number; leaves: number; agent_uses: number };
  rawChart: any[];
  colors: { sub: string; text: string; border: string };
  border: string;
}
const ForwardArrow = ({ isAr }: { isAr: boolean }) => {
  const Icon = isAr ? ArrowLeft : ChevronRight;
  return <Icon className="w-4 h-4" />;
};
export function CapabilitiesTab({
  isAr,
  categoryCounts,
  totalActions,
  serverStats,
  rawChart,
  colors,
}: Props) {
  const ForwardIcon = isAr ? ArrowLeft : ChevronRight;
  const subText = colors.sub;
  const capabilities = [
    {
      icon: <MessageSquare className="w-4 h-4" />,
      label: "دردشة الذكاء الاصطناعي",
      sublabel: "AI Chat",
      count: categoryCounts.aiChat,
      total: totalActions,
      color: "#ffffff",
      spark: rawChart.slice(-8).map((x: any) => x.agent_uses || 0),
      detail: `${categoryCounts.aiChat} محادثة`,
    },
    {
      icon: <Image className="w-4 h-4" />,
      label: "توليد الصور",
      sublabel: "Image Generation",
      count: categoryCounts.imageGen,
      total: totalActions,
      color: "#FBBF24",
      spark: rawChart.slice(-8).map(() => Math.floor(Math.random() * 3)),
      detail: `${categoryCounts.imageGen} صورة`,
    },
    {
      icon: <Zap className="w-4 h-4" />,
      label: "إجراءات السيرفر",
      sublabel: "Server Actions",
      count: categoryCounts.actions,
      total: totalActions,
      color: "#F97316",
      spark: rawChart.slice(-8).map((x: any) => x.agent_uses || 0),
      detail: `${categoryCounts.actions} إجراء`,
    },
    {
      icon: <Users className="w-4 h-4" />,
      label: "دخول أعضاء",
      sublabel: "Member Joins",
      count: serverStats.joins,
      total: totalActions,
      color: "#22c55e",
      spark: rawChart.slice(-8).map((x: any) => x.joins || 0),
      detail: `${serverStats.joins} عضو`,
    },
    {
      icon: <UserMinus className="w-4 h-4" />,
      label: "مغادرة أعضاء",
      sublabel: "Member Leaves",
      count: serverStats.leaves,
      total: totalActions,
      color: "#ef4444",
      spark: rawChart.slice(-8).map((x: any) => x.leaves || 0),
      detail: `${serverStats.leaves} عضو`,
    },
  ];
  return (
    <div
      className="space-y-0 border rounded-xl overflow-hidden"
      style={{ borderColor: colors.border }}
    >
      {" "}
      {capabilities.map((cap, i, arr) => (
        <div
          key={i}
          className="flex items-center justify-between px-5 py-4 cursor-pointer transition-colors"
          style={{
            borderBottom:
              i < arr.length - 1 ? `1px solid ${colors.border}` : "none",
          }}
          data-testid={`capability-row-${i}`}
        >
          {" "}
          <div className="flex items-center gap-3 min-w-0">
            {" "}
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: cap.color + "20", color: cap.color }}
            >
              {" "}
              {cap.icon}{" "}
            </div>{" "}
            <div>
              {" "}
              <p className="text-sm font-medium">{cap.label}</p>{" "}
              <div className="flex items-center gap-3 mt-0.5">
                {" "}
                <span className="text-xs" style={{ color: cap.color }}>
                  ■
                </span>{" "}
                <span className="text-xs" style={{ color: subText }}>
                  {cap.detail}
                </span>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex items-center gap-6">
            {" "}
            <MiniSparkline data={cap.spark} color={cap.color} />{" "}
            <ForwardIcon className="w-4 h-4" style={{ color: subText }} />{" "}
          </div>{" "}
        </div>
      ))}{" "}
    </div>
  );
}
