import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmojiPickerModal, EmojiPicker } from "@/components/ui/emoji-picker";
import {
  MessageSquare,
  Shield,
  Radio,
  Lock,
  ChevronRight,
  List,
  Star,
  Hash,
} from "lucide-react";
import { DEFAULT_FEATURE_OPTS } from "../constants";
export function TicketFeaturesTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, guildId, channels } = useTicketConfig();
  const [showFeaturesMenu, setShowFeaturesMenu] = useState(false);
  const [ratingEmojiPicker, setRatingEmojiPicker] = useState<number | null>(
    null,
  );
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;
  const defaultOpts = DEFAULT_FEATURE_OPTS;
  return (
    <div className="space-y-3">
      {" "}
      {[
        {
          id: "transcript",
          icon: <MessageSquare className="w-4 h-4" />,
          title: isAr ? "السجلات" : "Transcripts",
          desc: isAr
            ? "حفظ سجل المحادثات عند الإغلاق"
            : "Save message logs on close",
        },
        {
          id: "member_manage",
          icon: <Shield className="w-4 h-4" />,
          title: isAr ? "إدارة الأعضاء" : "Member Controls",
          desc: isAr
            ? "إضافة/إزالة مستخدمين من التذكرة"
            : "Add/remove users from ticket",
        },
        {
          id: "mention_admin",
          icon: <Radio className="w-4 h-4" />,
          title: isAr ? "تنبيه الإدارة" : "Admin Alerts",
          desc: isAr
            ? "إشعار الطاقم عند فتح تذكرة"
            : "Notify staff on ticket open",
        },
        {
          id: "auto_close",
          icon: <Lock className="w-4 h-4" />,
          title: isAr ? "إغلاق تلقائي" : "Auto Close",
          desc: isAr
            ? "إغلاق التذاكر الخاملة تلقائياً"
            : "Auto close idle tickets",
        },
      ].map((f) => (
        <div
          key={f.id}
          className="flex items-center justify-between p-5 rounded-2xl transition-all"
          style={cardStyle}
        >
          {" "}
          <Switch
            checked={config.features?.includes(f.id)}
            onCheckedChange={(c) =>
              setConfig({
                ...config,
                features: c
                  ? [...(config.features || []), f.id]
                  : (config.features || []).filter((x: string) => x !== f.id),
              })
            }
          />{" "}
          <div
            className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
          >
            {" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <h4 className="font-medium text-sm">{f.title}</h4>{" "}
              <p className="text-xs" style={subColor}>
                {f.desc}
              </p>{" "}
            </div>{" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.05)",
              }}
            >
              {" "}
              <span style={subColor}>{f.icon}</span>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      ))}{" "}
      {/* ── Features Select Menu ── */}{" "}
      <div className="rounded-2xl overflow-hidden" style={cardStyle}>
        {" "}
        <div
          className="flex items-center justify-between p-5 cursor-pointer"
          onClick={() => setShowFeaturesMenu(!showFeaturesMenu)}
        >
          {" "}
          <ChevronRight
            className={`w-4 h-4 transition-transform ${showFeaturesMenu ? "rotate-90" : ""}`}
            style={subColor}
          />{" "}
          <div
            className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
          >
            {" "}
            <div className={isAr ? "text-right" : "text-left"}>
              {" "}
              <p className="font-medium text-sm">
                {isAr ? "قائمة الميزات" : "Features Menu"}
              </p>{" "}
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "تخصيص اسم وخيارات قائمة الميزات داخل التذكرة"
                  : "Customize the features select menu inside ticket"}
              </p>{" "}
            </div>{" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.05)",
              }}
            >
              {" "}
              <List className="w-4 h-4" style={subColor} />{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        {showFeaturesMenu && (
          <div
            className="px-5 pb-5 space-y-4"
            style={{ borderTop: `1px solid ${colors.border}` }}
          >
            {" "}
            <div className="h-3" />{" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "اسم القائمة (Placeholder)" : "Menu Name (Placeholder)"}
              </Label>{" "}
              <Input
                value={config.featuresMenu?.placeholder || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    featuresMenu: {
                      ...(config.featuresMenu || {}),
                      placeholder: e.target.value,
                    },
                  })
                }
                placeholder="⚙️ Features"
                className={inputClass}
              />{" "}
            </div>{" "}
            <div className="space-y-3">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "خيارات القائمة" : "Menu Options"}
              </Label>{" "}
              {(() => {
                const opts: any[] =
                  config.featuresMenu?.options?.length > 0
                    ? config.featuresMenu.options
                    : defaultOpts;
                return opts.map((fOpt: any, fi: number) => {
                  const updateFOpt = (field: string, val: string) => {
                    const currentOpts =
                      config.featuresMenu?.options?.length > 0
                        ? [...config.featuresMenu.options]
                        : [...defaultOpts];
                    currentOpts[fi] = { ...currentOpts[fi], [field]: val };
                    setConfig({
                      ...config,
                      featuresMenu: {
                        ...(config.featuresMenu || {}),
                        options: currentOpts,
                      },
                    });
                  };
                  return (
                    <div
                      key={fi}
                      className="p-3 rounded-xl space-y-2"
                      style={{
                        background: isDark
                          ? "rgba(0,0,0,0.15)"
                          : "rgba(0,0,0,0.03)",
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      {" "}
                      <p className="text-[10px] font-semibold" style={subColor}>
                        {fOpt.value}
                      </p>{" "}
                      <div className="flex items-center gap-2">
                        {" "}
                        <EmojiPicker
                          guildId={guildId}
                          onSelect={(emojiStr) => {
                            const currentOpts =
                              config.featuresMenu?.options?.length > 0
                                ? [...config.featuresMenu.options]
                                : [...defaultOpts];
                            currentOpts[fi] = {
                              ...currentOpts[fi],
                              emoji: emojiStr,
                            };
                            setConfig({
                              ...config,
                              featuresMenu: {
                                ...(config.featuresMenu || {}),
                                options: currentOpts,
                              },
                            });
                          }}
                          isAr={isAr}
                          triggerClassName="h-9 w-9 shrink-0 border-white/10 bg-black/20 text-lg rounded-lg"
                          placeholderText={fOpt.emoji || "➕"}
                        />{" "}
                        <Input
                          value={fOpt.label || ""}
                          onChange={(e) => updateFOpt("label", e.target.value)}
                          className={inputClass + " flex-1"}
                          placeholder={
                            isAr ? "اسم الخيار..." : "Option label..."
                          }
                        />{" "}
                      </div>{" "}
                      <Input
                        value={fOpt.description || ""}
                        onChange={(e) =>
                          updateFOpt("description", e.target.value)
                        }
                        className={inputClass}
                        placeholder={
                          isAr ? "وصف اختياري..." : "Description (optional)..."
                        }
                        maxLength={100}
                      />{" "}
                    </div>
                  );
                });
              })()}{" "}
            </div>{" "}
          </div>
        )}{" "}
      </div>{" "}
      {/* Feedback Channel */}{" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Star className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "قناة الفيدباك" : "Feedback Channel"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "ترسل تقييمات الدعم لهذه القناة مع النجوم ومنشن"
                : "Ratings are sent here with stars & mentions"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <Select
          value={config.feedbackChannel || ""}
          onValueChange={(v) => setConfig({ ...config, feedbackChannel: v })}
        >
          {" "}
          <SelectTrigger
            className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
          >
            {" "}
            <SelectValue
              placeholder={
                isAr ? "اختر قناة الفيدباك" : "Select feedback channel"
              }
            />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            {channels.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {" "}
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5" style={subColor} />
                  {c.name}
                </div>{" "}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
        {config.feedbackChannel && (
          <p className="text-xs" style={{ color: "#4ade80" }}>
            ✓{" "}
            {isAr
              ? "سيتم إرسال التقييمات مع زر رابط حساب الإداري ومنشن صاحب التذكرة"
              : "Ratings will be sent with staff profile link & ticket owner mention"}
          </p>
        )}{" "}
      </div>{" "}
      {/* Feedback Modal toggle */}{" "}
      <div
        className="flex items-center justify-between p-5 rounded-2xl transition-all"
        style={cardStyle}
      >
        {" "}
        <Switch
          checked={config.requireRatingFeedback || false}
          onCheckedChange={(c) =>
            setConfig({ ...config, requireRatingFeedback: c })
          }
        />{" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}
        >
          {" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h4 className="font-medium text-sm">
              {isAr ? "مودال الفيدباك" : "Feedback Modal"}
            </h4>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "يفتح نافذة كتابة تعليق بعد اختيار النجوم"
                : "Opens a text field after selecting stars"}
            </p>{" "}
          </div>{" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <MessageSquare className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* Rating Reactions */}{" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Star className="w-4 h-4" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "رياكشن التقييم" : "Rating Reactions"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "إيموجي يُضاف كرياكشن على رسالة الفيدباك لكل تقييم"
                : "Emoji added as reaction on each rating message"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="grid grid-cols-5 gap-2">
          {" "}
          {[1, 2, 3, 4, 5].map((star) => (
            <div key={star} className="space-y-1">
              {" "}
              <p className="text-[10px] text-center" style={subColor}>
                {"⭐".repeat(star)}
              </p>{" "}
              <button
                type="button"
                onClick={() =>
                  setRatingEmojiPicker(ratingEmojiPicker === star ? null : star)
                }
                className="w-full h-11 rounded-xl flex items-center justify-center text-xl transition-all"
                style={{
                  background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9",
                  border: `1px solid ${ratingEmojiPicker === star ? colors.text : colors.border}`,
                }}
              >
                {" "}
                {config.ratingReactions?.[star] ||
                  config.ratingReactions?.[String(star)] ||
                  "➕"}{" "}
              </button>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {/* Rating Emoji Picker */}{" "}
      <EmojiPickerModal
        open={ratingEmojiPicker !== null}
        onClose={() => setRatingEmojiPicker(null)}
        guildId={guildId}
        onSelect={(emojiStr) => {
          const star = ratingEmojiPicker;
          setConfig({
            ...config,
            ratingReactions: {
              ...(config.ratingReactions || {}),
              [star]: emojiStr,
            },
          });
          setRatingEmojiPicker(null);
        }}
      />{" "}
    </div>
  );
}
