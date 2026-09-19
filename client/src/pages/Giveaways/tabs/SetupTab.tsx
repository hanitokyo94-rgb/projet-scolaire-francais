import React, { useMemo } from "react";
import { SectionCard } from "@/components/dashboard";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { EmojiBadge } from "@/components/ui/discord-emoji";
import { useGuildData } from "@/hooks/useGuildData";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import type { GiveawaySettings } from "@shared/config/giveaways-defaults";
import {
  FieldShell,
  NumberField,
  ColorField,
  ToggleRow,
} from "../../SuggestionsSettings/settings-ui";

export function SetupTab({
  guildId,
  config,
  set,
  readOnly,
}: {
  guildId: string;
  config: GiveawaySettings;
  set: (updater: (c: GiveawaySettings) => GiveawaySettings) => void;
  readOnly: boolean;
}) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";

  const { channels: allChannels, roles } = useGuildData(guildId);

  const channelOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: isAr ? "غير محدد (تحديد عند البدء)" : "Not specified" },
      ...allChannels
        .filter((c) => [0, 5].includes(Number(c.type)))
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    ],
    [allChannels, isAr],
  );

  const roleOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: isAr ? "الجميع / مسؤولو السيرفر فقط" : "Everyone / Admins only" },
      ...roles.map((r) => ({ value: r.id, label: `@${r.name}` })),
    ],
    [roles, isAr],
  );

  return (
    <div className="space-y-6">
      {/* ── 1. Channels Card ── */}
      <SectionCard
        title={isAr ? "القنوات" : "Channels"}
        description={
          isAr
            ? "تحديد القناة الافتراضية لإطلاق السحوبات وقناة السجلات وإعلان الفائزين"
            : "Default channel for hosting giveaways and logs/winners announcements"
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FieldShell
            label={isAr ? "قناة السحوبات الافتراضية" : "Default Giveaway Channel"}
            hint={isAr ? "القناة التي ستنشر فيها السحوبات بشكل افتراضي عند الإنشاء" : "Default channel where giveaways will be posted"}
          >
            <CustomSelect
              value={config.channels.giveaway || ""}
              onChange={(v) =>
                set((c) => ({ ...c, channels: { ...c.channels, giveaway: v || null } }))
              }
              options={channelOptions}
              disabled={readOnly}
              placeholder={isAr ? "اختر قناة…" : "Select channel…"}
              searchPlaceholder={isAr ? "ابحث عن قناة…" : "Search channel…"}
              emptyLabel={isAr ? "لا توجد نتائج" : "No results"}
            />
          </FieldShell>

          <FieldShell
            label={isAr ? "قناة السجلات وإعلان الفائزين" : "Logs & Winners Channel"}
            hint={isAr ? "تُرسل إليها تنبيهات إعلان الفائزين وسجل السحوبات المنتهية" : "Channel for logging ended draws and winner announcements"}
          >
            <CustomSelect
              value={config.channels.logs || ""}
              onChange={(v) =>
                set((c) => ({ ...c, channels: { ...c.channels, logs: v || null } }))
              }
              options={channelOptions}
              disabled={readOnly}
              placeholder={isAr ? "اختر قناة…" : "Select channel…"}
              searchPlaceholder={isAr ? "ابحث عن قناة…" : "Search channel…"}
              emptyLabel={isAr ? "لا توجد نتائج" : "No results"}
            />
          </FieldShell>
        </div>
      </SectionCard>

      {/* ── 2. Permissions Card ── */}
      <SectionCard
        title={isAr ? "الصلاحيات" : "Permissions"}
        description={
          isAr
            ? "تحديد الأدوار المخولة بإنشاء وإدارة السحوبات والأدوار المؤهلة للاشتراك"
            : "Configure roles allowed to manage giveaways and roles eligible to enter"
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FieldShell
            label={isAr ? "دور إدارة السحوبات" : "Giveaways Manager Role"}
            hint={isAr ? "الرتبة التي يمكن لأصحابها إنشاء السحوبات أو إنهائها (فارغ = الإدارة فقط)" : "Role allowed to create and manage giveaways (empty = Admins only)"}
          >
            <CustomSelect
              value={config.permissions.managerRole || ""}
              onChange={(v) =>
                set((c) => ({ ...c, permissions: { ...c.permissions, managerRole: v || null } }))
              }
              options={roleOptions}
              disabled={readOnly}
              placeholder={isAr ? "اختر دور…" : "Select role…"}
              searchPlaceholder={isAr ? "ابحث عن دور…" : "Search role…"}
              emptyLabel={isAr ? "لا توجد نتائج" : "No results"}
            />
          </FieldShell>

          <FieldShell
            label={isAr ? "دور الاشتراك المطلوب" : "Required Entry Role"}
            hint={isAr ? "الرتبة الإلزامية لدخول السحب (فارغ = مسموح للجميع)" : "Role required to enter the giveaway (empty = everyone allowed)"}
          >
            <CustomSelect
              value={config.permissions.allowedRole || ""}
              onChange={(v) =>
                set((c) => ({ ...c, permissions: { ...c.permissions, allowedRole: v || null } }))
              }
              options={roleOptions}
              disabled={readOnly}
              placeholder={isAr ? "اختر دور…" : "Select role…"}
              searchPlaceholder={isAr ? "ابحث عن دور…" : "Search role…"}
              emptyLabel={isAr ? "لا توجد نتائج" : "No results"}
            />
          </FieldShell>
        </div>
      </SectionCard>

      {/* ── 3. Defaults Card ── */}
      <SectionCard
        title={isAr ? "القيم الافتراضية" : "Default Values"}
        description={
          isAr
            ? "القيم المقترحة مسبقاً عند إنشاء أي سحب جديد لتسريع العملية"
            : "Default suggested duration, winners, and reaction emoji for new draws"
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FieldShell
            label={isAr ? "المدة الافتراضية" : "Default Duration"}
            hint={isAr ? "المدة الزمنية الافتراضية بالدقائق" : "Default duration in minutes"}
          >
            <NumberField
              value={config.defaults.durationMinutes}
              onChange={(v) =>
                set((c) => ({ ...c, defaults: { ...c.defaults, durationMinutes: v } }))
              }
              min={1}
              max={10080}
              suffix={isAr ? "دقيقة" : "mins"}
              disabled={readOnly}
            />
          </FieldShell>

          <FieldShell
            label={isAr ? "عدد الفائزين الافتراضي" : "Default Winners Count"}
            hint={isAr ? "العدد الافتراضي للفائزين المطلوب اختيارهم" : "Default number of winners"}
          >
            <NumberField
              value={config.defaults.winnersCount}
              onChange={(v) =>
                set((c) => ({ ...c, defaults: { ...c.defaults, winnersCount: v } }))
              }
              min={1}
              max={50}
              suffix={isAr ? "فائز" : "winners"}
              disabled={readOnly}
            />
          </FieldShell>

          <FieldShell
            label={isAr ? "رمز التفاعل" : "Entry Emoji"}
            hint={isAr ? "الإيموجي التفاعلي الذي يضغط عليه الأعضاء للمشاركة" : "Reaction emoji members click to enter"}
          >
            <div className="flex items-center justify-center">
              <EmojiPicker
                guildId={guildId}
                isAr={isAr}
                value={config.defaults.emoji}
                onSelect={(emoji) => {
                  if (emoji) set((c) => ({ ...c, defaults: { ...c.defaults, emoji } }));
                }}
                placeholderText={isAr ? "اختر رمز التفاعل" : "Pick entry emoji"}
                align="left"
                triggerClassName={readOnly ? "opacity-60 pointer-events-none" : ""}
              />
            </div>
          </FieldShell>
        </div>
      </SectionCard>

      {/* ── 4. Features & Behaviors Card ── */}
      <SectionCard
        title={isAr ? "الميزات والسلوكيات" : "Features & Behaviors"}
        description={
          isAr
            ? "التحكم في إشعارات السحب، التنبيهات، وحماية السحب من الحسابات الوهمية"
            : "Notification toggles, direct messages, and anti-alt protections"
        }
      >
        <div className="space-y-1">
          <ToggleRow
            label={isAr ? "تنبيه الجميع (@everyone)" : "Ping @everyone"}
            hint={isAr ? "ذكر @everyone عند بدء سحب جديد للفت انتباه الأعضاء" : "Mention @everyone when a new giveaway starts"}
            checked={config.features.pingEveryone}
            onChange={(v) => set((c) => ({ ...c, features: { ...c.features, pingEveryone: v } }))}
            disabled={readOnly}
          />

          <ToggleRow
            label={isAr ? "مراسلة الفائزين على الخاص (DM)" : "DM Winners"}
            hint={isAr ? "إرسال رسالة خاصة تلقائية للفائزين فور انتهاء السحب" : "Automatically DM the winners when the draw ends"}
            checked={config.features.dmWinners}
            onChange={(v) => set((c) => ({ ...c, features: { ...c.features, dmWinners: v } }))}
            disabled={readOnly}
          />

          <ToggleRow
            label={isAr ? "منع تكرار الفائزين" : "Unique Winners"}
            hint={isAr ? "منع اختيار نفس العضو أكثر من مرة في السحوبات التي تحتوي عدة فائزين" : "Prevent the same user from winning multiple times in multi-winner draws"}
            checked={config.features.uniqueWinners}
            onChange={(v) => set((c) => ({ ...c, features: { ...c.features, uniqueWinners: v } }))}
            disabled={readOnly}
          />

          <div className="pt-3">
            <FieldShell
              label={isAr ? "الحد الأدنى لعمر الحساب (حماية ضد الحسابات الوهمية)" : "Minimum Account Age (Anti-Alt)"}
              hint={isAr ? "الأيام المطلوبة منذ إنشاء حساب الديسكورد للتأهل (0 = معطل)" : "Minimum Discord account age in days to participate (0 = disabled)"}
            >
              <div className="max-w-xs">
                <NumberField
                  value={config.features.requireMinAgeDays}
                  onChange={(v) =>
                    set((c) => ({ ...c, features: { ...c.features, requireMinAgeDays: v } }))
                  }
                  min={0}
                  max={365}
                  suffix={isAr ? "يوم" : "days"}
                  disabled={readOnly}
                />
              </div>
            </FieldShell>
          </div>
        </div>
      </SectionCard>

      {/* ── 5. Status Colors Card ── */}
      <SectionCard
        title={isAr ? "ألوان السحوبات" : "Draw Embed Colors"}
        description={
          isAr
            ? "تخصيص الألوان الجانبية لرسائل السحب النشطة والمنتهية"
            : "Customize embed strip colors for active and ended giveaways"
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldShell
            label={isAr ? "لون السحب النشط" : "Active Draw Color"}
            hint={isAr ? "اللون الجانبي للإيمبيد أثناء سريان السحب" : "Accent color while the giveaway is active"}
          >
            <ColorField
              color={config.colors.active}
              onChange={(v) => set((c) => ({ ...c, colors: { ...c.colors, active: v } }))}
              disabled={readOnly}
            />
          </FieldShell>

          <FieldShell
            label={isAr ? "لون السحب المنتهي" : "Ended Draw Color"}
            hint={isAr ? "اللون الجانبي للإيمبيد بعد انتهاء السحب وإعلان الفائزين" : "Accent color after the giveaway ends"}
          >
            <ColorField
              color={config.colors.ended}
              onChange={(v) => set((c) => ({ ...c, colors: { ...c.colors, ended: v } }))}
              disabled={readOnly}
            />
          </FieldShell>
        </div>
      </SectionCard>
    </div>
  );
}
