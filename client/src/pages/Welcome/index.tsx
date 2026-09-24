import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useTabParam } from "@/hooks/useTabParam";
import { api } from "@/lib/api";
import { X } from "lucide-react";
import { Bell, Clock, Hash, ImageIcon, LogOut, Smile, Sparkles, UserPlus, Zap } from "@/components/ui/glass-icons";
import { PageShell, PageHeader, SectionCard, SettingRow, SubTabs, SaveBar, ProLockedArea } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { EmojiBadge } from "@/components/ui/discord-emoji";
import { O, RED, BP, DEF, normalizeWS, type WS } from "./constants";
import droxGold from "@/pages/drox-butterfly-gold.png";
import ImagePreview from "./components/ImagePreview";
import { WelcomeCardStatic } from "./components/image-preview/CardStatic";
import { EnableCard } from "./components/EnableCard";
import { MessageSection } from "./components/MessageSection";

const WELCOME_SECTIONS = ["welcome", "image", "goodbye", "greet", "boost"] as const;
type SectionId = (typeof WELCOME_SECTIONS)[number];

export default function WelcomePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const { lang, isAr, _ } = useTranslation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_welcome");
  // Pro gating: "ترحيب بوست" (welcome channel post) is Pro-only.
  const { hasProAccess: welcomePro, loading: planLoading } = useGuildPlan(guildId);
  const { locked: welcomePostLocked } = useGate("welcome", "welcome.post", !planLoading && !welcomePro);
  const { locked: welcomeImageLocked } = useGate("welcome", "welcome.image");
  const { locked: welcomeGoodbyeLocked } = useGate("welcome", "welcome.goodbye");
  const { locked: welcomeGreetLocked } = useGate("welcome", "welcome.greet");
  const { locked: welcomeBoostLocked } = useGate("welcome", "welcome.boost");

  const [saving, setSaving] = useState(false);
  const [section, setSection] = useTabParam<SectionId>(WELCOME_SECTIONS, "welcome");

  const { channels, loading: guildDataLoading } = useGuildData(guildId);
  const {
    data: s,
    setData: setS,
    initial: initialS,
    loading: configLoading,
    commit: commitConfig,
  } = useGuildConfig<WS>({
    endpoint: guildId ? `/welcome/${guildId}` : "/welcome",
    defaultData: DEF,
    enabled: Boolean(guildId),
    normalize: normalizeWS,
  });
  const { dirty: changed, commit: commitDirty } = useDirtyState(s, initialS);

  const channelOptions = useMemo<SelectOption[]>(
    () =>
      channels
        .filter((c) => c.type === 0 || c.type === 5)
        .map((c) => ({ value: c.id, label: `#${c.name}`, icon: <Hash className="w-4 h-4" style={{ color: colors.sub }} /> })),
    [channels, colors.sub],
  );

  const isLoading = configLoading || guildDataLoading;

  // The welcome card preview is only meaningful when a custom background is
  // actually used — the default template renders as the bot's gradient.
  const bgUrl = !s.image.useDefault && s.image.backgroundPath
    ? (s.image.backgroundPath.startsWith("http") || s.image.backgroundPath.startsWith("data:") || s.image.backgroundPath.startsWith("/uploads/")
      ? s.image.backgroundPath
      : `/api/welcome/bg-image/${guildId}`)
    : "";

  const handleSave = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      await api.post("/welcome/update", { guildId, settings: s });
      commitConfig(s);
      commitDirty(s);
      toast({ title: _("تم الحفظ بنجاح", "Saved successfully", "Enregistré") });
    } catch {
      toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed", "Échec de l'enregistrement") });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <PageShell loading />;

  const SECTIONS: { key: SectionId; label: string; icon: React.ReactNode; on: boolean }[] = [
    {
      key: "welcome",
      label: _("الترحيب", "Welcome", "Bienvenue"),
      icon: welcomePostLocked ? (
        <span className="inline-flex items-center gap-1">
          <UserPlus className="w-3.5 h-3.5" />
          <span className="pro-gold-icon" aria-label="Premium only">
            <img src={droxGold} alt="" aria-hidden className="pro-gold-img" style={{ width: 11, height: 11 }} draggable={false} />
          </span>
        </span>
      ) : (
        <UserPlus className="w-3.5 h-3.5" />
      ),
      on: s.welcomeMsg.enabled,
    },
    { key: "image", label: _("الصورة", "Image", "Image"), icon: <ImageIcon className="w-3.5 h-3.5" />, on: s.image.enabled },
    { key: "goodbye", label: _("المغادرة", "Goodbye", "Au revoir"), icon: <LogOut className="w-3.5 h-3.5" />, on: s.goodbyeMsg.enabled },
    { key: "greet", label: "Greet", icon: <Bell className="w-3.5 h-3.5" />, on: s.greet.enabled },
    { key: "boost", label: "Boost", icon: <Zap className="w-3.5 h-3.5" />, on: s.boostMsg.enabled },
  ];

  const patchWelcome = (patch: Partial<WS["welcomeMsg"]>) => setS((p) => ({ ...p, welcomeMsg: { ...p.welcomeMsg, ...patch } }));
  const patchGoodbye = (patch: Partial<WS["goodbyeMsg"]>) => setS((p) => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, ...patch } }));
  const patchBoost = (patch: Partial<WS["boostMsg"]>) => setS((p) => ({ ...p, boostMsg: { ...p.boostMsg, ...patch } }));

  // When the image card is enabled, show it inside the message editors — the
  // bot attaches the rendered card to the outgoing welcome message (embed
  // image for Standard Embed, media gallery for Components V2).
  const welcomeImagePreview = s.enabled && s.image.enabled ? (
    <div className="space-y-2 pt-1">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold" style={{ color: colors.text }}>
          {_("صورة الترحيب المرفقة", "Attached welcome image", "Image de bienvenue jointe")}
        </span>
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(88,101,242,0.14)", color: "#5865F2" }}>
          {_("تُرسل مع الرسالة تلقائياً", "Sent with the message automatically", "Envoyée automatiquement")}
        </span>
      </div>
      <WelcomeCardStatic img={s.image} bgPreviewUrl={bgUrl} />
    </div>
  ) : null;

  return (
    <PageShell>
      <PageHeader
        title={_("رسائل الأعضاء", "Member Messages", "Messages des Membres")}
        description={_("الترحيب والمغادرة والصور والداعمين", "Welcome, goodbye, images and boosts", "Bienvenue, au revoir, images et boosts")}
        actions={
          <div className="flex items-center gap-2">
            <span
              className="font-semibold text-xs"
              style={{ color: s.enabled ? colors.text : colors.sub }}
            >
              {s.enabled ? (isAr ? "النظام نشط" : "Active") : (isAr ? "معطل" : "Disabled")}
            </span>
            <Switch
              checked={s.enabled}
              disabled={readOnly}
              onCheckedChange={(v) => setS((p) => ({ ...p, enabled: v }))}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {!s.enabled ? (
        <div
          className="p-10 rounded-2xl border text-center space-y-3"
          style={{
            background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
            borderColor: colors.border,
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            
          >
            <Sparkles className="w-6 h-6 text-zinc-400" />
          </div>
          <div>
            <h3 className="font-bold text-base" style={{ color: colors.text }}>
              {isAr ? "نظام رسائل الأعضاء معطل" : "Member Messages is Disabled"}
            </h3>
            <p className="text-xs max-w-md mx-auto mt-1" style={{ color: colors.sub }}>
              {isAr
                ? "قم بتفعيل المفتاح في أعلى الصفحة لتشغيل رسائل الترحيب والمغادرة وبطاقات الصور."
                : "Enable the switch in the header above to activate welcome messages, goodbye notifications, and image cards."}
            </p>
          </div>
        </div>
      ) : (
        <>
          <SubTabs tabs={SECTIONS} active={section} onChange={(k) => setSection(k as SectionId)} />

          {section === "welcome" && (
            <ProLockedArea
              locked={welcomePostLocked}
              plan="PRO"
              feature={_("ترحيب بوست — رسالة قناة الترحيب", "Welcome post — channel welcome message", "Publication de bienvenue")}
            >
              <MessageSection
                icon={<UserPlus className="w-[18px] h-[18px]" />}
                accentColor={O}
                title={_("رسالة دخول الأعضاء", "Welcome Message", "Message de bienvenue")}
                description={_("رسالة نصية أو بطاقة مضمنة عند دخول عضو جديد", "Text or embed message when a new member joins", "Message texte ou embed à l'arrivée")}
                channelLabel={_("قناة الترحيب", "Welcome Channel", "Salon de bienvenue")}
                channelPlaceholder={_("اختر قناة الترحيب...", "Select Welcome Channel...", "Choisir un salon...")}
                msg={s.welcomeMsg}
                onChange={patchWelcome}
                channels={channelOptions}
                readOnly={readOnly}
                welcomeImage={welcomeImagePreview}
              />
            </ProLockedArea>
          )}

          {section === "image" && (
            <ProLockedArea locked={welcomeImageLocked} plan="PRO" feature="بطاقة الترحيب المصورة">
            <EnableCard
              icon={<ImageIcon className="w-[18px] h-[18px]" />}
              iconColor={O}
              title={_("صورة الترحيب المخصصة", "Welcome Image Card", "Carte d'image")}
              description={_("تصميم بطاقة ترحيب مرئية للأعضاء الجدد", "Design a custom visual welcome card", "Concevez une carte visuelle")}
              enabled={s.image.enabled}
              onEnabledChange={(v) => setS((p) => ({ ...p, image: { ...p.image, enabled: v } }))}
              disabled={readOnly}
            >
              <ImagePreview
                img={s.image}
                onChange={(v) => setS((p) => ({ ...p, image: v }))}
                bgPreviewUrl={bgUrl}
                isDark={isDark}
                colors={colors}
                lang={lang}
                guildId={guildId}
              />
            </EnableCard>
            </ProLockedArea>
          )}

          {section === "goodbye" && (
            <ProLockedArea locked={welcomeGoodbyeLocked} plan="PRO" feature="رسالة المغادرة">
            <MessageSection
              icon={<LogOut className="w-[18px] h-[18px]" />}
              accentColor={RED}
              title={_("رسالة مغادرة الأعضاء", "Goodbye Message", "Message d'au revoir")}
              description={_("رسالة عند خروج عضو من السيرفر", "Message when a member leaves", "Message au départ d'un membre")}
              channelLabel={_("قناة الوداع", "Goodbye Channel", "Salon d'au revoir")}
              channelPlaceholder={_("اختر قناة الوداع...", "Select Goodbye Channel...", "Choisir un salon...")}
              msg={s.goodbyeMsg}
              onChange={patchGoodbye}
              channels={channelOptions}
              readOnly={readOnly}
            />
            </ProLockedArea>
          )}

          {section === "greet" && (
            <ProLockedArea locked={welcomeGreetLocked} plan="PRO" feature="الترحيب المؤقت">
            <EnableCard
              icon={<Bell className="w-[18px] h-[18px]" />}
              iconColor={O}
              title={_("نظام Greet للترحيب المؤقت", "Temporary Greet System", "Système Greet")}
              description={_("رسالة ترحيبية مؤقتة تُحذف تلقائياً بعد ثوانٍ", "A temporary welcome message that auto-deletes", "Message temporaire auto-supprimé")}
              enabled={s.greet.enabled}
              onEnabledChange={(v) => setS((p) => ({ ...p, greet: { ...p.greet, enabled: v } }))}
              disabled={readOnly}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5" style={{ color: colors.sub }}>
                  <Hash className="w-3.5 h-3.5" style={{ color: O }} />
                  {_("قناة الترحيب المؤقت", "Greet Channel", "Salon Greet")}
                </label>
                <CustomSelect
                  value={s.greet.channelId || ""}
                  onChange={(v) => setS((p) => ({ ...p, greet: { ...p.greet, channelId: v } }))}
                  placeholder={_("اختر القناة...", "Select channel...", "Choisir un salon...")}
                  options={channelOptions}
                  disabled={readOnly}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: colors.sub }}>{_("رسالة الترحيب المؤقتة", "Greet Message", "Message Greet")}</label>
                <textarea
                  value={s.greet.message}
                  onChange={(e) => setS((p) => ({ ...p, greet: { ...p.greet, message: e.target.value } }))}
                  rows={2}
                  disabled={readOnly}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none resize-none transition-all focus:ring-2 focus:ring-ring/20"
                  style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                  placeholder={_("أهلاً {user} في {server}!", "Welcome {user} to {server}!", "Bienvenue {user} sur {server}!")}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold flex items-center gap-1.5" style={{ color: colors.sub }}>
                  <Clock className="w-3.5 h-3.5" style={{ color: O }} />
                  {_(`مدة البقاء قبل الحذف — ${s.greet.duration} ثانية`, `Auto-delete after — ${s.greet.duration}s`, `Suppression après — ${s.greet.duration}s`)}
                </label>
                <input
                  type="range"
                  min={5}
                  max={300}
                  step={5}
                  value={s.greet.duration}
                  disabled={readOnly}
                  onChange={(e) => setS((p) => ({ ...p, greet: { ...p.greet, duration: +e.target.value } }))}
                  className="w-full h-1.5 rounded-full cursor-pointer accent-primary"
                />
              </div>
            </EnableCard>
            </ProLockedArea>
          )}

          {section === "boost" && (
            <ProLockedArea locked={welcomeBoostLocked} plan="PRO" feature="شكر الداعمين">
            <MessageSection
              icon={<Zap className="w-[18px] h-[18px]" />}
              accentColor={BP}
              title={_("شكر داعمي السيرفر Boost", "Server Boost Thank-You", "Remerciement Boost")}
              description={_("رسالة شكر ورياكشنات تلقائية عند ترقية السيرفر", "Thank-you message and reactions when someone boosts", "Message de remerciement et réactions")}
              channelLabel={_("قناة شكر الداعم", "Boost Thank-You Channel", "Salon de remerciement")}
              channelPlaceholder={_("اختر القناة...", "Select channel...", "Choisir un salon...")}
              msg={s.boostMsg}
              onChange={patchBoost}
              channels={channelOptions}
              readOnly={readOnly}
              showThumbnail
              showFooter
              extra={
                <div className="space-y-3 pt-2">
                  <label className="text-xs font-semibold flex items-center gap-1.5" style={{ color: colors.sub }}>
                    <Smile className="w-3.5 h-3.5" style={{ color: BP }} />
                    {_("رياكشنات الرسالة التلقائية", "Message Reactions", "Réactions automatiques")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {s.boostMsg.reactions.map((emoji, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-1 py-1.5 rounded-full text-lg ${isAr ? "pr-3 pl-1.5" : "pl-3 pr-1.5"}`}
                        style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}` }}
                      >
                        <EmojiBadge value={emoji} size={18} />
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => patchBoost({ reactions: s.boostMsg.reactions.filter((_, i) => i !== idx) })}
                            className="text-red-400 hover:text-red-500 transition-colors p-0.5 rounded-full hover:bg-red-500/10"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                    {!readOnly && s.boostMsg.reactions.length < 10 && (
                      <EmojiPicker
                        guildId={guildId || ""}
                        isAr={isAr}
                        onSelect={(emoji) => {
                          if (emoji && !s.boostMsg.reactions.includes(emoji)) {
                            patchBoost({ reactions: [...s.boostMsg.reactions, emoji] });
                          }
                        }}
                        triggerClassName="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:opacity-80 active:scale-95 border border-dashed border-gray-500/50 bg-gray-500/10 text-gray-400"
                        placeholderText={_("أضف إيموجي", "Add Emoji", "Ajouter un émoji")}
                      />
                    )}
                  </div>
                  <p className="text-[10px]" style={{ color: colors.sub }}>
                    {_("سيضيف البوت هذه الإيموجيات كـ Reaction تلقائي على الرسالة (حتى 10)", "The bot will add these as automatic reactions (up to 10)", "Le bot ajoutera ces réactions automatiquement (jusqu'à 10)")}
                  </p>
                </div>
              }
            />
            </ProLockedArea>
          )}
        </>
      )}

      {!readOnly && (
        <SaveBar
          dirty={changed}
          saving={saving}
          onSave={handleSave}
          onReset={() => initialS && setS(() => initialS)}
        />
      )}
    </PageShell>
  );
}
