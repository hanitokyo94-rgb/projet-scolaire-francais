import { useState } from "react";
import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { ChevronDown } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Hash, Users } from "@/components/ui/glass-icons";
import RoleMentionPicker from "./RoleMentionPicker";
import MessageEditor from "./MessageEditor";
import type { MessageConfig } from "./MessageEditor";
import { ProLockedArea } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
export interface StreamerEntry {
  id: string;
  streamerId: string;
  streamerName: string;
  streamerAvatar: string;
  streamerHandle: string;
  followerCount: number;
  platform: string;
  enabled: boolean;
  discordChannelId: string | null;
  discordChannelName: string | null;
  roleIds: string[];
  message: MessageConfig;
  /** Mention target chosen in the New Feed sheet: everyone / roles (roleIds) / users. */
  mentionMode?: "everyone" | "roles" | "users" | "none";
}
interface Props {
  entry: StreamerEntry;
  channels: { id: string; name: string }[];
  guildId: string;
  brandColor: string;
  isDark: boolean;
  lang: string;
  onUpdate: (id: string, patch: Partial<StreamerEntry>) => void;
  onDelete: (id: string) => void;
  readOnly?: boolean;
  /** Free plan: embed message format is Premium only. */
  embedLocked?: boolean;
}
export default function TrackedStreamerCard({
  entry,
  channels,
  guildId,
  brandColor,
  isDark,
  lang,
  onUpdate,
  onDelete,
  readOnly = false,
  embedLocked = false,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  // Pro gating: "منشن الأدوار في التنبيه" (role mentions on alerts) — admin override only,
  // dormant (unlocked) while the gate mode stays "default".
  const { locked: roleMentionsLocked } = useGate("notifications", "notifications.roleMentions");
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const borderColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
  const showAvatarImg = !!entry.streamerAvatar && !avatarBroken;
  const initial = (entry.streamerName || "?").trim().charAt(0).toUpperCase();
  const formatCount = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return String(n);
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl overflow-hidden transition-all duration-200"
      style={{
        background: cardBg,
        border: `1px solid ${borderColor}`,
        boxShadow: isDark ? "0 1px 2px rgba(0,0,0,0.2)" : "0 1px 3px rgba(0,0,0,0.04)",
      }}
    >
      {" "}
      {/* Header */}{" "}
      <div className="flex items-center gap-3 px-4 py-3.5">
        {" "}
        <div
          className="w-11 h-11 rounded-2xl shrink-0 flex items-center justify-center text-[15px] font-bold select-none"
          style={{
            border: `1px solid ${borderColor}`,
            color: brandColor,
            background: `${brandColor}16`,
            boxShadow: `0 2px 10px ${brandColor}22`,
          }}
        >
          {showAvatarImg ? (
            <img
              src={entry.streamerAvatar}
              alt=""
              className="w-full h-full rounded-2xl object-cover"
              onError={() => setAvatarBroken(true)}
            />
          ) : (
            initial
          )}
        </div>{" "}
        <div className="flex-1 min-w-0">
          {" "}
          <p
            className="text-sm font-semibold truncate"
            style={{ color: textColor }}
          >
            {" "}
            {entry.streamerName}{" "}
          </p>{" "}
          <p className="text-xs truncate mt-0.5" style={{ color: mutedColor }}>
            {" "}
            <span dir="ltr">@{entry.streamerHandle}</span>{" "}
            {entry.followerCount > 0 && (
              <span className="ms-2 inline-flex items-center gap-1">
                {" "}
                <Users className="w-3 h-3" />{" "}
                {formatCount(entry.followerCount)}{" "}
              </span>
            )}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex items-center gap-1.5 shrink-0">
          {" "}
          <Switch
            checked={entry.enabled}
            disabled={readOnly}
            onCheckedChange={(v) => onUpdate(entry.id, { enabled: v })}
          />{" "}
          {!readOnly && (
            <button
              onClick={() => onDelete(entry.id)}
              className="p-1.5 rounded-full hover:bg-red-500/10 transition-colors"
              aria-label={lang === "ar" ? "حذف" : "Delete"}
            >
              {" "}
              <Trash2 className="w-4 h-4 text-red-400" />{" "}
            </button>
          )}{" "}
          <button
            onClick={() => setExpanded((o) => !o)}
            className="p-1.5 rounded-full hover:bg-black/10 transition-colors"
            aria-label={lang === "ar" ? "توسيع" : "Expand"}
          >
            {" "}
            <ChevronDown
              className="w-4 h-4 transition-transform duration-200"
              style={{
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                color: mutedColor,
              }}
            />{" "}
          </button>{" "}
        </div>{" "}
      </div>{" "}
      {/* Expanded config - P2: Channel + Roles in 2-col grid, Message editor full-width */}{" "}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          className="px-4 pb-4 space-y-4 border-t pt-4"
          style={{ borderColor }}
        >
          {" "}
          {/* P2: Channel settings ↔ Role settings in grid lg:grid-cols-2 */}{" "}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {" "}
            {/* Discord channel */}{" "}
            <div className="space-y-1.5">
              {" "}
              <p className="font-semibold text-[13px]" style={{ color: textColor }}>
                {" "}
                {lang === "ar" ? "قناة الإشعارات" : "Notification Channel"}{" "}
              </p>{" "}
              <div className="relative">
                {" "}
                <Hash
                  className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                  style={{ color: mutedColor }}
                />{" "}
                <select
                  value={entry.discordChannelId || ""}
                  onChange={(e) => {
                    const ch = channels.find((c) => c.id === e.target.value);
                    onUpdate(entry.id, {
                      discordChannelId: e.target.value || null,
                      discordChannelName: ch?.name || null,
                    });
                  }}
                  className="w-full h-10 rounded-xl ps-10 pe-3 text-sm appearance-none cursor-pointer outline-none transition-all duration-150"
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.055)"
                      : "rgba(0,0,0,0.04)",
                    border: `1px solid ${borderColor}`,
                    color: textColor,
                  }}
                >
                  {" "}
                  <option value="">
                    {lang === "ar" ? "اختر قناة..." : "Select a channel..."}
                  </option>{" "}
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}{" "}
                </select>{" "}
              </div>{" "}
            </div>{" "}
            {/* Roles */}{" "}
            <ProLockedArea locked={roleMentionsLocked} plan="PRO" feature="منشن الأدوار في التنبيه">
            <RoleMentionPicker
              guildId={guildId}
              selectedIds={entry.roleIds || []}
              onChange={(ids) => onUpdate(entry.id, { roleIds: ids })}
              isDark={isDark}
              lang={lang}
            />{" "}
            </ProLockedArea>
          </div>{" "}
          {/* P7: Message editor stays full-width */}{" "}
          <MessageEditor
            guildId={guildId}
            value={
              entry.message || {
                type: embedLocked ? "plain" : "embed",
                embedTitle: "",
                embedDescription: "",
                embedColor: brandColor,
                embedColorEnabled: true,
                embedThumbnail: "",
                embedFooterText: "",
                embedFooterIcon: "",
                embedImage: "",
                fields: [],
                buttons: [],
              }
            }
            onChange={(msg) => onUpdate(entry.id, { message: msg })}
            brandColor={brandColor}
            isDark={isDark}
            lang={lang}
            embedLocked={embedLocked}
          />{" "}
        </motion.div>
      )}{" "}
    </motion.div>
  );
}
