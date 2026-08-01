import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../../context/TicketConfigContext";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
export function TicketButtonsConfig() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, guildId } = useTicketConfig();
  const [showTicketButtons, setShowTicketButtons] = useState(false);
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;
  return (
    <div className="rounded-2xl overflow-hidden" style={cardStyle}>
      {" "}
      <div
        className="flex items-center justify-between p-5 cursor-pointer"
        onClick={() => setShowTicketButtons(!showTicketButtons)}
      >
        {" "}
        <ChevronRight
          className={`w-4 h-4 transition-transform ${showTicketButtons ? "rotate-90" : ""}`}
          style={subColor}
        />{" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
        >
          {" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <p className="font-medium text-sm">
              {isAr ? "أزرار التذكرة" : "Ticket Buttons"}
            </p>{" "}
            <p className="text-[10px]" style={subColor}>
              {isAr
                ? "تخصيص أزرار الاستلام والإلغاء والإغلاق داخل التذكرة"
                : "Customize claim, unclaim & close buttons"}
            </p>{" "}
          </div>{" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <SlidersHorizontal className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {showTicketButtons && (
        <div
          className="px-5 pb-5 space-y-4"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="h-3" />{" "}
          {(
            [
              { key: "claim", labelAr: "زر الاستلام", labelEn: "Claim Button" },
              {
                key: "unclaim",
                labelAr: "زر إلغاء الاستلام",
                labelEn: "Unclaim Button",
              },
              { key: "close", labelAr: "زر الإغلاق", labelEn: "Close Button" },
            ] as {
              key: "claim" | "unclaim" | "close";
              labelAr: string;
              labelEn: string;
            }[]
          ).map((btn) => {
            const btnCfg = config.ticketButtons?.[btn.key] || {};
            const updateBtn = (field: string, val: string) =>
              setConfig({
                ...config,
                ticketButtons: {
                  ...(config.ticketButtons || {}),
                  [btn.key]: { ...btnCfg, [field]: val },
                },
              });
            const colorMap: Record<string, { color: string; hex: string }> = {
              Primary: { color: "bg-[#5865f2]", hex: "#5865f2" },
              Secondary: { color: "bg-[#4e5058]", hex: "#4e5058" },
              Success: { color: "bg-[#248046]", hex: "#248046" },
              Danger: { color: "bg-[#da373c]", hex: "#da373c" },
            };
            return (
              <div
                key={btn.key}
                className="p-4 rounded-xl space-y-3"
                style={{
                  background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)",
                  border: `1px solid ${colors.border}`,
                }}
              >
                {" "}
                <p className="text-[10px] font-bold" style={subColor}>
                  {isAr ? btn.labelAr : btn.labelEn}
                </p>{" "}
                <div className="grid grid-cols-2 gap-3">
                  {" "}
                  <div className="space-y-1.5">
                    {" "}
                    <Label className="text-[10px]" style={subColor}>
                      {isAr ? "الاسم" : "Label"}
                    </Label>{" "}
                    <Input
                      value={btnCfg.label || ""}
                      onChange={(e) => updateBtn("label", e.target.value)}
                      className={inputClass}
                    />{" "}
                  </div>{" "}
                  <div className="space-y-1.5">
                    {" "}
                    <Label className="text-[10px]" style={subColor}>
                      {isAr ? "الإيموجي" : "Emoji"}
                    </Label>{" "}
                    <div className="flex gap-2 items-center">
                      {" "}
                      <EmojiPicker
                        guildId={guildId || ""}
                        isAr={isAr}
                        onSelect={(emoji) => {
                          updateBtn("emoji", emoji);
                        }}
                        triggerClassName="w-full h-10 bg-black/20"
                        placeholderText={isAr ? "اختر إيموجي" : "Select Emoji"}
                      />{" "}
                      {btnCfg.emoji && (
                        <span className="text-lg shrink-0">{btnCfg.emoji}</span>
                      )}{" "}
                    </div>{" "}
                  </div>{" "}
                </div>{" "}
                <div className="space-y-1.5">
                  {" "}
                  <Label className="text-[10px]" style={subColor}>
                    {isAr ? "اللون" : "Color"}
                  </Label>{" "}
                  <div className="grid grid-cols-4 gap-2">
                    {" "}
                    {Object.entries(colorMap).map(([styleId, s]) => (
                      <button
                        key={styleId}
                        onClick={() => updateBtn("style", styleId)}
                        className="h-8 rounded-xl text-[10px] font-bold transition-all"
                        style={
                          (btnCfg.style || "Primary") === styleId
                            ? {
                                border: `2px solid ${s.hex}`,
                                background: s.hex + "22",
                                color: colors.text,
                              }
                            : {
                                border: `1px solid ${colors.border}`,
                                background: isDark
                                  ? "rgba(0,0,0,0.2)"
                                  : "transparent",
                                color: colors.sub,
                              }
                        }
                      >
                        {" "}
                        <div className="flex items-center justify-center gap-1">
                          {" "}
                          <div
                            className={`w-2 h-2 rounded-full ${s.color}`}
                          />{" "}
                          <span>{styleId}</span>{" "}
                        </div>{" "}
                      </button>
                    ))}{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            );
          })}{" "}
        </div>
      )}{" "}
    </div>
  );
}
