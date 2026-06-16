import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Loader2, Plus } from "lucide-react";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import axios from "axios";
import StreamerSearch from "./components/StreamerSearch";
import TrackedStreamerCard, { type StreamerEntry } from "./components/TrackedStreamerCard";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";

interface PlatformInfo {
  name: string;
  color: string;
  arName: string;
  icon: React.ReactNode;
}

const platforms: Record<string, PlatformInfo> = {
  youtube: {
    name: "YouTube",
    color: "#FF0000",
    arName: "يوتيوب",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0000"/>
      </svg>
    ),
  },
  tiktok: {
    name: "TikTok",
    color: "#FE2C55",
    arName: "تيك توك",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" fill="#FE2C55"/>
      </svg>
    ),
  },
  twitch: {
    name: "Twitch",
    color: "#9146FF",
    arName: "تويتش",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" fill="#9146FF"/>
      </svg>
    ),
  },
  kick: {
    name: "Kick",
    color: "#53FC18",
    arName: "كيك",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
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
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const info = platforms[platform] || platforms.youtube;
  const [entries, setEntries] = useState<StreamerEntry[]>([]);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const originalIds = useRef<Set<string>>(new Set());

  const loadData = useCallback(async () => {
    if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
    const s = Date.now();
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const h = { Authorization: `Bearer ${session.token}` };
      const [entriesRes, chRes] = await Promise.all([
        axios.get(`/api/notifications/${guildId}/${platform}`, { headers: h }).catch(() => ({ data: [] })),
        axios.get(`/api/guilds/${guildId}/channels`, { headers: h }).catch(() => ({ data: [] })),
      ]);
      const loaded = entriesRes.data || [];
      setEntries(loaded);
      originalIds.current = new Set(loaded.map((e: StreamerEntry) => e.id));
      setChannels(chRes.data || []);
    } catch {} finally { doneLoading(setIsLoading, s); }
  }, [guildId, platform]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSelect = (streamer: any) => {
    const exists = entries.find((e) => e.streamerId === streamer.id);
    if (exists) {
      toast({ title: isAr ? "موجود" : "Already added", description: isAr ? "هذه القناة مضافة مسبقاً" : "This channel is already tracked" });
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
    setShowAdd(false);
  };

  const handleUpdate = (id: string, patch: Partial<StreamerEntry>) => {
    setEntries((prev) => prev.map((e) => (e.id === id || e.streamerId === id ? { ...e, ...patch } : e)));
  };

  const handleDelete = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const h = { Authorization: `Bearer ${session.token}`, "Content-Type": "application/json" };
      const currentIds = new Set(entries.map((e) => e.id).filter(Boolean));

      // Delete removed entries
      const toDelete = [...originalIds.current].filter((id) => !currentIds.has(id));
      await Promise.all(toDelete.map((id) =>
        axios.delete(`/api/notifications/${guildId}/${platform}/${id}`, { headers: h })
      ));

      // Create/update entries
      await Promise.all(entries.map((entry) => {
        if (entry.id && !entry.id.startsWith("new_") && originalIds.current.has(entry.id)) {
          return axios.put(`/api/notifications/${guildId}/${platform}/${entry.id}`, entry, { headers: h });
        }
        const { id: _tmp, ...body } = entry;
        return axios.post(`/api/notifications/${guildId}/${platform}`, body, { headers: h });
      }));

      toast({ title: isAr ? "تم الحفظ" : "Saved", description: isAr ? "تم حفظ جميع الإعدادات" : "All notification settings saved" });
      await loadData();
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: isAr ? "فشل الحفظ" : "Failed to save" });
    } finally { setIsSaving(false); }
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <SkeletonConfig width="200" height="32" />
        <SkeletonConfig width="100%" height="120" />
        <SkeletonConfig width="100%" height="120" />
      </div>
    );
  }

  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";

  return (
    <div className="p-6 max-w-2xl mx-auto" dir={isAr ? "rtl" : "ltr"}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {readOnly && <ReadOnlyBanner lang={lang} />}
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${info.color}18` }}>
            {info.icon}
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold" style={{ color: textColor }}>
              {isAr ? `إشعارات ${info.arName}` : `${info.name} Notifications`}
            </h1>
            <p className="text-sm" style={{ color: mutedColor }}>
              {isAr ? `تتبع قنوات ${info.arName} واستقبل الإشعارات` : `Track ${info.name} channels and receive notifications`}
            </p>
          </div>
          {!readOnly && (
            <Button onClick={() => setShowAdd((o) => !o)} className="h-9 px-4 rounded-xl text-white text-sm font-semibold" style={{ background: info.color }}>
              <Plus className="w-4 h-4 mr-1.5" />
              {isAr ? "إضافة" : "Add"}
            </Button>
          )}
        </div>

        {/* Search panel */}
        {showAdd && (
          <div className="mb-6">
            <StreamerSearch platform={platform} onSelect={handleSelect} isDark={isDark} lang={lang} />
          </div>
        )}

        {/* Tracked streamers */}
        <div className="space-y-3">
          {entries.length === 0 && (
            <div className="rounded-2xl p-8 text-center" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)" }}>
              <p className="text-sm font-medium" style={{ color: mutedColor }}>
                {isAr ? "لا توجد قنوات مضافة. اضف قناة للبدء" : "No channels added yet. Add a channel to get started."}
              </p>
            </div>
          )}
          {entries.map((entry) => (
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
          ))}
        </div>

        {/* Save */}
        {entries.length > 0 && !readOnly && (
          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="h-10 px-6 rounded-xl text-white font-semibold text-sm"
              style={{ background: info.color }}
            >
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {isAr ? "حفظ الكل" : "Save All"}
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
