import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { doneLoading } from "@/components/ui/skeleton";
import { openUpgradeGate } from "@/components/dashboard/UpgradeGateOverlay";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Pencil, Trash2, Camera, CheckCircle, ImagePlus } from "@/components/ui/glass-icons";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useGate } from "@/hooks/use-premium-gates";
import { Loader2 } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Image helpers                                                       */
/* ------------------------------------------------------------------ */

const fileToBase64Resized = (file: File, maxSize: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });

/* ------------------------------------------------------------------ */
/* Inline editable text — click the text to edit it in place.          */
/* Enter / blur commits, Escape cancels. Mobile-friendly check / x.    */
/* ------------------------------------------------------------------ */

function InlineEditable(props: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  hint: string;
  multiline?: boolean;
  maxLength?: number;
  disabled?: boolean;
  className?: string;
  textStyle?: React.CSSProperties;
  editStyle?: React.CSSProperties;
  isAr: boolean;
}) {
  const {
    value,
    onChange,
    placeholder,
    hint,
    multiline,
    maxLength,
    disabled,
    className = "",
    textStyle,
    editStyle,
    isAr,
  } = props;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      ref.current.select?.();
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== value) onChange(next);
  };

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const cancel = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    setEditing(false);
    setDraft(value);
  };

  const commonInputProps = {
    value: draft,
    maxLength,
    onChange: (e: any) => setDraft(e.target.value),
    onBlur: commit,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Escape") cancel();
      if (e.key === "Enter" && (!multiline || !e.shiftKey)) {
        e.preventDefault();
        commit();
      }
    },
    placeholder,
    dir: isAr ? ("rtl" as const) : ("ltr" as const),
  };

  if (editing) {
    return (
      <div className={`w-full ${className}`} dir={isAr ? "rtl" : "ltr"} onClick={stop}>
        {multiline ? (
          <textarea
            ref={ref as any}
            {...commonInputProps}
            rows={3}
            className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none transition-all focus:ring-2 focus:ring-violet-500/40"
            style={editStyle}
          />
        ) : (
          <input
            ref={ref as any}
            type="text"
            {...commonInputProps}
            className="w-full rounded-xl px-4 py-2.5 text-sm outline-none transition-all focus:ring-2 focus:ring-violet-500/40"
            style={editStyle}
          />
        )}
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              commit();
            }}
            title="OK"
            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-[10px] bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 transition-all"
          >
            <CheckCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={cancel}
            title="✕"
            className="flex items-center text-[11px] font-semibold px-2.5 py-1.5 rounded-[10px] bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all"
          >
            ✕
          </button>
          <span className="text-[10px] opacity-60">
            {maxLength ? `${draft.length}/${maxLength}` : ""}
          </span>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) setEditing(true);
      }}
      className={`group/inline relative text-start w-full rounded-[10px] transition-all ${disabled ? "cursor-default" : "cursor-text hover:bg-black/5 dark:hover:bg-white/5"} px-2 py-1.5 -mx-2 ${className}`}
      dir={isAr ? "rtl" : "ltr"}
    >
      <span className="block" style={textStyle}>
        {value || <span className="opacity-45 italic font-normal">{placeholder}</span>}
      </span>
      {!disabled && (
        <span className="absolute top-1 end-1 opacity-0 group-hover/inline:opacity-60 transition-opacity">
          <Pencil className="w-3 h-3" />
        </span>
      )}
      {!value && !disabled && (
        <span className="block text-[10px] opacity-0 group-hover/inline:opacity-50 transition-opacity">
          {hint}
        </span>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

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
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerBase64, setBannerBase64] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [initialName, setInitialName] = useState<string | null>(null);
  const [initialTagline, setInitialTagline] = useState("");
  const [initialDescription, setInitialDescription] = useState("");

  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const form = useMemo(
    () => ({
      name: botName,
      avatar: avatarBase64,
      banner: bannerBase64,
      tagline,
      description,
    }),
    [botName, avatarBase64, bannerBase64, tagline, description],
  );
  const initialForm = useMemo(
    () =>
      initialName === null
        ? null
        : {
            name: initialName,
            avatar: null,
            banner: null,
            tagline: initialTagline,
            description: initialDescription,
          },
    [initialName, initialTagline, initialDescription],
  );
  const { dirty, commit } = useDirtyState(form, initialForm);

  // Accept every MAX billing variant (max / max_monthly / max_yearly).
  const isMaxSub =
    !!subscription &&
    subscription.status === "active" &&
    ["max", "max_monthly", "max_yearly"].includes(String(subscription.plan));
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
        setTagline(p?.tagline || "");
        setDescription(p?.description || "");
        setAvatarPreview(p?.avatar || null);
        setBannerPreview(p?.banner || null);
        setInitialName(name);
        setInitialTagline(p?.tagline || "");
        setInitialDescription(p?.description || "");
      } catch {
      } finally {
        doneLoading(setIsLoading, loadStart);
      }
    };
    if (!loadingSub) fetchProfile();
  }, [guildId, pageOpen, loadingSub]);

  const onBannerFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: t("save_error"),
          description: isAr ? "أقصى حجم للملف 10MB" : "Maximum file size is 10MB",
        });
        return;
      }
      setIsUploadingBanner(true);
      try {
        const b64 = await fileToBase64Resized(file, 800);
        setBannerPreview(b64);
        setBannerBase64(b64);
      } catch {
        toast({ variant: "destructive", title: t("save_error") });
      } finally {
        setIsUploadingBanner(false);
      }
    },
    [toast, t, isAr],
  );

  const onAvatarFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: t("save_error"),
          description: isAr ? "أقصى حجم للملف 10MB" : "Maximum file size is 10MB",
        });
        return;
      }
      try {
        const b64 = await fileToBase64Resized(file, 256);
        setAvatarPreview(b64);
        setAvatarBase64(b64);
      } catch {
        toast({ variant: "destructive", title: t("save_error") });
      }
    },
    [toast, t, isAr],
  );

  const handleSave = async () => {
    if (!guildId || !pageOpen) return;
    setIsSaving(true);
    try {
      const res = await api.post(`/botprofile/${guildId}`, {
        name: botName,
        avatar: avatarBase64 || null,
        banner: bannerBase64 === null ? null : bannerBase64,
        tagline,
        description,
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
      setBannerBase64(null);
      setInitialName(botName);
      setInitialTagline(tagline);
      setInitialDescription(description);
      commit({ name: botName, avatar: null, banner: null, tagline, description });
    } catch {
      toast({ variant: "destructive", title: t("save_error") });
    } finally {
      setIsSaving(false);
    }
  };

  if (loadingSub) return <PageShell loading />;
  if (!pageOpen) return null; // gated — effect already bounced back
  if (isLoading) return <PageShell loading />;

  const inputBg = isDark ? "rgba(0,0,0,0.35)" : "#FFFFFF";
  const cardBg = isDark ? "rgba(255,255,255,0.03)" : "#FFFFFF";
  const editStyle: React.CSSProperties = {
    background: inputBg,
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };

  return (
    <PageShell>
      <PageHeader title={t("bot_profile")} description={t("customize_how_the_bot")} />
      {readOnly && <ReadOnlyBanner />}

      {pageOpen && (
        <>
          {/* ── Discord-style profile card ─────────────────────────── */}
          <div
            className="rounded-3xl overflow-hidden transition-shadow hover:shadow-lg"
            style={{
              background: cardBg,
              border: `1px solid ${colors.border}`,
              boxShadow: isDark ? "0 8px 30px rgba(0,0,0,0.35)" : "0 8px 30px rgba(0,0,0,0.06)",
            }}
            dir={isAr ? "rtl" : "ltr"}
          >
            {/* Banner — rectangular, click to upload */}
            <div
              className="relative h-44 sm:h-52 group/banner cursor-pointer overflow-hidden"
              onClick={() => !readOnly && bannerInputRef.current?.click()}
              role="button"
              aria-label={t("bp_edit_banner")}
            >
              {bannerPreview ? (
                <img
                  src={bannerPreview}
                  alt="banner"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  className="absolute inset-0 w-full h-full"
                  style={{
                    background:
                      "linear-gradient(120deg, #7c3aed 0%, #a855f7 40%, #ec4899 70%, #f97316 100%)",
                  }}
                >
                  {/* soft decorative circles */}
                  <div className="absolute -top-10 -end-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
                  <div className="absolute bottom-0 start-1/4 w-56 h-24 rounded-full bg-white/10 blur-2xl" />
                </div>
              )}

              {/* hover edit overlay */}
              {!readOnly && (
                <div className="absolute inset-0 bg-black/0 group-hover/banner:bg-black/45 transition-all duration-200 flex items-center justify-center pointer-events-none">
                  <div className="opacity-0 group-hover/banner:opacity-100 scale-90 group-hover/banner:scale-100 transition-all duration-200 flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 backdrop-blur-md text-white text-sm font-semibold border border-white/25">
                    {isUploadingBanner ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Pencil className="w-4 h-4" />
                    )}
                    {t("bp_edit_banner")}
                  </div>
                </div>
              )}

              {/* remove banner (hover, top corner) */}
              {!readOnly && bannerPreview && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBannerPreview(null);
                    setBannerBase64("");
                  }}
                  title={t("bp_remove_banner")}
                  className="absolute top-3 end-3 opacity-0 group-hover/banner:opacity-100 transition-all p-2 rounded-full bg-black/50 text-white hover:bg-red-500/80"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              {/* text INSIDE the banner */}
              <div className="absolute bottom-3 start-4 end-4 max-w-[75%]">
                <InlineEditable
                  value={tagline}
                  onChange={setTagline}
                  placeholder={t("bp_tagline_hint")}
                  hint={t("bp_click_to_edit")}
                  maxLength={80}
                  disabled={readOnly}
                  isAr={isAr}
                  textStyle={{
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    textShadow: "0 1px 8px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)",
                  }}
                  editStyle={editStyle}
                />
              </div>
            </div>
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                onBannerFile(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />

            {/* Avatar + name row */}
            <div className="px-5 sm:px-7 pb-6">
              <div className="flex items-end gap-4 -mt-12 relative z-10">
                {/* Avatar — click to upload */}
                <div
                  className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 group/avatar cursor-pointer rounded-full"
                  style={{ boxShadow: `0 0 0 6px ${isDark ? "#141417" : "#FFFFFF"}` }}
                  onClick={() => !readOnly && avatarInputRef.current?.click()}
                  role="button"
                  aria-label={t("bp_edit_avatar")}
                >
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="avatar"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center"
                      style={{
                        background:
                          "linear-gradient(135deg, #7c3aed 0%, #a855f7 60%, #f97316 100%)",
                      }}
                    >
                      <ImagePlus className="w-8 h-8 text-white/85" />
                    </div>
                  )}
                  {!readOnly && (
                    <div className="absolute inset-0 rounded-full bg-black/0 group-hover/avatar:bg-black/45 transition-all duration-200 flex items-center justify-center pointer-events-none">
                      <div className="opacity-0 group-hover/avatar:opacity-100 transition-all">
                        <Camera className="w-6 h-6 text-white drop-shadow" />
                      </div>
                    </div>
                  )}
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    onAvatarFile(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />

                {/* Name — in front of the avatar, click to edit */}
                <div className="pb-1 min-w-0 flex-1">
                  <InlineEditable
                    value={botName}
                    onChange={(v) => v && setBotName(v)}
                    placeholder="Drox"
                    hint={t("bp_click_to_edit")}
                    maxLength={32}
                    disabled={readOnly}
                    isAr={isAr}
                    className="-ms-2"
                    textStyle={{
                      color: colors.text,
                      fontWeight: 800,
                      fontSize: "1.45rem",
                      letterSpacing: "-0.02em",
                    }}
                    editStyle={editStyle}
                  />
                  <div className="flex items-center gap-2 mt-1 px-2">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-md text-white"
                      style={{ background: "#5865F2" }}
                    >
                      {isAr ? "بوت" : "BOT"}
                    </span>
                    <span className="text-[11px]" style={{ color: colors.sub }}>
                      {t("bp_edit_name_hint")}
                    </span>
                  </div>
                </div>
              </div>

              {/* divider */}
              <div className="my-5 h-px" style={{ background: colors.border }} />

              {/* Description — text outside the banner */}
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-wide mb-1 px-2"
                  style={{ color: colors.sub }}
                >
                  {t("bp_about_title")}
                </p>
                <InlineEditable
                  value={description}
                  onChange={setDescription}
                  placeholder={t("bp_about_hint")}
                  hint={t("bp_click_to_edit")}
                  multiline
                  maxLength={300}
                  disabled={readOnly}
                  isAr={isAr}
                  textStyle={{
                    color: colors.text,
                    fontSize: "0.875rem",
                    lineHeight: 1.7,
                    whiteSpace: "pre-wrap",
                  }}
                  editStyle={editStyle}
                />
              </div>
            </div>
          </div>

          {/* Info Card */}
          <div
            className="p-4 rounded-2xl"
            style={{
              background: "rgba(124,58,237,0.06)",
              border: "1px solid rgba(124,58,237,0.15)",
            }}
            dir={isAr ? "rtl" : "ltr"}
          >
            <p className="text-xs leading-relaxed" style={{ color: "#a78bfa" }}>
              {t("bp_info_note")}
            </p>
          </div>
        </>
      )}

      {pageOpen && !readOnly && (
        <SaveBar dirty={dirty} onSave={handleSave} saving={isSaving} />
      )}
    </PageShell>
  );
}
