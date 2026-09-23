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

      {/* ── 3. Entry Mode Card ── */}
      <SectionCard
        title={isAr ? "طريقة المشاركة في السحب" : "Giveaway Entry Mode"}
        description={
          isAr
            ? "حدد طريقة تسجيل اشتراك الأعضاء: تفاعل الإيموجي أو زر مخصص أو كلاهما معاً"
            : "Choose how members enter: emoji reaction, a custom button, or both together"
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            onClick={() => !readOnly && set((c) => ({ ...c, defaults: { ...c.defaults, entryMode: "reaction" } }))}
            className={`p-4 rounded-2xl border cursor-pointer transition-all ${
              (config.defaults.entryMode || "reaction") === "reaction"
                ? "border-[#5865F2] ring-2 ring-[#5865F2]/20 bg-[#5865F2]/5"
                : "border-border hover:border-border/80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎉</span>
                <span className="font-bold text-sm" style={{ color: colors.text }}>
                  {isAr ? "تفاعل فقط (افتراضي)" : "Reaction Only (Default)"}
                </span>
              </div>
              <input
                type="radio"
                checked={(config.defaults.entryMode || "reaction") === "reaction"}
                onChange={() => {}}
                className="text-[#5865F2]"
              />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isAr
                ? "يشارك الأعضاء بالضغط على تفاعل الإيموجي فقط بدون إظهار أي أزرار على الرسالة."
                : "Members enter by reacting with the emoji. No interactive buttons are added."}
            </p>
          </div>

          <div
            onClick={() => !readOnly && set((c) => ({ ...c, defaults: { ...c.defaults, entryMode: "button" } }))}
            className={`p-4 rounded-2xl border cursor-pointer transition-all ${
              config.defaults.entryMode === "button"
                ? "border-[#5865F2] ring-2 ring-[#5865F2]/20 bg-[#5865F2]/5"
                : "border-border hover:border-border/80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🔘</span>
                <span className="font-bold text-sm" style={{ color: colors.text }}>
                  {isAr ? "زر تفاعلي فقط" : "Button Only"}
                </span>
              </div>
              <input
                type="radio"
                checked={config.defaults.entryMode === "button"}
                onChange={() => {}}
                className="text-[#5865F2]"
              />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isAr
                ? "يشارك الأعضاء بالضغط على زر مخصص فقط، ويتم تجاهل أي تفاعلات إيموجي."
                : "Members enter using the custom button only. Reactions are ignored."}
            </p>
          </div>

          <div
            onClick={() => !readOnly && set((c) => ({ ...c, defaults: { ...c.defaults, entryMode: "both" } }))}
            className={`p-4 rounded-2xl border cursor-pointer transition-all ${
              config.defaults.entryMode === "both"
                ? "border-[#5865F2] ring-2 ring-[#5865F2]/20 bg-[#5865F2]/5"
                : "border-border hover:border-border/80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🔘🎉</span>
                <span className="font-bold text-sm" style={{ color: colors.text }}>
                  {isAr ? "زر + تفاعل" : "Button + Reaction"}
                </span>
              </div>
              <input
                type="radio"
                checked={config.defaults.entryMode === "both"}
                onChange={() => {}}
                className="text-[#5865F2]"
              />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isAr
                ? "يظهر زر مخصص وتفاعل الإيموجي معاً، وكلاهما مقبول للمشاركة."
                : "Shows both the custom button and the emoji reaction; both count as entries."}
            </p>
          </div>
        </div>
      </SectionCard>

      {/* ── 3b. Join Button Customization ── */}
      {config.defaults.entryMode !== "reaction" && (
        <SectionCard
          title={isAr ? "تخصيص زر المشاركة" : "Join Button Customization"}
          description={
            isAr
              ? "تخصيص شكل زر المشاركة: النص واللون — الإيموجي هو نفسه رمز المشاركة أعلاه"
              : "Customize the join button: label and color — the emoji matches the entry emoji above"
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FieldShell
              label={isAr ? "نص الزر" : "Button Label"}
              hint={isAr ? "النص الظاهر على زر المشاركة (يُضاف إليه عدد المشاركين تلقائياً)" : "Label shown on the join button (participant count is appended automatically)"}
            >
              <input
                type="text"
                value={config.defaults.buttonLabel || ""}
                onChange={(e) => set((c) => ({ ...c, defaults: { ...c.defaults, buttonLabel: e.target.value.slice(0, 60) } }))}
                placeholder={isAr ? "شارك في السحب" : "Join the giveaway"}
                disabled={readOnly}
                className="w-full h-9 px-3 rounded-xl text-xs border outline-none font-semibold"
                style={{ background: "transparent", borderColor: colors.border, color: colors.text }}
              />
            </FieldShell>

            <FieldShell
              label={isAr ? "لون الزر" : "Button Color"}
              hint={isAr ? "لون زر المشاركة في ديسكورد" : "Discord button style color"}
            >
              <CustomSelect
                value={(config.defaults as any).buttonColor || "Primary"}
                onChange={(v) => set((c) => ({ ...c, defaults: { ...c.defaults, buttonColor: v as any } }))}
                disabled={readOnly}
                options={[
                  { value: "Primary", label: isAr ? "أزرق (أساسي)" : "Blue (Primary)" },
                  { value: "Secondary", label: isAr ? "رمادي (ثانوي)" : "Gray (Secondary)" },
                  { value: "Success", label: isAr ? "أخضر (نجاح)" : "Green (Success)" },
                  { value: "Danger", label: isAr ? "أحمر (خطر)" : "Red (Danger)" },
                ]}
              />
            </FieldShell>
          </div>
        </SectionCard>
      )}

      {/* ── 4. Defaults Card ── */}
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

      {/* ── 5. Features & Behaviors Card ── */}
      <SectionCard
        title={isAr ? "الميزات وسلوكيات السحب" : "Features & Behaviors"}
        description={
          isAr
            ? "التحكم في إشعارات السحب، إعادة السحب التلقائي، وحماية السحب بشروط"
            : "Notification toggles, auto-reroll settings, and requirement protections"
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

          <ToggleRow
            label={isAr ? "إعادة السحب التلقائي عند عدم استيفاء الشروط" : "Auto-Reroll Ineligible Winners"}
            hint={
              isAr
                ? "إذا لم يستوفِ الفائز الشروط المطلوبة، يتم تلقائياً اختيار بديل مؤهل. عند التعطيل، يتم استبعاد العضو وترك السحب للإدارة."
                : "Automatically draw an alternative winner if drawn user fails requirements. If disabled, user is disqualified for manual reroll."
            }
            checked={config.features.autoRerollIneligible ?? true}
            onChange={(v) => set((c) => ({ ...c, features: { ...c.features, autoRerollIneligible: v } }))}
            disabled={readOnly}
          />

          <div className="pt-4 border-t mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4" style={{ borderColor: colors.border }}>
            <FieldShell
              label={isAr ? "الحد الأدنى للدعوات المطلوبة" : "Min Required Invites"}
              hint={isAr ? "عدد الدعوات المطلوبة في السيرفر (0 = معطل)" : "Required server invites count (0 = disabled)"}
            >
              <NumberField
                value={config.features.requireMinInvites ?? 0}
                onChange={(v) =>
                  set((c) => ({ ...c, features: { ...c.features, requireMinInvites: v } }))
                }
                min={0}
                max={100}
                suffix={isAr ? "دعوة" : "invites"}
                disabled={readOnly}
              />
            </FieldShell>

            <FieldShell
              label={isAr ? "الحد الأدنى لعمر الحساب" : "Min Account Age"}
              hint={isAr ? "الأيام منذ إنشاء حساب الديسكورد (0 = معطل)" : "Days since Discord account creation (0 = disabled)"}
            >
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
            </FieldShell>

            <FieldShell
              label={isAr ? "الحد الأدنى للتواجد بالسيرفر" : "Min Server Membership"}
              hint={isAr ? "الأيام منذ الانضمام للسيرفر (0 = معطل)" : "Days since joining the server (0 = disabled)"}
            >
              <NumberField
                value={config.features.requireMinServerDays ?? 0}
                onChange={(v) =>
                  set((c) => ({ ...c, features: { ...c.features, requireMinServerDays: v } }))
                }
                min={0}
                max={365}
                suffix={isAr ? "يوم" : "days"}
                disabled={readOnly}
              />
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
