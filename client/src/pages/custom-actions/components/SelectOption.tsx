import { TextureButton as Button } from "@/components/ui/texture-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronRight } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Eye, EyeOff } from "@/components/ui/glass-icons";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ACTION_TYPES } from "../constants";
import { ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
import React from "react";
export function SelectOption({
  opt,
  oi,
  isAr,
  colors,
  isDark,
  guildId,
  roles,
  expandedOpt,
  setExpandedOpt,
  emojiDisplay,
  onUpdate,
  onDelete,
}: any) {
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`;
  // Admin-overridable gate (dormant while mode === "default").
  const { locked: roleActionsLocked } = useGate("custom-actions", "custom-actions.roleActions", false);
  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div
        className="px-3 py-2.5 flex items-center justify-between cursor-pointer"
        style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.02)" }}
        onClick={() => setExpandedOpt(expandedOpt === opt.id ? null : opt.id)}
      >
        {" "}
        <div className="flex items-center gap-2">
          {" "}
          <Button
            variant="ghost"
            size="icon"
            className="text-red-500/50 hover:text-red-500 h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          >
            {" "}
            <Trash2 className="w-2.5 h-2.5" />{" "}
          </Button>{" "}
          {emojiDisplay(opt.emoji)}{" "}
          <span className="text-xs font-medium">
            {opt.label || `Option ${oi + 1}`}
          </span>{" "}
        </div>{" "}
        <ChevronRight
          className={`w-3.5 h-3.5 transition-transform ${expandedOpt === opt.id ? "rotate-90" : ""}`}
          style={subColor}
        />{" "}
      </div>{" "}
      {expandedOpt === opt.id && (
        <div
          className="p-3 space-y-3"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {" "}
            <div className="space-y-1">
              {" "}
              <Label className="text-[9px]" style={subColor}>
                {" "}
                {isAr ? "الاسم" : "Label"}{" "}
              </Label>{" "}
              <Input
                value={opt.label || ""}
                onChange={(e) => onUpdate({ label: e.target.value })}
                className={inputClass}
              />{" "}
            </div>{" "}
            <div className="space-y-1">
              {" "}
              <Label className="text-[9px]" style={subColor}>
                {" "}
                {isAr ? "الإيموجي" : "Emoji"}{" "}
              </Label>{" "}
              <div className="flex gap-2 items-center">
                {" "}
                <EmojiPicker
                  guildId={guildId || ""}
                  isAr={isAr}
                  onSelect={(emoji) => onUpdate({ emoji })}
                  triggerClassName="w-full h-10 bg-black/20"
                  placeholderText={isAr ? "اختر إيموجي" : "Select Emoji"}
                />{" "}
                {opt.emoji && (
                  <div className="text-xl shrink-0">
                    {emojiDisplay(opt.emoji)}
                  </div>
                )}{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <Label className="text-[9px]" style={subColor}>
              {" "}
              {isAr ? "الوصف (اختياري)" : "Description (optional)"}{" "}
            </Label>{" "}
            <Input
              value={opt.description || ""}
              onChange={(e) => onUpdate({ description: e.target.value })}
              className={inputClass}
              maxLength={100}
            />{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <Label className="text-[9px]" style={subColor}>
              {" "}
              <ProLockedTitle
                locked={roleActionsLocked}
                feature="أكشنات إعطاء الرتب"
                title={isAr ? "نوع الإجراء" : "Action"}
              />{" "}
            </Label>{" "}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
              {" "}
              {ACTION_TYPES.map((a) => (
                <ProLockedControl
                  key={a.id}
                  locked={["give_role", "remove_role", "toggle_role"].includes(a.id) && roleActionsLocked}
                >
                <button
                  onClick={() => onUpdate({ actionType: a.id })}
                  className="h-8 rounded-[10px] text-[10px] font-semibold flex items-center justify-center gap-1.5 transition-all"
                  style={
                    opt.actionType === a.id
                      ? {
                          border: `1.5px solid ${colors.text}`,
                          background: isDark
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(0,0,0,0.06)",
                          color: colors.text,
                        }
                      : {
                          border: `1px solid ${colors.border}`,
                          background: "transparent",
                          color: colors.sub,
                        }
                  }
                >
                  {" "}
                  {a.icon} {isAr ? a.labelAr : a.labelEn}{" "}
                </button>
                </ProLockedControl>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          {opt.actionType === "reply" && (
            <div
              className="space-y-2 p-3 rounded-xl"
              style={{
                background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)",
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              <textarea
                value={opt.reply?.content || ""}
                onChange={(e) =>
                  onUpdate({ reply: { ...opt.reply, content: e.target.value } })
                }
                placeholder={
                  isAr
                    ? "الرد الذي يُرسل للمستخدم..."
                    : "Reply sent to the user..."
                }
                className="w-full min-h-[60px] rounded-lg p-2 text-[10px] focus:outline-none resize-none"
                style={{
                  background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              />{" "}
              <div className="flex items-center gap-2">
                {" "}
                <Switch
                  checked={opt.reply?.ephemeral !== false}
                  onCheckedChange={(v) =>
                    onUpdate({ reply: { ...opt.reply, ephemeral: v } })
                  }
                />{" "}
                <div className="flex items-center gap-1">
                  {" "}
                  {opt.reply?.ephemeral !== false ? (
                    <Eye className="w-3 h-3" style={subColor} />
                  ) : (
                    <EyeOff className="w-3 h-3" style={subColor} />
                  )}{" "}
                  <span className="text-[10px]" style={subColor}>
                    {" "}
                    {isAr
                      ? opt.reply?.ephemeral !== false
                        ? "سري (يراه الفاعل فقط)"
                        : "عام (يراه الكل)"
                      : opt.reply?.ephemeral !== false
                        ? "Ephemeral (only sender)"
                        : "Public (everyone)"}{" "}
                  </span>{" "}
                </div>{" "}
              </div>{" "}
            </div>
          )}{" "}
          {["give_role", "remove_role", "toggle_role"].includes(
            opt.actionType,
          ) && (
            <div className="space-y-1">
              {" "}
              <Label className="text-[9px]" style={subColor}>
                {" "}
                {isAr ? "الرتبة" : "Role"}{" "}
              </Label>{" "}
              <Select
                value={opt.roleId || "__none__"}
                onValueChange={(v) =>
                  onUpdate({ roleId: v === "__none__" ? "" : v })
                }
              >
                {" "}
                <SelectTrigger
                  className={`h-8 rounded-lg text-[10px] ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`}
                >
                  {" "}
                  <SelectValue
                    placeholder={isAr ? "اختر رتبة" : "Select role"}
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
                  <SelectItem value="__none__">
                    {" "}
                    <span style={subColor}>{isAr ? "بدون" : "None"}</span>{" "}
                  </SelectItem>{" "}
                  {roles.map((r: any) => (
                    <SelectItem key={r.id} value={r.id}>
                      {" "}
                      {r.name}{" "}
                    </SelectItem>
                  ))}{" "}
                </SelectContent>{" "}
              </Select>{" "}
            </div>
          )}{" "}
        </div>
      )}{" "}
    </div>
  );
}
