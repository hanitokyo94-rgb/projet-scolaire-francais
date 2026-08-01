import { AnimatePresence, motion } from "framer-motion";
import { FileText, Sparkles, Plus, Trash2, Lock } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Question } from "../types";
export function PanelQuestionsSettings({
  activePanel,
  updateQuestion,
  deleteQuestion,
  addQuestion,
  readOnly,
  inputCls,
  O,
  t,
}: any) {
  return (
    <SectionCard
      icon={<FileText className="w-3.5 h-3.5" />}
      iconColor={O}
      title={t("form_questions_count", { count: activePanel.questions.length })}
    >
      {" "}
      <div className="space-y-3">
        {" "}
        {activePanel.questions.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-secondary border border-dashed border-card-border">
            {" "}
            <Sparkles className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />{" "}
            <p className="text-sm text-muted-foreground">
              {" "}
              {t("no_questions_yet_add")}{" "}
            </p>{" "}
          </div>
        ) : (
          <AnimatePresence>
            {" "}
            {activePanel.questions.map((q: Question, idx: number) => (
              <motion.div
                key={q.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="flex items-start gap-3 p-4 rounded-xl bg-secondary border border-card-border"
              >
                {" "}
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold"
                  style={{ background: `${O}12`, color: O }}
                >
                  {" "}
                  {idx + 1}{" "}
                </div>{" "}
                <div className="flex-1 space-y-2.5">
                  {" "}
                  <input
                    value={q.text}
                    onChange={(e) =>
                      updateQuestion(q.id, "text", e.target.value)
                    }
                    className={inputCls}
                    placeholder={t("enter_question_text")}
                  />{" "}
                  <div className="flex gap-2 flex-wrap">
                    {" "}
                    <div style={{ width: 155 }}>
                      {" "}
                      <CustomSelect
                        value={q.type}
                        onChange={(val: any) =>
                          updateQuestion(q.id, "type", val)
                        }
                        searchable={false}
                        options={[
                          { value: "short", label: t("short_answer") },
                          { value: "long", label: t("long_paragraph") },
                        ]}
                      />{" "}
                    </div>{" "}
                    <div style={{ width: 130 }}>
                      {" "}
                      <CustomSelect
                        value={q.required ? "required" : "optional"}
                        onChange={(val: any) =>
                          updateQuestion(q.id, "required", val === "required")
                        }
                        searchable={false}
                        options={[
                          {
                            value: "required",
                            label: t("required"),
                            icon: <Lock className="w-3 h-3" />,
                          },
                          { value: "optional", label: t("optional") },
                        ]}
                      />{" "}
                    </div>{" "}
                  </div>{" "}
                </div>{" "}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => deleteQuestion(q.id)}
                    className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0 mt-0.5"
                  >
                    {" "}
                    <Trash2 className="w-4 h-4" />{" "}
                  </button>
                )}{" "}
              </motion.div>
            ))}{" "}
          </AnimatePresence>
        )}{" "}
        {!readOnly && activePanel.questions.length < 5 && (
          <button
            type="button"
            onClick={addQuestion}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground border border-dashed border-card-border hover:border-[#006bff]/40 hover:text-foreground transition-all"
          >
            {" "}
            <Plus className="w-3.5 h-3.5" /> {t("add_question")}{" "}
            <span className="opacity-50">
              {" "}
              ({5 - activePanel.questions.length} {t("remaining")}){" "}
            </span>{" "}
          </button>
        )}{" "}
      </div>{" "}
    </SectionCard>
  );
}
