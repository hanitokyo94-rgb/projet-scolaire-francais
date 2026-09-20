import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../../context/TicketConfigContext";
import { ChevronRight } from "lucide-react";
import { Sparkles } from "@/components/ui/glass-icons";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { welcomeEmbedToEmbed, applyEmbedToWelcomeEmbed } from "../../constants";

const TICKET_PLACEHOLDERS = [
  {
    value: "{user}",
    descAr: "منشن العضو فاتح التذكرة",
    descEn: "Mentions the ticket creator",
  },
  {
    value: "{username}",
    descAr: "اسم العضو فاتح التذكرة",
    descEn: "Username of the ticket creator",
  },
  {
    value: "{label}",
    descAr: "اسم خيار التذكرة المحدد",
    descEn: "The selected ticket option label",
  },
];

/**
 * Global ticket welcome message — "Welcome Container V2 (Global)".
 *
 * The full shared message editor (Discord Message Style: Component v2 /
 * Standard Embed / Image Only / Plain Message) drives this message, exactly
 * like every other Discord-facing surface. The authored Components V2 tree is
 * stored verbatim on welcomeEmbed and rendered by the bot's ticket container
 * builder, so what you design here is what members see when they open a ticket.
 */
export function GlobalWelcomeEmbed() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr } = useTicketConfig();
  const [showGlobalWelcome, setShowGlobalWelcome] = useState(false);
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  return (
    <div className="rounded-2xl overflow-hidden" style={cardStyle}>
      {" "}
      <div
        className="flex items-center justify-between p-5 cursor-pointer"
        onClick={() => setShowGlobalWelcome(!showGlobalWelcome)}
      >
        {" "}
        <ChevronRight
          className={`w-4 h-4 transition-transform ${showGlobalWelcome ? "rotate-90" : ""}`}
          style={subColor}
        />{" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
        >
          {" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <p className="font-medium text-sm">
              {isAr
                ? "رسالة الترحيب (Container V2)"
                : "Welcome Container V2 (Global)"}
            </p>{" "}
            <p className="text-[10px]" style={subColor}>
              {isAr
                ? "تصميم واحد يُرسل لجميع الخيارات عند فتح التذكرة"
                : "One design sent for all options when ticket opens"}
            </p>{" "}
          </div>{" "}
          {" "}
            <Sparkles className="w-4 h-4" style={subColor} />{" "}{" "}
        </div>{" "}
      </div>{" "}
      {showGlobalWelcome && (
        <div
          className="px-5 pb-5 pt-4 space-y-4"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          <EmbedEditor
            value={welcomeEmbedToEmbed(config.welcomeEmbed)}
            onChange={(newEmbed) =>
              setConfig({
                ...config,
                welcomeEmbed: applyEmbedToWelcomeEmbed(config.welcomeEmbed, newEmbed),
              })
            }
            config={{
              isAr,
              placeholders: TICKET_PLACEHOLDERS,
              showContent: false,
              showAuthor: false,
              showThumbnail: true,
              showImage: true,
              showFooter: true,
              showFields: false,
              showTimestampToggle: false,
            }}
          />
        </div>
      )}{" "}
    </div>
  );
}
