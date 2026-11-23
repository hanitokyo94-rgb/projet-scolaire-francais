import React, { useState, useMemo } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ChevronDown } from "lucide-react";
import { Clock, PowerOff } from "@/components/ui/glass-icons";
import { TimePicker } from "@/components/date-time";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import type { EmbedData } from "@/components/embed-editor/types";
import {
  ticketEmbedToEmbed,
  applyEmbedToTicketEmbed,
  defaultTicketConfig,
} from "../constants";

export function TicketAppearanceTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, guildId } = useTicketConfig();
  const [showSupportHours, setShowSupportHours] = useState(false);

  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${
    isDark ? "bg-black/20 border-white/10" : "bg-background border-background"
  }`;

  // ── Unified Message / Embed Sync ──────────────────────────────────────────
  const firstEmb = config.embeds?.[0] || defaultTicketConfig().embeds[0];

  const embedData = useMemo<EmbedData>(() => {
    const emb = ticketEmbedToEmbed(firstEmb);
    // Sync mode with top-level config.type if not explicitly set
    if (!emb.mode) {
      if (config.type === "image") emb.mode = "image_only";
      else if (config.type === "text") emb.mode = "text_only";
      else if (firstEmb.isComponentsV2 === false) emb.mode = "classic";
      else emb.mode = "v2";
    }
    if (config.content && !emb.content) emb.content = config.content;
    if (config.imageUrl && !emb.imageUrl) emb.imageUrl = config.imageUrl;
    return emb;
  }, [firstEmb, config.type, config.content, config.imageUrl]);

  const handleEmbedChange = (newEmbed: EmbedData) => {
    const updatedTicketEmb = applyEmbedToTicketEmbed(firstEmb, newEmbed);
    let nextType = "embed";
    if (newEmbed.mode === "image_only") nextType = "image";
    else if (newEmbed.mode === "text_only") nextType = "text";
    else nextType = "embed";

    setConfig({
      ...config,
      type: nextType,
      content: newEmbed.content || "",
      imageUrl: newEmbed.imageUrl || "",
      embeds: [updatedTicketEmb],
    });
  };

  return (
    <div className="space-y-4">
      {/* ─── 1. Panel Name ─── */}
      <div className="p-6 rounded-2xl space-y-4 transition-all" style={cardStyle}>
        <div className={isAr ? "text-right" : "text-left"}>
          <h3 className="font-medium text-sm">
            {isAr ? "اسم اللوحة" : "Panel Name"}
          </h3>
          <p className="text-xs" style={subColor}>
            {isAr ? "الاسم الذي يظهر في قائمة اللوحات" : "Name shown in the list"}
          </p>
        </div>
        <Input
          value={config.name || ""}
          onChange={(e) => setConfig({ ...config, name: e.target.value })}
          className={`h-11 rounded-xl ${
            isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"
          }`}
          placeholder={isAr ? "مثال: لوحة الدعم الفني" : "e.g. Support Ticket Panel"}
        />
      </div>

      {/* ─── 2. Selection Mode (Buttons vs Menu) ─── */}
      <div className="p-5 rounded-2xl space-y-4 transition-all" style={cardStyle}>
        <div className={`flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
          <div className={isAr ? "text-right" : "text-left"}>
            <h3 className="font-medium text-sm">
              {isAr ? "نمط الاختيار" : "Selection Mode"}
            </h3>
            <p className="text-xs" style={subColor}>
              {isAr
                ? "طريقة عرض خيارات التذاكر في ديسكورد: أزرار أم قائمة منسدلة"
                : "How ticket options appear in Discord: buttons or dropdown menu"}
            </p>
          </div>
          <div
            className="flex p-1 rounded-xl h-10 shrink-0"
            style={{
              background: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.06)",
              border: `1px solid ${colors.border}`,
            }}
          >
            {[
              { id: "button", label: isAr ? "أزرار" : "Buttons" },
              { id: "select", label: isAr ? "قائمة" : "Menu" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setConfig({ ...config, mode: m.id })}
                className="rounded-[10px] text-xs font-semibold px-4 h-full transition-all"
                style={
                  config.mode === m.id
                    ? { background: colors.text, color: colors.bg }
                    : { color: colors.sub }
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── 3. Unified Message Type & Editor (Select Menu with 4 options + Live Editor) ─── */}
      <EmbedEditor
        value={embedData}
        onChange={handleEmbedChange}
        config={{ isAr, guildId, maxEmbeds: 1 }}
      />

      {/* ─── 4. Panel Disabled ─── */}
      <div className="p-5 rounded-2xl transition-all" style={cardStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <PowerOff
              className="w-4 h-4 shrink-0"
              style={{ color: config.disabled ? "#ef4444" : colors.sub }}
            />
            <div>
              <p className="text-sm font-medium" style={{ color: colors.text }}>
                {isAr ? "تعطيل اللوحة" : "Disable Panel"}
              </p>
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "منع فتح تذاكر جديدة مؤقتاً"
                  : "Temporarily block new tickets"}
              </p>
            </div>
          </div>
          <Switch
            checked={!!config.disabled}
            onCheckedChange={(v) => setConfig({ ...config, disabled: v })}
            data-testid="switch-panel-disabled"
          />
        </div>
        {config.disabled && (
          <div
            className="mt-3 px-3 py-2 rounded-xl text-xs font-medium"
            style={{
              background: "rgba(239,68,68,0.10)",
              color: "#ef4444",
              border: "1px solid rgba(239,68,68,0.2)",
            }}
          >
            ⛔{" "}
            {isAr
              ? "اللوحة معطلة — لن يتمكن الأعضاء من فتح تذاكر جديدة."
              : "Panel is disabled — members cannot open new tickets."}
          </div>
        )}
      </div>

      {/* ─── 5. Support Hours ─── */}
      <div
        className="rounded-2xl overflow-hidden transition-all"
        style={cardStyle}
      >
        <div
          className="p-5 flex items-center justify-between cursor-pointer"
          onClick={() => setShowSupportHours(!showSupportHours)}
        >
          <div className="flex items-center gap-3">
            <Clock className="w-4 h-4 shrink-0" style={subColor} />
            <div>
              <p className="text-sm font-medium" style={{ color: colors.text }}>
                {isAr ? "ساعات الدعم" : "Support Hours"}
              </p>
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "قيّد الأوقات التي يمكن فيها فتح تذاكر"
                  : "Restrict when tickets can be opened"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={!!config.supportHours?.enabled}
              onCheckedChange={(v) =>
                setConfig({
                  ...config,
                  supportHours: { ...(config.supportHours || {}), enabled: v },
                })
              }
              data-testid="switch-support-hours"
              onClick={(e) => e.stopPropagation()}
            />
            <ChevronDown
              className="w-4 h-4 transition-transform"
              style={{
                color: colors.sub,
                transform: showSupportHours ? "rotate(180deg)" : "rotate(0deg)",
              }}
            />
          </div>
        </div>

        {showSupportHours && (
          <div
            className="px-5 pb-5 space-y-4"
            style={{ borderTop: `1px solid ${colors.border}` }}
          >
            <div className="h-2" />
            {/* Timezone */}
            <div className="space-y-1.5">
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "المنطقة الزمنية" : "Timezone"}
              </Label>
              <Input
                value={config.supportHours?.timezone || "Asia/Riyadh"}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supportHours: {
                      ...(config.supportHours || {}),
                      timezone: e.target.value,
                    },
                  })
                }
                placeholder="Asia/Riyadh"
                className={inputClass}
                data-testid="input-timezone"
              />
              <p className="text-[9px]" style={subColor}>
                {isAr
                  ? "مثال: Asia/Riyadh أو Europe/London"
                  : "Example: Asia/Riyadh or Europe/London"}
              </p>
            </div>

            {/* Days */}
            {!config.supportHours?.enabled ? (
              <p className="text-xs text-center py-4" style={subColor}>
                {isAr ? "فعّل ساعات الدعم أولاً" : "Enable support hours first"}
              </p>
            ) : (
              <div className="space-y-2">
                <Label className="text-[10px]" style={subColor}>
                  {isAr ? "أيام وأوقات الدعم" : "Days & Hours"}
                </Label>
                {(
                  [
                    { key: "Sun", ar: "الأحد", en: "Sunday" },
                    { key: "Mon", ar: "الاثنين", en: "Monday" },
                    { key: "Tue", ar: "الثلاثاء", en: "Tuesday" },
                    { key: "Wed", ar: "الأربعاء", en: "Wednesday" },
                    { key: "Thu", ar: "الخميس", en: "Thursday" },
                    { key: "Fri", ar: "الجمعة", en: "Friday" },
                    { key: "Sat", ar: "السبت", en: "Saturday" },
                  ] as { key: string; ar: string; en: string }[]
                ).map(({ key, ar, en }) => {
                  const dayData = config.supportHours?.days?.[key] || {
                    active: false,
                    start: "09:00",
                    end: "22:00",
                  };
                  const updateDay = (field: string, val: any) => {
                    const days = { ...(config.supportHours?.days || {}) };
                    days[key] = { ...dayData, [field]: val };
                    setConfig({
                      ...config,
                      supportHours: { ...(config.supportHours || {}), days },
                    });
                  };
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl space-y-2"
                      style={{
                        background: isDark
                          ? "rgba(0,0,0,0.15)"
                          : "rgba(0,0,0,0.03)",
                        border: `1px solid ${
                          dayData.active ? colors.text + "30" : colors.border
                        }`,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="text-xs font-semibold"
                          style={{
                            color: dayData.active ? colors.text : colors.sub,
                          }}
                        >
                          {isAr ? ar : en}
                        </span>
                        <Switch
                          checked={!!dayData.active}
                          onCheckedChange={(v) => updateDay("active", v)}
                          data-testid={`switch-day-${key}`}
                        />
                      </div>
                      {dayData.active && (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 space-y-1">
                            <Label className="text-[9px]" style={subColor}>
                              {isAr ? "من" : "From"}
                            </Label>
                            <TimePicker
                              value={dayData.start || "09:00"}
                              onChange={(v) => updateDay("start", v)}
                              testId={`input-start-${key}`}
                            />
                          </div>
                          <div className="flex-1 space-y-1">
                            <Label className="text-[9px]" style={subColor}>
                              {isAr ? "إلى" : "To"}
                            </Label>
                            <TimePicker
                              value={dayData.end || "22:00"}
                              onChange={(v) => updateDay("end", v)}
                              testId={`input-end-${key}`}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
