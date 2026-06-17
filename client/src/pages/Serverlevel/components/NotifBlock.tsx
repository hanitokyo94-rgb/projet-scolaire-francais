import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useEffect } from "react";

export function NotifBlock({ title, icon: Icon, channelKey, typeKey, msgKey, settings, onChange, channels, colors, isDark, noChannel }:
  { title: string; icon: any; channelKey?: string; typeKey: string; msgKey: string; settings: any; onChange: (k: string, v: any) => void; channels: any[]; colors: any; isDark: boolean; noChannel?: boolean }) {
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);

  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  return (
    <div className="p-5 rounded-2xl space-y-4" style={cardStyle} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
        <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
          <Icon className="w-4 h-4" style={{ color: "#E8380D" }} />
        </div>
        <span className="font-medium text-sm">{title}</span>
      </div>

      {!noChannel && channelKey && (
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{_("قناة الإشعار", "Notification Channel", "Canal de notification")}</label>
          <Select value={settings[channelKey] || ""} onValueChange={v => onChange(channelKey, v)}>
            <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
              <SelectValue placeholder={_("اختر قناة...", "Select channel...", "Sélectionnez un canal...")} />
            </SelectTrigger>
            <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
              <SelectItem value="none">{_("بدون قناة", "No channel", "Aucun canal")}</SelectItem>
              {channels.filter(c => c.type === 0 || c.type === 5).map((c: any) => (
                <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
        {["text", "embed"].map(t => (
          <button key={t} onClick={() => onChange(typeKey, t)}
            className={`flex-1 py-2 text-xs font-medium transition-all`}
            style={{ background: settings[typeKey] === t ? "#E8380D" : "transparent", color: settings[typeKey] === t ? "white" : colors.sub }}>
            {t === "text" ? _("نص", "Text", "Texte") : "Container V2"}
          </button>
        ))}
      </div>

      <textarea value={settings[msgKey] || ""} onChange={e => onChange(msgKey, e.target.value)}
        placeholder={_("أدخل نص الرسالة...", "Enter message text...", "Entrez le texte du message...")} rows={3}
        className={`w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none ${lang === "ar" ? "text-right" : "text-left"}`}
        style={inputStyle} />
      <p className="text-[10px]" style={{ color: colors.sub }}>
        {_("المتغيرات: [User] [Level] [Role] [Server]", "Variables: [User] [Level] [Role] [Server]", "Variables: [User] [Level] [Role] [Server]")}
      </p>
    </div>
  );
}
