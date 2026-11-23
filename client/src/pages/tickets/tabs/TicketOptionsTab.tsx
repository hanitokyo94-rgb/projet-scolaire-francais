import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { Plus } from "lucide-react";
import { TicketOptionItem } from "./components/TicketOptionItem";
import { GlobalWelcomeEmbed } from "./components/GlobalWelcomeEmbed";
import { TicketButtonsConfig } from "./components/TicketButtonsConfig";
export function TicketOptionsTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr } = useTicketConfig();
  const [expandedOption, setExpandedOption] = useState<number | null>(null);
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  return (
    <>
      {" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <Button
            size="sm"
            onClick={() =>
              setConfig({
                ...config,
                options: [
                  ...config.options,
                  {
                    label: isAr ? "خيار جديد" : "New Option",
                    description: "",
                    role: "",
                    category: "",
                    emoji: "🎫",
                    buttonStyle: "Primary",
                    nameFormat: "ticket-{user}",
                    welcomeEmbed: {
                      title: "",
                      description: "",
                      color: "#5865f2",
                      image: "",
                      thumbnail: "",
                      footer: "",
                    },
                    modal: { enabled: false, questions: [] },
                  },
                ],
              })
            }
            className="text-xs rounded-[10px] gap-1.5"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.05)"
                : "rgba(0,0,0,0.06)",
              color: colors.text,
            }}
          >
            {" "}
            <Plus className="w-3 h-3" />{" "}
            {isAr ? "إضافة خيار" : "Add Option"}{" "}
          </Button>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "خيارات التذكرة" : "Ticket Options"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "أنواع التذاكر مع أسئلة مخصصة"
                : "Ticket types with custom questions"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        {config.options.length === 0 && (
          <p className="text-center text-xs py-6" style={subColor}>
            {isAr ? "لا توجد خيارات بعد." : "No options yet. Click Add."}
          </p>
        )}{" "}
        <div className="space-y-3">
          {" "}
          {config.options.map((opt: any, i: number) => (
            <TicketOptionItem
              key={i}
              opt={opt}
              i={i}
              expandedOption={expandedOption}
              setExpandedOption={setExpandedOption}
            />
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <GlobalWelcomeEmbed /> <TicketButtonsConfig />{" "}
    </>
  );
}
