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
import { PageShell } from "@/components/dashboard";

interface PlatformInfo {
  name: string;
  color: string;
  arName: string;
  icon: React.ReactNode;
}

const platforms: Record<string, PlatformInfo> = {
  youtube: {
    name: "YouTube",
    color: "#FF0033",
    arName: "يوتيوب",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0033"/>
      </svg>
    ),
  },
  tiktok: {
    name: "TikTok",
    color: "#FE2C55",
    arName: "تيك توك",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" fill="#FE2C55"/>
      </svg>
    ),
  },
  twitch: {
    name: "Twitch",
    color: "#9146FF",
    arName: "تويتش",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" fill="#9146FF"/>
      </svg>
    ),
  },
  kick: {
    name: "Kick",
    color: "#53FC18",
    arName: "كيك",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
        <path d="M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z" fill="#53FC18"/>
      </svg>
    ),
  },
};

export default function NotificationPage({ platform }: { platform: string }) {
  const { isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_notifications");
  const { toast } = useToast();
  const { lang, _ } = useTranslation();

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
      const loaded = entriesRes.data || [];
      setEntries(loaded);
      setIsDirty(false);
      originalIds.current = new Set(loaded.map((e: StreamerEntry) => e.id));
      setChannels(chRes.data || []);
    } catch {} finally { doneLoading(setIsLoading, s); }
  }, [guildId, platform]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSelect = (streamer: any) => {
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
      message: { type: "embed", embedTitle: "", embedDescription: "", embedColor: info.color, embedColorEnabled: true, embedThumbnail: "", embedFooterText: "", embedFooterIcon: "", embedImage: "", fields: [], buttons: [] },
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
            <Button
              onClick={() => setShowAdd((o) => !o)}
              className="h-9 px-4 rounded-full text-white text-[13px] font-semibold shrink-0 border-0"
              style={{
                background: info.color,
                boxShadow: `0 6px 18px ${info.color}3d`,
              }}
            >
              {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showAdd ? _("إغلاق", "Close") : _("إضافة قناة", "Add")}
            </Button>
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
                <StreamerSearch platform={platform} onSelect={handleSelect} isDark={isDark} lang={lang} />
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
      </motion.div>
    </PageShell>
  );
}
