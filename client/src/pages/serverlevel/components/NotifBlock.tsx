import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function NotifBlock({ title, icon: Icon, channelKey, typeKey, msgKey, settings, onChange, channels, colors, isDark, noChannel }:
  { title: string; icon: any; channelKey?: string; typeKey: string; msgKey: string; settings: any; onChange: (k: string, v: any) => void; channels: any[]; colors: any; isDark: boolean; noChannel?: boolean }) {
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };

  return (
    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
          <Icon className="w-4 h-4" style={{ color: "#E8380D" }} />
        </div>
        <span className="font-medium text-sm">{title}</span>
      </div>

      {!noChannel && channelKey && (
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>قناة الإشعار</label>
          <Select value={settings[channelKey] || ""} onValueChange={v => onChange(channelKey, v)}>
            <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
              <SelectValue placeholder="اختر قناة..." />
            </SelectTrigger>
            <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
              <SelectItem value="none">بدون قناة</SelectItem>
              {channels.filter(c => c.type === 0).map((c: any) => (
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
            {t === "text" ? "نص" : "Container V2"}
          </button>
        ))}
      </div>

      <textarea value={settings[msgKey] || ""} onChange={e => onChange(msgKey, e.target.value)}
        placeholder="أدخل نص الرسالة..." rows={3}
        className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
        style={inputStyle} />
      <p className="text-[10px]" style={{ color: colors.sub }}>
        المتغيرات: [User] [Level] [Role] [Server]
      </p>
    </div>
  );
}
