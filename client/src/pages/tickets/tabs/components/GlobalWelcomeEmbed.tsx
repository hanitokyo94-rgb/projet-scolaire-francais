import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../../context/TicketConfigContext";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { ChevronRight, Sparkles } from "lucide-react";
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
export function GlobalWelcomeEmbed() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, guildId } = useTicketConfig();
  const [showGlobalWelcome, setShowGlobalWelcome] = useState(false);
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
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Sparkles className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {showGlobalWelcome && (
        <div
          className="px-5 pb-5 space-y-4"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="h-3" /> {/* Title + Color */}{" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "العنوان" : "Title"}
              </Label>{" "}
              <Input
                value={config.welcomeEmbed?.title || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    welcomeEmbed: {
                      ...(config.welcomeEmbed || {}),
                      title: e.target.value,
                    },
                  })
                }
                placeholder="🎫 تذكرة جديدة"
                className={inputClass}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "اللون" : "Color"}
              </Label>{" "}
              <div className="flex gap-2">
                {" "}
                <input
                  type="color"
                  value={config.welcomeEmbed?.color || "#5865f2"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        color: e.target.value,
                      },
                    })
                  }
                  className="h-10 w-10 p-1 rounded-lg cursor-pointer"
                  style={{ border: `1px solid ${colors.border}` }}
                />{" "}
                <Input
                  value={config.welcomeEmbed?.color || "#5865f2"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        color: e.target.value,
                      },
                    })
                  }
                  className={inputClass + " flex-1"}
                />{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          {/* Description */}{" "}
          <div className="space-y-1.5">
            {" "}
            <Label className="text-[10px]" style={subColor}>
              {isAr
                ? "النص (متغيرات: {user} {username} {label})"
                : "Text (vars: {user} {username} {label})"}
            </Label>{" "}
            <SmartTextarea
              value={config.welcomeEmbed?.description || ""}
              onChange={(val) =>
                setConfig({
                  ...config,
                  welcomeEmbed: {
                    ...(config.welcomeEmbed || {}),
                    description: val,
                  },
                })
              }
              placeholder={
                isAr
                  ? "مرحباً بك {user} في تذكرتك..."
                  : "Welcome {user} to your ticket..."
              }
              rows={3}
              placeholders={TICKET_PLACEHOLDERS}
              isAr={isAr}
            />{" "}
          </div>{" "}
          {/* Thumbnail + Image */}{" "}
          {[
            {
              labelAr: "صورة مصغرة (Thumbnail)",
              labelEn: "Thumbnail",
              field: "thumbnail",
            },
            { labelAr: "صورة كبيرة (Image)", labelEn: "Image", field: "image" },
          ].map((img) => (
            <div key={img.field} className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? img.labelAr : img.labelEn}
              </Label>{" "}
              <div className="flex gap-2">
                {" "}
                <Input
                  value={(config.welcomeEmbed as any)?.[img.field] || ""}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        [img.field]: e.target.value,
                      },
                    })
                  }
                  placeholder="https://..."
                  className={inputClass + " flex-1 h-9"}
                />{" "}
                <ImageUploader
                  isInline
                  guildId={guildId}
                  value={(config.welcomeEmbed as any)?.[img.field] || ""}
                  onChange={(url) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        [img.field]: url,
                      },
                    })
                  }
                  category="tickets"
                  className="h-9 w-9"
                />{" "}
              </div>{" "}
            </div>
          ))}{" "}
          {/* Footer */}{" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "نص الفوتر" : "Footer Text"}
              </Label>{" "}
              <Input
                value={config.welcomeEmbed?.footer || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    welcomeEmbed: {
                      ...(config.welcomeEmbed || {}),
                      footer: e.target.value,
                    },
                  })
                }
                placeholder={isAr ? "نص الفوتر..." : "Footer text..."}
                className={inputClass}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "صورة الفوتر" : "Footer Image"}
              </Label>{" "}
              <div className="flex gap-2">
                {" "}
                <Input
                  value={config.welcomeEmbed?.footerIconUrl || ""}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        footerIconUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="https://..."
                  className={inputClass + " flex-1 h-9"}
                />{" "}
                <ImageUploader
                  isInline
                  guildId={guildId}
                  value={config.welcomeEmbed?.footerIconUrl || ""}
                  onChange={(url) =>
                    setConfig({
                      ...config,
                      welcomeEmbed: {
                        ...(config.welcomeEmbed || {}),
                        footerIconUrl: url,
                      },
                    })
                  }
                  category="tickets"
                  className="h-9 w-9"
                />{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
