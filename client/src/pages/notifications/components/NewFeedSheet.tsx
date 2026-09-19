import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  AtSign, Hash, Globe, Tag, User, Users, Search,
} from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
import type { StreamerEntry } from "./TrackedStreamerCard";

/* ────────────────────────────────────────────────────────────────────────────
   iOS-style Bottom Sheet — "New [Platform] Feed"
   One template reused by every platform: icon, accent color, description and
   placeholder swap automatically; layout, spacing and motion stay identical.
   ──────────────────────────────────────────────────────────────────────────── */

export interface SheetPlatformInfo {
  name: string;
  color: string;
  arName: string;
  icon: React.ReactNode;
}

interface StreamerResult {
  id: string;
  name: string;
  avatar: string;
  handle: string;
  followerCount: number;
  platform: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  platform: string;
  platformInfo: SheetPlatformInfo;
  channels: { id: string; name: string }[];
  guildId: string;
  isDark: boolean;
  lang: string;
  onCreate: (entry: StreamerEntry) => void;
}

type MentionMode = "everyone" | "roles" | "users";

const MENTION_SEGMENTS: { key: MentionMode; icon: React.ReactNode }[] = [
  { key: "everyone", icon: <Globe className="w-3.5 h-3.5" /> },
  { key: "roles", icon: <Tag className="w-3.5 h-3.5" /> },
  { key: "users", icon: <User className="w-3.5 h-3.5" /> },
];

/** Dynamic variables available in the message template ({platform.variable} style). */
const MESSAGE_VARIABLES = [
  "{creator}",
  "{url}",
  "{platform}",
  "{title}",
  "{followers}",
];

export default function NewFeedSheet({
  open, onClose, platform, platformInfo, channels, guildId, isDark, lang, onCreate,
}: Props) {
  const isAr = lang === "ar";
  const L = (ar: string, en: string) => (isAr ? ar : en);

  /* ── Theme tokens (spec: iOS dark/light) ── */
  const sheetBg = isDark ? "#0E0E0F" : "#FFFFFF";
  const fieldBg = isDark ? "#1A1A1C" : "#F5F5F7";
  const titleColor = isDark ? "#FFFFFF" : "#1C1C1E";
  const subColor = isDark ? "#8E8E93" : "#8E8E93";
  const placeholderColor = isDark ? "#636366" : "#AEAEB2";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  // Monochrome spec: the sheet NEVER takes the platform's brand color —
  // white accents on dark themes, near-black on light, grays in between.
  const accent = isDark ? "#FFFFFF" : "#1C1C1E";
  const onAccent = isDark ? "#0A0A0B" : "#FFFFFF";

  /* ── Form state ── */
  const [account, setAccount] = useState("");
  const [selected, setSelected] = useState<StreamerResult | null>(null);
  const [results, setResults] = useState<StreamerResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [keyMissing, setKeyMissing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [channelId, setChannelId] = useState("");
  const [channelOpen, setChannelOpen] = useState(false);
  const [roleId, setRoleId] = useState<string>("");
  const [roleOpen, setRoleOpen] = useState(false);
  const [roles, setRoles] = useState<{ id: string; name: string; color?: string }[]>([]);
  const [message, setMessage] = useState("");
  const [allowMentions, setAllowMentions] = useState(false);
  const [mentionMode, setMentionMode] = useState<MentionMode>("everyone");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const dragControls = useDragControls();

  /* Reset each time the sheet opens — the template is stateless per-open. */
  useEffect(() => {
    if (open) {
      setAccount(""); setSelected(null); setResults([]); setShowResults(false);
      setManualMode(false); setSearchError(null); setKeyMissing(false); setChannelId(""); setChannelOpen(false);
      setRoleId(""); setRoleOpen(false); setAllowMentions(false);
      setMentionMode("everyone");
      setMessage(
        L(
          "🔔 {creator} نشر شيئاً جديداً!\n{url}",
          "🔔 New post from {creator}!\n{url}"
        )
      );
    }
  }, [open, platform]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Load guild roles for the Ping role dropdown. */
  useEffect(() => {
    if (!open || !guildId) return;
    let cancelled = false;
    api.get(`/guilds/${guildId}/roles`)
      .then((r) => { if (!cancelled) setRoles(Array.isArray(r.data) ? r.data : []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [open, guildId]);

  /* Escape closes the sheet (iOS-like). */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /* Lock body scroll while the sheet is up. */
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  /* ── Account search (platforms with API) with manual fallback ── */
  const doSearch = async (q: string) => {
    if (q.trim().length < 2) { setResults([]); setSearchError(null); return; }
    setIsSearching(true);
    setSearchError(null);
    try {
      const r = await api.get(
        `/notifications/${platform}/search?q=${encodeURIComponent(q.trim())}`
      );
      const data = r.data;
      const list: StreamerResult[] = Array.isArray(data)
        ? data
        : data.results || [];
      setResults(list);
      if (!Array.isArray(data) && (data.error === "manual_entry" || data.error === "needs_api_key")) {
        // No search API (kick/telegram) or the platform key isn't in .env yet —
        // degrade to exact-handle manual entry with a calm hint, never a red error.
        setManualMode(true);
        setKeyMissing(data.error === "needs_api_key");
        setSearchError(null);
        setShowResults(false);
      } else if (!Array.isArray(data) && data.error) {
        setSearchError(
          data.error === "api_key_invalid"
            ? L("مفتاح API غير صالح — تحقق من قيمة المفتاح في إعدادات السيرفر", "Invalid API key — check the key value in the server env")
            : String(data.error)
        );
        setShowResults(false);
      } else {
        setManualMode(false);
        setKeyMissing(false);
        setShowResults(list.length > 0);
      }
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const onAccountChange = (val: string) => {
    setAccount(val);
    setSelected(null);
    setManualMode(false);
    setSearchError(null);
    setKeyMissing(false);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => doSearch(val), 400);
  };

  const pickResult = (item: StreamerResult) => {
    setSelected(item);
    setAccount(item.name);
    setShowResults(false);
    setResults([]);
  };

  /* ── Derived ── */
  const resolvedHandle = useMemo(
    () => (selected?.handle || account.trim().replace(/^@/, "")).trim(),
    [selected, account]
  );
  const canCreate = resolvedHandle.length > 0 && channelId !== "";

  const selectedChannel = channels.find((c) => c.id === channelId);

  const insertVariable = (v: string) => {
    const el = textareaRef.current;
    if (!el) { setMessage((m) => `${m}${v}`); return; }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    setMessage(message.slice(0, start) + v + message.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + v.length;
      el.setSelectionRange(pos, pos);
    });
  };

  /* ── Create ── */
  const handleCreate = () => {
    if (!canCreate) return;
    const entry: StreamerEntry = {
      id: `new_${Date.now()}_${resolvedHandle}`,
      streamerId: selected?.id || `${platform}_${resolvedHandle}`,
      streamerName: selected?.name || resolvedHandle,
      streamerAvatar: selected?.avatar || "",
      streamerHandle: resolvedHandle,
      followerCount: selected?.followerCount || 0,
      platform,
      enabled: true,
      discordChannelId: channelId,
      discordChannelName: selectedChannel?.name || null,
      roleIds: allowMentions && mentionMode === "roles" && roleId ? [roleId] : [],
      mentionMode: allowMentions ? mentionMode : "none",
      message: {
        type: "plain",
        content: message.trim() ||
          L("🔔 {creator} نشر شيئاً جديداً!\n{url}", "🔔 New post from {creator}!\n{url}"),
      },
    } as StreamerEntry;
    onCreate(entry);
    onClose();
  };

  const formatCount = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return String(n);
  };

  /* ── Reusable field shell: bold mini label + borderless rounded input ── */
  const FieldLabel = ({ children }: { children: React.ReactNode }) => (
    <label className="block text-[13px] font-bold mb-1.5" style={{ color: titleColor }}>
      {children}
    </label>
  );

  const inputStyle: React.CSSProperties = {
    background: fieldBg,
    color: titleColor,
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="feed-sheet-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center"
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(6px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              // iOS release-to-close: a flick or a pull past the threshold.
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
            className="w-full sm:max-w-[440px] max-h-[90vh] flex flex-col overflow-hidden sm:rounded-[28px] rounded-t-[28px]"
            style={{
              background: sheetBg,
              boxShadow: "0 -12px 48px rgba(0,0,0,0.35)",
              fontFamily: "var(--font-sans)",
            }}
            onClick={(e) => e.stopPropagation()}
            dir={isAr ? "rtl" : "ltr"}
          >
            {/* Drag handle — starts the swipe-down-to-close gesture */}
            <div
              className="flex justify-center pt-3 pb-2 shrink-0 cursor-grab active:cursor-grabbing"
              style={{ touchAction: "none" }}
              onPointerDown={(e) => dragControls.start(e)}
            >
              <div
                className="w-9 h-[5px] rounded-full"
                style={{ background: isDark ? "#3A3A3C" : "#D1D1D6" }}
              />
            </div>

            <div className="flex-1 overflow-y-auto px-6 pb-4">
              {/* ── Header (also a drag surface for the swipe-down gesture) ── */}
              <div
                className="flex items-start gap-3 pt-2 pb-4 cursor-grab active:cursor-grabbing"
                style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
                onPointerDown={(e) => dragControls.start(e)}
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)",
                    color: accent,
                  }}
                >
                  {platformInfo.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <h2 className="text-[18px] leading-snug font-bold" style={{ color: titleColor }}>
                    {L(`فيد ${platformInfo.arName} جديد`, `New ${platformInfo.name} Feed`)}
                  </h2>
                  <p className="text-[13px] mt-0.5 leading-relaxed" style={{ color: subColor }}>
                    {L(
                      `انشر في قناة ديسكورد كلما نشر الحساب محتوى جديداً على ${platformInfo.arName}`,
                      `Post in a channel whenever the account publishes new content on ${platformInfo.name}`
                    )}
                  </p>
                </div>
              </div>
              <div className="h-px" style={{ background: divider }} />

              {/* ── Form ── */}
              <div className="pt-5 space-y-5">
                {/* Account */}
                <div className="relative">
                  <FieldLabel>{L("الحساب", "Account")}</FieldLabel>
                  <div className="relative">
                    <AtSign
                      className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                      style={{ color: subColor }}
                    />
                    <input
                      value={account}
                      onChange={(e) => onAccountChange(e.target.value)}
                      onFocus={() => results.length > 0 && setShowResults(true)}
                      placeholder={
                        manualMode
                          ? L("أدخل اسم الحساب بدقة...", "Enter an exact profile name...")
                          : L(`ابحث أو أدخل اسم الحساب بدقة على ${platformInfo.name}...`, `Enter an exact ${platformInfo.name} profile name...`)
                      }
                      className="w-full h-12 rounded-full ps-11 pe-11 text-sm outline-none transition-all duration-200 border-0"
                      style={{ ...inputStyle, boxShadow: selected ? `0 0 0 2px ${accent}55` : undefined }}
                    />
                    {isSearching && (
                      <Loader2
                        className="absolute end-4 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin"
                        style={{ color: subColor }}
                      />
                    )}
                  </div>
                  {manualMode && (
                    <p className="text-[11px] mt-1.5 px-1" style={{ color: subColor }}>
                      {keyMissing
                        ? L(
                            `بحث ${platformInfo.name} يشتغل بعد إضافة مفتاح API في إعدادات السيرفر — أو أدخل اسم الحساب بدقة الآن`,
                            `${platformInfo.name} search activates once its API key is set in the server env — or enter the exact handle now`
                          )
                        : L(
                            `${platformInfo.name} لا يوفر بحثاً مباشراً — اكتب الاسم مطابقاً تماماً للحساب`,
                            `${platformInfo.name} has no search API — type the exact profile name`
                          )}
                    </p>
                  )}
                  {searchError && (
                    <p className="text-[11px] mt-1.5 px-1" style={{ color: "#FF3B30" }}>
                      {searchError}
                    </p>
                  )}
                  {/* Search results dropdown */}
                  <AnimatePresence>
                    {showResults && results.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl overflow-hidden z-30"
                        style={{
                          background: isDark ? "#1C1C1E" : "#FFFFFF",
                          boxShadow: isDark
                            ? "0 16px 48px rgba(0,0,0,0.55)"
                            : "0 16px 48px rgba(0,0,0,0.14)",
                          border: `1px solid ${divider}`,
                        }}
                      >
                        {results.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => pickResult(item)}
                            className="w-full flex items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                            style={{ borderTop: `1px solid ${divider}` }}
                          >
                            {item.avatar ? (
                              <img
                                src={item.avatar}
                                alt=""
                                className="w-9 h-9 rounded-xl object-cover shrink-0"
                                style={{ border: `1px solid ${divider}` }}
                                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                              />
                            ) : (
                              <span
                                className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-sm font-bold"
                                style={{ border: `1px solid ${divider}`, color: subColor, background: fieldBg }}
                              >
                                {(item.name || "?").trim().charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span className="flex-1 min-w-0">
                              <span className="block text-sm font-semibold truncate" style={{ color: titleColor }}>
                                {item.name}
                              </span>
                              <span className="block text-xs truncate" style={{ color: subColor }}>
                                @{item.handle}
                              </span>
                            </span>
                            {item.followerCount > 0 && (
                              <span className="flex items-center gap-1 text-xs shrink-0" style={{ color: subColor }}>
                                <Users className="w-3 h-3" />
                                {formatCount(item.followerCount)}
                              </span>
                            )}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Channel */}
                <div>
                  <FieldLabel>{L("القناة", "Channel")}</FieldLabel>
                  <button
                    type="button"
                    onClick={() => { setChannelOpen((o) => !o); setRoleOpen(false); }}
                    className="w-full h-12 rounded-full ps-4 pe-4 flex items-center gap-2.5 text-sm transition-all duration-200"
                    style={inputStyle}
                  >
                    <Hash className="w-4 h-4 shrink-0" style={{ color: subColor }} />
                    <span
                      className="flex-1 text-start truncate"
                      style={{ color: selectedChannel ? titleColor : placeholderColor }}
                    >
                      {selectedChannel
                        ? `#${selectedChannel.name}`
                        : L("اختر قناة...", "Select a channel...")}
                    </span>
                    <ChevronDown
                      className="w-4 h-4 shrink-0 transition-transform duration-200"
                      style={{
                        color: subColor,
                        transform: channelOpen ? "rotate(180deg)" : "rotate(0deg)",
                      }}
                    />
                  </button>
                  <AnimatePresence>
                    {channelOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div
                          className="mt-1.5 rounded-2xl max-h-44 overflow-y-auto"
                          style={{ background: fieldBg, border: `1px solid ${divider}` }}
                        >
                          {channels.length === 0 ? (
                            <p className="px-4 py-3 text-xs" style={{ color: subColor }}>
                              {L("لا توجد قنوات", "No channels")}
                            </p>
                          ) : (
                            channels.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => { setChannelId(ch.id); setChannelOpen(false); }}
                                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-start transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                                style={{
                                  color: channelId === ch.id ? accent : titleColor,
                                  fontWeight: channelId === ch.id ? 600 : 400,
                                  borderTop: `1px solid ${divider}`,
                                }}
                              >
                                <Hash className="w-3.5 h-3.5 shrink-0" style={{ color: subColor }} />
                                <span className="truncate">{ch.name}</span>
                              </button>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Ping role */}
                <div>
                  <FieldLabel>{L("الرتبة المُشيرة", "Ping role")}</FieldLabel>
                  <button
                    type="button"
                    onClick={() => { setRoleOpen((o) => !o); setChannelOpen(false); }}
                    className="w-full h-12 rounded-full ps-4 pe-4 flex items-center gap-2.5 text-sm transition-all duration-200"
                    style={inputStyle}
                  >
                    <Tag className="w-4 h-4 shrink-0" style={{ color: subColor }} />
                    <span
                      className="flex-1 text-start truncate"
                      style={{ color: roleId ? titleColor : subColor }}
                    >
                      {roleId
                        ? (roles.find((r) => r.id === roleId)?.name || roleId)
                        : L("بدون رتبة", "No role")}
                    </span>
                    <ChevronDown
                      className="w-4 h-4 shrink-0 transition-transform duration-200"
                      style={{
                        color: subColor,
                        transform: roleOpen ? "rotate(180deg)" : "rotate(0deg)",
                      }}
                    />
                  </button>
                  <AnimatePresence>
                    {roleOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div
                          className="mt-1.5 rounded-2xl max-h-44 overflow-y-auto"
                          style={{ background: fieldBg, border: `1px solid ${divider}` }}
                        >
                          {[
                            { id: "", name: L("بدون رتبة", "No role"), color: undefined as string | undefined },
                            ...roles,
                          ].map((role) => (
                            <button
                              key={role.id || "__none__"}
                              type="button"
                              onClick={() => { setRoleId(role.id); setRoleOpen(false); }}
                              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-start transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                              style={{
                                color: roleId === role.id ? accent : titleColor,
                                fontWeight: roleId === role.id ? 600 : 400,
                                borderTop: `1px solid ${divider}`,
                              }}
                            >
                              <Tag className="w-3.5 h-3.5 shrink-0" style={{ color: subColor }} />
                              <span className="truncate">{role.name}</span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Message */}
                <div>
                  <FieldLabel>{L("الرسالة", "Message")}</FieldLabel>
                  <div className="relative">
                    <textarea
                      ref={textareaRef}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={4}
                      placeholder={L(
                        "اكتب نص الإشعار... استخدم المتغيرات الديناميكية",
                        "Write the alert text... use dynamic variables"
                      )}
                      className="w-full rounded-2xl px-4 py-3 text-sm outline-none resize-none border-0 leading-relaxed"
                      style={{ ...inputStyle, minHeight: "96px" }}
                    />
                  </div>
                  {/* Variable chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {MESSAGE_VARIABLES.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => insertVariable(v)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium transition-all active:scale-95"
                        style={{
                          background: `${accent}14`,
                          color: accent,
                          border: `1px solid ${accent}2e`,
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Allow Mentions */}
                <div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-[13px] font-bold" style={{ color: titleColor }}>
                      {L("السماح بالمنشن", "Allow Mentions")}
                    </span>
                    <span className="flex items-center gap-2.5">
                      <span className="text-[12px]" style={{ color: allowMentions ? accent : subColor }}>
                        {allowMentions ? L("مُفعّل", "Enabled") : L("مُعطّل", "Disabled")}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={allowMentions}
                        onClick={() => setAllowMentions((v) => !v)}
                        className="relative w-[46px] h-[28px] rounded-full transition-colors duration-200 shrink-0"
                        style={{ background: allowMentions ? accent : isDark ? "#39393D" : "#E9E9EB" }}
                      >
                        <motion.span
                          layout
                          transition={{ type: "spring", damping: 22, stiffness: 380 }}
                          className="absolute top-[2px] w-[24px] h-[24px] rounded-full bg-white shadow"
                          style={{ [isAr ? "right" : "left"]: allowMentions ? "20px" : "2px" } as React.CSSProperties}
                        />
                      </button>
                    </span>
                  </div>

                  {/* Segmented control — Everyone / Roles / Users */}
                  <AnimatePresence>
                    {allowMentions && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div
                          className="mt-2.5 p-1 flex gap-1 rounded-full"
                          style={{ background: fieldBg }}
                        >
                          {MENTION_SEGMENTS.map((seg) => {
                            const active = mentionMode === seg.key;
                            return (
                              <button
                                key={seg.key}
                                type="button"
                                onClick={() => setMentionMode(seg.key)}
                                className="flex-1 h-9 rounded-full flex items-center justify-center gap-1.5 text-[12px] font-semibold transition-all duration-200"
                                style={{
                                  background: active ? (isDark ? "#2C2C2E" : "#FFFFFF") : "transparent",
                                  color: active ? titleColor : subColor,
                                  boxShadow: active
                                    ? isDark
                                      ? "0 2px 8px rgba(0,0,0,0.4)"
                                      : "0 2px 8px rgba(0,0,0,0.10)"
                                    : "none",
                                }}
                              >
                                {seg.icon}
                                {seg.key === "everyone"
                                  ? L("الجميع", "Everyone")
                                  : seg.key === "roles"
                                  ? L("الرتب", "Roles")
                                  : L("الأعضاء", "Users")}
                              </button>
                            );
                          })}
                        </div>
                        {mentionMode === "roles" && (
                          <p className="text-[11px] mt-1.5 px-2" style={{ color: subColor }}>
                            {roleId
                              ? L(
                                  `سيتم منشن الرتبة: ${roles.find((r) => r.id === roleId)?.name || roleId}`,
                                  `Will ping role: ${roles.find((r) => r.id === roleId)?.name || roleId}`
                                )
                              : L("اختر رتبة من حقل Ping role بالأعلى", "Pick a role in the Ping role field above")}
                          </p>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* ── Footer: primary action ── */}
            <div
              className="shrink-0 px-6 pt-3 pb-6"
              style={{
                background: sheetBg,
                borderTop: `1px solid ${divider}`,
              }}
            >
              <button
                type="button"
                onClick={handleCreate}
                disabled={!canCreate}
                className="w-full h-12 rounded-full text-[15px] font-bold transition-all duration-200 active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed"
                style={{
                  background: accent,
                  color: onAccent,
                  boxShadow: canCreate
                    ? isDark ? "0 8px 24px rgba(255,255,255,0.14)" : "0 8px 24px rgba(0,0,0,0.22)"
                    : "none",
                }}
              >
                {L("إنشاء الفيد", "Create feed")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
