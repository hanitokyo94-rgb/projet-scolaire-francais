import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { FileText, Info, Lock, Sparkles } from "@/components/ui/glass-icons";
import { SectionCard } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { useTranslation } from "@/hooks/use-translation";
import {
  BRAND,
  brandAlpha,
  textInput,
  ghostIconButton,
  settingsColumn,
} from "../../../../styles";
import { MAX_QUESTIONS, newQuestion } from "../../../../constants";
import type { ButtonTabProps, Question } from "../../types";

/**
 * The questions this one button asks. Capped at Discord's modal limit of 5 text
 * inputs — the cap is the protocol's, not ours, so it is not plan-scoped.
 */
export function ButtonQuestionsTab({ button, patch, readOnly }: ButtonTabProps) {
  const { t } = useTranslation();
  const questions = button.questions;
  const atLimit = questions.length >= MAX_QUESTIONS;

  const updateQuestion = <K extends keyof Question>(id: string, key: K, value: Question[K]) =>
    patch(
      "questions",
      questions.map((q) => (q.id === id ? { ...q, [key]: value } : q)),
    );

  return (
    <SectionCard
      className={settingsColumn}
      icon={<FileText className="w-3.5 h-3.5" />}
      iconColor={BRAND}
      title={t("app_questions_of", { count: questions.length, max: MAX_QUESTIONS })}
      description={t("app_modal_limit_note")}
    >
      <div className="space-y-3">
        {questions.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-secondary border border-dashed border-card-border">
            <Sparkles className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t("no_questions_yet_add")}</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {questions.map((q, idx) => (
              <motion.div
                key={q.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="flex items-start gap-3 p-4 rounded-xl bg-secondary border border-card-border"
              >
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold"
                  style={{ background: brandAlpha(0.12), color: BRAND }}
                >
                  {idx + 1}
                </div>
                <div className="flex-1 space-y-2.5 min-w-0">
                  <input
                    value={q.text}
                    onChange={(e) => updateQuestion(q.id, "text", e.target.value)}
                    className={textInput}
                    placeholder={t("enter_question_text")}
                    disabled={readOnly}
                  />
                  <div className="flex gap-2 flex-wrap">
                    <div style={{ width: 155 }}>
                      <CustomSelect
                        value={q.type}
                        onChange={(val) => updateQuestion(q.id, "type", val as Question["type"])}
                        searchable={false}
                        disabled={readOnly}
                        options={[
                          { value: "short", label: t("short_answer") },
                          { value: "long", label: t("long_paragraph") },
                        ]}
                      />
                    </div>
                    <div style={{ width: 130 }}>
                      <CustomSelect
                        value={q.required ? "required" : "optional"}
                        onChange={(val) => updateQuestion(q.id, "required", val === "required")}
                        searchable={false}
                        disabled={readOnly}
                        options={[
                          {
                            value: "required",
                            label: t("required"),
                            icon: <Lock className="w-3 h-3" />,
                          },
                          { value: "optional", label: t("optional") },
                        ]}
                      />
                    </div>
                  </div>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() =>
                      patch(
                        "questions",
                        questions.filter((x) => x.id !== q.id),
                      )
                    }
                    className={`${ghostIconButton} text-red-400 hover:bg-red-500/10 hover:text-red-400 shrink-0 mt-0.5`}
                    aria-label={t("delete")}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {!readOnly &&
          (atLimit ? (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-secondary border border-card-border">
              <Info className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">
                {t("app_modal_limit_note")}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => patch("questions", [...questions, newQuestion()])}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground border border-dashed border-card-border hover:border-[hsl(var(--brand)/0.4)] hover:text-foreground transition-all"
            >
              <Plus className="w-3.5 h-3.5" /> {t("add_question")}
              <span className="opacity-50">
                ({MAX_QUESTIONS - questions.length} {t("remaining")})
              </span>
            </button>
          ))}
      </div>
    </SectionCard>
  );
}
