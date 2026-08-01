import React from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../../context/TicketConfigContext";
import { Button } from "@/components/ui/button";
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
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { Trash2, ChevronRight, MessageSquare, Plus } from "lucide-react";
interface TicketOptionItemProps {
  opt: any;
  i: number;
  expandedOption: number | null;
  setExpandedOption: (i: number | null) => void;
}
export function TicketOptionItem({
  opt,
  i,
  expandedOption,
  setExpandedOption,
}: TicketOptionItemProps) {
  const { isDark, colors } = useAppTheme();
  const {
    config,
    setConfig,
    isAr,
    guildId,
    roles,
    categories,
    updateOption,
    updateQuestion,
    addQuestion,
    removeQuestion,
  } = useTicketConfig();
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: `1px solid ${colors.border}` }}
    >
      {" "}
      {/* Option Header */}{" "}
      <div
        className="p-4 flex items-center justify-between cursor-pointer"
        style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}
        onClick={() => setExpandedOption(expandedOption === i ? null : i)}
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
              const o = [...config.options];
              o.splice(i, 1);
              setConfig({ ...config, options: o });
            }}
          >
            <Trash2 className="w-3 h-3" />
          </Button>{" "}
          {opt.emoji && opt.emoji.includes(":") ? (
            <img
              src={`https://cdn.discordapp.com/emojis/${opt.emoji.split(":")[2]?.replace(">", "")}.${opt.emoji.startsWith("<a:") ? "gif" : "png"}?size=32`}
              className="w-5 h-5"
              alt="emoji"
            />
          ) : (
            <span className="text-base">{opt.emoji || "🎫"}</span>
          )}{" "}
          <span className="font-medium text-sm">
            {opt.label || (isAr ? `خيار ${i + 1}` : `Option ${i + 1}`)}
          </span>{" "}
        </div>{" "}
        <div className="flex items-center gap-2">
          {" "}
          {config.mode === "button" && (
            <div
              className={`w-3 h-3 rounded-full ${{ Primary: "bg-[#5865f2]", Secondary: "bg-[#4e5058]", Success: "bg-[#248046]", Danger: "bg-[#da373c]" }[opt.buttonStyle || "Primary"]}`}
            />
          )}{" "}
          {opt.modal?.enabled && (
            <span
              className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
              style={{
                background: isDark
                  ? "rgba(88,101,242,0.2)"
                  : "rgba(88,101,242,0.1)",
                color: "#5865f2",
              }}
            >
              {" "}
              {opt.modal.questions?.length || 0} {isAr ? "أسئلة" : "Q"}{" "}
            </span>
          )}{" "}
          <ChevronRight
            className={`w-4 h-4 transition-transform ${expandedOption === i ? "rotate-90" : ""}`}
            style={subColor}
          />{" "}
        </div>{" "}
      </div>{" "}
      {/* Option Body */}{" "}
      {expandedOption === i && (
        <div
          className="p-4 space-y-4"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "اسم الزر/القائمة" : "Label"}
              </Label>{" "}
              <Input
                value={opt.label}
                onChange={(e) => updateOption(i, "label", e.target.value)}
                className={inputClass}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "رتبة الدعم" : "Support Role"}
              </Label>{" "}
              <Select
                value={opt.role || ""}
                onValueChange={(v) => updateOption(i, "role", v)}
              >
                {" "}
                <SelectTrigger
                  className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
                >
                  {" "}
                  <SelectValue placeholder={isAr ? "اختر" : "Select"} />{" "}
                </SelectTrigger>{" "}
                <SelectContent
                  style={{
                    background: colors.card,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                  }}
                >
                  {" "}
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}{" "}
                </SelectContent>{" "}
              </Select>{" "}
            </div>{" "}
          </div>{" "}
          {/* اسم قناة التذكرة */}{" "}
          <div className="space-y-1.5">
            {" "}
            <Label className="text-[10px]" style={subColor}>
              {isAr ? "اسم قناة التذكرة" : "Ticket Channel Name"}
            </Label>{" "}
            <Input
              value={opt.nameFormat || "ticket-{user}"}
              onChange={(e) => updateOption(i, "nameFormat", e.target.value)}
              placeholder="ticket-{user}"
              className={inputClass}
            />{" "}
            <p className="text-[10px]" style={subColor}>
              {isAr
                ? "متغيرات: {user} {username} {label}"
                : "Variables: {user} {username} {label}"}
            </p>{" "}
          </div>{" "}
          {/* وصف في القائمة المنسدلة */}{" "}
          {config.mode === "select" && (
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "الوصف (القائمة)" : "Description (select menu)"}
              </Label>{" "}
              <Input
                value={opt.description || ""}
                onChange={(e) => updateOption(i, "description", e.target.value)}
                placeholder={
                  isAr
                    ? "وصف يظهر في القائمة..."
                    : "Description shown in menu..."
                }
                maxLength={100}
                className={inputClass}
              />{" "}
            </div>
          )}{" "}
          {/* Button Style per option — only in button mode */}{" "}
          {config.mode === "button" && (
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "لون الزر" : "Button Color"}
              </Label>{" "}
              <div className="grid grid-cols-4 gap-2">
                {" "}
                {[
                  { id: "Primary", color: "bg-[#5865f2]", hex: "#5865f2" },
                  { id: "Secondary", color: "bg-[#4e5058]", hex: "#4e5058" },
                  { id: "Success", color: "bg-[#248046]", hex: "#248046" },
                  { id: "Danger", color: "bg-[#da373c]", hex: "#da373c" },
                ].map((s) => {
                  const current = opt.buttonStyle || "Primary";
                  return (
                    <button
                      key={s.id}
                      onClick={() => updateOption(i, "buttonStyle", s.id)}
                      className="h-9 rounded-xl text-[10px] font-bold transition-all"
                      style={
                        current === s.id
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
                      <div className="flex items-center justify-center gap-1.5">
                        {" "}
                        <div
                          className={`w-2 h-2 rounded-full ${s.color}`}
                        />{" "}
                        {s.id}{" "}
                      </div>{" "}
                    </button>
                  );
                })}{" "}
              </div>{" "}
            </div>
          )}{" "}
          <div className="space-y-1.5">
            {" "}
            <Label className="text-[10px]" style={subColor}>
              {isAr ? "الفئة (Category)" : "Category"}
            </Label>{" "}
            <Select
              value={opt.category || ""}
              onValueChange={(v) => updateOption(i, "category", v)}
            >
              {" "}
              <SelectTrigger
                className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
              >
                {" "}
                <SelectValue
                  placeholder={isAr ? "اختر فئة" : "Select category"}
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
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </div>{" "}
          {/* Emoji */}{" "}
          <div className="space-y-1.5">
            {" "}
            <Label className="text-[10px]" style={subColor}>
              {isAr ? "الإيموجي" : "Emoji"}
            </Label>{" "}
            <div className="flex items-center gap-2">
              {" "}
              <EmojiPicker
                guildId={guildId || ""}
                isAr={isAr}
                onSelect={(emoji) => {
                  updateOption(i, "emoji", emoji);
                }}
                triggerClassName="w-full h-10 bg-black/20"
                placeholderText={isAr ? "اختر إيموجي" : "Select Emoji"}
              />{" "}
              {opt.emoji && (
                <span className="text-lg shrink-0">{opt.emoji}</span>
              )}{" "}
            </div>{" "}
          </div>{" "}
          {/* ── Modal Questions ── */}{" "}
          <div
            className="space-y-3 pt-2"
            style={{ borderTop: `1px solid ${colors.border}` }}
          >
            {" "}
            <div className="flex items-center justify-between">
              {" "}
              <div className="flex items-center gap-2">
                {" "}
                <Switch
                  checked={opt.modal?.enabled || false}
                  onCheckedChange={(c) => {
                    const o = [...config.options];
                    if (!o[i].modal)
                      o[i].modal = { enabled: false, questions: [] };
                    o[i].modal.enabled = c;
                    setConfig({ ...config, options: o });
                  }}
                />{" "}
              </div>{" "}
              <div
                className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}
              >
                {" "}
                <div className={isAr ? "text-right" : "text-left"}>
                  {" "}
                  <p className="font-medium text-sm">
                    {isAr ? "مودال الأسئلة" : "Questions Modal"}
                  </p>{" "}
                  <p className="text-[10px]" style={subColor}>
                    {isAr
                      ? "يظهر عند فتح التذكرة (أقصى 3 أسئلة)"
                      : "Shown when opening ticket (max 3)"}
                  </p>{" "}
                </div>{" "}
                <MessageSquare className="w-4 h-4" style={subColor} />{" "}
              </div>{" "}
            </div>{" "}
            {opt.modal?.enabled && (
              <div className="space-y-2">
                {" "}
                {(opt.modal.questions || []).map((q: any, qi: number) => (
                  <div
                    key={qi}
                    className="p-3 rounded-xl space-y-2"
                    style={{
                      background: isDark
                        ? "rgba(0,0,0,0.15)"
                        : "rgba(0,0,0,0.03)",
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    {" "}
                    <div className="flex items-center justify-between">
                      {" "}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-500/50 hover:text-red-500 h-6 w-6"
                        onClick={() => removeQuestion(i, qi)}
                      >
                        {" "}
                        <Trash2 className="w-3 h-3" />{" "}
                      </Button>{" "}
                      <span className="text-[10px] font-bold" style={subColor}>
                        {isAr ? `سؤال ${qi + 1}` : `Question ${qi + 1}`}
                      </span>{" "}
                    </div>{" "}
                    <Input
                      placeholder={isAr ? "نص السؤال..." : "Question label..."}
                      value={q.label || ""}
                      onChange={(e) =>
                        updateQuestion(i, qi, "label", e.target.value)
                      }
                      className={inputClass}
                    />{" "}
                    <Input
                      placeholder={
                        isAr
                          ? "placeholder (اختياري)"
                          : "Placeholder (optional)"
                      }
                      value={q.placeholder || ""}
                      onChange={(e) =>
                        updateQuestion(i, qi, "placeholder", e.target.value)
                      }
                      className={inputClass}
                    />{" "}
                    <div className="flex items-center justify-between">
                      {" "}
                      <div className="flex items-center gap-2">
                        {" "}
                        <Switch
                          checked={q.long || false}
                          onCheckedChange={(c) =>
                            updateQuestion(i, qi, "long", c)
                          }
                        />{" "}
                        <span className="text-[10px]" style={subColor}>
                          {isAr ? "إجابة طويلة" : "Long answer"}
                        </span>{" "}
                      </div>{" "}
                      <div className="flex items-center gap-2">
                        {" "}
                        <Switch
                          checked={q.required !== false}
                          onCheckedChange={(c) =>
                            updateQuestion(i, qi, "required", c)
                          }
                        />{" "}
                        <span className="text-[10px]" style={subColor}>
                          {isAr ? "إلزامي" : "Required"}
                        </span>{" "}
                      </div>{" "}
                    </div>{" "}
                  </div>
                ))}{" "}
                {(!opt.modal.questions || opt.modal.questions.length < 3) && (
                  <button
                    onClick={() => addQuestion(i)}
                    className="w-full h-9 rounded-xl flex items-center justify-center gap-1.5 text-xs transition-all"
                    style={{
                      border: `1px dashed ${colors.border}`,
                      color: colors.sub,
                    }}
                  >
                    {" "}
                    <Plus className="w-3 h-3" />{" "}
                    {isAr ? "إضافة سؤال" : "Add Question"}{" "}
                  </button>
                )}{" "}
              </div>
            )}{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
