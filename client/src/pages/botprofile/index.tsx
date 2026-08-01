import { useState, useEffect, useMemo } from "react";
import { Lock, Bot } from "lucide-react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { doneLoading } from "@/components/ui/skeleton";
import ProModal from "@/pages/pro-page";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SectionCard } from "@/components/ui/section-card";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { useDirtyState } from "@/hooks/useDirtyState";
export default function BotProfile() {
  const { isDark, colors } = useAppTheme();
  const { isAr, t, lang } = useTranslation();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_botprofile");
  const { toast } = useToast();
  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [showProModal, setShowProModal] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);
  const [botName, setBotName] = useState("Drox");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [initialName, setInitialName] = useState<string | null>(null);
  const form = useMemo(
    () => ({ name: botName, avatar: avatarBase64 }),
    [botName, avatarBase64],
  );
  const initialForm = useMemo(
    () => (initialName === null ? null : { name: initialName, avatar: null }),
    [initialName],
  );
  const { dirty, commit } = useDirtyState(form, initialForm);
  const isMaxSub =
    !!subscription &&
    subscription.status === "active" &&
    subscription.plan === "max_monthly";
  useEffect(() => {
    const fetchSubscription = async () => {
      if (!guildId) return;
      setLoadingSub(true);
      try {
        const res = await api.get(`/subscriptions/${guildId}`);
        setSubscription(res.data.subscription);
      } catch {
        setSubscription(null);
      } finally {
        setLoadingSub(false);
        setAccessChecked(true);
      }
    };
    fetchSubscription();
  }, [guildId]);
  useEffect(() => {
    if (accessChecked && !isMaxSub) {
      setShowProModal(true);
    }
  }, [accessChecked, isMaxSub]);
  useEffect(() => {
    const fetchProfile = async () => {
      if (!guildId || !isMaxSub) {
        doneLoading(setIsLoading, Date.now());
        return;
      }
      const loadStart = Date.now();
      try {
        const res = await api.get(`/botprofile/${guildId}`);
        const p = res.data.profile;
        const name = p?.name || "Drox";
        setBotName(name);
        setAvatarPreview(p?.avatar || null);
        setInitialName(name);
      } catch {
      } finally {
        doneLoading(setIsLoading, loadStart);
      }
    };
    if (!loadingSub) fetchProfile();
  }, [guildId, isMaxSub, loadingSub]);
  const handleSave = async () => {
    if (!guildId || !isMaxSub) return;
    setIsSaving(true);
    try {
      const res = await api.post(`/botprofile/${guildId}`, {
        name: botName,
        avatar: avatarBase64 || null,
      });
      const errs: string[] = res.data?.errors || [];
      if (errs.length > 0) {
        toast({
          variant: "destructive",
          title: t("partially_saved"),
          description: t("failed_to_apply", { errs: errs.join(", ") }),
        });
      } else {
        toast({ title: t("saved_applied") });
      }
      setAvatarBase64(null);
      setInitialName(botName);
      commit({ name: botName, avatar: null });
    } catch {
      toast({ variant: "destructive", title: t("save_error") });
    } finally {
      setIsSaving(false);
    }
  };
  if (isMaxSub && isLoading) return <PageShell loading />;
  return (
    <PageShell>
      {" "}
      <PageHeader
        icon={<Bot className="w-5 h-5" />}
        title={t("bot_profile")}
        description={t("customize_how_the_bot")}
      />{" "}
      {readOnly && <ReadOnlyBanner />} {/* Access gate */}{" "}
      {accessChecked && !isMaxSub && (
        <SectionCard>
          {" "}
          <div className="space-y-4 text-center">
            {" "}
            <div className="flex justify-center">
              {" "}
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{
                  background: "rgba(124,58,237,0.1)",
                  border: "1px solid rgba(124,58,237,0.2)",
                }}
              >
                {" "}
                <Lock className="w-7 h-7" style={{ color: "#7c3aed" }} />{" "}
              </div>{" "}
            </div>{" "}
            <div>
              {" "}
              <h3 className="font-semibold text-base">
                {t("this_page_is_locked")}
              </h3>{" "}
              <p className="text-sm mt-1" style={{ color: colors.sub }}>
                {" "}
                {t("you_need_a_max")}{" "}
              </p>{" "}
            </div>{" "}
            <button
              onClick={() => setShowProModal(true)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{
                background: "linear-gradient(135deg, #7c3aed, #4f46e5)",
              }}
            >
              {" "}
              {t("upgrade_to_max")}{" "}
            </button>{" "}
          </div>{" "}
        </SectionCard>
      )}{" "}
      {/* Content (shown only for MAX) - P4: Settings in 2-col grid */}{" "}
      {isMaxSub && (
        <>
          {" "}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {" "}
            <SectionCard
              title={t("bot_avatar")}
              description={t("upload_a_custom_profile")}
            >
              {" "}
              <ImageUploader
                asBase64
                value={avatarPreview || ""}
                onChange={(val) => {
                  setAvatarPreview(val);
                  setAvatarBase64(val);
                }}
                placeholder={t("upload_bot_avatar")}
              />{" "}
            </SectionCard>{" "}
            <SectionCard
              title={t("bot_name")}
              description={t("the_name_the_bot")}
            >
              {" "}
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                placeholder="Drox"
                maxLength={32}
                className={`w-full h-12 rounded-xl px-4 text-sm outline-none transition-all ${isAr ? "text-right" : "text-left"}`}
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              />{" "}
              <p className="text-xs mt-2" style={{ color: colors.sub }}>
                {botName.length}/32
              </p>{" "}
            </SectionCard>{" "}
          </div>{" "}
          {/* Info Card */}{" "}
          <div
            className="p-4 rounded-2xl"
            style={{
              background: "rgba(124,58,237,0.06)",
              border: "1px solid rgba(124,58,237,0.15)",
            }}
            dir={isAr ? "rtl" : "ltr"}
          >
            {" "}
            <p className="text-xs" style={{ color: "#a78bfa" }}>
              {" "}
              {t("name_and_avatar_are")}{" "}
            </p>{" "}
          </div>{" "}
        </>
      )}{" "}
      {isMaxSub && !readOnly && (
        <SaveBar dirty={dirty} onSave={handleSave} saving={isSaving} />
      )}{" "}
      {showProModal && (
        <ProModal
          lang={lang}
          onClose={() => setShowProModal(false)}
          planType="MAX"
          accessDeniedPage={t("bot_profile")}
        />
      )}{" "}
    </PageShell>
  );
}
