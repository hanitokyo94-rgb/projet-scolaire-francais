import type { ReactNode } from "react";
import { Hash, Users, ListFilter, AlertTriangle, Play, HeartPulse, FileDown, FileUp, Ban, Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { SectionCard, SettingRow } from "@/components/dashboard";
import {
  LogConfig, CHANNEL_CATEGORY_KEYS, EVENT_KEYS, LOG_PRESETS,
  EMBED_STYLE_OPTIONS, VERBOSITY_OPTIONS, TIME_FORMAT_OPTIONS, LOCALE_OPTIONS,
  SERVERLOGS_I18N, type ServerLogsLang,
} from "../constants";

interface Entity { id: string; name: string; type?: number; color?: number }

interface TabProps {
  config: LogConfig;
  setConfig: (updater: (c: LogConfig) => LogConfig) => void;
  channels: Entity[];
  roles: Entity[];
  readOnly: boolean;
  t: (typeof SERVERLOGS_I18N)[ServerLogsLang];
  isAr: boolean;
}

const channelLabel = (c: Entity, isAr: boolean) => {
  const map: Record<number, string> = { 0: isAr ? "قناة كتابية" : "Text", 5: isAr ? "إعلانات" : "Announcement", 10: isAr ? "ثريد إعلانات" : "Ann. Thread", 11: isAr ? "ثريد عام" : "Public Thread", 12: isAr ? "ثريد خاص" : "Private Thread", 15: isAr ? "فورم" : "Forum" };
  const suffix = c.type != null && map[c.type] ? ` (${map[c.type]})` : "";
  return `# ${c.name}${suffix}`;
};

// ─── General ───────────────────────────────────────────────────────────
export function GeneralTab({ config, setConfig, readOnly, t, isAr }: TabProps) {
  const selectCard = (label: string, value: string, key: keyof LogConfig, options: SelectOption[]) => (
    <SectionCard title={label}>
      <CustomSelect isAr={isAr} searchable={false} value={value} disabled={readOnly} options={options}
        onChange={(v) => setConfig((c) => ({ ...c, [key]: v }))} />
    </SectionCard>
  );
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <SectionCard>
        <SettingRow label={t.general.webhookMode} hint={t.general.webhookModeDesc}>
          <Switch checked={config.webhookMode} disabled={readOnly} onCheckedChange={(v) => setConfig((c) => ({ ...c, webhookMode: v }))} />
        </SettingRow>
      </SectionCard>
      <SectionCard>
        <SettingRow label={t.general.ignoreBots} hint={t.general.ignoreBotsDesc}>
          <Switch checked={config.ignoreBots} disabled={readOnly} onCheckedChange={(v) => setConfig((c) => ({ ...c, ignoreBots: v }))} />
        </SettingRow>
      </SectionCard>
      {selectCard(t.general.embedStyle, config.embedStyle, "embedStyle", EMBED_STYLE_OPTIONS)}
      {selectCard(t.general.verbosity, config.verbosity, "verbosity", VERBOSITY_OPTIONS)}
      {selectCard(t.general.timeFormat, config.timeFormat || "12h", "timeFormat", TIME_FORMAT_OPTIONS)}
      {selectCard(t.general.locale, config.locale || "ar", "locale", LOCALE_OPTIONS)}
    </div>
  );
}

// ─── Channels ──────────────────────────────────────────────────────────
export function ChannelsTab({ config, setConfig, channels, readOnly, t, isAr }: TabProps) {
  const setTarget = (key: string, val: string) => setConfig((c) => ({ ...c, channels: { ...c.channels, [key]: val || null } }));
  const options = (noneLabel: string, danger: boolean): SelectOption[] => [
    { value: "", label: noneLabel, icon: danger ? <Ban className="w-4 h-4 text-red-400" /> : undefined, isDanger: danger },
    ...channels.map((c) => ({ value: c.id, label: channelLabel(c, isAr), icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" /> })),
  ];
  const advanced = config.showAdvancedChannels;
  const keys = advanced ? EVENT_KEYS : CHANNEL_CATEGORY_KEYS;

  return (
    <div className="space-y-6">
      <SectionCard>
        <SettingRow label={isAr ? "تخصيص القنوات المتقدم" : "Advanced Channel Mapping"} hint={isAr ? "تحديد قناة استقبال مخصصة لكل حدث فردي." : "Set a custom logging channel per individual event type."}>
          <Switch checked={advanced} disabled={readOnly} onCheckedChange={(v) => setConfig((c) => ({ ...c, showAdvancedChannels: v }))} />
        </SettingRow>
      </SectionCard>
      <p className="text-sm text-[var(--app-muted)]">{t.channels.desc}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {keys.map((key) => {
          const configured = !!config.channels[key];
          const label = advanced ? t.events[key as keyof typeof t.events] : t.channels[key as keyof typeof t.channels];
          const hint = advanced
            ? (isAr ? `تحديد قناة خاصة بحدث ${label}` : `Channel override for ${label}`)
            : t.channels[`${key}Desc` as keyof typeof t.channels];
          return (
            <div key={key} className={`p-5 rounded-2xl border bg-[var(--app-surface)] space-y-4 ${configured ? "border-[#E8380D]/30" : "border-[var(--app-border)]"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-[var(--app-text)] text-sm">{label}</h3>
                  <p className="text-xs text-[var(--app-muted)] mt-1 leading-relaxed">{hint}</p>
                </div>
                <span className={`flex-shrink-0 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${configured ? "bg-[#2ECC71]/10 text-[#2ECC71]" : "bg-[var(--app-border)] text-[var(--app-muted)]"}`}>
                  {configured ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Off")}
                </span>
              </div>
              <CustomSelect isAr={isAr} value={config.channels[key] || ""} disabled={readOnly}
                onChange={(v) => setTarget(key, v)}
                options={advanced ? options(isAr ? "➔ استخدام إعداد الفئة" : "➔ Fallback to category", false) : options(isAr ? "معطل (لا توجد قناة)" : "Disabled (No Channel)", true)}
                searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Events ────────────────────────────────────────────────────────────
export function EventsTab({ config, setConfig, readOnly, t }: TabProps) {
  const toggle = (key: string) => { if (!readOnly) setConfig((c) => ({ ...c, events: { ...c.events, [key]: !c.events[key] } })); };
  return (
    <div className="space-y-6">
      <p className="text-sm text-[var(--app-muted)]">{t.events.desc}</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {EVENT_KEYS.map((key) => (
          <div key={key} onClick={() => toggle(key)}
            className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between select-none ${config.events[key] ? "border-[#E8380D] bg-[rgba(232,56,13,0.06)]" : "border-[var(--app-border)] bg-[var(--app-surface)] opacity-70"}`}>
            <span className="font-bold text-sm text-[var(--app-text)]">{t.events[key as keyof typeof t.events]}</span>
            <Switch checked={config.events[key]} onCheckedChange={() => {}} disabled={readOnly} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Ignores ───────────────────────────────────────────────────────────
function IgnoreCard({ title, hint, icon, chips, options, addLabel, emptyLabel, searchPlaceholder, onAdd, onRemove, readOnly, isAr }: {
  title: string; hint: string; icon: ReactNode; chips: { id: string; label: string }[]; options: SelectOption[];
  addLabel: string; emptyLabel: string; searchPlaceholder: string; onAdd: (id: string) => void; onRemove: (id: string) => void; readOnly: boolean; isAr: boolean;
}) {
  return (
    <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-4">
      <div>
        <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2">{icon}{title}</h3>
        <p className="text-xs text-[var(--app-muted)] mt-1">{hint}</p>
      </div>
      <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-[var(--app-surface-hover)] border border-[var(--app-border)]">
        {chips.map((chip) => (
          <span key={chip.id} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-[var(--app-border)] text-[var(--app-text)]">
            {chip.label}
            {!readOnly && <button onClick={() => onRemove(chip.id)} className="text-[#E8380D] hover:text-red-500 font-extrabold ml-1.5">×</button>}
          </span>
        ))}
      </div>
      {!readOnly && (
        <CustomSelect isAr={isAr} value="" placeholder={addLabel} options={options} emptyLabel={emptyLabel} searchPlaceholder={searchPlaceholder}
          onChange={(v) => { if (v) onAdd(v); }} />
      )}
    </div>
  );
}

export function IgnoresTab({ config, setConfig, channels, roles, readOnly, t, isAr }: TabProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <IgnoreCard
        title={t.ignores.channels} hint={t.ignores.channelsDesc} icon={<ListFilter className="w-5 h-5 text-[#E8380D]" />}
        chips={config.ignoredChannels.map((id) => { const c = channels.find((ch) => ch.id === id); return { id, label: `# ${c ? c.name : id}` }; })}
        options={channels.filter((c) => !config.ignoredChannels.includes(c.id)).map((c) => ({ value: c.id, label: `# ${c.name}`, icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" /> }))}
        addLabel={t.ignores.addChannel} emptyLabel={isAr ? "كل القنوات مضافة بالفعل" : "All channels already added"} searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
        onAdd={(id) => setConfig((c) => c.ignoredChannels.includes(id) ? c : { ...c, ignoredChannels: [...c.ignoredChannels, id] })}
        onRemove={(id) => setConfig((c) => ({ ...c, ignoredChannels: c.ignoredChannels.filter((x) => x !== id) }))}
        readOnly={readOnly} isAr={isAr}
      />
      <IgnoreCard
        title={t.ignores.roles} hint={t.ignores.rolesDesc} icon={<Users className="w-5 h-5 text-[#E8380D]" />}
        chips={config.ignoredRoles.map((id) => { const r = roles.find((ro) => ro.id === id); return { id, label: `@${r ? r.name : id}` }; })}
        options={roles.filter((r) => !config.ignoredRoles.includes(r.id) && r.name !== "@everyone").map((r) => ({ value: r.id, label: `@${r.name}`, icon: <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: r.color ? `#${r.color.toString(16).padStart(6, "0")}` : "var(--app-muted)" }} /> }))}
        addLabel={t.ignores.addRole} emptyLabel={isAr ? "كل الرتب مضافة بالفعل" : "All roles already added"} searchPlaceholder={isAr ? "بحث عن رتبة..." : "Search roles..."}
        onAdd={(id) => setConfig((c) => c.ignoredRoles.includes(id) ? c : { ...c, ignoredRoles: [...c.ignoredRoles, id] })}
        onRemove={(id) => setConfig((c) => ({ ...c, ignoredRoles: c.ignoredRoles.filter((x) => x !== id) }))}
        readOnly={readOnly} isAr={isAr}
      />
    </div>
  );
}

// ─── Presets ───────────────────────────────────────────────────────────
export function PresetsTab({ setConfig, readOnly, t, onApplied }: TabProps & { onApplied: (key: string) => void }) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-[var(--app-muted)]">{t.presets.desc}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {LOG_PRESETS.map((preset) => (
          <div key={preset.key} className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between min-h-[180px]">
            <div>
              <h3 className="font-bold text-[var(--app-text)]">{t.presets[preset.key as keyof typeof t.presets]}</h3>
              <p className="text-xs text-[var(--app-muted)] mt-2">{t.presets[`${preset.key}Desc` as keyof typeof t.presets]}</p>
            </div>
            <Button disabled={readOnly} onClick={() => { setConfig((c) => preset.apply(c)); onApplied(preset.key); }}
              className="bg-[#E8380D] text-white hover:bg-[#c62f0a] rounded-xl font-bold w-full mt-4">
              {t.presets.apply}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Health / Diagnostics ────────────────────────────────────────────────
export function HealthTab({ readOnly, t, healthStatus, isTesting, onTest, onExport, onImport }: TabProps & {
  healthStatus: { warnings?: string[] } | null; isTesting: boolean; onTest: () => void; onExport: () => void; onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2"><HeartPulse className="w-5 h-5 text-[#2ECC71]" />{t.health.statusOk}</h3>
            <p className="text-xs text-[var(--app-muted)] mt-2">{t.health.sendTestDesc}</p>
          </div>
          <Button onClick={onTest} disabled={isTesting || readOnly} className="bg-[#E8380D] text-white hover:bg-[#c62f0a] rounded-xl font-bold w-full flex items-center justify-center gap-2 mt-4">
            {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}{t.health.sendTest}
          </Button>
        </div>
        <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2"><FileDown className="w-5 h-5 text-blue-500" />{t.health.export}</h3>
            <p className="text-xs text-[var(--app-muted)] mt-2">{t.health.exportDesc}</p>
          </div>
          <Button onClick={onExport} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold w-full mt-4">{t.health.export}</Button>
        </div>
        <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="font-bold text-[var(--app-text)] flex items-center gap-2"><FileUp className="w-5 h-5 text-purple-500" />{t.health.import}</h3>
            <p className="text-xs text-[var(--app-muted)] mt-2">{t.health.importDesc}</p>
          </div>
          <div className="relative mt-4">
            <input type="file" accept=".json" onChange={onImport} disabled={readOnly} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
            <Button disabled={readOnly} className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold w-full">{t.health.import}</Button>
          </div>
        </div>
      </div>
      {healthStatus?.warnings && healthStatus.warnings.length > 0 && (
        <div className="p-5 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 space-y-3">
          <h4 className="font-bold text-yellow-500 flex items-center gap-2 text-sm"><AlertTriangle className="w-5 h-5" />{t.health.warnings}</h4>
          <ul className="list-disc list-inside text-xs text-[var(--app-text)] space-y-1.5">
            {healthStatus.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
