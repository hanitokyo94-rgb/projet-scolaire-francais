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
import { PageShell, PageHeader, SectionCard, SaveBar, ProLockedArea, ProLockedTitle, ProLockedControl } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import {
  defaultSuggestionSettings,
  mergeSuggestionSettings,
  SUGGESTION_STATUSES,
  SUGGESTION_TEMPLATE_VARS,
  type SuggestionSettings,
  type SuggestionStatus,
} from "@shared/config/suggestions-defaults";
import {
  FieldShell,
  FieldLabel,
  Segmented,
  NumberField,
  ColorField,
  EmojiChips,
  StringChips,
  ToggleRow,
} from "./settings-ui";
import { SuggestionsOverview } from "./stats";

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "الاقتراحات",
    desc: "نظام الاقتراحات — القنوات، الصلاحيات، التصويت، الألوان، والإجراءات التلقائية",
    active: "نشط",
    disabled: "معطل",
    chooseChannel: "اختر قناة…",
    chooseRole: "اختر دور…",
    searchChannels: "ابحث عن قناة…",
    searchRoles: "ابحث عن دور…",
    noResults: "لا توجد نتائج",
    everyone: "الجميع (بدون قيد)",
    saveSuccess: "تم حفظ إعدادات الاقتراحات بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    channels: {
      title: "القنوات",
      desc: "تحديد قنوات الاقتراحات، السجلات، والمراجعة",
      suggestions: "قناة الاقتراحات",
      suggestionsHint: "القناة التي ستُنشر فيها الاقتراحات الجديدة",
      logs: "قناة السجلات",
      logsHint: "تُسجَّل فيها تغيّرات حالات الاقتراحات",
      review: "قناة المراجعة",
      reviewHint: "طابور مراجعة الفريق قبل نشر الاقتراح للعامة",
    },
    permissions: {
      title: "الصلاحيات",
      desc: "تحديد الأدوار المسؤولة عن الإدارة، الإرسال، والتصويت",
      management: "دور الإدارة",
      managementHint: "الدور الذي يقبل أو يرفض الاقتراحات ويدير النظام",
      submission: "دور الإرسال",
      submissionHint: "من يحق له إرسال الاقتراحات — اتركه فارغاً ليسمح للجميع",
      voting: "دور التصويت",
      votingHint: "من يحق له التصويت — اتركه فارغاً ليسمح للجميع",
    },
    features: {
      title: "الميزات",
      desc: "مفاتيح تفعيل وتعطيل سلوكيات النظام",
      type: "نوع الاقتراحات",
      typeHint: "عادي: بطاقة اقتراح مع التصويت — ثريدات: بطاقة مع رياكشنات محددة وثريد نقاش خاص لكل اقتراح يتكلم فيه صاحب الاقتراح مع مسؤولي الاقتراحات",
      typeNormal: "عادي",
      typeThreads: "ثريدات",
      review: "المراجعة",
      reviewHint: "مراجعة الاقتراح من قبل الفريق قبل نشره",
      anonymous: "عدم الكشف عن الهوية",
      anonymousHint: "إخفاء هوية صاحب الاقتراح عن الأعضاء",
      images: "إرفاق الصور",
      imagesHint: "السماح بإرفاق صور مع الاقتراح",
      threads: "إنشاء الخيوط",
      threadsHint: "إنشاء خيط نقاش تلقائي لكل اقتراح",
      dmUpdates: "تحديثات الرسائل الخاصة",
      dmUpdatesHint: "إبلاغ صاحب الاقتراح بالتحديثات عبر الرسائل الخاصة",
      forwarding: "تحويل الرسائل",
      forwardingHint: "تحويل رسائل الاقتراح بين القنوات عند تغيّر الحالة",
    },
    voting: {
      title: "التصويت",
      desc: "اختيار طريقة التصويت مع إدارة الرموز التعبيرية المستخدمة",
      method: "طريقة التصويت",
      methodHint: "التصويت عبر تفاعلات الرسائل أو عبر أزرار",
      reactions: "التفاعلات",
      buttons: "الأزرار",
      preset: "نمط التفاعلات",
      presetHint: "صحيح/خطأ (✅ ❌) أو لايك/ديسلايك (👍 👎) أو إيموجيات السيرفر المخصصة",
      presetCorrect: "صحيح / خطأ",
      presetLike: "لايك / ديسلايك",
      presetCustom: "مخصص",
      emojis: "الرموز التعبيرية المخصصة",
      emojisHint: "إيموجيات السيرفر المستخدمة عند اختيار مخصص — الإيموجي الأول هو تصويت المؤيد",
    },
    limits: {
      title: "الحدود",
      desc: "ضبط فترة الانتظار بين الاقتراحات، والحد الأدنى والأقصى لطول المحتوى",
      cooldown: "فترة الانتظار",
      cooldownHint: "المدة التي يجب أن ينتظرها العضو بين كل اقتراح والآخر",
      hours: "ساعة",
      minLen: "أدنى طول للمحتوى",
      minLenHint: "أقل عدد حروف مسموح لنص الاقتراح",
      maxLen: "أقصى طول للمحتوى",
      maxLenHint: "أكبر عدد حروف مسموح لنص الاقتراح",
      chars: "حرف",
    },
    colors: {
      title: "Colors",
      desc: "Customize thread colors for each suggestion status",
      statuses: {
        pending: "قيد الانتظار",
        approved: "مقبول",
        denied: "مرفوض",
        implemented: "منفّذ",
        considering: "قيد الدراسة",
      } as Record<SuggestionStatus, string>,
    },
    notifications: {
      title: "الإشعارات",
      desc: "تفعيل الإشعارات عند تغيّر حالة الاقتراح أو عند وصول عدد معين من الأصوات",
      onStatus: "تغيّر حالة الاقتراح",
      onStatusHint: "إشعار عند قبول أو رفض أو تنفيذ الاقتراح",
      onVotes: "وصول عدد الأصوات",
      onVotesHint: "إشعار عندما يبلغ الاقتراح عدداً معيناً من الأصوات",
      threshold: "عدد الأصوات المطلوب",
      thresholdHint: "العدد الذي يُشعَر عند بلوغه",
      votes: "صوت",
    },
    templates: {
      title: "القوالب",
      desc: "تخصيص نصوص وصيغ رسائل الخيوط لكل حالة اقتراح مع متغيرات ديناميكية",
      statusLabel: "الحالة",
      editorLabel: "نص الرسالة",
      editorHint: "اكتب نص رسالة الخيط لهذه الحالة",
      placeholders: "المتغيرات الديناميكية — اضغط للإدراج",
      varNames: {
        user: "اسم المستخدم",
        number: "رقم الاقتراح",
        content: "نص الاقتراح",
        server: "اسم السيرفر",
        votes: "عدد الأصوات",
      } as Record<string, string>,
      textareaPlaceholder: "اكتب القالب هنا…",
    },
    autoActions: {
      title: "الإجراءات التلقائية",
      desc: "قواعد تلقائية تُطبَّق على الاقتراحات وخيوطها",
      lockApprove: "قفل الخيط عند الاعتماد",
      lockApproveHint: "يُقفل خيط النقاش تلقائياً عند قبول الاقتراح",
      lockDeny: "قفل الخيط عند الرفض",
      lockDenyHint: "يُقفل خيط النقاش تلقائياً عند رفض الاقتراح",
      deleteLow: "حذف الاقتراحات منخفضة الأصوات",
      deleteLowHint: "حذف تلقائي للاقتراحات التي لم تبلغ أدنى الأصوات بعد مدة محددة",
      afterDays: "المدة قبل الحذف",
      days: "يوم",
      minVotes: "أدنى عدد أصوات",
      minVotesHint: "الاقتراحات التي لا تبلغ هذا العدد تُحذف تلقائياً",
      votes: "صوت",
    },
    leaderboard: {
      title: "لوحة الصدارة",
      desc: "تفعيل لوحة صدارة لأكثر الأعضاء تقديماً للاقتراحات المقبولة",
      enable: "تفعيل لوحة الصدارة",
      enableHint: "عرض ترتيب الأعضاء حسب عدد الاقتراحات المقبولة",
      channel: "قناة العرض",
      channelHint: "القناة التي تُعرض فيها لوحة الصدارة",
    },
    blacklist: {
      title: "القائمة السوداء",
      desc: "قائمة كلمات أو مستخدمين محظورين من إرسال الاقتراحات",
      words: "الكلمات المحظورة",
      users: "المستخدمون المحظورون",
      wordsPlaceholder: "أضف كلمة محظورة…",
      usersPlaceholder: "أضف معرف مستخدم…",
    },
  },
  en: {
    title: "Suggestions",
    desc: "Suggestions system — channels, permissions, voting, colors, and auto-actions",
    active: "Active",
    disabled: "Disabled",
    chooseChannel: "Select a channel…",
    chooseRole: "Select a role…",
    searchChannels: "Search channels…",
    searchRoles: "Search roles…",
    noResults: "No results",
    everyone: "Everyone (no restriction)",
    saveSuccess: "Suggestion settings saved successfully",
    saveError: "Failed to save settings",
    channels: {
      title: "Channels",
      desc: "Choose the suggestions, logs, and review channels",
      suggestions: "Suggestions channel",
      suggestionsHint: "Channel where new suggestions are posted",
      logs: "Logs channel",
      logsHint: "Suggestion status changes are logged here",
      review: "Review channel",
      reviewHint: "Staff review queue before a suggestion goes public",
    },
    permissions: {
      title: "Permissions",
      desc: "Choose the roles responsible for management, submission, and voting",
      management: "Management role",
      managementHint: "Role that can approve or deny suggestions and manage the system",
      submission: "Submission role",
      submissionHint: "Role allowed to submit suggestions — leave empty for everyone",
      voting: "Voting role",
      votingHint: "Role allowed to vote — leave empty for everyone",
    },
    features: {
      title: "Features",
      desc: "Toggles to enable or disable system behaviors",
      type: "Suggestion format",
      typeHint: "Normal: suggestion card with voting — Threads: card with preset reactions plus a dedicated discussion thread per suggestion where the author and suggestion staff can talk",
      typeNormal: "Normal",
      typeThreads: "Threads",
      review: "Review",
      reviewHint: "Suggestions require staff approval before going public",
      anonymous: "Anonymity",
      anonymousHint: "Hide the suggestion author's identity from members",
      images: "Image attachments",
      imagesHint: "Allow attaching images to suggestions",
      threads: "Thread creation",
      threadsHint: "Create a discussion thread for every suggestion",
      dmUpdates: "DM updates",
      dmUpdatesHint: "DM the author when their suggestion changes status",
      forwarding: "Message forwarding",
      forwardingHint: "Forward suggestion messages across channels on status change",
    },
    voting: {
      title: "Voting",
      desc: "Choose the voting method and manage the emojis used",
      method: "Voting method",
      methodHint: "Vote through message reactions or through buttons",
      reactions: "Reactions",
      buttons: "Buttons",
      preset: "Reaction preset",
      presetHint: "Correct/Incorrect (✅ ❌), Like/Dislike (👍 👎), or custom server emojis",
      presetCorrect: "Correct / Incorrect",
      presetLike: "Like / Dislike",
      presetCustom: "Custom",
      emojis: "Custom emojis",
      emojisHint: "Server emojis used when Custom is selected — the first emoji counts as the upvote",
    },
    limits: {
      title: "Limits",
      desc: "Set the cooldown between suggestions and the min/max content length",
      cooldown: "Cooldown",
      cooldownHint: "Wait time a member must observe between suggestions",
      hours: "hrs",
      minLen: "Minimum length",
      minLenHint: "Fewest characters allowed in the suggestion text",
      maxLen: "Maximum length",
      maxLenHint: "Most characters allowed in the suggestion text",
      chars: "chars",
    },
    colors: {
      title: "Colors",
      desc: "Customize thread colors for each suggestion status",
      statuses: {
        pending: "Pending",
        approved: "Approved",
        denied: "Denied",
        implemented: "Implemented",
        considering: "Considering",
      } as Record<SuggestionStatus, string>,
    },
    notifications: {
      title: "Notifications",
      desc: "Enable alerts when a suggestion changes status or reaches a certain vote count",
      onStatus: "Status changes",
      onStatusHint: "Notify when a suggestion is approved, denied, or implemented",
      onVotes: "Vote threshold",
      onVotesHint: "Notify when a suggestion reaches a certain number of votes",
      threshold: "Required vote count",
      thresholdHint: "The count that triggers the notification",
      votes: "votes",
    },
    templates: {
      title: "Templates",
      desc: "Customize thread message text and format per suggestion status with dynamic placeholders",
      statusLabel: "Status",
      editorLabel: "Message text",
      editorHint: "Compose the thread message for this status",
      placeholders: "Dynamic variables — click to insert",
      varNames: {
        user: "Username",
        number: "Suggestion number",
        content: "Suggestion text",
        server: "Server name",
        votes: "Vote count",
      } as Record<string, string>,
      textareaPlaceholder: "Write the template…",
    },
    autoActions: {
      title: "Auto-Actions",
      desc: "Automatic rules applied to suggestions and their threads",
      lockApprove: "Lock thread on approve",
      lockApproveHint: "The discussion thread is locked automatically when a suggestion is approved",
      lockDeny: "Lock thread on deny",
      lockDenyHint: "The discussion thread is locked automatically when a suggestion is denied",
      deleteLow: "Delete low-vote suggestions",
      deleteLowHint: "Automatically remove suggestions that never reached the minimum votes after a set period",
      afterDays: "Delete after",
      days: "days",
      minVotes: "Minimum votes",
      minVotesHint: "Suggestions below this vote count get deleted automatically",
      votes: "votes",
    },
    leaderboard: {
      title: "Leaderboard",
      desc: "Enable a leaderboard for members with the most accepted suggestions",
      enable: "Enable leaderboard",
      enableHint: "Rank members by their accepted suggestions",
      channel: "Display channel",
      channelHint: "Channel where the leaderboard is shown",
    },
    blacklist: {
      title: "Blacklist",
      desc: "Block words or users from sending suggestions",
      words: "Blocked words",
      users: "Blocked users",
      wordsPlaceholder: "Add a blocked word…",
      usersPlaceholder: "Add a user ID…",
    },
  },
} as const;

type Lang = keyof typeof T;

const CARD_ICON_COLOR = "#F97316";
const DIVIDER = { borderColor: "rgba(128,128,128,0.18)" };

/* ── page ─────────────────────────────────────────────────────────────── */

// /suggestion is a rooted section (like Tickets): ?tab=overview shows the
// live statistics + management surface, ?tab=settings shows the 11 config
// cards. Deep-linked from the sidebar tree children; defaults to overview.
export default function SuggestionsPage() {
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
  return tab === "settings" ? <SuggestionsSettingsTab /> : <SuggestionsOverview />;
}

function SuggestionsSettingsTab() {
  const { colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as Record<string, (typeof T)["en"]>)[lang] ?? T.en;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_suggestions");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<SuggestionSettings>({
    endpoint: `/suggestions/settings/${guildId}`,
    defaultData: defaultSuggestionSettings(),
    enabled: Boolean(guildId),
    normalize: mergeSuggestionSettings,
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

  const set = (updater: (c: SuggestionSettings) => SuggestionSettings) =>
    setConfig((c) => updater(c));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post("/suggestions/settings/update", { guildId, settings: config });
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
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <div className="space-y-6">
        <ChannelsCard {...ctx} channelSelect={channelSelect} />
        <PermissionsCard {...ctx} roleSelect={roleSelect} withEveryone={withEveryone} />
        <FeaturesCard {...ctx} />
        <VotingCard {...ctx} />
        <LimitsCard {...ctx} />
        <ColorsCard {...ctx} />
        <NotificationsCard {...ctx} />
        <TemplatesCard {...ctx} />
        <AutoActionsCard {...ctx} />
        <LeaderboardCard {...ctx} channelSelect={channelSelect} />
        <BlacklistCard {...ctx} />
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
  config: SuggestionSettings;
  set: (updater: (c: SuggestionSettings) => SuggestionSettings) => void;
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
        <FieldShell label={t.channels.suggestions} hint={t.channels.suggestionsHint}>
          <CustomSelect
            value={config.channels.suggestions ?? ""}
            onChange={(v) => set((c) => ({ ...c, channels: { ...c.channels, suggestions: v || null } }))}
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
        <div className="md:col-span-2">
          <FieldShell label={t.channels.review} hint={t.channels.reviewHint}>
            <CustomSelect
              value={config.channels.review ?? ""}
              onChange={(v) => set((c) => ({ ...c, channels: { ...c.channels, review: v || null } }))}
              disabled={readOnly}
              {...channelSelect}
            />
          </FieldShell>
        </div>
      </div>
    </SectionCard>
  );
}

/* ── 2. Permissions ───────────────────────────────────────────────────── */

function PermissionsCard({
  config,
  set,
  readOnly,
  t,
  roleSelect,
  withEveryone,
}: CardCtx & { roleSelect: SelectShared; withEveryone: (o: SelectOption[]) => SelectOption[] }) {
  return (
    <SectionCard
      title={t.permissions.title}
      description={t.permissions.desc}
      icon={<NucleoIcon name="tasks" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <FieldShell label={t.permissions.management} hint={t.permissions.managementHint}>
          <CustomSelect
            value={config.permissions.management ?? ""}
            onChange={(v) => set((c) => ({ ...c, permissions: { ...c.permissions, management: v || null } }))}
            disabled={readOnly}
            {...roleSelect}
          />
        </FieldShell>
        <FieldShell label={t.permissions.submission} hint={t.permissions.submissionHint}>
          <CustomSelect
            value={config.permissions.submission ?? ""}
            onChange={(v) => set((c) => ({ ...c, permissions: { ...c.permissions, submission: v || null } }))}
            disabled={readOnly}
            {...roleSelect}
            options={withEveryone(roleSelect.options)}
          />
        </FieldShell>
        <div className="md:col-span-2">
          <FieldShell label={t.permissions.voting} hint={t.permissions.votingHint}>
            <CustomSelect
              value={config.permissions.voting ?? ""}
              onChange={(v) => set((c) => ({ ...c, permissions: { ...c.permissions, voting: v || null } }))}
              disabled={readOnly}
              {...roleSelect}
              options={withEveryone(roleSelect.options)}
            />
          </FieldShell>
        </div>
      </div>
    </SectionCard>
  );
}

/* ── 3. Features ──────────────────────────────────────────────────────── */

function FeaturesCard({ config, set, readOnly, t }: CardCtx) {
  const f = config.features;
  // Admin-overridable gates (dormant while mode === "default").
  const { locked: anonymousLocked } = useGate("suggestions", "suggestions.anonymous", false);
  const { locked: threadsLocked } = useGate("suggestions", "suggestions.threads", false);
  const featuresLocked = anonymousLocked || threadsLocked;
  return (
    <SectionCard
      title={
        <ProLockedTitle locked={featuresLocked} feature={t.features.title} title={t.features.title} />
      }
      description={t.features.desc}
      icon={<NucleoIcon name="toggle" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="mb-4 pb-3 border-b border-dashed" style={{ borderColor: "rgba(128,128,128,0.18)" }}>
        <FieldShell label={t.features.type} hint={t.features.typeHint}>
          <Segmented
            value={config.type === "threads" ? "threads" : "normal"}
            onChange={(v) => set((c) => ({ ...c, type: v }))}
            disabled={readOnly}
            options={[
              { value: "normal" as const, label: t.features.typeNormal, icon: <NucleoIcon name="msgs" size={14} /> },
              { value: "threads" as const, label: t.features.typeThreads, icon: <NucleoIcon name="users" size={14} /> },
            ]}
          />
        </FieldShell>
      </div>
      <ToggleRow
        label={t.features.review}
        hint={t.features.reviewHint}
        checked={f.review}
        onChange={(v) => set((c) => ({ ...c, features: { ...c.features, review: v } }))}
        disabled={readOnly}
      />
      <ProLockedControl locked={anonymousLocked} feature="الاقتراحات المجهولة">
        <ToggleRow
          label={t.features.anonymous}
          hint={t.features.anonymousHint}
          checked={f.anonymous}
          onChange={(v) => set((c) => ({ ...c, features: { ...c.features, anonymous: v } }))}
          disabled={readOnly}
        />
      </ProLockedControl>
      <ToggleRow
        label={t.features.images}
        hint={t.features.imagesHint}
        checked={f.images}
        onChange={(v) => set((c) => ({ ...c, features: { ...c.features, images: v } }))}
        disabled={readOnly}
      />
      {config.type !== "threads" && (
        <ProLockedControl locked={threadsLocked} feature="مناقشة بالثريدات">
          <ToggleRow
            label={t.features.threads}
            hint={t.features.threadsHint}
            checked={f.threads}
            onChange={(v) => set((c) => ({ ...c, features: { ...c.features, threads: v } }))}
            disabled={readOnly}
          />
        </ProLockedControl>
      )}
      <ToggleRow
        label={t.features.dmUpdates}
        hint={t.features.dmUpdatesHint}
        checked={f.dmUpdates}
        onChange={(v) => set((c) => ({ ...c, features: { ...c.features, dmUpdates: v } }))}
        disabled={readOnly}
      />
      <ToggleRow
        label={t.features.forwarding}
        hint={t.features.forwardingHint}
        checked={f.forwarding}
        onChange={(v) => set((c) => ({ ...c, features: { ...c.features, forwarding: v } }))}
        disabled={readOnly}
        last
      />
    </SectionCard>
  );
}

/* ── 4. Voting ────────────────────────────────────────────────────────── */

function VotingCard({ config, set, readOnly, t, guildId }: CardCtx) {
  return (
    <SectionCard
      title={t.voting.title}
      description={t.voting.desc}
      icon={<NucleoIcon name="thumbs-up" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <FieldShell label={t.voting.method} hint={t.voting.methodHint}>
          <Segmented
            value={config.voting.method}
            onChange={(v) => set((c) => ({ ...c, voting: { ...c.voting, method: v } }))}
            disabled={readOnly || config.type === "threads"}
            options={[
              { value: "reactions" as const, label: t.voting.reactions, icon: <NucleoIcon name="thumbs-up" size={14} /> },
              { value: "buttons" as const, label: t.voting.buttons, icon: <NucleoIcon name="button" size={14} /> },
            ]}
          />
        </FieldShell>
        <FieldShell label={t.voting.preset} hint={t.voting.presetHint}>
          <Segmented
            value={config.voting.preset ?? "like"}
            onChange={(v) => set((c) => ({ ...c, voting: { ...c.voting, preset: v } }))}
            disabled={readOnly}
            options={[
              { value: "correct" as const, label: t.voting.presetCorrect, icon: <NucleoIcon name="clipboard-check" size={14} /> },
              { value: "like" as const, label: t.voting.presetLike, icon: <NucleoIcon name="thumbs-up" size={14} /> },
              { value: "custom" as const, label: t.voting.presetCustom, icon: <NucleoIcon name="face-grin" size={14} /> },
            ]}
          />
        </FieldShell>
        {config.voting.preset === "custom" && (
          <div className="md:col-span-2">
            <FieldShell label={t.voting.emojis} hint={t.voting.emojisHint}>
              <EmojiChips
                emojis={config.voting.emojis}
                onChange={(next) => set((c) => ({ ...c, voting: { ...c.voting, emojis: next } }))}
                disabled={readOnly}
                guildId={guildId}
              />
            </FieldShell>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

/* ── 5. Limits ────────────────────────────────────────────────────────── */

function LimitsCard({ config, set, readOnly, t }: CardCtx) {
  return (
    <SectionCard
      title={t.limits.title}
      description={t.limits.desc}
      icon={<NucleoIcon name="ruler-pen" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <FieldShell label={t.limits.cooldown} hint={t.limits.cooldownHint}>
          <NumberField
            value={config.limits.cooldownHours}
            min={0}
            max={720}
            suffix={t.limits.hours}
            onChange={(v) => set((c) => ({ ...c, limits: { ...c.limits, cooldownHours: v } }))}
            disabled={readOnly}
          />
        </FieldShell>
        <FieldShell label={t.limits.minLen} hint={t.limits.minLenHint}>
          <NumberField
            value={config.limits.minLength}
            min={0}
            max={2000}
            suffix={t.limits.chars}
            onChange={(v) => set((c) => ({ ...c, limits: { ...c.limits, minLength: v } }))}
            disabled={readOnly}
          />
        </FieldShell>
        <div className="md:col-span-2">
          <FieldShell label={t.limits.maxLen} hint={t.limits.maxLenHint}>
            <NumberField
              value={config.limits.maxLength}
              min={1}
              max={4000}
              suffix={t.limits.chars}
              onChange={(v) => set((c) => ({ ...c, limits: { ...c.limits, maxLength: v } }))}
              disabled={readOnly}
            />
          </FieldShell>
        </div>
      </div>
    </SectionCard>
  );
}

/* ── 6. Colors ────────────────────────────────────────────────────────── */

function ColorsCard({ config, set, readOnly, t }: CardCtx) {
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const { locked } = useGate("suggestions", "suggestions.statusColors", !planLoading && !hasProAccess);
  return (
    <SectionCard
      title={
        <ProLockedTitle locked={locked} feature={t.colors.title} title={t.colors.title} />
      }
      description={t.colors.desc}
      icon={<NucleoIcon name="color-palette" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <ProLockedArea locked={locked} feature={t.colors.title}>
      <div>
        {SUGGESTION_STATUSES.map((s, i) => (
          <div
            key={s}
            className={i === SUGGESTION_STATUSES.length - 1 ? "" : "pb-3 mb-3 border-b border-dashed"}
            style={DIVIDER}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: config.colors[s], boxShadow: "0 0 0 1px rgba(0,0,0,0.12)" }}
                />
                <FieldLabel label={t.colors.statuses[s]} />
              </div>
              <ColorField
                color={config.colors[s]}
                onChange={(hex) => set((c) => ({ ...c, colors: { ...c.colors, [s]: hex } } as SuggestionSettings["colors"]))}
                disabled={readOnly}
              />
            </div>
          </div>
        ))}
      </div>
      </ProLockedArea>
    </SectionCard>
  );
}

/* ── 7. Notifications ─────────────────────────────────────────────────── */

function NotificationsCard({ config, set, readOnly, t }: CardCtx) {
  const n = config.notifications;
  return (
    <SectionCard
      title={t.notifications.title}
      description={t.notifications.desc}
      icon={<NucleoIcon name="bell" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <ToggleRow
          label={t.notifications.onStatus}
          hint={t.notifications.onStatusHint}
          checked={n.onStatusChange}
          onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, onStatusChange: v } }))}
          disabled={readOnly}
        />
        <ToggleRow
          label={t.notifications.onVotes}
          hint={t.notifications.onVotesHint}
          checked={n.onVoteThreshold}
          onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, onVoteThreshold: v } }))}
          disabled={readOnly}
        />
      </div>
      {n.onVoteThreshold && (
        <div className="mt-4 max-w-xs">
          <FieldShell label={t.notifications.threshold} hint={t.notifications.thresholdHint}>
            <NumberField
              value={n.voteThreshold}
              min={1}
              max={100000}
              suffix={t.notifications.votes}
              onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, voteThreshold: v } }))}
              disabled={readOnly}
            />
          </FieldShell>
        </div>
      )}
    </SectionCard>
  );
}

/* ── 8. Templates ─────────────────────────────────────────────────────── */

function TemplatesCard({ config, set, readOnly, t, isAr }: CardCtx) {
  const { colors, isDark } = useAppTheme();
  // Admin-overridable gate (dormant while mode === "default").
  const { locked } = useGate("suggestions", "suggestions.templates", false);
  const [status, setStatus] = useState<SuggestionStatus>("pending");

  const statusOptions = useMemo<SelectOption[]>(
    () =>
      SUGGESTION_STATUSES.map((s) => ({
        value: s,
        label: t.colors.statuses[s],
        icon: (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ background: config.colors[s], boxShadow: "0 0 0 1px rgba(0,0,0,0.12)" }}
          />
        ),
      })),
    [t, config.colors],
  );

  const insertVar = (v: string) =>
    set((c) => ({
      ...c,
      templates: { ...c.templates, [status]: `${c.templates[status]}{${v}}` } as SuggestionSettings["templates"],
    }));

  return (
    <SectionCard
      title={
        <ProLockedTitle locked={locked} feature="قوالب الحالات" title={t.templates.title} />
      }
      description={t.templates.desc}
      icon={<NucleoIcon name="pen" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <ProLockedArea locked={locked} feature="قوالب الحالات">
      <div className="space-y-5">
        <div className="max-w-xs">
          <FieldShell label={t.templates.statusLabel}>
            <CustomSelect
              value={status}
              onChange={(v) => setStatus(v as SuggestionStatus)}
              options={statusOptions}
              searchable={false}
            />
          </FieldShell>
        </div>
        <FieldShell label={t.templates.editorLabel} hint={t.templates.editorHint}>
          <textarea
            value={config.templates[status]}
            onChange={(e) =>
              set((c) => ({
                ...c,
                templates: { ...c.templates, [status]: e.target.value } as SuggestionSettings["templates"],
              }))
            }
            rows={4}
            dir={isAr ? "rtl" : "ltr"}
            disabled={readOnly}
            placeholder={t.templates.textareaPlaceholder}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed outline-none transition-colors focus:border-[#5865F2]/60 resize-y disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          />
        </FieldShell>
        <div className="space-y-2">
          <p className="text-[11px] font-medium" style={{ color: colors.sub }}>
            {t.templates.placeholders}
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTION_TEMPLATE_VARS.map((v) => (
              <button
                key={v}
                type="button"
                disabled={readOnly}
                onClick={() => insertVar(v)}
                className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold transition-colors hover:bg-[#5865F2]/10 disabled:opacity-40"
                style={{
                  border: `1px solid ${colors.border}`,
                  color: "#F97316",
                  background: isDark ? "rgba(249,115,22,0.06)" : "rgba(249,115,22,0.04)",
                }}
              >
                {`{${v}}`}
                <span className="mx-1 opacity-60">·</span>
                <span style={{ color: colors.sub }}>{t.templates.varNames[v]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      </ProLockedArea>
    </SectionCard>
  );
}

/* ── 9. Auto-Actions ──────────────────────────────────────────────────── */

function AutoActionsCard({ config, set, readOnly, t }: CardCtx) {
  const a = config.autoActions;
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const { locked } = useGate("suggestions", "suggestions.autoActions", !planLoading && !hasProAccess);
  return (
    <SectionCard
      title={
        <ProLockedTitle locked={locked} feature={t.autoActions.title} title={t.autoActions.title} />
      }
      description={t.autoActions.desc}
      icon={<NucleoIcon name="bolt" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <ProLockedArea locked={locked} feature={t.autoActions.title}>
      <ToggleRow
        label={t.autoActions.lockApprove}
        hint={t.autoActions.lockApproveHint}
        checked={a.lockOnApprove}
        onChange={(v) => set((c) => ({ ...c, autoActions: { ...c.autoActions, lockOnApprove: v } }))}
        disabled={readOnly}
      />
      <ToggleRow
        label={t.autoActions.lockDeny}
        hint={t.autoActions.lockDenyHint}
        checked={a.lockOnDeny}
        onChange={(v) => set((c) => ({ ...c, autoActions: { ...c.autoActions, lockOnDeny: v } }))}
        disabled={readOnly}
      />
      <ToggleRow
        label={t.autoActions.deleteLow}
        hint={t.autoActions.deleteLowHint}
        checked={a.deleteLowVotes}
        onChange={(v) => set((c) => ({ ...c, autoActions: { ...c.autoActions, deleteLowVotes: v } }))}
        disabled={readOnly}
        last
      />
      {a.deleteLowVotes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mt-4 pt-4 border-t border-dashed" style={DIVIDER}>
          <FieldShell label={t.autoActions.afterDays}>
            <NumberField
              value={a.deleteAfterDays}
              min={1}
              max={365}
              suffix={t.autoActions.days}
              onChange={(v) => set((c) => ({ ...c, autoActions: { ...c.autoActions, deleteAfterDays: v } }))}
              disabled={readOnly}
            />
          </FieldShell>
          <FieldShell label={t.autoActions.minVotes} hint={t.autoActions.minVotesHint}>
            <NumberField
              value={a.minVotes}
              min={1}
              max={10000}
              suffix={t.autoActions.votes}
              onChange={(v) => set((c) => ({ ...c, autoActions: { ...c.autoActions, minVotes: v } }))}
              disabled={readOnly}
            />
          </FieldShell>
        </div>
      )}
      </ProLockedArea>
    </SectionCard>
  );
}

/* ── 10. Leaderboard ──────────────────────────────────────────────────── */

function LeaderboardCard({ config, set, readOnly, t, channelSelect }: CardCtx & { channelSelect: SelectShared }) {
  return (
    <SectionCard
      title={t.leaderboard.title}
      description={t.leaderboard.desc}
      icon={<NucleoIcon name="crown" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <ToggleRow
        label={t.leaderboard.enable}
        hint={t.leaderboard.enableHint}
        checked={config.leaderboard.enabled}
        onChange={(v) => set((c) => ({ ...c, leaderboard: { ...c.leaderboard, enabled: v } }))}
        disabled={readOnly}
      />
      {config.leaderboard.enabled && (
        <div className="mt-4 max-w-md">
          <FieldShell label={t.leaderboard.channel} hint={t.leaderboard.channelHint}>
            <CustomSelect
              value={config.leaderboard.channel ?? ""}
              onChange={(v) => set((c) => ({ ...c, leaderboard: { ...c.leaderboard, channel: v || null } }))}
              disabled={readOnly}
              {...channelSelect}
            />
          </FieldShell>
        </div>
      )}
    </SectionCard>
  );
}

/* ── 11. Blacklist ────────────────────────────────────────────────────── */

function BlacklistCard({ config, set, readOnly, t }: CardCtx) {
  const [tab, setTab] = useState<"words" | "users">("words");
  return (
    <SectionCard
      title={t.blacklist.title}
      description={t.blacklist.desc}
      icon={<NucleoIcon name="shield" size={20} />}
      iconColor={CARD_ICON_COLOR}
    >
      <div className="space-y-4">
        <Segmented
          value={tab}
          onChange={setTab}
          disabled={readOnly}
          options={[
            { value: "words" as const, label: t.blacklist.words },
            { value: "users" as const, label: t.blacklist.users },
          ]}
        />
        {tab === "words" ? (
          <StringChips
            items={config.blacklist.words}
            onChange={(next) => set((c) => ({ ...c, blacklist: { ...c.blacklist, words: next } }))}
            placeholder={t.blacklist.wordsPlaceholder}
            disabled={readOnly}
          />
        ) : (
          <StringChips
            items={config.blacklist.users}
            onChange={(next) => set((c) => ({ ...c, blacklist: { ...c.blacklist, users: next } }))}
            placeholder={t.blacklist.usersPlaceholder}
            disabled={readOnly}
          />
        )}
      </div>
    </SectionCard>
  );
}
