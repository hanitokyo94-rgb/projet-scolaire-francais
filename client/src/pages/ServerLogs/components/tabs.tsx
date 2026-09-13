import type { ReactNode } from "react";
import { Loader2, CheckCheck, X } from "lucide-react";
import { AlertTriangle, Ban, Bot, Clock, FileDown, FileUp, Globe, Hash, HeartPulse, LayoutTemplate, ListFilter, MessageSquare, Mic, Play, Radio, Server, ShieldAlert, SlidersHorizontal, Users, XCircle } from "@/components/ui/glass-icons";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { SectionCard, ProLockedArea, ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate } from "@/hooks/use-premium-gates";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  LogConfig,
  CHANNEL_CATEGORY_KEYS,
  EVENT_KEYS,
  LOG_PRESETS,
  EMBED_STYLE_OPTIONS,
  VERBOSITY_OPTIONS,
  TIME_FORMAT_OPTIONS,
  LOCALE_OPTIONS,
  SERVERLOGS_I18N,
  type ServerLogsLang,
} from "../constants";

interface Entity {
  id: string;
  name: string;
  type?: number;
  color?: number;
}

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
  const map: Record<number, string> = {
    0: isAr ? "قناة كتابية" : "Text",
    5: isAr ? "إعلانات" : "Announcement",
    10: isAr ? "ثريد إعلانات" : "Ann. Thread",
    11: isAr ? "ثريد عام" : "Public Thread",
    12: isAr ? "ثريد خاص" : "Private Thread",
    15: isAr ? "فورم" : "Forum",
  };
  const suffix = c.type != null && map[c.type] ? ` (${map[c.type]})` : "";
  return `# ${c.name}${suffix}`;
};

const CATEGORY_ICONS: Record<string, { icon: any; color: string }> = {
  members: { icon: Users, color: "#3b82f6" },
  messages: { icon: MessageSquare, color: "#10b981" },
  voice: { icon: Mic, color: "#8b5cf6" },
  server: { icon: Server, color: "#f59e0b" },
  automod: { icon: ShieldAlert, color: "#ef4444" },
};

// ─── General ───────────────────────────────────────────────────────────
export function GeneralTab({ config, setConfig, readOnly, t, isAr }: TabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* 1. Webhook Mode */}
      <SectionCard
        icon={<Radio className="w-4 h-4" />}
        iconColor="#f97316"
        title={t.general.webhookMode}
        description={t.general.webhookModeDesc}
        actions={
          <Switch
            checked={config.webhookMode}
            disabled={readOnly}
            onCheckedChange={(v) => setConfig((c) => ({ ...c, webhookMode: v }))}
            className="data-[state=checked]:bg-orange-500"
          />
        }
      >
        <div />
      </SectionCard>

      {/* 2. Ignore Bots */}
      <SectionCard
        icon={<Bot className="w-4 h-4" />}
        iconColor="#3b82f6"
        title={t.general.ignoreBots}
        description={t.general.ignoreBotsDesc}
        actions={
          <Switch
            checked={config.ignoreBots}
            disabled={readOnly}
            onCheckedChange={(v) => setConfig((c) => ({ ...c, ignoreBots: v }))}
            className="data-[state=checked]:bg-orange-500"
          />
        }
      >
        <div />
      </SectionCard>

      {/* 3. Embed Style */}
      <SectionCard
        icon={<LayoutTemplate className="w-4 h-4" />}
        iconColor="#a855f7"
        title={t.general.embedStyle}
        description={
          isAr
            ? "تحديد المظهر الجمالي وشكل رسائل اللوج في ديسكورد"
            : "Choose appearance style for embed logs in Discord"
        }
      >
        <div className="pt-2">
          <CustomSelect
            searchable={false}
            value={config.embedStyle}
            disabled={readOnly}
            options={EMBED_STYLE_OPTIONS}
            onChange={(v) => setConfig((c) => ({ ...c, embedStyle: v }))}
          />
        </div>
      </SectionCard>

      {/* 4. Verbosity */}
      <SectionCard
        icon={<SlidersHorizontal className="w-4 h-4" />}
        iconColor="#10b981"
        title={t.general.verbosity}
        description={
          isAr
            ? "تحديد كمية التفاصيل المعروضة في كل رسالة لوج"
            : "Detail level displayed in each log message"
        }
      >
        <div className="pt-2">
          <CustomSelect
            searchable={false}
            value={config.verbosity}
            disabled={readOnly}
            options={VERBOSITY_OPTIONS}
            onChange={(v) => setConfig((c) => ({ ...c, verbosity: v }))}
          />
        </div>
      </SectionCard>

      {/* 5. Time Format */}
      <SectionCard
        icon={<Clock className="w-4 h-4" />}
        iconColor="#eab308"
        title={t.general.timeFormat}
        description={
          isAr
            ? "تنسيق عرض التوقيت في حقول رسائل اللوج"
            : "Time display format in log embeds"
        }
      >
        <div className="pt-2">
          <CustomSelect
            searchable={false}
            value={config.timeFormat || "12h"}
            disabled={readOnly}
            options={TIME_FORMAT_OPTIONS}
            onChange={(v) => setConfig((c) => ({ ...c, timeFormat: v }))}
          />
        </div>
      </SectionCard>

      {/* 6. Locale */}
      <SectionCard
        icon={<Globe className="w-4 h-4" />}
        iconColor="#06b6d4"
        title={t.general.locale}
        description={
          isAr
            ? "اللغة المستخدمة في عناوين وحقول رسائل اللوج"
            : "Language used in log titles and fields"
        }
      >
        <div className="pt-2">
          <CustomSelect
            searchable={false}
            value={config.locale || "ar"}
            disabled={readOnly}
            options={LOCALE_OPTIONS}
            onChange={(v) => setConfig((c) => ({ ...c, locale: v }))}
          />
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Channels ──────────────────────────────────────────────────────────
export function ChannelsTab({ config, setConfig, channels, readOnly, t, isAr }: TabProps) {
  const { colors } = useAppTheme();
  const setTarget = (key: string, val: string) =>
    setConfig((c) => ({ ...c, channels: { ...c.channels, [key]: val || null } }));

  const options = (noneLabel: string, danger: boolean): SelectOption[] => [
    {
      value: "",
      label: noneLabel,
      icon: danger ? <Ban className="w-4 h-4 text-red-400" /> : undefined,
      isDanger: danger,
    },
    ...channels.map((c) => ({
      value: c.id,
      label: channelLabel(c, isAr),
      icon: <Hash className="w-4 h-4 text-muted-foreground" />,
    })),
  ];

  const advanced = config.showAdvancedChannels;
  const keys = advanced ? EVENT_KEYS : CHANNEL_CATEGORY_KEYS;
  // Advanced per-event channel mapping is Premium only — category mapping stays free.
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const { locked: advancedLocked } = useGate("logs", "logs.advancedMapping", !planLoading && !hasProAccess);

  return (
    <div className="space-y-6">
      {/* Advanced toggle header card */}
      <SectionCard
        icon={<SlidersHorizontal className="w-4 h-4" />}
        iconColor="#f97316"
        title={
          <ProLockedTitle
            locked={advancedLocked}
            feature={isAr ? "تخصيص القنوات المتقدم — بريميوم فقط" : "Advanced Channel Mapping — Premium only"}
            title={isAr ? "تخصيص القنوات المتقدم" : "Advanced Channel Mapping"}
          />
        }
        description={
          isAr
            ? "تحديد قناة استقبال مخصصة لكل حدث فردي بدلاً من الفئات العامة."
            : "Set a custom logging channel per individual event type instead of broad categories."
        }
        actions={
          <ProLockedControl
            locked={advancedLocked}
            feature={isAr ? "تخصيص القنوات المتقدم — بريميوم فقط" : "Advanced Channel Mapping — Premium only"}
          >
            <Switch
              checked={advanced}
              disabled={readOnly}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, showAdvancedChannels: v }))}
              className="data-[state=checked]:bg-orange-500"
            />
          </ProLockedControl>
        }
      >
        <div />
      </SectionCard>

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: colors.sub }}>
          {t.channels.desc}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {keys.map((key) => {
          const configured = Boolean(config.channels[key]);
          const label = advanced
            ? t.events[key as keyof typeof t.events]
            : t.channels[key as keyof typeof t.channels];
          const hint = advanced
            ? isAr
              ? `تحديد قناة خاصة بحدث ${label}`
              : `Channel override for ${label}`
            : t.channels[`${key}Desc` as keyof typeof t.channels];

          const catMeta = CATEGORY_ICONS[key] || { icon: Hash, color: "#93939a" };
          const IconComp = catMeta.icon;

          return (
            <div
              key={key}
              className="p-5 rounded-2xl transition-all space-y-4 flex flex-col justify-between"
              style={{
                background: colors.card,
                border: `1px solid ${configured ? "rgba(255,255,255,0.18)" : colors.border}`,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className="flex items-center justify-center shrink-0 mt-0.5"
                    style={{ color: catMeta.color }}
                  >
                    <IconComp className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-semibold text-sm" style={{ color: colors.text }}>
                      {label}
                    </h4>
                    <p className="text-xs mt-0.5 leading-relaxed" style={{ color: colors.sub }}>
                      {hint}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    configured
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                      : "bg-secondary text-muted-foreground border-border/50"
                  }`}
                >
                  {configured ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Off")}
                </span>
              </div>

              <div className="pt-1">
                <CustomSelect
                  value={config.channels[key] || ""}
                  disabled={readOnly}
                  onChange={(v) => setTarget(key, v)}
                  options={
                    advanced
                      ? options(
                          isAr ? "➔ استخدام إعداد الفئة" : "➔ Fallback to category",
                          false,
                        )
                      : options(
                          isAr ? "معطل (لا توجد قناة)" : "Disabled (No Channel)",
                          true,
                        )
                  }
                  searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Events ────────────────────────────────────────────────────────────
export function EventsTab({ config, setConfig, readOnly, t, isAr }: TabProps) {
  const { colors } = useAppTheme();
  const toggle = (key: string) => {
    if (!readOnly) {
      setConfig((c) => ({ ...c, events: { ...c.events, [key]: !c.events[key] } }));
    }
  };

  const handleToggleAll = (enable: boolean) => {
    if (readOnly) return;
    const nextEvents: Record<string, boolean> = {};
    for (const k of EVENT_KEYS) {
      nextEvents[k] = enable;
    }
    setConfig((c) => ({ ...c, events: nextEvents }));
  };

  const activeCount = EVENT_KEYS.filter((k) => config.events[k]).length;

  return (
    <div className="space-y-6">
      {/* Header bar with counter and Enable All / Disable All buttons */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border"
        style={{ background: colors.card, borderColor: colors.border }}
      >
        <div>
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {t.events.desc}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {isAr
              ? `المفعل حالياً: ${activeCount} من أصل ${EVENT_KEYS.length} حدث`
              : `Active events: ${activeCount} of ${EVENT_KEYS.length}`}
          </p>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleToggleAll(true)}
              className="h-8 rounded-xl text-xs font-semibold gap-1.5 border-border/60 hover:border-border"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
              {isAr ? "تفعيل الكل" : "Enable All"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleToggleAll(false)}
              className="h-8 rounded-xl text-xs font-semibold gap-1.5 border-border/60 hover:border-border"
            >
              <XCircle className="w-3.5 h-3.5 text-muted-foreground" />
              {isAr ? "تعطيل الكل" : "Disable All"}
            </Button>
          </div>
        )}
      </div>

      {/* Grid of event toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {EVENT_KEYS.map((key) => {
          const isEnabled = Boolean(config.events[key]);
          return (
            <div
              key={key}
              onClick={() => toggle(key)}
              className="p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between select-none gap-3 hover:border-white/20 active:scale-[0.99]"
              style={{
                background: colors.card,
                borderColor: isEnabled ? "rgba(255,255,255,0.22)" : colors.border,
                opacity: isEnabled ? 1 : 0.75,
              }}
            >
              <span className="font-medium text-xs leading-relaxed" style={{ color: colors.text }}>
                {t.events[key as keyof typeof t.events]}
              </span>
              <Switch
                checked={isEnabled}
                onCheckedChange={() => toggle(key)}
                disabled={readOnly}
                className="data-[state=checked]:bg-orange-500 shrink-0 pointer-events-none"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Ignores ───────────────────────────────────────────────────────────
function IgnoreCard({
  title,
  hint,
  icon,
  iconColor,
  chips,
  options,
  addLabel,
  emptyLabel,
  searchPlaceholder,
  onAdd,
  onRemove,
  readOnly,
  isAr,
}: {
  title: string;
  hint: string;
  icon: ReactNode;
  iconColor: string;
  chips: { id: string; label: string }[];
  options: SelectOption[];
  addLabel: string;
  emptyLabel: string;
  searchPlaceholder: string;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  readOnly: boolean;
  isAr: boolean;
}) {
  const { colors } = useAppTheme();

  return (
    <SectionCard
      title={title}
      description={hint}
      icon={icon}
      iconColor={iconColor}
    >
      <div className="space-y-3 pt-2">
        <div
          className="flex flex-wrap gap-2 min-h-[48px] p-3 rounded-xl border transition-all"
          style={{
            background: "rgba(0,0,0,0.2)",
            borderColor: colors.border,
          }}
        >
          {chips.length === 0 ? (
            <span className="text-xs self-center" style={{ color: colors.sub }}>
              {isAr ? "لا توجد عناصر مضافة إلى قائمة الاستثناء." : "No items added to ignore list."}
            </span>
          ) : (
            chips.map((chip) => (
              <span
                key={chip.id}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors"
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {chip.label}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onRemove(chip.id)}
                    className="p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-red-400 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))
          )}
        </div>

        {!readOnly && (
          <CustomSelect
            value=""
            placeholder={addLabel}
            options={options}
            emptyLabel={emptyLabel}
            searchPlaceholder={searchPlaceholder}
            onChange={(v) => {
              if (v) onAdd(v);
            }}
          />
        )}
      </div>
    </SectionCard>
  );
}

export function IgnoresTab({ config, setConfig, channels, roles, readOnly, t, isAr }: TabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <IgnoreCard
        title={t.ignores.channels}
        hint={t.ignores.channelsDesc}
        icon={<ListFilter className="w-4 h-4" />}
        iconColor="#f59e0b"
        chips={config.ignoredChannels.map((id) => {
          const c = channels.find((ch) => ch.id === id);
          return { id, label: `# ${c ? c.name : id}` };
        })}
        options={channels
          .filter((c) => !config.ignoredChannels.includes(c.id))
          .map((c) => ({
            value: c.id,
            label: `# ${c.name}`,
            icon: <Hash className="w-4 h-4 text-muted-foreground" />,
          }))}
        addLabel={t.ignores.addChannel}
        emptyLabel={isAr ? "كل القنوات مضافة بالفعل" : "All channels already added"}
        searchPlaceholder={isAr ? "بحث عن قناة..." : "Search channels..."}
        onAdd={(id) =>
          setConfig((c) =>
            c.ignoredChannels.includes(id) ? c : { ...c, ignoredChannels: [...c.ignoredChannels, id] },
          )
        }
        onRemove={(id) =>
          setConfig((c) => ({ ...c, ignoredChannels: c.ignoredChannels.filter((x) => x !== id) }))
        }
        readOnly={readOnly}
        isAr={isAr}
      />

      <IgnoreCard
        title={t.ignores.roles}
        hint={t.ignores.rolesDesc}
        icon={<Users className="w-4 h-4" />}
        iconColor="#3b82f6"
        chips={config.ignoredRoles.map((id) => {
          const r = roles.find((ro) => ro.id === id);
          return { id, label: `@${r ? r.name : id}` };
        })}
        options={roles
          .filter((r) => !config.ignoredRoles.includes(r.id) && r.name !== "@everyone")
          .map((r) => ({
            value: r.id,
            label: `@${r.name}`,
            icon: (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: r.color
                    ? `#${r.color.toString(16).padStart(6, "0")}`
                    : "hsl(var(--muted-foreground))",
                }}
              />
            ),
          }))}
        addLabel={t.ignores.addRole}
        emptyLabel={isAr ? "كل الرتب مضافة بالفعل" : "All roles already added"}
        searchPlaceholder={isAr ? "بحث عن رتبة..." : "Search roles..."}
        onAdd={(id) =>
          setConfig((c) =>
            c.ignoredRoles.includes(id) ? c : { ...c, ignoredRoles: [...c.ignoredRoles, id] },
          )
        }
        onRemove={(id) =>
          setConfig((c) => ({ ...c, ignoredRoles: c.ignoredRoles.filter((x) => x !== id) }))
        }
        readOnly={readOnly}
        isAr={isAr}
      />
    </div>
  );
}

// ─── Presets ───────────────────────────────────────────────────────────
export function PresetsTab({
  setConfig,
  readOnly,
  t,
  onApplied,
  isAr,
}: TabProps & { onApplied: (key: string) => void }) {
  const { colors } = useAppTheme();
  // Preset profiles are admin-gated (dormant in default mode — no fallback lock).
  const { locked: presetsLocked } = useGate("logs", "logs.presets");

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: colors.sub }}>
        {t.presets.desc}
      </p>
      <ProLockedArea locked={presetsLocked} plan="PRO" feature="الإعدادات الجاهزة">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {LOG_PRESETS.map((preset) => (
          <div
            key={preset.key}
            className="p-5 rounded-2xl flex flex-col justify-between transition-all"
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="space-y-2">
              <h4 className="font-semibold text-sm" style={{ color: colors.text }}>
                {t.presets[preset.key as keyof typeof t.presets]}
              </h4>
              <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
                {t.presets[`${preset.key}Desc` as keyof typeof t.presets]}
              </p>
            </div>

            <button
              type="button"
              disabled={readOnly}
              onClick={() => {
                setConfig((c) => preset.apply(c));
                onApplied(preset.key);
              }}
              className="mt-5 w-full h-10 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: colors.text,
                color: colors.bg,
              }}
            >
              {t.presets.apply}
            </button>
          </div>
        ))}
      </div>
      </ProLockedArea>
    </div>
  );
}

// ─── Health / Diagnostics ────────────────────────────────────────────────
export function HealthTab({
  readOnly,
  t,
  healthStatus,
  isTesting,
  onTest,
  onExport,
  onImport,
  isAr,
}: TabProps & {
  healthStatus: { warnings?: string[] } | null;
  isTesting: boolean;
  onTest: () => void;
  onExport: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const { colors } = useAppTheme();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Test Log Card */}
        <div
          className="p-5 rounded-2xl flex flex-col justify-between transition-all"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(16,185,129,0.12)", color: "#10b981" }}
              >
                <HeartPulse className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm" style={{ color: colors.text }}>
                {t.health.statusOk}
              </h4>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {t.health.sendTestDesc}
            </p>
          </div>

          <button
            type="button"
            onClick={onTest}
            disabled={isTesting || readOnly}
            className="mt-5 w-full h-10 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
            style={{
              background: colors.text,
              color: colors.bg,
            }}
          >
            {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {t.health.sendTest}
          </button>
        </div>

        {/* Export Card */}
        <div
          className="p-5 rounded-2xl flex flex-col justify-between transition-all"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(59,130,246,0.12)", color: "#3b82f6" }}
              >
                <FileDown className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm" style={{ color: colors.text }}>
                {t.health.export}
              </h4>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {t.health.exportDesc}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={onExport}
            className="mt-5 w-full h-10 rounded-xl text-xs font-semibold border-border/60 hover:border-border"
          >
            {t.health.export}
          </Button>
        </div>

        {/* Import Card */}
        <div
          className="p-5 rounded-2xl flex flex-col justify-between transition-all"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(168,85,247,0.12)", color: "#a855f7" }}
              >
                <FileUp className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm" style={{ color: colors.text }}>
                {t.health.import}
              </h4>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {t.health.importDesc}
            </p>
          </div>

          <div className="relative mt-5">
            <input
              type="file"
              accept=".json"
              onChange={onImport}
              disabled={readOnly}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full disabled:cursor-not-allowed"
            />
            <Button
              type="button"
              variant="outline"
              disabled={readOnly}
              className="w-full h-10 rounded-xl text-xs font-semibold border-border/60 hover:border-border"
            >
              {t.health.import}
            </Button>
          </div>
        </div>
      </div>

      {healthStatus?.warnings && healthStatus.warnings.length > 0 && (
        <div
          className="p-5 rounded-2xl space-y-3"
          style={{
            background: "rgba(245,158,11,0.06)",
            border: "1px solid rgba(245,158,11,0.25)",
          }}
        >
          <h4 className="font-semibold text-amber-500 flex items-center gap-2 text-sm">
            <AlertTriangle className="w-4 h-4" />
            {t.health.warnings}
          </h4>
          <ul className="list-disc list-inside text-xs space-y-1.5" style={{ color: colors.text }}>
            {healthStatus.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
