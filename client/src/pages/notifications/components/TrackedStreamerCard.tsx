import { useState } from "react";
import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { ChevronDown } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Hash, Users } from "@/components/ui/glass-icons";
import RoleMentionPicker from "./RoleMentionPicker";
import MessageEditor from "./MessageEditor";
import type { MessageConfig } from "./MessageEditor";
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
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const borderColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
  const formatCount = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return String(n);
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl overflow-hidden transition-all"
      style={{ background: cardBg, border: `1px solid ${borderColor}` }}
    >
      {" "}
      {/* Header */}{" "}
      <div className="flex items-center gap-3 px-4 py-3">
        {" "}
        <img
          src={entry.streamerAvatar}
          alt=""
          className="w-10 h-10 rounded-xl object-cover"
        />{" "}
        <div className="flex-1 min-w-0">
          {" "}
          <p
            className="text-sm font-semibold truncate"
            style={{ color: textColor }}
          >
            {" "}
            {entry.streamerName}{" "}
          </p>{" "}
          <p className="text-xs truncate" style={{ color: mutedColor }}>
            {" "}
            @{entry.streamerHandle}{" "}
            {entry.followerCount > 0 && (
              <span className="ml-2 inline-flex items-center gap-1">
                {" "}
                <Users className="w-3 h-3" />{" "}
                {formatCount(entry.followerCount)}{" "}
              </span>
            )}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <Switch
            checked={entry.enabled}
            disabled={readOnly}
            onCheckedChange={(v) => onUpdate(entry.id, { enabled: v })}
          />{" "}
          {!readOnly && (
            <button
              onClick={() => onDelete(entry.id)}
              className="p-1.5 rounded-lg hover:bg-red-500/10 transition-colors"
            >
              {" "}
              <Trash2 className="w-4 h-4 text-red-400" />{" "}
            </button>
          )}{" "}
          <button
            onClick={() => setExpanded((o) => !o)}
            className="p-1.5 rounded-lg hover:bg-black/10 transition-colors"
          >
            {" "}
            <ChevronDown
              className="w-4 h-4 transition-transform"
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
              <p className="font-semibold text-sm" style={{ color: textColor }}>
                {" "}
                {lang === "ar" ? "قناة الإشعارات" : "Notification Channel"}{" "}
              </p>{" "}
              <div className="relative">
                {" "}
                <Hash
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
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
                  className="w-full h-10 rounded-xl px-10 text-sm appearance-none cursor-pointer"
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.06)"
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
            <RoleMentionPicker
              guildId={guildId}
              selectedIds={entry.roleIds || []}
              onChange={(ids) => onUpdate(entry.id, { roleIds: ids })}
              isDark={isDark}
              lang={lang}
            />{" "}
          </div>{" "}
          {/* P7: Message editor stays full-width */}{" "}
          <MessageEditor
            value={
              entry.message || {
                type: "embed",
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
          />{" "}
        </motion.div>
      )}{" "}
    </motion.div>
  );
}
