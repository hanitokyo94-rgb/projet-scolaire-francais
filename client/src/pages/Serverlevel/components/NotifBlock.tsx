import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AppColors } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { BRAND_ORANGE } from "@/lib/brand";
export function NotifBlock({
  title,
  icon: Icon,
  channelKey,
  typeKey,
  msgKey,
  settings,
  onChange,
  channels,
  colors,
  isDark,
  noChannel,
}: {
  title: string;
  icon: any;
  channelKey?: string;
  typeKey: string;
  msgKey: string;
  settings: any;
  onChange: (k: string, v: any) => void;
  channels: any[];
  colors: AppColors;
  isDark: boolean;
  noChannel?: boolean;
}) {
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const selectStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    borderColor: colors.border,
    color: colors.text,
  };
  const { lang, t } = useTranslation();
  return (
    <div
      className="p-5 rounded-2xl space-y-4"
      style={cardStyle}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      {" "}
      <div
        className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <div
          className="p-2 rounded-xl"
          style={{
            background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)",
          }}
        >
          {" "}
          <Icon className="w-4 h-4" style={{ color: BRAND_ORANGE }} />{" "}
        </div>{" "}
        <span className="font-medium text-sm">{title}</span>{" "}
      </div>{" "}
      {!noChannel && channelKey && (
        <div className="space-y-1">
          {" "}
          <label
            className="text-[10px] uppercase tracking-widest"
            style={{ color: colors.sub }}
          >
            {t("notification_channel")}
          </label>{" "}
          <Select
            value={settings[channelKey] || ""}
            onValueChange={(v) => onChange(channelKey, v)}
          >
            {" "}
            <SelectTrigger
              className="h-10 rounded-xl text-sm"
              style={selectStyle}
            >
              {" "}
              <SelectValue placeholder={t("select_channel")} />{" "}
            </SelectTrigger>{" "}
            <SelectContent
              style={{
                background: colors.card,
                borderColor: colors.border,
                color: colors.text,
              }}
            >
              {" "}
              <SelectItem value="none">{t("no_channel")}</SelectItem>{" "}
              {channels
                .filter((c) => c.type === 0 || c.type === 5)
                .map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>
                    #{c.name}
                  </SelectItem>
                ))}{" "}
            </SelectContent>{" "}
          </Select>{" "}
        </div>
      )}{" "}
      <div
        className="flex rounded-xl overflow-hidden"
        style={{ border: `1px solid ${colors.border}` }}
      >
        {" "}
        {["text", "embed"].map((item) => (
          <button
            key={item}
            onClick={() => onChange(typeKey, item)}
            className={`flex-1 py-2 text-xs font-medium transition-all`}
            style={{
              background:
                settings[typeKey] === item ? BRAND_ORANGE : "transparent",
              color: settings[typeKey] === item ? "white" : colors.sub,
            }}
          >
            {" "}
            {item === "text" ? t("text") : "Container V2"}{" "}
          </button>
        ))}{" "}
      </div>{" "}
      <textarea
        value={settings[msgKey] || ""}
        onChange={(e) => onChange(msgKey, e.target.value)}
        placeholder={t("enter_message_text")}
        rows={3}
        className={`w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none ${lang === "ar" ? "text-right" : "text-left"}`}
        style={inputStyle}
      />{" "}
      <p className="text-[10px]" style={{ color: colors.sub }}>
        {" "}
        {t("variables_user_level_role")}{" "}
      </p>{" "}
    </div>
  );
}
