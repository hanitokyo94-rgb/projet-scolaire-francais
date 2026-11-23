import { useState } from "react";
import { Plus, ChevronRight } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { MessageSquare, SlidersHorizontal, Sparkles } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { SectionCard } from "@/components/ui/section-card";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  Collapsible,
  ButtonStylePicker,
  EmojiGlyph,
  FieldLabel,
} from "../primitives";
import {
  welcomeEmbedToEmbed,
  applyEmbedToWelcomeEmbed,
  type TicketOption,
  type TicketButton,
} from "../../constants";
import type { StepProps } from "./types";
const WELCOME_PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو", descEn: "Mentions user" },
  { value: "{username}", descAr: "اسم العضو", descEn: "Username" },
  {
    value: "{label}",
    descAr: "اسم التذكرة / القسم",
    descEn: "Ticket / Category label",
  },
];
const TICKET_BUTTON_KEYS: {
  key: "claim" | "unclaim" | "close";
  ar: string;
  en: string;
}[] = [
  { key: "claim", ar: "زر الاستلام", en: "Claim Button" },
  { key: "unclaim", ar: "زر إلغاء الاستلام", en: "Unclaim Button" },
  { key: "close", ar: "زر الإغلاق", en: "Close Button" },
];
export function OptionsStep({
  config,
  setConfig,
  roles,
  categories,
  guildId,
  readOnly,
}: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [expanded, setExpanded] = useState<number | null>(null);
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`;
  const updateOption = (i: number, field: string, value: unknown) =>
    setConfig((c) => ({
      ...c,
      options: c.options.map((o, idx) =>
        idx === i ? { ...o, [field]: value } : o,
      ),
    }));
  const newOption = (): TicketOption => ({
    label: isAr ? "خيار جديد" : "New Option",
    description: "",
    role: "",
    category: "",
    emoji: "🎫",
    buttonStyle: "Primary",
    nameFormat: "ticket-{user}",
    welcomeEmbed: {
      title: "",
      description: "",
      color: "#5865f2",
      image: "",
      thumbnail: "",
      footer: "",
    },
    modal: { enabled: false, questions: [] },
  });
  const updateQuestion = (
    oi: number,
    qi: number,
    field: string,
    value: unknown,
  ) =>
    setConfig((c) => ({
      ...c,
      options: c.options.map((o, idx) =>
        idx === oi
          ? {
              ...o,
              modal: {
                ...o.modal,
                questions: o.modal.questions.map((q, j) =>
                  j === qi ? { ...q, [field]: value } : q,
                ),
              },
            }
          : o,
      ),
    }));
  return (
    <>
      {" "}
      <SectionCard
        title={t("ticket_options")}
        description={t("ticket_types_with_custom")}
        actions={
          !readOnly && (
            <button
              type="button"
              onClick={() =>
                setConfig((c) => ({
                  ...c,
                  options: [...c.options, newOption()],
                }))
              }
              className="flex items-center gap-1.5 h-8 rounded-[10px] px-3 text-xs font-semibold"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.05)"
                  : "rgba(0,0,0,0.06)",
                color: colors.text,
              }}
            >
              {" "}
              <Plus className="w-3 h-3" /> {t("add_option")}{" "}
            </button>
          )
        }
      >
        {" "}
        {config.options.length === 0 ? (
          <p className="text-center text-xs py-6" style={{ color: colors.sub }}>
            {t("no_options_yet_click")}
          </p>
        ) : (
          <div className="space-y-3">
            {" "}
            {config.options.map((opt, i) => (
              <div
                key={i}
                className="rounded-2xl overflow-hidden"
                style={{ border: `1px solid ${colors.border}` }}
              >
                {" "}
                <div
                  className="p-4 flex items-center justify-between cursor-pointer"
                  style={{
                    background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)",
                  }}
                  onClick={() => setExpanded(expanded === i ? null : i)}
                >
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    {!readOnly && (
                      <button
                        type="button"
                        className="text-red-500/50 hover:text-red-500"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfig((c) => ({
                            ...c,
                            options: c.options.filter((_o, idx) => idx !== i),
                          }));
                        }}
                      >
                        {" "}
                        <Trash2 className="w-3 h-3" />{" "}
                      </button>
                    )}{" "}
                    <EmojiGlyph emoji={opt.emoji} />{" "}
                    <span className="font-medium text-sm">
                      {opt.label ||
                        (isAr ? `خيار ${i + 1}` : `Option ${i + 1}`)}
                    </span>{" "}
                  </div>{" "}
                  <div className="flex items-center gap-2">
                    {" "}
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
                        {opt.modal.questions?.length || 0}{" "}
                        {isAr ? "أسئلة" : "Q"}{" "}
                      </span>
                    )}{" "}
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${expanded === i ? "rotate-90" : ""}`}
                      style={{ color: colors.sub }}
                    />{" "}
                  </div>{" "}
                </div>{" "}
                {expanded === i && (
                  <div
                    className="p-4 space-y-4"
                    style={{ borderTop: `1px solid ${colors.border}` }}
                  >
                    {" "}
                    <div className="grid grid-cols-2 gap-3">
                      {" "}
                      <div className="space-y-1.5">
                        {" "}
                        <FieldLabel>{t("label")}</FieldLabel>{" "}
                        <Input
                          value={opt.label}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateOption(i, "label", e.target.value)
                          }
                          className={inputClass}
                        />{" "}
                      </div>{" "}
                      <div className="space-y-1.5">
                        {" "}
                        <FieldLabel>{t("support_role")}</FieldLabel>{" "}
                        <CustomSelect
                          value={opt.role || ""}
                          disabled={readOnly}
                          onChange={(v) => updateOption(i, "role", v)}
                          placeholder={t("select")}
                          options={roles.map((r) => ({
                            value: r.id,
                            label: r.name,
                          }))}
                        />{" "}
                      </div>{" "}
                    </div>{" "}
                    <div className="space-y-1.5">
                      {" "}
                      <FieldLabel>{t("ticket_channel_name")}</FieldLabel>{" "}
                      <Input
                        value={opt.nameFormat || "ticket-{user}"}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateOption(i, "nameFormat", e.target.value)
                        }
                        placeholder="ticket-{user}"
                        className={inputClass}
                      />{" "}
                      <p className="text-[10px]" style={{ color: colors.sub }}>
                        {t("variables_user_username_label")}
                      </p>{" "}
                    </div>{" "}
                    {config.mode === "select" && (
                      <div className="space-y-1.5">
                        {" "}
                        <FieldLabel>
                          {t("description_select_menu")}
                        </FieldLabel>{" "}
                        <Input
                          value={opt.description || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateOption(i, "description", e.target.value)
                          }
                          maxLength={100}
                          className={inputClass}
                        />{" "}
                      </div>
                    )}{" "}
                    {config.mode === "button" && (
                      <div className="space-y-1.5">
                        {" "}
                        <FieldLabel>{t("button_color")}</FieldLabel>{" "}
                        <ButtonStylePicker
                          value={opt.buttonStyle}
                          disabled={readOnly}
                          onChange={(v) => updateOption(i, "buttonStyle", v)}
                        />{" "}
                      </div>
                    )}{" "}
                    <div className="space-y-1.5">
                      {" "}
                      <FieldLabel>{t("category")}</FieldLabel>{" "}
                      <CustomSelect
                        value={opt.category || ""}
                        disabled={readOnly}
                        onChange={(v) => updateOption(i, "category", v)}
                        placeholder={t("select_category_1")}
                        options={categories.map((c) => ({
                          value: c.id,
                          label: c.name,
                        }))}
                      />{" "}
                    </div>{" "}
                    <div className="space-y-1.5">
                      {" "}
                      <FieldLabel>{t("emoji")}</FieldLabel>{" "}
                      <div className="flex items-center gap-2">
                        {" "}
                        <EmojiGlyph emoji={opt.emoji} size={24} />{" "}
                        {!readOnly && (
                          <EmojiPicker
                            guildId={guildId}
                            isAr={isAr}
                            onSelect={(e) => updateOption(i, "emoji", e)}
                            placeholderText={t("pick_emoji")}
                          />
                        )}{" "}
                      </div>{" "}
                    </div>{" "}
                    <div
                      className="space-y-3 pt-2"
                      style={{ borderTop: `1px solid ${colors.border}` }}
                    >
                      {" "}
                      <div className="flex items-center justify-between">
                        {" "}
                        <Switch
                          checked={opt.modal?.enabled || false}
                          disabled={readOnly}
                          onCheckedChange={(v) =>
                            updateOption(i, "modal", {
                              ...opt.modal,
                              enabled: v,
                              questions: opt.modal?.questions || [],
                            })
                          }
                        />{" "}
                        <div
                          className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}
                        >
                          {" "}
                          <div className={isAr ? "text-right" : "text-left"}>
                            {" "}
                            <p className="font-medium text-sm">
                              {t("questions_modal")}
                            </p>{" "}
                            <p
                              className="text-[10px]"
                              style={{ color: colors.sub }}
                            >
                              {t("shown_when_opening_ticket")}
                            </p>{" "}
                          </div>{" "}
                          <MessageSquare
                            className="w-4 h-4"
                            style={{ color: colors.sub }}
                          />{" "}
                        </div>{" "}
                      </div>{" "}
                      {opt.modal?.enabled && (
                        <div className="space-y-2">
                          {" "}
                          {(opt.modal.questions || []).map((q, qi) => (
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
                                {!readOnly && (
                                  <button
                                    type="button"
                                    className="text-red-500/50 hover:text-red-500"
                                    onClick={() =>
                                      setConfig((c) => ({
                                        ...c,
                                        options: c.options.map((o, idx) =>
                                          idx === i
                                            ? {
                                                ...o,
                                                modal: {
                                                  ...o.modal,
                                                  questions:
                                                    o.modal.questions.filter(
                                                      (_q, j) => j !== qi,
                                                    ),
                                                },
                                              }
                                            : o,
                                        ),
                                      }))
                                    }
                                  >
                                    {" "}
                                    <Trash2 className="w-3 h-3" />{" "}
                                  </button>
                                )}{" "}
                                <span
                                  className="text-[10px] font-bold"
                                  style={{ color: colors.sub }}
                                >
                                  {isAr
                                    ? `سؤال ${qi + 1}`
                                    : `Question ${qi + 1}`}
                                </span>{" "}
                              </div>{" "}
                              <Input
                                placeholder={t("question_label")}
                                value={q.label || ""}
                                disabled={readOnly}
                                onChange={(e) =>
                                  updateQuestion(i, qi, "label", e.target.value)
                                }
                                className={inputClass}
                              />{" "}
                              <Input
                                placeholder={t("placeholder_optional")}
                                value={q.placeholder || ""}
                                disabled={readOnly}
                                onChange={(e) =>
                                  updateQuestion(
                                    i,
                                    qi,
                                    "placeholder",
                                    e.target.value,
                                  )
                                }
                                className={inputClass}
                              />{" "}
                              <div className="flex items-center justify-between">
                                {" "}
                                <div className="flex items-center gap-2">
                                  {" "}
                                  <Switch
                                    checked={q.long || false}
                                    disabled={readOnly}
                                    onCheckedChange={(v) =>
                                      updateQuestion(i, qi, "long", v)
                                    }
                                  />{" "}
                                  <span
                                    className="text-[10px]"
                                    style={{ color: colors.sub }}
                                  >
                                    {t("long_answer")}
                                  </span>{" "}
                                </div>{" "}
                                <div className="flex items-center gap-2">
                                  {" "}
                                  <Switch
                                    checked={q.required !== false}
                                    disabled={readOnly}
                                    onCheckedChange={(v) =>
                                      updateQuestion(i, qi, "required", v)
                                    }
                                  />{" "}
                                  <span
                                    className="text-[10px]"
                                    style={{ color: colors.sub }}
                                  >
                                    {t("required")}
                                  </span>{" "}
                                </div>{" "}
                              </div>{" "}
                            </div>
                          ))}{" "}
                          {(!opt.modal.questions ||
                            opt.modal.questions.length < 3) &&
                            !readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfig((c) => ({
                                    ...c,
                                    options: c.options.map((o, idx) =>
                                      idx === i
                                        ? {
                                            ...o,
                                            modal: {
                                              ...o.modal,
                                              questions: [
                                                ...(o.modal.questions || []),
                                                {
                                                  label: "",
                                                  placeholder: "",
                                                  required: true,
                                                  long: false,
                                                },
                                              ],
                                            },
                                          }
                                        : o,
                                    ),
                                  }))
                                }
                                className="w-full h-9 rounded-[10px] flex items-center justify-center gap-1.5 text-xs transition-all"
                                style={{
                                  border: `1px dashed ${colors.border}`,
                                  color: colors.sub,
                                }}
                              >
                                {" "}
                                <Plus className="w-3 h-3" />{" "}
                                {t("add_question")}{" "}
                              </button>
                            )}{" "}
                        </div>
                      )}{" "}
                    </div>{" "}
                  </div>
                )}{" "}
              </div>
            ))}{" "}
          </div>
        )}{" "}
      </SectionCard>{" "}
      <Collapsible
        icon={<Sparkles className="w-4 h-4" />}
        title={t("welcome_container_v2_global")}
        hint={t("one_design_sent_for")}
      >
        {" "}
        <EmbedEditor
          value={welcomeEmbedToEmbed(config.welcomeEmbed)}
          onChange={(newEmbed) =>
            setConfig((c) => ({
              ...c,
              welcomeEmbed: applyEmbedToWelcomeEmbed(c.welcomeEmbed, newEmbed),
            }))
          }
          config={{
            mode: "container-v2",
            isAr,
            botName: "Dorx Bot",
            placeholders: WELCOME_PLACEHOLDERS,
            showContent: false,
            showAuthor: false,
            showThumbnail: true,
            showImage: true,
            showFooter: true,
            showFields: false,
            showTimestampToggle: false,
          }}
        />{" "}
      </Collapsible>{" "}
      <Collapsible
        icon={<SlidersHorizontal className="w-4 h-4" />}
        title={t("ticket_buttons")}
        hint={t("customize_claim_unclaim_close")}
      >
        {" "}
        {TICKET_BUTTON_KEYS.map((btn) => {
          const btnCfg: TicketButton = config.ticketButtons?.[btn.key] || {
            label: "",
            emoji: "",
            style: "Primary",
          };
          const updateBtn = (field: string, val: string) =>
            setConfig((c) => ({
              ...c,
              ticketButtons: {
                ...c.ticketButtons,
                [btn.key]: { ...btnCfg, [field]: val },
              },
            }));
          return (
            <div
              key={btn.key}
              className="p-4 rounded-xl space-y-3"
              style={{
                background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)",
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              <p
                className="text-[10px] font-bold"
                style={{ color: colors.sub }}
              >
                {isAr ? btn.ar : btn.en}
              </p>{" "}
              <div className="grid grid-cols-2 gap-3">
                {" "}
                <div className="space-y-1.5">
                  {" "}
                  <FieldLabel>{t("label")}</FieldLabel>{" "}
                  <Input
                    value={btnCfg.label || ""}
                    disabled={readOnly}
                    onChange={(e) => updateBtn("label", e.target.value)}
                    className={inputClass}
                  />{" "}
                </div>{" "}
                <div className="space-y-1.5">
                  {" "}
                  <FieldLabel>{t("emoji")}</FieldLabel>{" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <EmojiGlyph emoji={btnCfg.emoji} size={22} />{" "}
                    {!readOnly && (
                      <EmojiPicker
                        guildId={guildId}
                        isAr={isAr}
                        onSelect={(e) => updateBtn("emoji", e)}
                        placeholderText={t("emoji")}
                      />
                    )}{" "}
                  </div>{" "}
                </div>{" "}
              </div>{" "}
              <div className="space-y-1.5">
                {" "}
                <FieldLabel>{t("color")}</FieldLabel>{" "}
                <ButtonStylePicker
                  value={btnCfg.style}
                  disabled={readOnly}
                  onChange={(v) => updateBtn("style", v)}
                />{" "}
              </div>{" "}
            </div>
          );
        })}{" "}
      </Collapsible>{" "}
    </>
  );
}
