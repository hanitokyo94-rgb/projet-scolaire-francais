import { List, Lock, MessageSquare, Radio, Shield, Star } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { SectionCard, SettingRow } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { Collapsible, EmojiGlyph, FieldLabel } from "../primitives";
import { DEFAULT_FEATURE_OPTS } from "../../constants";
import type { StepProps } from "./types";

export function FeaturesStep({ config, setConfig, channels, guildId, readOnly }: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`;

  const FEATURES = [
    { id: "transcript", icon: <MessageSquare className="w-[18px] h-[18px]" />, title: _("السجلات", "Transcripts"), desc: _("حفظ سجل المحادثات عند الإغلاق", "Save message logs on close") },
    { id: "member_manage", icon: <Shield className="w-[18px] h-[18px]" />, title: _("إدارة الأعضاء", "Member Controls"), desc: _("إضافة/إزالة مستخدمين من التذكرة", "Add/remove users from ticket") },
    { id: "mention_admin", icon: <Radio className="w-[18px] h-[18px]" />, title: _("تنبيه الإدارة", "Admin Alerts"), desc: _("إشعار الطاقم عند فتح تذكرة", "Notify staff on ticket open") },
    { id: "auto_close", icon: <Lock className="w-[18px] h-[18px]" />, title: _("إغلاق تلقائي", "Auto Close"), desc: _("إغلاق التذاكر الخاملة تلقائياً", "Auto close idle tickets") },
  ];

  const menuOpts = config.featuresMenu?.options?.length ? config.featuresMenu.options : DEFAULT_FEATURE_OPTS;

  return (
    <>
      {FEATURES.map((f) => (
        <SectionCard key={f.id}>
          <SettingRow label={f.title} hint={f.desc} icon={f.icon} iconColor={colors.sub}>
            <Switch
              checked={config.features?.includes(f.id)}
              disabled={readOnly}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, features: v ? [...(c.features || []), f.id] : (c.features || []).filter((x) => x !== f.id) }))}
            />
          </SettingRow>
        </SectionCard>
      ))}

      <Collapsible icon={<List className="w-4 h-4" />} title={_("قائمة الميزات", "Features Menu")} hint={_("تخصيص اسم وخيارات قائمة الميزات داخل التذكرة", "Customize the features select menu inside ticket")}>
        <div className="space-y-1.5">
          <FieldLabel>{_("اسم القائمة (Placeholder)", "Menu Name (Placeholder)")}</FieldLabel>
          <Input value={config.featuresMenu?.placeholder || ""} disabled={readOnly} onChange={(e) => setConfig((c) => ({ ...c, featuresMenu: { ...c.featuresMenu, placeholder: e.target.value } }))} placeholder="⚙️ Features" className={inputClass} />
        </div>
        <div className="space-y-3">
          <FieldLabel>{_("خيارات القائمة", "Menu Options")}</FieldLabel>
          {menuOpts.map((fOpt, fi) => {
            const updateFOpt = (field: string, val: string) => {
              const base = config.featuresMenu?.options?.length ? [...config.featuresMenu.options] : [...DEFAULT_FEATURE_OPTS];
              base[fi] = { ...base[fi], [field]: val };
              setConfig((c) => ({ ...c, featuresMenu: { ...c.featuresMenu, options: base } }));
            };
            return (
              <div key={fi} className="p-3 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                <p className="text-[10px] font-semibold" style={{ color: colors.sub }}>{fOpt.value}</p>
                <div className="flex items-center gap-2">
                  <EmojiGlyph emoji={fOpt.emoji} size={22} />
                  {!readOnly && <EmojiPicker guildId={guildId} isAr={isAr} onSelect={(e) => updateFOpt("emoji", e)} placeholderText={_("إيموجي", "Emoji")} />}
                  <Input value={fOpt.label || ""} disabled={readOnly} onChange={(e) => updateFOpt("label", e.target.value)} className={inputClass + " flex-1"} placeholder={_("اسم الخيار...", "Option label...")} />
                </div>
                <Input value={fOpt.description || ""} disabled={readOnly} onChange={(e) => updateFOpt("description", e.target.value)} className={inputClass} placeholder={_("وصف اختياري...", "Description (optional)...")} maxLength={100} />
              </div>
            );
          })}
        </div>
      </Collapsible>

      <SectionCard
        icon={<Star className="w-[18px] h-[18px]" />}
        title={_("قناة الفيدباك", "Feedback Channel")}
        description={_("ترسل تقييمات الدعم لهذه القناة مع النجوم ومنشن", "Ratings are sent here with stars & mentions")}
      >
        <CustomSelect value={config.feedbackChannel || ""} disabled={readOnly} onChange={(v) => setConfig((c) => ({ ...c, feedbackChannel: v }))} placeholder={_("اختر قناة الفيدباك", "Select feedback channel")} options={channels.map((c) => ({ value: c.id, label: `#${c.name}` }))} />
        {config.feedbackChannel && (
          <p className="text-xs mt-2" style={{ color: "#4ade80" }}>✓ {_("سيتم إرسال التقييمات مع زر رابط حساب الإداري ومنشن صاحب التذكرة", "Ratings will be sent with staff profile link & ticket owner mention")}</p>
        )}
      </SectionCard>

      <SectionCard>
        <SettingRow
          label={_("مودال الفيدباك", "Feedback Modal")}
          hint={_("يفتح نافذة كتابة تعليق بعد اختيار النجوم", "Opens a text field after selecting stars")}
          icon={<MessageSquare className="w-[18px] h-[18px]" />}
          iconColor={colors.sub}
        >
          <Switch checked={config.requireRatingFeedback || false} disabled={readOnly} onCheckedChange={(v) => setConfig((c) => ({ ...c, requireRatingFeedback: v }))} />
        </SettingRow>
      </SectionCard>

      <SectionCard
        icon={<Star className="w-[18px] h-[18px]" />}
        title={_("رياكشن التقييم", "Rating Reactions")}
        description={_("إيموجي يُضاف كرياكشن على رسالة الفيدباك لكل تقييم", "Emoji added as reaction on each rating message")}
      >
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <div key={star} className="space-y-1">
              <p className="text-[10px] text-center" style={{ color: colors.sub }}>{"⭐".repeat(star)}</p>
              <div className="flex flex-col items-center gap-1">
                <div className="w-full h-11 rounded-xl flex items-center justify-center text-xl" style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}` }}>
                  <EmojiGlyph emoji={config.ratingReactions?.[star] || config.ratingReactions?.[String(star)] || "➕"} size={22} />
                </div>
                {!readOnly && <EmojiPicker guildId={guildId} isAr={isAr} onSelect={(e) => setConfig((c) => ({ ...c, ratingReactions: { ...c.ratingReactions, [star]: e } }))} placeholderText={_("اختر", "Pick")} />}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </>
  );
}
