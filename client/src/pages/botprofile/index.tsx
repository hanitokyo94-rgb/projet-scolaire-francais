import { useState, useEffect, useMemo } from "react";
import { Bot } from "@/components/ui/glass-icons";
import { useParams, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { doneLoading } from "@/components/ui/skeleton";
import { openUpgradeGate } from "@/components/dashboard/UpgradeGateOverlay";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { ImageUploader } from "@/components/ui/image-uploader";
import { SectionCard } from "@/components/ui/section-card";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useGate } from "@/hooks/use-premium-gates";
export default function BotProfile() {
  const { isDark, colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const { guildId } = useParams<{ guildId: string }>();
  const [, navigate] = useLocation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_botprofile");
  const { toast } = useToast();
  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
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
  // Accept every MAX billing variant (max / max_monthly / max_yearly) —
  // checking max_monthly only wrongly locked Max-yearly guilds.
  const isMaxSub =
    !!subscription &&
    subscription.status === "active" &&
    ["max", "max_monthly", "max_yearly"].includes(String(subscription.plan));
  // MAX gate overlaid by the admin premium-gates override: when the global
  // admin frees the page, it opens for everyone (server enforces the same).
  const { locked: botprofileLocked } = useGate("botprofile", "botprofile.page", !isMaxSub);
  const pageOpen = !botprofileLocked;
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
      }
    };
    fetchSubscription();
  }, [guildId]);
  // MAX gate — the page NEVER opens for non-MAX users: bounce back to the
  // overview and float the "Please upgrade" frame above the current screen.
  const accessChecked = !loadingSub;
  useEffect(() => {
    if (accessChecked && botprofileLocked && guildId) {
      openUpgradeGate({
        plan: "MAX",
        feature: isAr ? "تخصيص ملف البوت" : "Bot Profile customization",
      });
      navigate(`/dashboard/${guildId}/overview`);
    }
  }, [accessChecked, botprofileLocked, guildId, isAr, navigate]);
  useEffect(() => {
    const fetchProfile = async () => {
      if (!guildId || !pageOpen) {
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
  }, [guildId, pageOpen, loadingSub]);
  const handleSave = async () => {
    if (!guildId || !pageOpen) return;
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
  if (loadingSub) return <PageShell loading />;
  if (!pageOpen) return null; // gated — effect already bounced back with the upgrade frame
  if (isLoading) return <PageShell loading />;
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={t("bot_profile")}
        description={t("customize_how_the_bot")}
      />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      {/* Content (shown only for MAX) - P4: Settings in 2-col grid */}{" "}
      {pageOpen && (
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
                guildId={guildId}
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
      {pageOpen && !readOnly && (
        <SaveBar dirty={dirty} onSave={handleSave} saving={isSaving} />
      )}{" "}

    </PageShell>
  );
}
