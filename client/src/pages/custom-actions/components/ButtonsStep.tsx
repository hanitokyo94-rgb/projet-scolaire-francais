import { TextureButton as Button } from "@/components/ui/texture-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, ChevronRight } from "lucide-react";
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
import { CustomActionConfig } from "../types";
import { BUTTON_STYLES, ACTION_TYPES, mkButton } from "../constants";
import { ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
import React from "react";
export function ButtonsStep({
  config,
  setConfig,
  isAr,
  colors,
  isDark,
  guildId,
  roles,
  expandedBtn,
  setExpandedBtn,
  emojiDisplay,
}: {
  config: CustomActionConfig;
  setConfig: (config: CustomActionConfig) => void;
  isAr: boolean;
  colors: any;
  isDark: boolean;
  guildId: string;
  roles: any[];
  expandedBtn: string | null;
  setExpandedBtn: (id: string | null) => void;
  emojiDisplay: (e: string) => React.ReactNode;
}) {
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  // Admin-overridable gate (dormant while mode === "default").
  const { locked: roleActionsLocked } = useGate("custom-actions", "custom-actions.roleActions", false);
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`;
  return (
    <div className="space-y-4">
      {" "}
      <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <Button
            size="sm"
            onClick={() =>
              setConfig({
                ...config,
                buttons: [...(config.buttons || []), mkButton() as any],
              })
            }
            disabled={(config.buttons || []).length >= 25}
            className="text-xs rounded-xl gap-1.5"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.05)"
                : "rgba(0,0,0,0.06)",
              color: colors.text,
            }}
          >
            {" "}
            <Plus className="w-3 h-3" /> {isAr ? "إضافة زر" : "Add Button"}{" "}
          </Button>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "الأزرار" : "Buttons"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {" "}
              {isAr
                ? "أزرار تفاعلية (أقصى 25)"
                : "Interactive buttons (max 25)"}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        {(config.buttons || []).length === 0 && (
          <p className="text-center text-xs py-6" style={subColor}>
            {" "}
            {isAr
              ? "لا توجد أزرار. اضغط إضافة."
              : "No buttons yet. Click Add."}{" "}
          </p>
        )}{" "}
        <div className="space-y-3">
          {" "}
          {(config.buttons || []).map((btn: any) => (
            <div
              key={btn.id}
              className="rounded-2xl overflow-hidden"
              style={{ border: `1px solid ${colors.border}` }}
            >
              {" "}
              <div
                className="p-4 flex items-center justify-between cursor-pointer"
                style={{
                  background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)",
                }}
                onClick={() =>
                  setExpandedBtn(expandedBtn === btn.id ? null : btn.id)
                }
              >
                {" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500/50 hover:text-red-500 h-7 w-7"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfig({
                        ...config,
                        buttons: (config.buttons || []).filter(
                          (b: any) => b.id !== btn.id,
                        ),
                      });
                    }}
                  >
                    {" "}
                    <Trash2 className="w-3 h-3" />{" "}
                  </Button>{" "}
                  <span className="text-lg">{emojiDisplay(btn.emoji)}</span>{" "}
                  <span className="font-medium text-sm">
                    {btn.label || "Button"}
                  </span>{" "}
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{
                      background:
                        BUTTON_STYLES.find((s) => s.id === btn.style)?.hex ||
                        "#5865f2",
                    }}
                  />{" "}
                </div>{" "}
                <div className="flex items-center gap-2">
                  {" "}
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full"
                    style={{
                      background: isDark
                        ? "rgba(255,255,255,0.06)"
                        : "rgba(0,0,0,0.06)",
                      color: colors.sub,
                    }}
                  >
                    {" "}
                    {
                      ACTION_TYPES.find((a) => a.id === btn.actionType)?.[
                        isAr ? "labelAr" : "labelEn"
                      ]
                    }{" "}
                  </span>{" "}
                  <ChevronRight
                    className={`w-4 h-4 transition-transform ${expandedBtn === btn.id ? "rotate-90" : ""}`}
                    style={subColor}
                  />{" "}
                </div>{" "}
              </div>{" "}
              {expandedBtn === btn.id && (
                <div
                  className="p-4 space-y-4"
                  style={{ borderTop: `1px solid ${colors.border}` }}
                >
                  {" "}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {" "}
                    <div className="space-y-1.5">
                      {" "}
                      <Label className="text-[10px]" style={subColor}>
                        {" "}
                        {isAr ? "اسم الزر" : "Label"}{" "}
                      </Label>{" "}
                      <Input
                        value={btn.label || ""}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            buttons: (config.buttons || []).map((b: any) =>
                              b.id === btn.id
                                ? { ...b, label: e.target.value }
                                : b,
                            ),
                          })
                        }
                        className={inputClass}
                      />{" "}
                    </div>{" "}
                    <div className="space-y-1.5">
                      {" "}
                      <Label className="text-[10px]" style={subColor}>
                        {" "}
                        {isAr ? "الإيموجي" : "Emoji"}{" "}
                      </Label>{" "}
                      <div className="flex gap-2 items-center">
                        {" "}
                        <EmojiPicker
                          guildId={guildId || ""}
                          isAr={isAr}
                          onSelect={(emoji) => {
                            setConfig({
                              ...config,
                              buttons: (config.buttons || []).map((b: any) =>
                                b.id === btn.id ? { ...b, emoji } : b,
                              ),
                            });
                          }}
                          triggerClassName="w-full h-10 bg-black/20"
                          placeholderText={
                            isAr ? "اختر إيموجي" : "Select Emoji"
                          }
                        />{" "}
                        {btn.emoji && (
                          <div className="text-xl shrink-0">
                            {emojiDisplay(btn.emoji)}
                          </div>
                        )}{" "}
                      </div>{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="space-y-1.5">
                    {" "}
                    <Label className="text-[10px]" style={subColor}>
                      {" "}
                      {isAr ? "لون الزر" : "Button Color"}{" "}
                    </Label>{" "}
                    <div className="grid grid-cols-4 gap-2">
                      {" "}
                      {BUTTON_STYLES.map((s) => (
                        <button
                          key={s.id}
                          onClick={() =>
                            setConfig({
                              ...config,
                              buttons: (config.buttons || []).map((b: any) =>
                                b.id === btn.id ? { ...b, style: s.id } : b,
                              ),
                            })
                          }
                          className="h-9 rounded-[10px] text-[10px] font-bold transition-all"
                          style={
                            btn.style === s.id
                              ? {
                                  border: `2px solid ${s.hex}`,
                                  background: s.hex + "22",
                                  color: colors.text,
                                }
                              : {
                                  border: `1px solid ${colors.border}`,
                                  background: isDark
                                    ? "rgba(0,0,0,0.2)"
                                    : "transparent",
                                  color: colors.sub,
                                }
                          }
                        >
                          {" "}
                          <div className="flex items-center justify-center gap-1">
                            {" "}
                            <div
                              className={`w-2 h-2 rounded-full ${s.bg}`}
                            />{" "}
                            {s.id}{" "}
                          </div>{" "}
                        </button>
                      ))}{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="space-y-1.5">
                    {" "}
                    <Label className="text-[10px]" style={subColor}>
                      {" "}
                      <ProLockedTitle
                        locked={roleActionsLocked}
                        feature="أكشنات إعطاء الرتب"
                        title={isAr ? "نوع الإجراء" : "Action Type"}
                      />{" "}
                    </Label>{" "}
                    <div className="grid grid-cols-2 gap-2">
                      {" "}
                      {ACTION_TYPES.map((a) => (
                        <ProLockedControl
                          key={a.id}
                          locked={["give_role", "remove_role", "toggle_role"].includes(a.id) && roleActionsLocked}
                        >
                        <button
                          onClick={() =>
                            setConfig({
                              ...config,
                              buttons: (config.buttons || []).map((b: any) =>
                                b.id === btn.id
                                  ? { ...b, actionType: a.id }
                                  : b,
                              ),
                            })
                          }
                          className="h-10 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                          style={
                            btn.actionType === a.id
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
                  {btn.actionType === "reply" && (
                    <div
                      className="space-y-3 p-3 rounded-xl"
                      style={{
                        background: isDark
                          ? "rgba(0,0,0,0.15)"
                          : "rgba(0,0,0,0.03)",
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      {" "}
                      <Label className="text-[10px]" style={subColor}>
                        {" "}
                        {isAr ? "محتوى الرد" : "Reply Content"}{" "}
                      </Label>{" "}
                      <textarea
                        value={btn.reply?.content || ""}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            buttons: (config.buttons || []).map((b: any) =>
                              b.id === btn.id
                                ? {
                                    ...b,
                                    reply: {
                                      ...b.reply,
                                      content: e.target.value,
                                    },
                                  }
                                : b,
                            ),
                          })
                        }
                        placeholder={
                          isAr
                            ? "الرد الذي يُرسل للمستخدم..."
                            : "Reply sent to the user..."
                        }
                        className="w-full min-h-[70px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                        style={{
                          background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9",
                          border: `1px solid ${colors.border}`,
                          color: colors.text,
                        }}
                      />{" "}
                      <div className="flex items-center gap-3">
                        {" "}
                        <Switch
                          checked={btn.reply?.ephemeral !== false}
                          onCheckedChange={(v) =>
                            setConfig({
                              ...config,
                              buttons: (config.buttons || []).map((b: any) =>
                                b.id === btn.id
                                  ? {
                                      ...b,
                                      reply: { ...b.reply, ephemeral: v },
                                    }
                                  : b,
                              ),
                            })
                          }
                        />{" "}
                        <div className="flex items-center gap-1.5">
                          {" "}
                          {btn.reply?.ephemeral !== false ? (
                            <Eye className="w-3.5 h-3.5" style={subColor} />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" style={subColor} />
                          )}{" "}
                          <span className="text-xs" style={subColor}>
                            {" "}
                            {isAr
                              ? btn.reply?.ephemeral !== false
                                ? "سري (يراه الفاعل فقط)"
                                : "عام (يراه الكل)"
                              : btn.reply?.ephemeral !== false
                                ? "Ephemeral (only sender)"
                                : "Public (everyone)"}{" "}
                          </span>{" "}
                        </div>{" "}
                      </div>{" "}
                    </div>
                  )}{" "}
                  {["give_role", "remove_role", "toggle_role"].includes(
                    btn.actionType,
                  ) && (
                    <div className="space-y-1.5">
                      {" "}
                      <Label className="text-[10px]" style={subColor}>
                        {" "}
                        {isAr ? "الرتبة" : "Role"}{" "}
                      </Label>{" "}
                      <Select
                        value={btn.roleId || "__none__"}
                        onValueChange={(v) =>
                          setConfig({
                            ...config,
                            buttons: (config.buttons || []).map((b: any) =>
                              b.id === btn.id
                                ? { ...b, roleId: v === "__none__" ? "" : v }
                                : b,
                            ),
                          })
                        }
                      >
                        {" "}
                        <SelectTrigger
                          className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`}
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
                            <span style={subColor}>
                              {isAr ? "بدون" : "None"}
                            </span>{" "}
                          </SelectItem>{" "}
                          {roles.map((r) => (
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
          ))}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
