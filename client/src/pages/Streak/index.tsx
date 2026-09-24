// Streak — the /streak section: a dark, card-based member-streak &
// points-economy config page. Bold page title + faded gray subtitle, a
// partial-width main tab switcher (Activity | Rewards | Points |
// Leaderboard) with the active option raised, and a stack of rounded
// collapsible cards (small chevron at the trailing edge of each title):
//   Activity    — Active Day Definition (2×2 signal grid + IN PLAIN
//                 LANGUAGE box + numeric fields + words/characters
//                 segmented control), Qualification Rules (dual numeric
//                 fields + toggle + exclusion lists), Anti-Farm.
//   Rewards     — Milestone Days (removable capsules + add + counter),
//                 Milestone Role Rewards (empty state + dashed add +
//                 counter), Streak Freezes (auto-consumed explanation +
//                 side-by-side starting/max box + earn-with-points toggle
//                 + points cost), Notifications (dual toggles + announce
//                 channel), Visual Identity (nickname streak toggle).
//   Points      — How Points Are Earned (plain-language formula + dual
//                 numerics + weekend double toggle), What Points Can Be
//                 Spent On (icon rows with toggles + point costs), Points
//                 Balance & History (top holders + export ledger), plus
//                 the creative suite: Streak Vault, Point Decay
//                 Protection, Streak Gifting, Milestone Raffle, Points
//                 Shop Customization and Streak Squads.
//   Leaderboard — Streak Leaderboard (Current/Longest) and Points
//                 Leaderboard (All-Time/This Month), both with dashed
//                 empty states.
// Stored under streak_settings via /api/streak/*.
import { useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useParams } from "wouter";
import {
  ChevronDown,
  Flame,
  MessageSquare,
  Mic,
  HeartHandshake,
  Radio,
  Coins,
  Snowflake,
  ShieldQuestion,
  Timer,
  BadgeCheck,
  AtSign,
  Vault,
  Hourglass,
  Gift,
  Dices,
  Store,
  Users,
  Download,
  Trophy,
  Plus,
  X,
  Sparkles,
  BarChart3,
} from "lucide-react";

import { NucleoIcon } from "@/components/sidebar/nucleoIcons";

import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SaveBar, ProLockedArea, ProLockedTitle } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { FieldShell, Segmented, NumberField, ToggleRow } from "../SuggestionsSettings/settings-ui";
import {
  defaultStreakSettings,
  mergeStreakSettings,
  type StreakSettings,
} from "@shared/config/streak-defaults";

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "الستريك",
    desc: "نظام سلسلة النشاط والنقاط — حدد اليوم النشط، كافئ الإنجازات، وشغّل اقتصاد نقاط متكامل لأعضائك",
    active: "نشط",
    disabled: "معطل",
    saveSuccess: "تم حفظ إعدادات الستريك بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    tabs: { activity: "النشاط", rewards: "المكافآت", points: "النقاط", leaderboard: "الصدارة", panel: "لوحة ديسكورد" },
    panel: {
      title: "لوحة الستريك في ديسكورد",
      desc: "انشر لوحة تحكم Components V2 في روم من اختيارك — الأعضاء يشاهدون إحصائيات السيرفر ويتفاعلون بالأزرار والقوائم المنسدلة",
      channel: "روم اللوحة",
      channelHint: "اللوحة تُنشر في هذا الروم وتُستبدل تلقائياً عند كل تحديث — قائمة واحدة دائمة",
      style: "شكل التحكم",
      styleButtons: "أزرار",
      styleSelect: "قائمة منسدلة",
      styleMixed: "مختلط",
      controls: "أزرار التحكم",
      controlsHint: "اختر الإجراءات التي تظهر في اللوحة",
      deploy: "نشر اللوحة",
      deploying: "جارٍ النشر…",
      deploySuccess: "تم نشر لوحة الستريك في",
      deployNoChannel: "اختر روم اللوحة أولاً",
      deployError: "تعذّر نشر اللوحة",
      hint: "اضغط حفظ أولاً ثم انشر اللوحة",
      saved: "محفوظة",
      unsaved: "تغييرات غير محفوظة",
      controlLabels: { view: "سلسلتي", leaderboard: "الصدارة", shop: "المتجر", freeze: "التجميد", recovery: "الاستعادة", vault: "الخزنة", squads: "الفرق" },
      errors: {
        disabled: "النظام معطل — فعّله أولاً",
        no_channel: "اختر روم اللوحة واحفظ الإعدادات أولاً",
        channel_missing: "روم اللوحة غير موجود — تحقق من صلاحيات البوت",
        missing_permissions: "البوت لا يملك صلاحية الإرسال في ذلك الروم",
        timeout: "انتهت مهلة الرد من البوت — حاول مجدداً",
        bot_offline: "البوت غير متصل حالياً",
        deploy_failed: "فشل النشر — حاول مجدداً",
        guild_not_found: "السيرفر غير موجود لدى البوت",
      },
    },
    plainTitle: "بلغة مبسطة",
    activity: {
      dayTitle: "تعريف اليوم النشط",
      dayDesc: "ما الذي يعتبره النظام يوماً نشطاً للعضو — اختر إشارة واحدة أو أكثر",
      signalMessage: "رسالة",
      signalMessageDesc: "أي رسالة نصية في السيرفر",
      signalVoice: "صوت",
      signalVoiceDesc: "الدخول لقناة صوتية والبقاء فيها",
      signalReaction: "تفاعل",
      signalReactionDesc: "التفاعل على رسائل الآخرين",
      signalPresence: "الحالة",
      signalPresenceDesc: "ظهور العضو متصلاً في ذلك اليوم",
      minLength: "الحد الأدنى لطول الرسالة",
      minLengthHint: "الرسائل الأقصر من هذا الحد لا تُحسب كنشاط",
      plainDay: "يوم العضو يُحسب نشطاً إذا قام بأي من الإشارات المفعّلة أعلاه، بشرط أن تبلغ الرسالة الطول المحدد.",
      qualTitle: "قواعد التأهل",
      qualDesc: "شروط الحفاظ على السلسلة قيد التشغيل — الأسبوع هو وحدة القياس",
      minDays: "أقل أيام نشاط أسبوعياً",
      maxMissed: "أقصى أيام غياب مسموحة أسبوعياً",
      todayOnly: "يوم اليوم فقط يُحتسب",
      todayOnlyHint: "عند التفعيل لا يُحتسب النشاط بأثر رجعي",
      excludedTitle: "الاستثناءات",
      excludedDesc: "قنوات وأدوار مستثناة من حساب الستريك",
      roles: "أدوار مستثناة",
      channels: "قنوات مستثناة",
      rolesPh: "اختر دوراً لاستثنائه…",
      channelsPh: "اختر قناة لاستثنائها…",
      roomsTitle: "غرف الستريك",
      roomsDesc: "حدد رومات معيّنة يُحتسب فيها النشاط فقط — مثل روم ستريك بأسلوب سناب شات حيث يرسل الأعضاء صورهم يومياً. بدون تحديد يُحتسب النشاط في كل الرومات",
      roomsPh: "اختر روم الستريك…",
      roomsAll: "بدون تحديد — يُحتسب النشاط في كل الرومات",
      farmTitle: "مكافحة التلاعب",
      farmDesc: "حماية السلسلة من الحشو العشوائي والتكرار",
      maxPerDay: "أقصى رسائل تُحسب يومياً",
      ignoreEdits: "تجاهل تعديل الرسائل",
      ignoreBots: "تجاهل رسائل البوتات",
    },
    rewards: {
      daysTitle: "أيام الإنجازات",
      daysDesc: "أيام السلسلة التي تُطلق مكافأة — أضف أو احذف الأيام",
      daysUnit: "يوم",
      addDays: "أضف يوماً…",
      add: "إضافة",
      rolesTitle: "أدوار مكافأة الإنجازات",
      rolesDesc: "رتب يمنحها البوت تلقائياً عند بلوغ يوم معين",
      rolesEmpty: "لا توجد أدوار مكافأة بعد",
      rolesEmptyHint: "أضف أول مكافأة رتبة لتحفيز الأعضاء على الاستمرار",
      daysCol: "عند اليوم",
      roleCol: "الرتبة",
      freezesTitle: "تجميدات السلسلة",
      freezesDesc: "التجميد يُصرف تلقائياً لحماية سلسلة العضو عند تفويت يوم — لا يحتاج العضو لأي خطوة",
      freezesBoxStart: "التجميدات الافتتاحية",
      freezesBoxMax: "أقصى تجميدات يمكن لعضو حملها",
      starting: "التجميدات الافتتاحية",
      startingHint: "عدد التجميدات التي يبدأ بها كل عضو",
      maxHeld: "أقصى عدد محمَّل",
      maxHeldHint: "سقف تجميدات العضو الواحد في أي وقت",
      earnWithPoints: "اكتساب التجميدات بالنقاط",
      earnWithPointsHint: "يتيح للأعضاء استبدال نقاط الستريك بتجميدات إضافية",
      costPerFreeze: "تكلفة النقاط لكل تجميد",
      notifTitle: "الإشعارات",
      notifDesc: "متى يعلن البوت أحداث السلسلة",
      onMilestone: "إشعار عند بلوغ إنجاز",
      onLoss: "إشعار عند انقطاع السلسلة",
      channel: "قناة الإعلان",
      channelHint: "القناة التي تُنشر فيها إشعارات الإنجاز والانقطاع",
      visualTitle: "الهوية البصرية",
      visualDesc: "إظهار السلسلة بجانب اسم العضو",
      nickname: "إظهار الستريك بالكنية",
      nicknameHint: "يضيف البوت شعلة وعدد الأيام إلى كنية العضو تلقائياً",
    },
    points: {
      earnTitle: "كيف تُكتسب النقاط",
      earnDesc: "يحصل الأعضاء على نقاط الستريك تلقائياً مع نمو سلسلتهم — كلما طالت السلسلة زاد ما يكسبونه",
      plainPoints: "كل يوم نشط يمنح العضو النقاط المحددة، وعند بلوغ كل إنجاز يحصل على مكافأة نقاط إضافية تلقائياً.",
      perDay: "نقاط لكل يوم نشط",
      perMilestone: "نقاط مكافأة كل إنجاز",
      weekends: "نقاط مضاعفة في نهاية الأسبوع",
      weekendsHint: "يوم الجمعة والسبت يُحتسبان مضاعفين",
      spendTitle: "ماذا يمكن إنفاق النقاط عليه",
      spendDesc: "فعّل ما تريد وحدد تكلفة كل عنصر بالنقاط",
      recoveryTitle: "استرجاع ستريك منقطع",
      recoveryDesc: "استرجاع سلسلة منقطعة خلال مهلة محددة، بتكلفة تتناسب مع طول السلسلة المفقودة",
      extraFreezeTitle: "تجميد إضافي فوري",
      extraFreezeDesc: "شراء تجميد إضافي يُضاف مباشرة لرصيد العضو",
      multiplierTitle: "رمز مضاعف النقاط",
      multiplierDesc: "رمز يضاعف نقاط اليوم التالي فقط ثم يُستهلك",
      badgeTitle: "شارة حصرية",
      badgeDesc: "فتح شارة تظهر بجانب اسم العضو",
      flairTitle: "زخرفة الكنية",
      flairDesc: "إضافة رمز أو لقب مؤقت للكنية لمدة 24 ساعة",
      cost: "التكلفة",
      balanceTitle: "أرصدة النقاط والسجل",
      balanceDesc: "أعلى الأعضاء رصيداً من النقاط وسجل الكسب والإنفاق",
      topHolders: "أعلى حاملي النقاط",
      emptyHolders: "لا توجد نقاط مكتسبة بعد",
      emptyHoldersHint: "بمجرد تفعيل النظام سيتصدر الأعضاء النشطون هذه القائمة",
      exportLedger: "تصدير سجل النقاط",
      exported: "تم تصدير سجل النقاط",
      // creative suite
      vaultTitle: "خزنة الستريك",
      vaultDesc: "مساحة افتراضية يودع فيها العضو جزءاً من نقاطه لحمايتها من الإنفاق العرضي — تُفتح تلقائياً عند بلوغ إنجاز كبير",
      vaultUnlock: "تُفتح تلقائياً عند إنجاز",
      vaultUnit: "يوم",
      decayTitle: "حماية من تآكل النقاط",
      decayDesc: "خيار يجعل النقاط تتآكل ببطء إذا توقف العضو عن النشاط — لتحفيز الاستمرارية بدل التكديس فقط",
      decayEnabled: "تفعيل التآكل البطيء",
      decayRate: "نسبة التآكل الأسبوعية",
      decayUnit: "٪",
      giftingTitle: "إهداء النقاط",
      giftingDesc: "يسمح لعضو بإهداء جزء من نقاطه لعضو آخر كهدية دعم — مع حد أقصى يومي",
      dailyMax: "الحد اليومي للإهداء",
      raffleTitle: "سحب الإنجازات",
      raffleDesc: "كل ما يصل عضو لإنجاز يدخل تلقائياً بسحب أسبوعي على مكافأة نقاط إضافية يديرها البوت",
      weeklyReward: "مكافأة السحب الأسبوعي",
      shopTitle: "تخصيص متجر النقاط",
      shopDesc: "أضف عناصر مخصصة للمتجر — اسم ووصف وتكلفة نقاط وإجراء يدوي أو تلقائي",
      shopEmpty: "المتجر فارغ",
      shopEmptyHint: "أضف أول عنصر مخصص لأعضائك",
      itemName: "اسم العنصر",
      itemDesc: "الوصف",
      itemCost: "التكلفة",
      itemAction: "الإجراء",
      manual: "يدوي",
      auto: "تلقائي",
      squadsTitle: "فرق الستريك",
      squadsDesc: "تجميع الأعضاء بفرق صغيرة — مجموع نقاط الفريق يظهر بلوحة صدارة جماعية منفصلة لتحفيز روح الجماعة",
      squadsEnabled: "تفعيل الفرق",
      maxSize: "أقصى عدد أعضاء بالفريق",
      members: "أعضاء",
    },
    leaderboard: {
      streakTitle: "لوحة صدارة السلسلة",
      streakDesc: "ترتيب الأعضاء حسب طول سلسلتهم الحالية أو أطول سلسلة في تاريخ السيرفر",
      pointsTitle: "لوحة صدارة النقاط",
      pointsDesc: "نفس بنية لوحة السلسلة لكن بترتيب الأعضاء حسب رصيد النقاط المتراكم بدل طول السلسلة",
      current: "الحالية",
      longest: "الأطول",
      allTime: "كل العصور",
      thisMonth: "هذا الشهر",
      emptyStreak: "لا توجد سلاسل بعد",
      emptyStreakHint: "فعّل النظام وحدد اليوم النشط من تبويب النشاط لتبدأ السلاسل بالتراكم",
      emptyPoints: "لا توجد نقاط بعد",
      emptyPointsHint: "النقاط تتراكم تلقائياً مع كل يوم نشط — ستظهر هنا فور بدء الأعضاء",
      rank: "المركز",
      member: "العضو",
      streakCol: "السلسلة",
      pointsCol: "النقاط",
    },
  },
  en: {
    title: "Streak",
    desc: "Activity streak & points economy — define the active day, reward milestones, and run a full points economy for your members",
    active: "Active",
    disabled: "Disabled",
    saveSuccess: "Streak settings saved successfully",
    saveError: "Failed to save settings",
    tabs: { activity: "Activity", rewards: "Rewards", points: "Points", leaderboard: "Leaderboard", panel: "Discord Panel" },
    panel: {
      title: "Discord Streak Panel",
      desc: "Post a Components V2 control panel in a room of your choice — members see live server stats and interact through buttons and select menus",
      channel: "Panel room",
      channelHint: "The panel is posted in this room and replaced automatically on every update — always exactly one panel",
      style: "Controls layout",
      styleButtons: "Buttons",
      styleSelect: "Select menu",
      styleMixed: "Mixed",
      controls: "Controls",
      controlsHint: "Pick the actions shown on the panel",
      deploy: "Post panel",
      deploying: "Posting…",
      deploySuccess: "Streak panel posted in",
      deployNoChannel: "Pick the panel room first",
      deployError: "Failed to post the panel",
      hint: "Save first, then post the panel",
      saved: "Saved",
      unsaved: "Unsaved changes",
      controlLabels: { view: "My Streak", leaderboard: "Leaderboard", shop: "Shop", freeze: "Freeze", recovery: "Recovery", vault: "Vault", squads: "Squads" },
      errors: {
        disabled: "The system is disabled — enable it first",
        no_channel: "Pick the panel room and save settings first",
        channel_missing: "The panel room no longer exists — check the bot's access",
        missing_permissions: "The bot cannot send messages in that room",
        timeout: "The bot did not respond in time — try again",
        bot_offline: "The bot is currently offline",
        deploy_failed: "Post failed — try again",
        guild_not_found: "The server was not found by the bot",
      },
    },
    plainTitle: "In plain language",
    activity: {
      dayTitle: "Active Day Definition",
      dayDesc: "What the system counts as an active day for a member — pick one or more signals",
      signalMessage: "Message",
      signalMessageDesc: "Any text message sent in the server",
      signalVoice: "Voice",
      signalVoiceDesc: "Joining a voice channel and staying in it",
      signalReaction: "Reaction",
      signalReactionDesc: "Reacting to other members' messages",
      signalPresence: "Presence",
      signalPresenceDesc: "Member showing as online that day",
      minLength: "Minimum message length",
      minLengthHint: "Messages shorter than this do not count as activity",
      plainDay: "A member's day counts as active if they perform any of the enabled signals above, provided the message meets the required length.",
      qualTitle: "Qualification Rules",
      qualDesc: "Conditions for keeping the streak alive — the week is the unit of measure",
      minDays: "Minimum active days per week",
      maxMissed: "Maximum missed days per week",
      todayOnly: "Only today counts",
      todayOnlyHint: "When enabled, activity is never counted retroactively",
      excludedTitle: "Exceptions",
      excludedDesc: "Channels and roles excluded from streak counting",
      roles: "Excluded roles",
      channels: "Excluded channels",
      rolesPh: "Pick a role to exclude…",
      channelsPh: "Pick a channel to exclude…",
      roomsTitle: "Streak Rooms",
      roomsDesc: "Pick specific rooms where activity counts — like a Snapchat-style streak room where members drop their daily photos. Left empty, activity counts in every room",
      roomsPh: "Pick a streak room…",
      roomsAll: "Not set — activity counts in every room",
      farmTitle: "Anti-Farm",
      farmDesc: "Protect the streak from spam and repetition",
      maxPerDay: "Max messages counted per day",
      ignoreEdits: "Ignore message edits",
      ignoreBots: "Ignore bot messages",
    },
    rewards: {
      daysTitle: "Milestone Days",
      daysDesc: "Streak days that trigger a reward — add or remove days",
      daysUnit: "days",
      addDays: "Add a day…",
      add: "Add",
      rolesTitle: "Milestone Role Rewards",
      rolesDesc: "Roles the bot grants automatically when a milestone is reached",
      rolesEmpty: "No role rewards yet",
      rolesEmptyHint: "Add the first role reward to motivate members to keep going",
      daysCol: "At day",
      roleCol: "Role",
      freezesTitle: "Streak Freezes",
      freezesDesc: "A freeze is consumed automatically to protect a member's streak when a day is missed — no action needed from them",
      freezesBoxStart: "Starting freezes",
      freezesBoxMax: "Max freezes a member can hold",
      starting: "Starting freezes",
      startingHint: "Number of freezes every member starts with",
      maxHeld: "Maximum held",
      maxHeldHint: "Cap on freezes a single member can hold at any time",
      earnWithPoints: "Earn freezes with points",
      earnWithPointsHint: "Lets members trade streak points for extra freezes",
      costPerFreeze: "Points cost per freeze",
      notifTitle: "Notifications",
      notifDesc: "When the bot announces streak events",
      onMilestone: "Notify on milestone reached",
      onLoss: "Notify on streak loss",
      channel: "Announcement channel",
      channelHint: "Channel where milestone and loss notices are posted",
      visualTitle: "Visual Identity",
      visualDesc: "Show the streak next to the member's name",
      nickname: "Show streak in nickname",
      nicknameHint: "The bot automatically adds a flame and day count to the member's nickname",
    },
    points: {
      earnTitle: "How Points Are Earned",
      earnDesc: "Members earn Streak Points automatically as their streak grows — the longer the streak, the more they earn",
      plainPoints: "Every active day grants the member the configured points, and each milestone reached awards an automatic bonus.",
      perDay: "Points per active day",
      perMilestone: "Bonus points per milestone",
      weekends: "Double points on weekends",
      weekendsHint: "Friday and Saturday count double",
      spendTitle: "What Points Can Be Spent On",
      spendDesc: "Enable what you want and set the point cost for each item",
      recoveryTitle: "Streak Recovery",
      recoveryDesc: "Restore a broken streak within a grace window, at a cost scaling with the lost streak length",
      extraFreezeTitle: "Instant Extra Freeze",
      extraFreezeDesc: "Buy an extra freeze added straight to the member's balance",
      multiplierTitle: "Streak Multiplier Token",
      multiplierDesc: "Token that doubles the next day's points only, then is consumed",
      badgeTitle: "Custom Badge Unlock",
      badgeDesc: "Unlock a badge shown next to the member's name",
      flairTitle: "Nickname Flair",
      flairDesc: "Add a symbol or temporary title to the nickname for 24 hours",
      cost: "Cost",
      balanceTitle: "Points Balance & History",
      balanceDesc: "Top members by point balance and the earn/spend ledger",
      topHolders: "Top Point Holders",
      emptyHolders: "No points earned yet",
      emptyHoldersHint: "Once the system is on, active members will top this list",
      exportLedger: "Export Points Ledger",
      exported: "Points ledger exported",
      // creative suite
      vaultTitle: "Streak Vault",
      vaultDesc: "A virtual space where a member deposits part of their points to protect them from accidental spending — unlocks automatically at a major milestone",
      vaultUnlock: "Unlocks automatically at milestone",
      vaultUnit: "days",
      decayTitle: "Point Decay Protection",
      decayDesc: "Option that slowly decays points when a member goes inactive — encourages consistency over pure hoarding",
      decayEnabled: "Enable slow decay",
      decayRate: "Weekly decay rate",
      decayUnit: "%",
      giftingTitle: "Streak Gifting",
      giftingDesc: "Lets a member gift part of their points to another as a support gift — with a daily cap",
      dailyMax: "Daily gifting limit",
      raffleTitle: "Milestone Raffle",
      raffleDesc: "Every milestone a member reaches enters them into a weekly draw for a bonus point reward run by the bot",
      weeklyReward: "Weekly raffle reward",
      shopTitle: "Points Shop Customization",
      shopDesc: "Add custom shop items — name, description, point cost and a manual or automatic action",
      shopEmpty: "Shop is empty",
      shopEmptyHint: "Add the first custom item for your members",
      itemName: "Item name",
      itemDesc: "Description",
      itemCost: "Cost",
      itemAction: "Action",
      manual: "Manual",
      auto: "Automatic",
      squadsTitle: "Streak Squads",
      squadsDesc: "Group members into small squads — the team's total points appear on a separate group leaderboard to boost team spirit",
      squadsEnabled: "Enable squads",
      maxSize: "Max members per squad",
      members: "members",
    },
    leaderboard: {
      streakTitle: "Streak Leaderboard",
      streakDesc: "Rank members by their current streak or the longest streak in server history",
      pointsTitle: "Points Leaderboard",
      pointsDesc: "Same layout as the streak board but ranking members by accumulated point balance instead of streak length",
      current: "Current",
      longest: "Longest",
      allTime: "All-Time",
      thisMonth: "This Month",
      emptyStreak: "No streaks yet",
      emptyStreakHint: "Enable the system and define the active day from the Activity tab to start accumulating streaks",
      emptyPoints: "No points yet",
      emptyPointsHint: "Points build up automatically with every active day — they will appear here as soon as members start",
      rank: "Rank",
      member: "Member",
      streakCol: "Streak",
      pointsCol: "Points",
    },
  },
} as const;

type Lang = keyof typeof T;

/* ── collapsible card — small chevron at the trailing edge of the title ── */

function CollapsibleCard({
  title,
  description,
  icon,
  defaultOpen = true,
  counter,
  locked = false,
  feature,
  children,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  counter?: string;
  /** Free plan: golden Drox lock + frozen content (Premium only). */
  locked?: boolean;
  feature?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  return (
    <div className="p-5 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-4 text-start ${isAr ? "flex-row-reverse" : ""}`}
      >
        <div className={`flex items-start gap-3 min-w-0 ${isAr ? "flex-row-reverse text-right" : "text-left"}`}>
          {icon && (
            <span className="flex items-center justify-center shrink-0" style={{ color: colors.sub }}>
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                {locked && feature ? (
                  <ProLockedTitle locked={locked} feature={feature} title={title} />
                ) : (
                  title
                )}
              </h3>
              {counter && (
                <span
                  className="text-[10px] font-bold px-1.5 py-px rounded-full tabular-nums"
                  style={{ background: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)", color: colors.sub }}
                >
                  {counter}
                </span>
              )}
            </div>
            {description && <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>{description}</p>}
          </div>
        </div>
        <motion.span
          animate={{ rotate: open ? 0 : -90 }}
          transition={{ duration: 0.18 }}
          className="shrink-0 flex items-center"
          style={{ color: colors.sub }}
        >
          <ChevronDown size={16} />
        </motion.span>
      </button>
      {open && (
        <div className="mt-4">
          <ProLockedArea locked={locked} feature={feature}>
            {children}
          </ProLockedArea>
        </div>
      )}
    </div>
  );
}

/* ── "IN PLAIN LANGUAGE" explainer box ─────────────────────────────────── */

function PlainBox({ text }: { text: string }) {
  const { isDark, colors } = useAppTheme();
  return (
    <div
      className="rounded-xl p-3.5 flex items-start gap-2.5"
      style={{
        background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
        border: `1px dashed ${isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.20)"}`,
      }}
    >
      <span className="flex items-center justify-center shrink-0 mt-px" style={{ color: "currentColor", opacity: 0.75 }}>
        <Sparkles size={14} />
      </span>
      <div className="min-w-0">
        <div className="text-[10px] font-extrabold tracking-widest mb-1" style={{ color: colors.sub }}>
          IN PLAIN LANGUAGE
        </div>
        <p className="text-xs leading-relaxed" style={{ color: colors.text }}>{text}</p>
      </div>
    </div>
  );
}

/* ── pill capsule with remove (milestone days) ─────────────────────────── */

function DayCapsule({ days, onRemove, disabled }: { days: number; onRemove: () => void; disabled?: boolean }) {
  const { isDark, colors } = useAppTheme();
  return (
    <span
      className="h-9 pl-3 pr-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold tabular-nums"
      style={{
        background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
        border: `1px solid ${colors.border}`,
        color: colors.text,
      }}
    >
      <Flame size={13} style={{ color: colors.sub }} />
      {days}d
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`remove ${days}`}
        className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
        style={{ color: colors.sub }}
      >
        <X size={11} />
      </button>
    </span>
  );
}

/* ── spendable row: icon + title + description + toggle + cost field ───── */

function SpentRow({
  icon,
  title,
  description,
  spendable,
  onChange,
  costLabel,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  spendable: { enabled: boolean; cost: number };
  onChange: (next: { enabled: boolean; cost: number }) => void;
  costLabel: string;
  disabled?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  return (
    <div
      className="rounded-xl p-3.5 flex flex-col gap-3"
      style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${colors.border}` }}
    >
      <div className="flex items-start gap-3">
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ color: colors.text }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-xs" style={{ color: colors.text }}>{title}</div>
          <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: colors.sub }}>{description}</p>
        </div>
        <Switch
          checked={spendable.enabled}
          disabled={disabled}
          onCheckedChange={(v) => onChange({ ...spendable, enabled: v })}
          className="data-[state=checked]:bg-[#5865F2] shrink-0"
        />
      </div>
      {spendable.enabled && (
        <div className="w-40">
          <NumberField
            value={spendable.cost}
            onChange={(v) => onChange({ ...spendable, cost: v })}
            min={0}
            max={1000000}
            suffix={costLabel}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
}

/* ── dashed empty state ────────────────────────────────────────────────── */

function DashedEmpty({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  const { colors, isDark } = useAppTheme();
  return (
    <div
      className="rounded-xl py-8 px-4 flex flex-col items-center justify-center text-center gap-2"
      style={{ border: `1.5px dashed ${isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)"}` }}
    >
      <span style={{ color: colors.sub }}>{icon}</span>
      <div className="font-semibold text-xs" style={{ color: colors.text }}>{title}</div>
      <p className="text-[11px] max-w-xs leading-relaxed" style={{ color: colors.sub }}>{hint}</p>
    </div>
  );
}

/* ── page ─────────────────────────────────────────────────────────────── */

type MainTab = "activity" | "rewards" | "points" | "leaderboard" | "panel";

const SIGNALS = [
  { key: "message", Icon: MessageSquare },
  { key: "voice", Icon: Mic },
  { key: "reaction", Icon: HeartHandshake },
  { key: "presence", Icon: Radio },
] as const;

export default function StreakPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as Record<string, (typeof T)["ar"]>)[lang] ?? T.ar;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_streak");
  const { hasProAccess: streakPro, loading: streakPlanLoading } = useGuildPlan(guildId);
  const premiumLocked = !streakPlanLoading && !streakPro;
  const { locked: vaultLocked } = useGate("streak", "streak.vault", premiumLocked);
  const { locked: decayLocked } = useGate("streak", "streak.decay", premiumLocked);
  const { locked: giftingLocked } = useGate("streak", "streak.gifting", premiumLocked);
  const { locked: raffleLocked } = useGate("streak", "streak.raffle", premiumLocked);
  const { locked: shopLocked } = useGate("streak", "streak.shop", premiumLocked);
  const { locked: squadsLocked } = useGate("streak", "streak.squads", premiumLocked);
  // Admin-overridable gates (dormant while mode === "default").
  const { locked: milestoneRolesLocked } = useGate("streak", "streak.milestoneRoles", false);
  const { locked: freezesLocked } = useGate("streak", "streak.freezes", false);
  const { locked: antifarmLocked } = useGate("streak", "streak.antifarm", false);
  const { locked: lbPublishLocked } = useGate("streak", "streak.leaderboardPublish", false);

  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [tab, setTab] = useState<MainTab>("activity");
  const [newMilestone, setNewMilestone] = useState(30);
  const [lbMode, setLbMode] = useState<"current" | "longest">("current");
  const [pointsMode, setPointsMode] = useState<"alltime" | "month">("alltime");
  const [shopDraft, setShopDraft] = useState({ name: "", description: "", cost: 100, action: "manual" as "manual" | "auto" });
  const [rewardDraft, setRewardDraft] = useState({ days: 30, roleId: "" });

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<StreakSettings>({
    endpoint: `/streak/settings/${guildId}`,
    defaultData: defaultStreakSettings,
    enabled: Boolean(guildId),
    normalize: mergeStreakSettings,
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
  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r.name])), [roles]);

  const set = (updater: (c: StreakSettings) => StreakSettings) => setConfig((c) => updater(c));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post("/streak/settings/update", { guildId, settings: config });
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

  const deployPanel = async () => {
    if (!guildId || readOnly) return;
    if (!config.panel.channelId) {
      toast({ variant: "destructive", title: t.panel.deployNoChannel });
      return;
    }
    setDeploying(true);
    try {
      const res = await api.post("/streak/panel/deploy", { guildId });
      const chName = channelOptions.find((o) => o.value === res.data?.channelId)?.label || "";
      toast({ title: `${t.panel.deploySuccess} ${chName}` });
    } catch (e: unknown) {
      const errKey = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      const msg = (t.panel.errors as Record<string, string>)[errKey || ""] || t.panel.deployError;
      toast({ variant: "destructive", title: t.panel.deployError, description: msg });
    } finally {
      setDeploying(false);
    }
  };

  const addMilestoneDay = () => {
    const d = Math.max(2, Math.min(3650, Number(newMilestone) || 0));
    if (!d || config.milestoneDays.includes(d)) return;
    set((c) => ({ ...c, milestoneDays: [...c.milestoneDays, d].sort((a, b) => a - b) }));
  };

  const exportLedger = () => {
    const rows = [
      ["member_id", "points", "updated_at"],
      ...roles.slice(0, 0).map(() => ["", "", ""] as string[]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `points-ledger-${guildId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t.points.exported });
  };

  if (loading || guildDataLoading) return <PageShell loading />;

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

      {/* partial-width main tab switcher — active option raised + rounded */}
      <div
        className="inline-flex rounded-xl p-1 gap-1 max-w-[560px] w-full"
        style={{
          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.045)",
          border: `1px solid ${colors.border}`,
        }}
      >
        {(["activity", "rewards", "points", "leaderboard", "panel"] as const).map((k) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className="flex-1 h-9 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap"
              style={
                active
                  ? { background: colors.card, color: colors.text, border: `1px solid ${colors.border}`, boxShadow: "0 1px 5px rgba(0,0,0,0.22)" }
                  : { color: colors.sub, border: "1px solid transparent" }
              }
            >
              {t.tabs[k]}
            </button>
          );
        })}
      </div>

      {/* ══════════════════ ACTIVITY ══════════════════ */}
      {tab === "activity" && (
        <div className="space-y-6">
          {/* 1 — Active Day Definition */}
          <CollapsibleCard
            title={t.activity.dayTitle}
            description={t.activity.dayDesc}
            icon={<NucleoIcon name="flame" size={19} />}
          >
            <div className="space-y-4">
              {/* 2×2 signal grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {SIGNALS.map(({ key, Icon }) => {
                  const on = config.activeDay[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={readOnly}
                      onClick={() => set((c) => ({ ...c, activeDay: { ...c.activeDay, [key]: !on } }))}
                      className="rounded-xl p-3 text-start transition-all disabled:opacity-50"
                      style={{
                        background: on ? (isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.05)") : isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                        border: on ? (isDark ? "1.5px solid rgba(255,255,255,0.65)" : "1.5px solid rgba(0,0,0,0.55)") : `1px solid ${colors.border}`,
                      }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Icon size={15} style={{ color: on ? colors.text : colors.sub }} />
                        <span className="font-bold text-xs" style={{ color: on ? colors.text : colors.sub }}>
                          {t.activity[`signal${key[0].toUpperCase()}${key.slice(1)}` as keyof typeof t.activity] as string}
                        </span>
                      </div>
                      <p className="text-[10.5px] leading-relaxed" style={{ color: colors.sub }}>
                        {t.activity[`signal${key[0].toUpperCase()}${key.slice(1)}Desc` as keyof typeof t.activity] as string}
                      </p>
                    </button>
                  );
                })}
              </div>

              <PlainBox text={t.activity.plainDay} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <FieldShell label={t.activity.minLength} hint={t.activity.minLengthHint}>
                  <NumberField
                    value={config.activeDay.minLength}
                    onChange={(v) => set((c) => ({ ...c, activeDay: { ...c.activeDay, minLength: v } }))}
                    min={0}
                    max={9999}
                    disabled={readOnly}
                  />
                </FieldShell>
                <FieldShell label={isAr ? "وحدة العد" : "Counting unit"}>
                  <Segmented
                    value={config.activeDay.lengthUnit}
                    onChange={(v) => set((c) => ({ ...c, activeDay: { ...c.activeDay, lengthUnit: v } }))}
                    options={[
                      { value: "words", label: isAr ? "الكلمات" : "words" },
                      { value: "characters", label: isAr ? "الأحرف" : "characters" },
                    ]}
                    disabled={readOnly}
                    fullWidth
                  />
                </FieldShell>
              </div>
            </div>
          </CollapsibleCard>

          {/* 2 — Qualification Rules */}
          <CollapsibleCard
            title={t.activity.qualTitle}
            description={t.activity.qualDesc}
            icon={<NucleoIcon name="shield" size={19} />}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldShell label={t.activity.minDays}>
                  <NumberField
                    value={config.qualification.minActiveDaysPerWeek}
                    onChange={(v) => set((c) => ({ ...c, qualification: { ...c.qualification, minActiveDaysPerWeek: v } }))}
                    min={1}
                    max={7}
                    disabled={readOnly}
                  />
                </FieldShell>
                <FieldShell label={t.activity.maxMissed}>
                  <NumberField
                    value={config.qualification.maxMissedDaysPerWeek}
                    onChange={(v) => set((c) => ({ ...c, qualification: { ...c.qualification, maxMissedDaysPerWeek: v } }))}
                    min={0}
                    max={7}
                    disabled={readOnly}
                  />
                </FieldShell>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.activity.todayOnly}
                  hint={t.activity.todayOnlyHint}
                  checked={config.qualification.todayOnlyCounts}
                  onChange={(v) => set((c) => ({ ...c, qualification: { ...c.qualification, todayOnlyCounts: v } }))}
                  disabled={readOnly}
                />
              </div>

              {/* streak rooms — include list (Snapchat-style restricted rooms) */}
              <div className="space-y-2">
                <div className="font-semibold text-xs" style={{ color: colors.text }}>{t.activity.roomsTitle}</div>
                <p className="text-[11px]" style={{ color: colors.sub }}>{t.activity.roomsDesc}</p>
                <FieldShell label={t.activity.roomsTitle}>
                  <CustomSelect
                    value=""
                    onChange={(v) => {
                      if (!v || config.qualification.channels.includes(v)) return;
                      set((c) => ({ ...c, qualification: { ...c.qualification, channels: [...c.qualification.channels, v] } }));
                    }}
                    disabled={readOnly}
                    options={channelOptions.filter((o) => !config.qualification.channels.includes(o.value))}
                    placeholder={t.activity.roomsPh}
                    searchPlaceholder={t.activity.roomsPh}
                    emptyLabel={t.activity.roomsPh}
                  />
                </FieldShell>
                {config.qualification.channels.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {config.qualification.channels.map((id) => {
                      const ch = channelOptions.find((o) => o.value === id);
                      return (
                        <span
                          key={`room-${id}`}
                          className="h-7 pl-2.5 pr-1 rounded-full flex items-center gap-1 text-[11px] font-semibold"
                          style={{ background: isDark ? "rgba(240,178,50,0.10)" : "rgba(240,178,50,0.08)", border: "1px solid rgba(240,178,50,0.35)", color: colors.text }}
                        >
                          🔥 {ch?.label || id}
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => set((c) => ({ ...c, qualification: { ...c.qualification, channels: c.qualification.channels.filter((x) => x !== id) } }))}
                            className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
                            style={{ color: colors.sub }}
                          >
                            <X size={10} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] italic" style={{ color: colors.sub }}>{t.activity.roomsAll}</p>
                )}
              </div>

              {/* exclusion lists */}
              <div className="space-y-2">
                <div className="font-semibold text-xs" style={{ color: colors.text }}>{t.activity.excludedTitle}</div>
                <p className="text-[11px]" style={{ color: colors.sub }}>{t.activity.excludedDesc}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FieldShell label={t.activity.roles}>
                    <CustomSelect
                      value=""
                      onChange={(v) => {
                        if (!v || config.qualification.excludedRoles.includes(v)) return;
                        set((c) => ({ ...c, qualification: { ...c.qualification, excludedRoles: [...c.qualification.excludedRoles, v] } }));
                      }}
                      disabled={readOnly}
                      options={roleOptions.filter((o) => !config.qualification.excludedRoles.includes(o.value))}
                      placeholder={t.activity.rolesPh}
                      searchPlaceholder={t.activity.rolesPh}
                      emptyLabel={t.activity.rolesPh}
                    />
                  </FieldShell>
                  <FieldShell label={t.activity.channels}>
                    <CustomSelect
                      value=""
                      onChange={(v) => {
                        if (!v || config.qualification.excludedChannels.includes(v)) return;
                        set((c) => ({ ...c, qualification: { ...c.qualification, excludedChannels: [...c.qualification.excludedChannels, v] } }));
                      }}
                      disabled={readOnly}
                      options={channelOptions.filter((o) => !config.qualification.excludedChannels.includes(o.value))}
                      placeholder={t.activity.channelsPh}
                      searchPlaceholder={t.activity.channelsPh}
                      emptyLabel={t.activity.channelsPh}
                    />
                  </FieldShell>
                </div>
                {(config.qualification.excludedRoles.length > 0 || config.qualification.excludedChannels.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {config.qualification.excludedRoles.map((id) => (
                      <span
                        key={`r-${id}`}
                        className="h-7 pl-2.5 pr-1 rounded-full flex items-center gap-1 text-[11px] font-semibold"
                        style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        {roleMap.get(id) || id}
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => set((c) => ({ ...c, qualification: { ...c.qualification, excludedRoles: c.qualification.excludedRoles.filter((x) => x !== id) } }))}
                          className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
                          style={{ color: colors.sub }}
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                    {config.qualification.excludedChannels.map((id) => {
                      const ch = channelOptions.find((o) => o.value === id);
                      return (
                        <span
                          key={`c-${id}`}
                          className="h-7 pl-2.5 pr-1 rounded-full flex items-center gap-1 text-[11px] font-semibold"
                          style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}`, color: colors.text }}
                        >
                          {ch?.label || id}
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => set((c) => ({ ...c, qualification: { ...c.qualification, excludedChannels: c.qualification.excludedChannels.filter((x) => x !== id) } }))}
                            className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
                            style={{ color: colors.sub }}
                          >
                            <X size={10} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </CollapsibleCard>

          {/* 3 — Anti-Farm */}
          <CollapsibleCard
            title={t.activity.farmTitle}
            description={t.activity.farmDesc}
            icon={<NucleoIcon name="progress-bar" size={19} />}
            locked={antifarmLocked}
            feature="مكافحة التلاعب"
          >
            <div className="space-y-4">
              <FieldShell label={t.activity.maxPerDay}>
                <div className="w-48">
                  <NumberField
                    value={config.antiFarm.maxCountedPerDay}
                    onChange={(v) => set((c) => ({ ...c, antiFarm: { ...c.antiFarm, maxCountedPerDay: v } }))}
                    min={1}
                    max={500}
                    disabled={readOnly}
                  />
                </div>
              </FieldShell>
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.activity.ignoreEdits}
                  checked={config.antiFarm.ignoreEdits}
                  onChange={(v) => set((c) => ({ ...c, antiFarm: { ...c.antiFarm, ignoreEdits: v } }))}
                  disabled={readOnly}
                />
                <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
                <ToggleRow
                  label={t.activity.ignoreBots}
                  checked={config.antiFarm.ignoreBots}
                  onChange={(v) => set((c) => ({ ...c, antiFarm: { ...c.antiFarm, ignoreBots: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
            </div>
          </CollapsibleCard>
        </div>
      )}

      {/* ══════════════════ REWARDS ══════════════════ */}
      {tab === "rewards" && (
        <div className="space-y-6">
          {/* 4 — Milestone Days */}
          <CollapsibleCard
            title={t.rewards.daysTitle}
            description={t.rewards.daysDesc}
            icon={<NucleoIcon name="flame" size={19} />}
            counter={`${config.milestoneDays.length}`}
          >
            <div className="space-y-4">
              {config.milestoneDays.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {config.milestoneDays.map((d) => (
                    <DayCapsule
                      key={d}
                      days={d}
                      disabled={readOnly}
                      onRemove={() => set((c) => ({ ...c, milestoneDays: c.milestoneDays.filter((x) => x !== d) }))}
                    />
                  ))}
                </div>
              ) : (
                <DashedEmpty icon={<NucleoIcon name="flame" size={26} />} title={t.rewards.daysTitle} hint={t.rewards.daysDesc} />
              )}
              <div className="flex items-center gap-2">
                <div className="w-36">
                  <NumberField
                    value={newMilestone}
                    onChange={setNewMilestone}
                    min={2}
                    max={3650}
                    suffix={t.rewards.daysUnit}
                    disabled={readOnly}
                  />
                </div>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={addMilestoneDay}
                  className="h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-40 shrink-0"
                  style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
                >
                  <Plus size={14} />
                  {t.rewards.add}
                </button>
              </div>
            </div>
          </CollapsibleCard>

          {/* 5 — Milestone Role Rewards */}
          <CollapsibleCard
            title={t.rewards.rolesTitle}
            description={t.rewards.rolesDesc}
            icon={<NucleoIcon name="award" size={19} />}
            counter={`${config.milestoneRoles.length}`}
            defaultOpen={false}
            locked={milestoneRolesLocked}
            feature="أدوار الإنجازات"
          >
            <div className="space-y-4">
              {config.milestoneRoles.length === 0 ? (
                <DashedEmpty icon={<NucleoIcon name="award" size={26} />} title={t.rewards.rolesEmpty} hint={t.rewards.rolesEmptyHint} />
              ) : (
                <div className="space-y-2">
                  {config.milestoneRoles.map((mr) => (
                    <div
                      key={mr.id}
                      className="h-11 rounded-xl px-3 flex items-center justify-between gap-2"
                      style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${colors.border}` }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0"
                          style={{ background: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)", color: colors.text }}
                        >
                          {mr.days}d
                        </span>
                        <span className="text-xs font-semibold truncate" style={{ color: colors.text }}>
                          {roleMap.get(mr.roleId) || mr.roleId}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => set((c) => ({ ...c, milestoneRoles: c.milestoneRoles.filter((x) => x.id !== mr.id) }))}
                        className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30 shrink-0"
                        style={{ color: colors.sub }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {/* dashed add */}
              <div
                className="rounded-xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                style={{ border: `1.5px dashed ${isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)"}` }}
              >
                <div className="w-full sm:w-32">
                  <NumberField
                    value={rewardDraft.days}
                    onChange={(v) => setRewardDraft((d) => ({ ...d, days: v }))}
                    min={2}
                    max={3650}
                    suffix={t.rewards.daysUnit}
                    disabled={readOnly}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <CustomSelect
                    value={rewardDraft.roleId}
                    onChange={(v) => setRewardDraft((d) => ({ ...d, roleId: v || "" }))}
                    disabled={readOnly}
                    options={roleOptions}
                    placeholder={t.activity.rolesPh}
                    searchPlaceholder={t.activity.rolesPh}
                    emptyLabel={t.activity.rolesPh}
                  />
                </div>
                <button
                  type="button"
                  disabled={readOnly || !rewardDraft.roleId}
                  onClick={() => {
                    if (!rewardDraft.roleId) return;
                    set((c) => ({
                      ...c,
                      milestoneRoles: [
                        ...c.milestoneRoles,
                        { id: `mr-${Date.now()}`, days: Math.max(2, rewardDraft.days || 2), roleId: rewardDraft.roleId },
                      ].sort((a, b) => a.days - b.days),
                    }));
                    setRewardDraft({ days: 30, roleId: "" });
                  }}
                  className="h-10 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-40 shrink-0"
                  style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
                >
                  <Plus size={14} />
                  {t.rewards.add}
                </button>
              </div>
            </div>
          </CollapsibleCard>

          {/* 6 — Streak Freezes */}
          <CollapsibleCard
            title={t.rewards.freezesTitle}
            description={t.rewards.freezesDesc}
            icon={<NucleoIcon name="lock" size={19} />}
            defaultOpen={false}
            locked={freezesLocked}
            feature="تجميدات السلسلة"
          >
            <div className="space-y-4">
              {/* side-by-side explainer box */}
              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className="rounded-xl p-3 text-center"
                  style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
                >
                  <div className="text-[10px] font-bold tracking-wide mb-1" style={{ color: colors.sub }}>{t.rewards.freezesBoxStart}</div>
                  <div className="text-xl font-extrabold tabular-nums" style={{ color: colors.text }}>{config.freezes.starting}</div>
                </div>
                <div
                  className="rounded-xl p-3 text-center"
                  style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
                >
                  <div className="text-[10px] font-bold tracking-wide mb-1" style={{ color: colors.sub }}>{t.rewards.freezesBoxMax}</div>
                  <div className="text-xl font-extrabold tabular-nums" style={{ color: colors.text }}>{config.freezes.maxHeld}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldShell label={t.rewards.starting} hint={t.rewards.startingHint}>
                  <NumberField
                    value={config.freezes.starting}
                    onChange={(v) => set((c) => ({ ...c, freezes: { ...c.freezes, starting: v } }))}
                    min={0}
                    max={20}
                    disabled={readOnly}
                  />
                </FieldShell>
                <FieldShell label={t.rewards.maxHeld} hint={t.rewards.maxHeldHint}>
                  <NumberField
                    value={config.freezes.maxHeld}
                    onChange={(v) => set((c) => ({ ...c, freezes: { ...c.freezes, maxHeld: v } }))}
                    min={0}
                    max={50}
                    disabled={readOnly}
                  />
                </FieldShell>
              </div>

              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.rewards.earnWithPoints}
                  hint={t.rewards.earnWithPointsHint}
                  checked={config.freezes.earnWithPoints}
                  onChange={(v) => set((c) => ({ ...c, freezes: { ...c.freezes, earnWithPoints: v } }))}
                  disabled={readOnly}
                />
                {config.freezes.earnWithPoints && (
                  <>
                    <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
                    <div className="p-3.5 w-56">
                      <NumberField
                        value={config.freezes.pointsCostPerFreeze}
                        onChange={(v) => set((c) => ({ ...c, freezes: { ...c.freezes, pointsCostPerFreeze: v } }))}
                        min={0}
                        max={100000}
                        suffix={isAr ? "نقاط" : "points"}
                        disabled={readOnly}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </CollapsibleCard>

          {/* 7 — Notifications */}
          <CollapsibleCard
            title={t.rewards.notifTitle}
            description={t.rewards.notifDesc}
            icon={<NucleoIcon name="bell" size={19} />}
            defaultOpen={false}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.rewards.onMilestone}
                  checked={config.notifications.onMilestone}
                  onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, onMilestone: v } }))}
                  disabled={readOnly}
                />
                <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
                <ToggleRow
                  label={t.rewards.onLoss}
                  checked={config.notifications.onLoss}
                  onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, onLoss: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              <FieldShell label={t.rewards.channel} hint={t.rewards.channelHint}>
                <CustomSelect
                  value={config.notifications.channelId}
                  onChange={(v) => set((c) => ({ ...c, notifications: { ...c.notifications, channelId: v || "" } }))}
                  disabled={readOnly}
                  options={channelOptions}
                  placeholder={t.activity.channelsPh}
                  searchPlaceholder={t.activity.channelsPh}
                  emptyLabel={t.activity.channelsPh}
                />
              </FieldShell>
            </div>
          </CollapsibleCard>

          {/* 8 — Visual Identity */}
          <CollapsibleCard
            title={t.rewards.visualTitle}
            description={t.rewards.visualDesc}
            icon={<NucleoIcon name="award" size={19} />}
            defaultOpen={false}
          >
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
              <ToggleRow
                label={t.rewards.nickname}
                hint={t.rewards.nicknameHint}
                checked={config.visualIdentity.showInNickname}
                onChange={(v) => set((c) => ({ ...c, visualIdentity: { ...c.visualIdentity, showInNickname: v } }))}
                disabled={readOnly}
                last
              />
            </div>
          </CollapsibleCard>
        </div>
      )}

      {/* ══════════════════ POINTS ══════════════════ */}
      {tab === "points" && (
        <div className="space-y-6">
          {/* 9 — How Points Are Earned */}
          <CollapsibleCard
            title={t.points.earnTitle}
            description={t.points.earnDesc}
            icon={<NucleoIcon name="circle-coin" size={19} />}
          >
            <div className="space-y-4">
              <PlainBox text={t.points.plainPoints} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldShell label={t.points.perDay}>
                  <NumberField
                    value={config.points.perActiveDay}
                    onChange={(v) => set((c) => ({ ...c, points: { ...c.points, perActiveDay: v } }))}
                    min={0}
                    max={1000}
                    disabled={readOnly}
                  />
                </FieldShell>
                <FieldShell label={t.points.perMilestone}>
                  <NumberField
                    value={config.points.bonusPerMilestone}
                    onChange={(v) => set((c) => ({ ...c, points: { ...c.points, bonusPerMilestone: v } }))}
                    min={0}
                    max={100000}
                    disabled={readOnly}
                  />
                </FieldShell>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.weekends}
                  hint={t.points.weekendsHint}
                  checked={config.points.doubleWeekends}
                  onChange={(v) => set((c) => ({ ...c, points: { ...c.points, doubleWeekends: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
            </div>
          </CollapsibleCard>

          {/* 10 — What Points Can Be Spent On */}
          <CollapsibleCard
            title={t.points.spendTitle}
            description={t.points.spendDesc}
            icon={<NucleoIcon name="shopping" size={19} />}
          >
            <div className="space-y-2.5">
              <SpentRow
                icon={<NucleoIcon name="shield" size={16} />}
                title={t.points.recoveryTitle}
                description={t.points.recoveryDesc}
                spendable={config.spendables.streakRecovery}
                onChange={(next) => set((c) => ({ ...c, spendables: { ...c.spendables, streakRecovery: next } }))}
                costLabel={t.points.cost}
                disabled={readOnly}
              />
              <SpentRow
                icon={<NucleoIcon name="lock" size={16} />}
                title={t.points.extraFreezeTitle}
                description={t.points.extraFreezeDesc}
                spendable={config.spendables.extraFreeze}
                onChange={(next) => set((c) => ({ ...c, spendables: { ...c.spendables, extraFreeze: next } }))}
                costLabel={t.points.cost}
                disabled={readOnly}
              />
              <SpentRow
                icon={<NucleoIcon name="dial" size={16} />}
                title={t.points.multiplierTitle}
                description={t.points.multiplierDesc}
                spendable={config.spendables.multiplierToken}
                onChange={(next) => set((c) => ({ ...c, spendables: { ...c.spendables, multiplierToken: next } }))}
                costLabel={t.points.cost}
                disabled={readOnly}
              />
              <SpentRow
                icon={<NucleoIcon name="award" size={16} />}
                title={t.points.badgeTitle}
                description={t.points.badgeDesc}
                spendable={config.spendables.customBadge}
                onChange={(next) => set((c) => ({ ...c, spendables: { ...c.spendables, customBadge: next } }))}
                costLabel={t.points.cost}
                disabled={readOnly}
              />
              <SpentRow
                icon={<NucleoIcon name="bell" size={16} />}
                title={t.points.flairTitle}
                description={t.points.flairDesc}
                spendable={config.spendables.nicknameFlair}
                onChange={(next) => set((c) => ({ ...c, spendables: { ...c.spendables, nicknameFlair: next } }))}
                costLabel={t.points.cost}
                disabled={readOnly}
              />
            </div>
          </CollapsibleCard>

          {/* 11 — Points Balance & History */}
          <CollapsibleCard
            title={t.points.balanceTitle}
            description={t.points.balanceDesc}
            icon={<NucleoIcon name="square-chart-line" size={19} />}
          >
            <div className="space-y-4">
              <div className="font-semibold text-xs" style={{ color: colors.text }}>{t.points.topHolders}</div>
              <DashedEmpty icon={<NucleoIcon name="circle-coin" size={26} />} title={t.points.emptyHolders} hint={t.points.emptyHoldersHint} />
              <button
                type="button"
                onClick={exportLedger}
                className="h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110"
                style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
              >
                <Download size={14} />
                {t.points.exportLedger}
              </button>
            </div>
          </CollapsibleCard>

          {/* creative — Streak Vault (Premium only) */}
          <CollapsibleCard
            title={t.points.vaultTitle}
            description={t.points.vaultDesc}
            icon={<NucleoIcon name="box-archive" size={19} />}
            defaultOpen={false}
            locked={vaultLocked}
            feature={t.points.vaultTitle}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.vaultTitle}
                  checked={config.vault.enabled}
                  onChange={(v) => set((c) => ({ ...c, vault: { ...c.vault, enabled: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              {config.vault.enabled && (
                <FieldShell label={`${t.points.vaultUnlock} (${t.points.vaultUnit})`}>
                  <div className="w-44">
                    <NumberField
                      value={config.vault.unlockAtMilestone}
                      onChange={(v) => set((c) => ({ ...c, vault: { ...c.vault, unlockAtMilestone: v } }))}
                      min={2}
                      max={3650}
                      disabled={readOnly}
                    />
                  </div>
                </FieldShell>
              )}
            </div>
          </CollapsibleCard>

          {/* creative — Point Decay Protection (Premium only) */}
          <CollapsibleCard
            title={t.points.decayTitle}
            description={t.points.decayDesc}
            icon={<NucleoIcon name="progress-bar" size={19} />}
            defaultOpen={false}
            locked={decayLocked}
            feature={t.points.decayTitle}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.decayEnabled}
                  checked={config.decayProtection.enabled}
                  onChange={(v) => set((c) => ({ ...c, decayProtection: { ...c.decayProtection, enabled: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              {config.decayProtection.enabled && (
                <FieldShell label={t.points.decayRate}>
                  <div className="w-44">
                    <NumberField
                      value={config.decayProtection.decayPercentPerWeek}
                      onChange={(v) => set((c) => ({ ...c, decayProtection: { ...c.decayProtection, decayPercentPerWeek: v } }))}
                      min={1}
                      max={50}
                      suffix={t.points.decayUnit}
                      disabled={readOnly}
                    />
                  </div>
                </FieldShell>
              )}
            </div>
          </CollapsibleCard>

          {/* creative — Streak Gifting (Premium only) */}
          <CollapsibleCard
            title={t.points.giftingTitle}
            description={t.points.giftingDesc}
            icon={<NucleoIcon name="heart" size={19} />}
            defaultOpen={false}
            locked={giftingLocked}
            feature={t.points.giftingTitle}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.giftingTitle}
                  checked={config.gifting.enabled}
                  onChange={(v) => set((c) => ({ ...c, gifting: { ...c.gifting, enabled: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              {config.gifting.enabled && (
                <FieldShell label={t.points.dailyMax}>
                  <div className="w-44">
                    <NumberField
                      value={config.gifting.dailyMax}
                      onChange={(v) => set((c) => ({ ...c, gifting: { ...c.gifting, dailyMax: v } }))}
                      min={1}
                      max={100000}
                      disabled={readOnly}
                    />
                  </div>
                </FieldShell>
              )}
            </div>
          </CollapsibleCard>

          {/* creative — Milestone Raffle (Premium only) */}
          <CollapsibleCard
            title={t.points.raffleTitle}
            description={t.points.raffleDesc}
            icon={<NucleoIcon name="star-sparkle" size={19} />}
            defaultOpen={false}
            locked={raffleLocked}
            feature={t.points.raffleTitle}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.raffleTitle}
                  checked={config.raffle.enabled}
                  onChange={(v) => set((c) => ({ ...c, raffle: { ...c.raffle, enabled: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              {config.raffle.enabled && (
                <FieldShell label={t.points.weeklyReward}>
                  <div className="w-44">
                    <NumberField
                      value={config.raffle.weeklyReward}
                      onChange={(v) => set((c) => ({ ...c, raffle: { ...c.raffle, weeklyReward: v } }))}
                      min={0}
                      max={1000000}
                      disabled={readOnly}
                    />
                  </div>
                </FieldShell>
              )}
            </div>
          </CollapsibleCard>

          {/* creative — Points Shop Customization (Premium only) */}
          <CollapsibleCard
            title={t.points.shopTitle}
            description={t.points.shopDesc}
            icon={<NucleoIcon name="shopping" size={19} />}
            counter={`${config.shop.length}`}
            locked={shopLocked}
            feature={t.points.shopTitle}
            defaultOpen={false}
          >
            <div className="space-y-4">
              {config.shop.length === 0 ? (
                <DashedEmpty icon={<NucleoIcon name="shopping" size={26} />} title={t.points.shopEmpty} hint={t.points.shopEmptyHint} />
              ) : (
                <div className="space-y-2">
                  {config.shop.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl p-3 flex items-center justify-between gap-3"
                      style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${colors.border}` }}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs" style={{ color: colors.text }}>
                          {item.name}
                          <span
                            className="ms-2 text-[9px] font-bold px-1.5 py-px rounded-full align-middle"
                            style={{ background: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)", color: colors.text }}
                          >
                            {item.action === "auto" ? t.points.auto : t.points.manual}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-[11px] mt-0.5 truncate" style={{ color: colors.sub }}>{item.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums"
                          style={{ background: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)", color: colors.text }}
                        >
                          {item.cost}
                        </span>
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => set((c) => ({ ...c, shop: c.shop.filter((x) => x.id !== item.id) }))}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
                          style={{ color: colors.sub }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* dashed add */}
              <div
                className="rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-2"
                style={{ border: `1.5px dashed ${isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)"}` }}
              >
                <input
                  value={shopDraft.name}
                  onChange={(e) => setShopDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder={t.points.itemName}
                  disabled={readOnly}
                  className="h-10 rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                  style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                />
                <input
                  value={shopDraft.description}
                  onChange={(e) => setShopDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder={t.points.itemDesc}
                  disabled={readOnly}
                  className="h-10 rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                  style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                />
                <div className="w-full sm:w-44">
                  <NumberField
                    value={shopDraft.cost}
                    onChange={(v) => setShopDraft((d) => ({ ...d, cost: v }))}
                    min={0}
                    max={1000000}
                    suffix={t.points.itemCost}
                    disabled={readOnly}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <Segmented
                      value={shopDraft.action}
                      onChange={(v) => setShopDraft((d) => ({ ...d, action: v }))}
                      options={[
                        { value: "manual", label: t.points.manual },
                        { value: "auto", label: t.points.auto },
                      ]}
                      disabled={readOnly}
                      fullWidth
                    />
                  </div>
                  <button
                    type="button"
                    disabled={readOnly || !shopDraft.name.trim()}
                    onClick={() => {
                      set((c) => ({
                        ...c,
                        shop: [...c.shop, { id: `shop-${Date.now()}`, name: shopDraft.name.trim(), description: shopDraft.description.trim(), cost: Math.max(0, shopDraft.cost || 0), action: shopDraft.action }],
                      }));
                      setShopDraft({ name: "", description: "", cost: 100, action: "manual" });
                    }}
                    className="h-10 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-40 shrink-0"
                    style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
                  >
                    <Plus size={14} />
                    {t.rewards.add}
                  </button>
                </div>
              </div>
            </div>
          </CollapsibleCard>

          {/* creative — Streak Squads (Premium only) */}
          <CollapsibleCard
            title={t.points.squadsTitle}
            description={t.points.squadsDesc}
            icon={<NucleoIcon name="users" size={19} />}
            defaultOpen={false}
            locked={squadsLocked}
            feature={t.points.squadsTitle}
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.points.squadsEnabled}
                  checked={config.squads.enabled}
                  onChange={(v) => set((c) => ({ ...c, squads: { ...c.squads, enabled: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              {config.squads.enabled && (
                <FieldShell label={`${t.points.maxSize} (${t.points.members})`}>
                  <div className="w-44">
                    <NumberField
                      value={config.squads.maxSize}
                      onChange={(v) => set((c) => ({ ...c, squads: { ...c.squads, maxSize: v } }))}
                      min={2}
                      max={50}
                      disabled={readOnly}
                    />
                  </div>
                </FieldShell>
              )}
            </div>
          </CollapsibleCard>
        </div>
      )}

      {/* ══════════════════ LEADERBOARD ══════════════════ */}
      {tab === "leaderboard" && (
        <div className="space-y-6">
          {/* 12 — Streak Leaderboard */}
          <CollapsibleCard
            title={t.leaderboard.streakTitle}
            description={t.leaderboard.streakDesc}
            icon={<NucleoIcon name="crown" size={19} />}
          >
            <div className="space-y-4">
              <Segmented
                value={lbMode}
                onChange={(v) => setLbMode(v)}
                options={[
                  { value: "current", label: t.leaderboard.current },
                  { value: "longest", label: t.leaderboard.longest },
                ]}
                disabled={false}
                fullWidth={false}
              />
              <DashedEmpty
                icon={<NucleoIcon name="flame" size={26} />}
                title={t.leaderboard.emptyStreak}
                hint={t.leaderboard.emptyStreakHint}
              />
            </div>
          </CollapsibleCard>

          {/* 13 — Points Leaderboard */}
          <CollapsibleCard
            title={t.leaderboard.pointsTitle}
            description={t.leaderboard.pointsDesc}
            icon={<NucleoIcon name="circle-coin" size={19} />}
          >
            <div className="space-y-4">
              <Segmented
                value={pointsMode}
                onChange={(v) => setPointsMode(v)}
                options={[
                  { value: "alltime", label: t.leaderboard.allTime },
                  { value: "month", label: t.leaderboard.thisMonth },
                ]}
                disabled={false}
                fullWidth={false}
              />
              <DashedEmpty
                icon={<NucleoIcon name="circle-coin" size={26} />}
                title={t.leaderboard.emptyPoints}
                hint={t.leaderboard.emptyPointsHint}
              />
            </div>
          </CollapsibleCard>

          {/* leaderboard publish settings */}
          <CollapsibleCard
            title={t.rewards.notifTitle}
            description={t.rewards.notifDesc}
            icon={<NucleoIcon name="bell" size={19} />}
            defaultOpen={false}
            locked={lbPublishLocked}
            feature="نشر الصدارة في قناة"
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                <ToggleRow
                  label={t.leaderboard.streakTitle}
                  checked={config.leaderboard.showStreak}
                  onChange={(v) => set((c) => ({ ...c, leaderboard: { ...c.leaderboard, showStreak: v } }))}
                  disabled={readOnly}
                />
                <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
                <ToggleRow
                  label={t.leaderboard.pointsTitle}
                  checked={config.leaderboard.showPoints}
                  onChange={(v) => set((c) => ({ ...c, leaderboard: { ...c.leaderboard, showPoints: v } }))}
                  disabled={readOnly}
                  last
                />
              </div>
              <FieldShell label={t.rewards.channel} hint={t.rewards.channelHint}>
                <CustomSelect
                  value={config.leaderboard.channelId}
                  onChange={(v) => set((c) => ({ ...c, leaderboard: { ...c.leaderboard, channelId: v || "" } }))}
                  disabled={readOnly}
                  options={channelOptions}
                  placeholder={t.activity.channelsPh}
                  searchPlaceholder={t.activity.channelsPh}
                  emptyLabel={t.activity.channelsPh}
                />
              </FieldShell>
            </div>
          </CollapsibleCard>
        </div>
      )}

      {/* ══════════════════ DISCORD PANEL (Components V2) ══════════════════ */}
      {tab === "panel" && (
        <div className="space-y-6">
          <CollapsibleCard
            title={t.panel.title}
            description={t.panel.desc}
            icon={<NucleoIcon name="flame" size={19} />}
          >
            <div className="space-y-4">
              <FieldShell label={t.panel.channel} hint={t.panel.channelHint}>
                <CustomSelect
                  value={config.panel.channelId}
                  onChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, channelId: v || "" } }))}
                  disabled={readOnly}
                  options={channelOptions}
                  placeholder={t.activity.channelsPh}
                  searchPlaceholder={t.activity.channelsPh}
                  emptyLabel={t.activity.channelsPh}
                />
              </FieldShell>

              <FieldShell label={t.panel.style}>
                <Segmented
                  value={config.panel.style}
                  onChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, style: v } }))}
                  options={[
                    { value: "buttons", label: t.panel.styleButtons },
                    { value: "select", label: t.panel.styleSelect },
                    { value: "mixed", label: t.panel.styleMixed },
                  ]}
                  disabled={readOnly}
                  fullWidth={false}
                />
              </FieldShell>

              {/* controls visibility */}
              <div className="space-y-2">
                <div className="font-semibold text-xs" style={{ color: colors.text }}>{t.panel.controls}</div>
                <p className="text-[11px]" style={{ color: colors.sub }}>{t.panel.controlsHint}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(t.panel.controlLabels) as Array<keyof typeof t.panel.controlLabels>).map((k) => (
                    <label
                      key={k}
                      className="flex items-center justify-between h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}`, color: colors.text }}
                    >
                      {t.panel.controlLabels[k]}
                      <Switch
                        checked={config.panel.controls[k] !== false}
                        disabled={readOnly}
                        onCheckedChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, controls: { ...c.panel.controls, [k]: v } } }))}
                        className="data-[state=checked]:bg-[#5865F2] scale-75"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* deploy */}
              <div
                className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1"
              >
                <button
                  type="button"
                  onClick={deployPanel}
                  disabled={readOnly || deploying || dirty || !config.enabled || !config.panel.channelId}
                  className="h-10 px-5 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-40"
                  style={{ background: "linear-gradient(135deg, #F0B232, #E07B39)", boxShadow: "0 4px 14px rgba(240,178,50,0.25)" }}
                >
                  {deploying ? t.panel.deploying : `🚀 ${t.panel.deploy}`}
                </button>
                <span className="text-[11px]" style={{ color: colors.sub }}>
                  {dirty ? t.panel.hint : t.panel.saved}
                </span>
              </div>
            </div>
          </CollapsibleCard>
        </div>
      )}

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
