import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { Loader2, X, Plus } from "lucide-react";
import { doneLoading } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import { Search, Radio } from "@/components/ui/glass-icons";
import StreamerSearch from "./components/StreamerSearch";
import TrackedStreamerCard, { type StreamerEntry } from "./components/TrackedStreamerCard";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { PageShell, GoldenDroxBadge, UpgradeRequiredModal } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import {
  BrandYouTube, BrandTikTok, BrandTwitch, BrandKick, BrandX, BrandInstagram,
  BrandFacebook, BrandThreads, BrandReddit, BrandSpotify, BrandSoundCloud,
  BrandTelegram, BrandRumble, BrandVimeo, BrandGitHub, BrandSteam,
  BrandBilibili, BrandVK, BrandBluesky, BrandApplePodcasts, BrandRoblox,
} from "@/components/brand-icons";

interface PlatformInfo {
  name: string;
  color: string;
  arName: string;
  icon: React.ReactNode;
}

// All 21 trackable platforms — official brand marks from shared brand-icons.
// Colors double as page accents (buttons/badges/glow) so each stays readable
// on both dark & light themes.
const platforms: Record<string, PlatformInfo> = {
  youtube:   { name: "YouTube",    color: "#FF0033", arName: "يوتيوب",       icon: <BrandYouTube /> },
  tiktok:    { name: "TikTok",     color: "#FE2C55", arName: "تيك توك",      icon: <BrandTikTok /> },
  twitch:    { name: "Twitch",     color: "#9146FF", arName: "تويتش",        icon: <BrandTwitch /> },
  kick:      { name: "Kick",       color: "#53FC18", arName: "كيك",          icon: <BrandKick /> },
  x:         { name: "X (Twitter)",color: "#1D9BF0", arName: "إكس",          icon: <BrandX /> },
  instagram: { name: "Instagram",  color: "#E4405F", arName: "إنستغرام",     icon: <BrandInstagram /> },
  facebook:  { name: "Facebook",   color: "#1877F2", arName: "فيسبوك",       icon: <BrandFacebook /> },
  threads:   { name: "Threads",    color: "#8E8E93", arName: "ثريدز",        icon: <BrandThreads /> },
  reddit:    { name: "Reddit",     color: "#FF4500", arName: "ريديت",        icon: <BrandReddit /> },
  spotify:   { name: "Spotify",    color: "#1DB954", arName: "سبوتيفاي",     icon: <BrandSpotify /> },
  soundcloud:{ name: "SoundCloud", color: "#FF5500", arName: "ساوند كلاود",  icon: <BrandSoundCloud /> },
  telegram:  { name: "Telegram",   color: "#229ED9", arName: "تيليجرام",     icon: <BrandTelegram /> },
  rumble:    { name: "Rumble",     color: "#85C742", arName: "رامبل",        icon: <BrandRumble /> },
  vimeo:     { name: "Vimeo",      color: "#1AB7EA", arName: "فيميو",        icon: <BrandVimeo /> },
  github:    { name: "GitHub",     color: "#8B5CF6", arName: "جيت هب",       icon: <BrandGitHub /> },
  steam:     { name: "Steam",      color: "#66C0F4", arName: "ستيم",         icon: <BrandSteam /> },
  bilibili:  { name: "Bilibili",   color: "#00A1D6", arName: "بيلي بيلي",    icon: <BrandBilibili /> },
  vk:        { name: "VK",         color: "#0077FF", arName: "في كي",        icon: <BrandVK /> },
  bluesky:   { name: "Bluesky",    color: "#0285FF", arName: "بلوسكاي",      icon: <BrandBluesky /> },
  podcasts:  { name: "Podcasts",   color: "#9933CC", arName: "بودكاست",      icon: <BrandApplePodcasts /> },
  roblox:    { name: "Roblox",     color: "#E2231A", arName: "روبلوكس",      icon: <BrandRoblox /> },
};

// Free plan may track up to 2 channels per platform; PRO/MAX are unlimited.

export default function NotificationPage({ platform }: { platform: string }) {
  const { isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_notifications");
  const { toast } = useToast();
  const { lang, _ } = useTranslation();
  const { hasProAccess: notifPro, loading: planLoading } = useGuildPlan(guildId);
  const FREE_TRACK_LIMIT = useFreeLimit("notifications.tracks", 2, "notifications");
  const { locked: embedLocked } = useGate("notifications", "notifications.embed", !planLoading && !notifPro);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const info = platforms[platform] || platforms.youtube;
  const [entries, setEntries] = useState<StreamerEntry[]>([]);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const originalIds = useRef<Set<string>>(new Set());

  const loadData = useCallback(async () => {
    if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
    const s = Date.now();
    try {
      const [entriesRes, chRes] = await Promise.all([
        api.get(`/notifications/${guildId}/${platform}`).catch(() => ({ data: [] })),
        api.get(`/guilds/${guildId}/channels`).catch(() => ({ data: [] })),
      ]);
      // Shape-check: a non-array envelope would poison state and crash
      // `entries.filter/map` during render (|| [] only fixes null/undefined).
      const loaded = Array.isArray(entriesRes.data) ? entriesRes.data : [];
      setEntries(loaded);
      setIsDirty(false);
      originalIds.current = new Set(loaded.map((e: StreamerEntry) => e.id));
      setChannels(chRes.data || []);
    } catch {} finally { doneLoading(setIsLoading, s); }
  }, [guildId, platform]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSelect = (streamer: any) => {
    if (atTrackLimit) { setUpgradeOpen(true); return; }
    const exists = entries.find((e) => e.streamerId === streamer.id);
    if (exists) {
      toast({ title: _("موجود", "Already added"), description: _("هذه القناة مضافة مسبقاً", "This channel is already tracked") });
      return;
    }
    const newEntry: StreamerEntry = {
      id: "new_" + Date.now() + "_" + streamer.id,
      streamerId: streamer.id,
      streamerName: streamer.name,
      streamerAvatar: streamer.avatar,
      streamerHandle: streamer.handle,
      followerCount: streamer.followerCount || 0,
      platform,
      enabled: true,
      discordChannelId: null,
      discordChannelName: null,
      roleIds: [],
      message: { type: notifPro ? "embed" : "plain", embedTitle: "", embedDescription: "", embedColor: info.color, embedColorEnabled: true, embedThumbnail: "", embedFooterText: "", embedFooterIcon: "", embedImage: "", fields: [], buttons: [] },
    };
    setEntries((prev) => [...prev, newEntry]);
    setIsDirty(true);
    setFilter("");
    setShowAdd(false);
  };

  const handleUpdate = (id: string, patch: Partial<StreamerEntry>) => {
    setEntries((prev) => prev.map((e) => (e.id === id || e.streamerId === id ? { ...e, ...patch } : e)));
    setIsDirty(true);
  };

  const handleDelete = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setIsDirty(true);
  };

  const handleReset = () => { loadData(); };

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const currentIds = new Set(entries.map((e) => e.id).filter(Boolean));

      // Delete removed entries
      const toDelete = [...originalIds.current].filter((id) => !currentIds.has(id));
      await Promise.all(toDelete.map((id) =>
        api.delete(`/notifications/${guildId}/${platform}/${id}`)
      ));

      // Create/update entries
      await Promise.all(entries.map((entry) => {
        if (entry.id && !entry.id.startsWith("new_") && originalIds.current.has(entry.id)) {
          return api.put(`/notifications/${guildId}/${platform}/${entry.id}`, entry);
        }
        const { id: _tmp, ...body } = entry;
        return api.post(`/notifications/${guildId}/${platform}`, body);
      }));

      toast({ title: _("تم الحفظ", "Saved"), description: _("تم حفظ جميع الإعدادات", "All notification settings saved") });
      await loadData();
    } catch {
      toast({ variant: "destructive", title: _("خطأ", "Error"), description: _("فشل الحفظ", "Failed to save") });
    } finally { setIsSaving(false); }
  };

  const filteredEntries = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.streamerName?.toLowerCase().includes(q) ||
        e.streamerHandle?.toLowerCase().includes(q)
    );
  }, [entries, filter]);

  // Free plan: tracked channels per platform are capped; PRO/MAX unlimited.
  const atTrackLimit = !planLoading && !notifPro && entries.length >= FREE_TRACK_LIMIT;

  if (isLoading) return <PageShell maxWidth="2xl" loading />;

  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const inputBg = isDark ? "rgba(255,255,255,0.055)" : "rgba(0,0,0,0.04)";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";

  return (
    <PageShell maxWidth="2xl">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {readOnly && <ReadOnlyBanner />}

        {/* ── Hero header: bare brand glyph with soft glow + count badge ── */}
        <div className="flex items-center gap-3.5 mb-5">
          <span
            className="flex items-center justify-center shrink-0"
            style={{
              color: info.color,
              filter: `drop-shadow(0 4px 16px ${info.color}55)`,
            }}
          >
            {info.icon}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] leading-tight font-bold tracking-tight" style={{ color: textColor }}>
                {_(`إشعارات ${info.arName}`, `${info.name} Notifications`)}
              </h1>
              {entries.length > 0 && (
                <span
                  className="inline-flex items-center gap-1 h-[22px] px-2 rounded-full text-[11px] font-semibold"
                  style={{
                    color: info.color,
                    background: `${info.color}14`,
                    border: `1px solid ${info.color}2e`,
                  }}
                >
                  <Radio className="w-3 h-3" />
                  {entries.length} {lang === "ar" ? "قناة متتبعة" : "tracked"}
                </span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: mutedColor }}>
              {_(`تتبع قنوات ${info.arName} واستقبل الإشعارات مباشرة في ديسكورد`, `Track ${info.name} channels and get alerts straight to Discord`)}
            </p>
          </div>
          {!readOnly && (
            <>
              {atTrackLimit && (
                <GoldenDroxBadge
                  feature={_(
                    `تتبع أكثر من ${FREE_TRACK_LIMIT} قنوات ${info.arName}`,
                    `Track more than ${FREE_TRACK_LIMIT} ${info.name} channels`
                  )}
                />
              )}
              <Button
                onClick={() => (atTrackLimit ? setUpgradeOpen(true) : setShowAdd((o) => !o))}
                disabled={atTrackLimit}
                className="h-9 px-4 rounded-full text-white text-[13px] font-semibold shrink-0 border-0 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: info.color,
                  boxShadow: `0 6px 18px ${info.color}3d`,
                }}
              >
                {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {showAdd ? _("إغلاق", "Close") : _("إضافة قناة", "Add")}
              </Button>
            </>
          )}
        </div>

        {/* ── Search panel (add flow) ── */}
        <AnimatePresence initial={false}>
          {showAdd && !readOnly && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="mb-5">
                <StreamerSearch platform={platform} onSelect={handleSelect} isDark={isDark} lang={lang} accentColor={info.color} platformName={info.name} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Filter search input (always visible when tracking) ── */}
        {entries.length >= 3 && (
          <div className="relative mb-4">
            <Search
              className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
              style={{ color: mutedColor }}
            />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={lang === "ar" ? "ابحث في القنوات المتتبعة..." : "Search tracked channels..."}
              className="w-full h-10 rounded-xl ps-10 pe-10 text-sm outline-none transition-all duration-200 focus:border-transparent"
              style={{
                background: inputBg,
                border: `1px solid ${borderColor}`,
                color: textColor,
                boxShadow: filter ? `0 0 0 3px ${info.color}1f` : "none",
              }}
            />
            {filter && (
              <button
                onClick={() => setFilter("")}
                className="absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-full transition-colors hover:bg-black/10"
                style={{ color: mutedColor }}
                aria-label={lang === "ar" ? "مسح البحث" : "Clear search"}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* ── Tracked streamers ── */}
        <div className="space-y-3">
          {entries.length === 0 ? (
            /* Premium iOS empty state: soft brand halo + bare glyph + CTA */
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="relative rounded-3xl px-6 py-14 text-center overflow-hidden"
              style={{
                background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                border: `1px solid ${borderColor}`,
              }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(46% 62% at 50% 30%, ${info.color}12, transparent 72%)`,
                }}
              />
              <div className="relative">
                <div
                  className="flex justify-center mb-4"
                  style={{ color: info.color, filter: `drop-shadow(0 6px 22px ${info.color}44)` }}
                >
                  {info.icon}
                </div>
                <p className="text-[15px] font-bold" style={{ color: textColor }}>
                  {_("ما في قنوات متتبعة بعد", "No tracked channels yet")}
                </p>
                <p className="text-[13px] mt-1.5 max-w-xs mx-auto leading-relaxed" style={{ color: mutedColor }}>
                  {_(`أضف أول قناة ${info.arName} وشغّل الإشعارات الفورية لسيرفرك`, `Add your first ${info.name} channel and turn on instant alerts for your server`)}
                </p>
                {!readOnly && (
                  <Button
                    onClick={() => setShowAdd(true)}
                    className="mt-5 h-9 px-5 rounded-full text-white text-[13px] font-semibold border-0"
                    style={{
                      background: info.color,
                      boxShadow: `0 6px 18px ${info.color}3d`,
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    {_(`أضف قناة ${info.arName}`, `Add ${info.name} channel`)}
                  </Button>
                )}
              </div>
            </motion.div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-3xl px-6 py-10 text-center" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${borderColor}` }}>
              <p className="text-sm font-medium" style={{ color: mutedColor }}>
                {_(`ما في نتائج لـ "${filter}"`, `No results for "${filter}"`)}
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => (
              <TrackedStreamerCard
                key={entry.streamerId}
                entry={entry}
                channels={channels}
                guildId={guildId || ""}
                brandColor={info.color}
                isDark={isDark}
                lang={lang}
                onUpdate={handleUpdate}
                onDelete={handleDelete}
                readOnly={readOnly}
                embedLocked={embedLocked}
              />
            ))
          )}
        </div>

        {/* ── Floating iOS save pill (only when dirty) ── */}
        <AnimatePresence>
          {isDirty && entries.length > 0 && !readOnly && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4"
              dir={lang === "ar" ? "rtl" : "ltr"}
            >
              <div
                className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
                style={{
                  background: isDark ? "rgba(28,28,32,0.95)" : "rgba(255,255,255,0.95)",
                  backdropFilter: "blur(16px)",
                  border: `1px solid ${info.color}4d`,
                }}
              >
                <span className="text-xs" style={{ color: mutedColor }}>
                  {_("لديك تغييرات غير محفوظة", "You have unsaved changes")}
                </span>
                <button
                  onClick={handleReset}
                  disabled={isSaving}
                  className="text-xs font-medium opacity-60 hover:opacity-100 transition-all disabled:opacity-30"
                  style={{ color: textColor }}
                >
                  {_("إلغاء", "Reset")}
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg transition-all active:scale-95 disabled:opacity-50"
                  style={{ background: info.color, boxShadow: `0 8px 24px ${info.color}40` }}
                >
                  {isSaving ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {_("جارٍ الحفظ...", "Saving...")}
                    </span>
                  ) : (
                    _("حفظ الكل", "Save All")
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Premium upgrade frame (free track limit) ── */}
        {upgradeOpen && (
          <UpgradeRequiredModal
            feature={_(
              `تتبع أكثر من ${FREE_TRACK_LIMIT} قنوات ${info.arName} — متاح في البريميوم`,
              `Tracking more than ${FREE_TRACK_LIMIT} ${info.name} channels — Premium only`
            )}
            onClose={() => setUpgradeOpen(false)}
          />
        )}
      </motion.div>
    </PageShell>
  );
}
