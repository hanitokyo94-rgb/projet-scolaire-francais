import { useMemo, useState } from "react";
import { useParams, useSearch } from "wouter";

import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SectionCard, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import {
  defaultStarboardSettings,
  mergeStarboardSettings,
  STARBOARD_EMOJI_PRESETS,
  type StarboardSettings,
} from "@shared/config/starboard-defaults";
import {
  FieldShell,
  FieldLabel,
  NumberField,
  ColorField,
  EmojiChips,
  StringChips,
  ToggleRow,
} from "@/pages/SuggestionsSettings/settings-ui";
import { StarboardOverview } from "./stats";

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "لوحة النجوم",
    desc: "Starboard — أفضل رسائل السيرفر تُثبَّت تلقائياً في قناة النجوم عند بلوغها عدد النجوم المطلوب",
    active: "نشط",
    disabled: "معطل",
    chooseChannel: "اختر قناة…",
    chooseRole: "اختر دور…",
    searchChannels: "ابحث عن قناة…",
    searchRoles: "ابحث عن دور…",
    noResults: "لا توجد نتائج",
    everyone: "الجميع (بدون قيد)",
    saveSuccess: "تم حفظ إعدادات لوحة النجوم بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    channelRequired: "يجب اختيار قناة النجوم قبل التفعيل",
    channels: {
      title: "القنوات",
      desc: "قناة عرض بطاقات النجوم وقناة سجل الأحداث",
      starboard: "قناة النجوم",
      starboardHint: "القناة التي تُنشر فيها بطاقات الرسائل المميزة",
      logs: "قناة السجلات",
      logsHint: "تُسجَّل فيها أحداث النجوم (إضافة/إزالة/حذف) — اختيارية",
    },
    rules: {
      title: "قواعد النجوم",
      desc: "الإيموجي، الحد المطلوب، والقيود",
      emoji: "إيموجي النجمة",
      emojiHint: "التفاعل الذي يُحتسب نجمة — اختر من الأنماط الجاهزة",
      threshold: "الحد المطلوب",
      thresholdHint: "عدد النجوم اللازم لوصول الرسالة للوحة",
      stars: "نجمة",
      selfStar: "النجمة الذاتية",
      selfStarHint: "السماح لصاحب الرسالة بوضع نجمة على رسالته",
      botMessages: "رسائل البوتات",
      botMessagesHint: "تتبّع رسائل البوتات أيضاً",
      nsfw: "قنوات NSFW",
      nsfwHint: "السماح بتتبّع الرسائل في القنوات المحددة كـ NSFW",
      removeOnUnstar: "إزالة البطاقة عند انخفاض النجوم",
      removeOnUnstarHint: "تحذف البطاقة تلقائياً إذا نزلت الرسالة تحت الحد المطلوب",
    },
    restrictions: {
      title: "القيود",
      desc: "استثناء قنوات وأدوار، أو اشتراط دور للنجمة",
      ignoredChannels: "قنوات مستثناة",
      ignoredChannelsHint: "الرسائل في هذه القنوات لا تُتبَّع",
      ignoredChannelsPlaceholder: "أضف قناة…",
      ignoredRoles: "أدوار مستثناة",
      ignoredRolesHint: "رسائل حاملي هذه الأدوار لا تُتبَّع",
      ignoredRolesPlaceholder: "أضف دوراً…",
      requiredColor: "دور مطلوب للنجمة",
      requiredColorHint: "فقط حاملو هذا الدور يمكنهم وضع النجمة — اتركه فارغاً للجميع",
    },
    display: {
      title: "شكل البطاقة",
      desc: "الألوان، العتبة المتقدمة، وعناصر العرض",
      color: "لون البطاقة",
      colorHint: "لون شريط الإيمبد الافتراضي",
      colorHigh: "لون العتبة المتقدمة",
      colorHighHint: "يتحول لهذا اللون عند بلوغ عدد النجوم المتقدم",
      highThreshold: "العتبة المتقدمة",
      highThresholdHint: "عدد النجوم الذي يفعّل اللون المتقدم",
      stars: "نجمة",
      showAuthor: "إظهار الكاتب",
      showAuthorHint: "عرض اسم صاحب الرسالة الأصلية على البطاقة",
      showChannel: "إظهار القناة",
      showChannelHint: "عرض القناة التي نُشرت فيها الرسالة",
      showTimestamp: "إظهار الوقت",
      showTimestampHint: "عرض وقت إرسال الرسالة الأصلية",
      jumpLink: "زر الانتقال",
      jumpLinkHint: "إضافة زر للانتقال إلى الرسالة الأصلية",
      maxEmbeds: "أقصى مرفقات",
      maxEmbedsHint: "عدد الصور/المرفقات المعاد تضمينها في البطاقة (0-4)",
    },
    rewards: {
      title: "مكافأة التميّز",
      desc: "منح دور تلقائي لصاحب الرسالة عند وصولها للوحة",
      enable: "تفعيل المكافأة",
      enableHint: "منح الدور تلقائياً عند وصول الرسالة للوحة",
      role: "الدور الممنوح",
      roleHint: "الدور الذي يحصل عليه صاحب الرسالة المميزة",
      removeAfter: "إزالة الدور بعد",
      removeAfterHint: "يُزال الدور تلقائياً بعد هذه المدة (0 = يبقى دائماً)",
      hours: "ساعة",
      keep: "يبقى دائماً",
    },
  },
  en: {
    title: "Starboard",
    desc: "Starboard — the server's best messages get pinned automatically to the star channel when they reach the required star count",
    active: "Active",
    disabled: "Disabled",
    chooseChannel: "Select a channel…",
    chooseRole: "Select a role…",
    searchChannels: "Search channels…",
    searchRoles: "Search roles…",
    noResults: "No results",
    everyone: "Everyone (no restriction)",
    saveSuccess: "Starboard settings saved successfully",
    saveError: "Failed to save settings",
    channelRequired: "Pick a starboard channel before enabling",
    channels: {
      title: "Channels",
      desc: "Star card display channel and audit log channel",
      starboard: "Starboard channel",
      starboardHint: "Channel where starred message cards are posted",
      logs: "Logs channel",
      logsHint: "Star events (add/remove/delete) are logged here — optional",
    },
    rules: {
      title: "Star Rules",
      desc: "Emoji, threshold, and constraints",
      emoji: "Star emoji",
      emojiHint: "The reaction counted as a star — pick from presets",
      threshold: "Threshold",
      thresholdHint: "Stars needed for a message to hit the board",
      stars: "stars",
      selfStar: "Self-star",
      selfStarHint: "Allow the author to star their own message",
      botMessages: "Bot messages",
      botMessagesHint: "Track bot messages too",
      nsfw: "NSFW channels",
      nsfwHint: "Track messages in channels marked NSFW",
      removeOnUnstar: "Remove card on unstar",
      removeOnUnstarHint: "The card is deleted automatically when the message falls below the threshold",
    },
    restrictions: {
      title: "Restrictions",
      desc: "Exclude channels and roles, or require a role to star",
      ignoredChannels: "Ignored channels",
      ignoredChannelsHint: "Messages in these channels are not tracked",
      ignoredChannelsPlaceholder: "Add a channel…",
      ignoredRoles: "Ignored roles",
      ignoredRolesHint: "Messages from holders of these roles are not tracked",
      ignoredRolesPlaceholder: "Add a role…",
      requiredColor: "Role required to star",
      requiredColorHint: "Only holders of this role can star — leave empty for everyone",
    },
    display: {
      title: "Card Display",
      desc: "Colors, high threshold, and display elements",
      color: "Card color",
      colorHint: "Default embed bar color",
      colorHigh: "High-threshold color",
      colorHighHint: "Switches to this color once the advanced star count is reached",
      highThreshold: "High threshold",
      highThresholdHint: "Star count that activates the advanced color",
      stars: "stars",
      showAuthor: "Show author",
      showAuthorHint: "Show the original message author on the card",
      showChannel: "Show channel",
      showChannelHint: "Show the channel the message was posted in",
      showTimestamp: "Show timestamp",
      showTimestampHint: "Show when the original message was sent",
      jumpLink: "Jump button",
      jumpLinkHint: "Add a button linking to the original message",
      maxEmbeds: "Max attachments",
      maxEmbedsHint: "Images/attachments re-embedded on the card (0-4)",
    },
    rewards: {
      title: "Excellence Reward",
      desc: "Grant a role automatically to the author when a message hits the board",
      enable: "Enable reward",
      enableHint: "Grant the role automatically when a message hits the board",
      role: "Granted role",
      roleHint: "The role the starred-message author receives",
      removeAfter: "Remove after",
      removeAfterHint: "The role is removed automatically after this duration (0 = keep forever)",
      hours: "hrs",
      keep: "Keep forever",
    },
  },
} as const;

type Lang = keyof typeof T;

const CARD_ICON_COLOR = "#FACC15";

/* ── page ─────────────────────────────────────────────────────────────── */

// /starboard is a rooted section (like Suggestions): ?tab=overview shows the
// live statistics, ?tab=settings shows the config cards. Defaults to overview.
export default function StarboardPage() {
  const search = useSearch();
  const tab = useMemo(() => {
    try {
      return new URLSearchParams((search as string) || "").get("tab") === "settings"
        ? "settings"
        : "overview";
    } catch {
      return "overview";
    }
  }, [search]);
  return tab === "settings" ? <StarboardSettingsTab /> : <StarboardOverview />;
}

function StarboardSettingsTab() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as unknown as Record<string, (typeof T)["en"]>)[lang] ?? T.en;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_suggestions");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<StarboardSettings>({
    endpoint: `/servers/${guildId}/starboard/settings`,
    defaultData: defaultStarboardSettings(),
    enabled: Boolean(guildId),
    normalize: mergeStarboardSettings,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);

  const channelOptions = useMemo<SelectOption[]>(
    () =>
      allChannels
        .filter((c) => [0, 5].includes(Number(c.type)))
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );
  const roleOptions = useMemo<SelectOption[]>(
    () => roles.map((r) => ({ value: r.id, label: r.name })),
    [roles],
  );
  const withEveryone = (opts: SelectOption[]): SelectOption[] => [
    { value: "", label: t.everyone },
    ...opts,
  ];

  const set = (updater: (c: StarboardSettings) => StarboardSettings) =>
    setConfig((c) => updater(c));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    if (config.enabled && !config.channels.starboard) {
      toast({ variant: "destructive", title: "Error", description: t.channelRequired });
      return;
    }
    setIsSaving(true);
    try {
      await api.post(`/servers/${guildId}/starboard/settings`, { guildId, settings: config });
      commit(config);
      commitDirty(config);
      toast({ title: t.saveSuccess });
    } catch {
      toast({ variant: "destructive", title: "Error", description: t.saveError });
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => {
    if (initial) setConfig(() => initial);
  };

  if (loading || guildDataLoading) return <PageShell loading />;

  const ctx: CardCtx = { config, set, readOnly, t, isAr, guildId };
  const channelSelect: SelectShared = {
    options: channelOptions,
    placeholder: t.chooseChannel,
    searchPlaceholder: t.searchChannels,
    emptyLabel: t.noResults,
  };
  const roleSelect: SelectShared = {
    options: roleOptions,
    placeholder: t.chooseRole,
    searchPlaceholder: t.searchRoles,
    emptyLabel: t.noResults,
  };

  return (
    <PageShell>
      <PageHeader
        title={t.title}
        description={t.desc}
        actions={
          <div className="flex items-center gap-2">
            <span
              className="font-semibold text-xs"
              style={{ color: config.enabled ? colors.text : colors.sub }}
            >
              {config.enabled ? t.active : t.disabled}
            </span>
            <Switch
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(v) => set((c) => ({ ...c, enabled: v }))}
              className="data-[state=checked]:bg-[#FACC15]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <div className="space-y-6">
        <ChannelsCard {...ctx} channelSelect={channelSelect} />
        <RulesCard {...ctx} />
        <RestrictionsCard {...ctx} channelSelect={channelSelect} roleSelect={roleSelect} withEveryone={withEveryone} />
        <DisplayCard {...ctx} />
        <RewardsCard {...ctx} roleSelect={roleSelect} />
      </div>

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}

/* ── shared card plumbing ─────────────────────────────────────────────── */

interface SelectShared {
  options: SelectOption[];
  placeholder: string;
  searchPlaceholder: string;
  emptyLabel: string;
}

interface CardCtx {
  config: StarboardSettings;
  set: (updater: (c: StarboardSettings) => StarboardSettings) => void;
  readOnly: boolean;
  t: (typeof T)["en"];
  isAr: boolean;
  guildId?: string;
}

/* ── 1. Channels ──────────────────────────────────────────────────────── */

function ChannelsCard({ config, set, readOnly, t, channelSelect }: CardCtx & { channelSelect: SelectShared }) {
  return (
    <SectionCard
      title={t.channels.title}
      description={t.channels.desc}
      icon={<NucleoIcon name="msgs" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <FieldShell label={t.channels.starboard} hint={t.channels.starboardHint}>
          <CustomSelect
            value={config.channels.starboard ?? ""}
            onChange={(v) => set((c) => ({ ...c, channels: { ...c.channels, starboard: v || null } }))}
            disabled={readOnly}
            {...channelSelect}
          />
        </FieldShell>
        <FieldShell label={t.channels.logs} hint={t.channels.logsHint}>
          <CustomSelect
            value={config.channels.logs ?? ""}
            onChange={(v) => set((c) => ({ ...c, channels: { ...c.channels, logs: v || null } }))}
            disabled={readOnly}
            {...channelSelect}
          />
        </FieldShell>
      </div>
    </SectionCard>
  );
}

/* ── 2. Rules ─────────────────────────────────────────────────────────── */

function RulesCard({ config, set, readOnly, t, isAr, guildId }: CardCtx) {
  return (
    <SectionCard
      title={t.rules.title}
      description={t.rules.desc}
      icon={<NucleoIcon name="star" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="space-y-5">
        <FieldShell label={t.rules.emoji} hint={t.rules.emojiHint}>
          <EmojiChips
            emojis={[config.rules.emoji]}
            guildId={guildId}
            disabled={readOnly}
            onChange={(vals) => {
              const first = vals[0] ?? STARBOARD_EMOJI_PRESETS[0];
              set((c) => ({ ...c, rules: { ...c.rules, emoji: first } }));
            }}
          />
        </FieldShell>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          <FieldShell label={t.rules.threshold} hint={t.rules.thresholdHint}>
            <NumberField
              value={config.rules.threshold}
              min={1}
              max={100}
              suffix={t.rules.stars}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, threshold: v } }))}
            />
          </FieldShell>
          <div className="flex flex-col justify-end gap-3 pb-1">
            <ToggleRow
              label={t.rules.selfStar}
              hint={t.rules.selfStarHint}
              checked={config.rules.selfStar}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, selfStar: v } }))}
            />
            <ToggleRow
              label={t.rules.botMessages}
              hint={t.rules.botMessagesHint}
              checked={config.rules.botMessages}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, botMessages: v } }))}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
          <ToggleRow
            label={t.rules.nsfw}
            hint={t.rules.nsfwHint}
            checked={config.rules.nsfw}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, nsfw: v } }))}
          />
          <ToggleRow
            label={t.rules.removeOnUnstar}
            hint={t.rules.removeOnUnstarHint}
            checked={config.rules.removeOnUnstar}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, removeOnUnstar: v } }))}
          />
        </div>
      </div>
    </SectionCard>
  );
}

/* ── 3. Restrictions ──────────────────────────────────────────────────── */

function RestrictionsCard({
  config,
  set,
  readOnly,
  t,
  channelSelect,
  roleSelect,
  withEveryone,
}: CardCtx & { channelSelect: SelectShared; roleSelect: SelectShared; withEveryone: (o: SelectOption[]) => SelectOption[] }) {
  return (
    <SectionCard
      title={t.restrictions.title}
      description={t.restrictions.desc}
      icon={<NucleoIcon name="shield" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <FieldShell label={t.restrictions.ignoredChannels} hint={t.restrictions.ignoredChannelsHint}>
          <StringChips
            items={config.rules.ignoredChannels}
            placeholder={t.restrictions.ignoredChannelsPlaceholder}
            disabled={readOnly}
            onChange={(vals) => set((c) => ({ ...c, rules: { ...c.rules, ignoredChannels: vals } }))}
          />
        </FieldShell>
        <FieldShell label={t.restrictions.ignoredRoles} hint={t.restrictions.ignoredRolesHint}>
          <StringChips
            items={config.rules.ignoredRoles}
            placeholder={t.restrictions.ignoredRolesPlaceholder}
            disabled={readOnly}
            onChange={(vals) => set((c) => ({ ...c, rules: { ...c.rules, ignoredRoles: vals } }))}
          />
        </FieldShell>
        <div className="md:col-span-2">
          <FieldShell label={t.restrictions.requiredColor} hint={t.restrictions.requiredColorHint}>
            <CustomSelect
              value={config.rules.requiredColor ?? ""}
              onChange={(v) => set((c) => ({ ...c, rules: { ...c.rules, requiredColor: v || null } }))}
              disabled={readOnly}
              {...withEveryone(roleSelect.options)}
              placeholder={roleSelect.placeholder}
              searchPlaceholder={roleSelect.searchPlaceholder}
              emptyLabel={roleSelect.emptyLabel}
            />
          </FieldShell>
        </div>
      </div>
    </SectionCard>
  );
}

/* ── 4. Display ───────────────────────────────────────────────────────── */

function DisplayCard({ config, set, readOnly, t }: CardCtx) {
  return (
    <SectionCard
      title={t.display.title}
      description={t.display.desc}
      icon={<NucleoIcon name="pen" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5">
          <FieldShell label={t.display.color} hint={t.display.colorHint}>
            <ColorField
              color={config.display.color}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, display: { ...c.display, color: v } }))}
            />
          </FieldShell>
          <FieldShell label={t.display.colorHigh} hint={t.display.colorHighHint}>
            <ColorField
              color={config.display.colorHigh}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, display: { ...c.display, colorHigh: v } }))}
            />
          </FieldShell>
          <FieldShell label={t.display.highThreshold} hint={t.display.highThresholdHint}>
            <NumberField
              value={config.display.highThreshold}
              min={1}
              max={500}
              suffix={t.display.stars}
              disabled={readOnly}
              onChange={(v) => set((c) => ({ ...c, display: { ...c.display, highThreshold: v } }))}
            />
          </FieldShell>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
          <ToggleRow
            label={t.display.showAuthor}
            hint={t.display.showAuthorHint}
            checked={config.display.showAuthor}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, display: { ...c.display, showAuthor: v } }))}
          />
          <ToggleRow
            label={t.display.showChannel}
            hint={t.display.showChannelHint}
            checked={config.display.showChannel}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, display: { ...c.display, showChannel: v } }))}
          />
          <ToggleRow
            label={t.display.showTimestamp}
            hint={t.display.showTimestampHint}
            checked={config.display.showTimestamp}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, display: { ...c.display, showTimestamp: v } }))}
          />
          <ToggleRow
            label={t.display.jumpLink}
            hint={t.display.jumpLinkHint}
            checked={config.display.jumpLink}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, display: { ...c.display, jumpLink: v } }))}
          />
        </div>
        <FieldShell label={t.display.maxEmbeds} hint={t.display.maxEmbedsHint}>
          <NumberField
            value={config.display.maxEmbeds}
            min={0}
            max={4}
            disabled={readOnly}
            onChange={(v) => set((c) => ({ ...c, display: { ...c.display, maxEmbeds: v } }))}
          />
        </FieldShell>
      </div>
    </SectionCard>
  );
}

/* ── 5. Rewards ───────────────────────────────────────────────────────── */

function RewardsCard({
  config,
  set,
  readOnly,
  t,
  roleSelect,
}: CardCtx & { roleSelect: SelectShared }) {
  return (
    <SectionCard
      title={t.rewards.title}
      description={t.rewards.desc}
      icon={<NucleoIcon name="gift" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="space-y-5">
        <ToggleRow
          label={t.rewards.enable}
          hint={t.rewards.enableHint}
          checked={config.rewards.enabled}
          disabled={readOnly}
          onChange={(v) => set((c) => ({ ...c, rewards: { ...c.rewards, enabled: v } }))}
        />
        {config.rewards.enabled && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <FieldShell label={t.rewards.role} hint={t.rewards.roleHint}>
              <CustomSelect
                value={config.rewards.roleId ?? ""}
                onChange={(v) => set((c) => ({ ...c, rewards: { ...c.rewards, roleId: v || null } }))}
                disabled={readOnly}
                {...roleSelect}
              />
            </FieldShell>
            <FieldShell
              label={t.rewards.removeAfter}
              hint={t.rewards.removeAfterHint}
            >
              <NumberField
                value={config.rewards.removeAfterHours}
                min={0}
                max={720}
                suffix={config.rewards.removeAfterHours === 0 ? "" : t.rewards.hours}
                disabled={readOnly}
                onChange={(v) => set((c) => ({ ...c, rewards: { ...c.rewards, removeAfterHours: v } }))}
              />
            </FieldShell>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
