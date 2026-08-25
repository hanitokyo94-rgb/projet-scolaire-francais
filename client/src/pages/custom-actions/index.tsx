import { useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, PlusCircle, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { PageShell, PageHeader, UpgradeRequiredModal } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { defaultConfig, STEPS } from "./constants";
import ActionList from "./ActionList";
import { useCustomActions } from "./hooks/useCustomActions";
import { AppearanceStep } from "./components/AppearanceStep";
import { ButtonsStep } from "./components/ButtonsStep";
import { SelectsStep } from "./components/SelectsStep";
export default function CustomActions() {
  const { isDark, colors } = useAppTheme();
  const { lang, isAr, t } = useTranslation();
  const {
    guildId,
    readOnly,
    view,
    setView,
    isLoading,
    panels,
    setPanels,
    step,
    setStep,
    config,
    setConfig,
    roles,
    channels,
    serverEmojis,
    expandedBtn,
    setExpandedBtn,
    expandedSelect,
    setExpandedSelect,
    expandedOpt,
    setExpandedOpt,
    setEmojiTarget,
    handleFinish,
    deletePanel,
    updateEmbed,
    onEmojiSelect,
    DRAFT_KEY,
    autoSaveLabel,
    draftRestored,
    upgradeRequired,
    setUpgradeRequired,
  } = useCustomActions();
  if (isLoading) return <PageShell loading />;
  if (view === "list") {
    return (
      <PageShell>
        {" "}
        <PageHeader
          title={t("custom_actions")}
          description={`${panels.length}/20 ${t("panels_buttons_selects_reactions")}`}
          icon={<Zap className="w-5 h-5" />}
          actions={
            !readOnly ? (
              <Button
                onClick={() => {
                  if (panels.length >= 20) {
                    setUpgradeRequired(true);
                    return;
                  }
                  setConfig(defaultConfig(panels.length));
                  setView("edit");
                  setStep(1);
                }}
                className="rounded-full px-6 h-11 gap-2"
                style={{
                  background: colors.text,
                  color: colors.bg,
                  opacity: panels.length >= 20 ? 0.72 : 1,
                }}
              >
                {" "}
                <PlusCircle className="w-4 h-4" /> {t("new_action")}{" "}
              </Button>
            ) : undefined
          }
        />{" "}
        {readOnly && <ReadOnlyBanner />}{" "}
        <ActionList
          panels={panels}
          channels={channels}
          onEdit={(panel) => {
            setConfig({ ...defaultConfig(panels.length), ...panel });
            setView("edit");
            setStep(1);
          }}
          onDelete={deletePanel}
          readOnly={readOnly}
        />{" "}
        {upgradeRequired && (
          <UpgradeRequiredModal
            plan="PRO"
            feature={isAr ? "لوحات Custom Actions إضافية" : "Additional Custom Actions panels"}
            onClose={() => setUpgradeRequired(false)}
          />
        )}
      </PageShell>
    );
  }
  return (
    <PageShell>
      {" "}
      <div
        className={`flex items-center gap-2 mb-4 ${isAr ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            localStorage.removeItem(DRAFT_KEY);
            setView("list");
          }}
          className="rounded-full shrink-0"
          style={{ color: colors.text }}
        >
          {" "}
          <ChevronLeft className={lang === "ar" ? "rotate-180" : ""} />{" "}
        </Button>{" "}
        {autoSaveLabel && (
          <span
            className="text-[10px] font-medium px-2 py-0.5 rounded-full"
            style={{
              background: isDark
                ? "rgba(74,222,128,0.12)"
                : "rgba(22,163,74,0.10)",
              color: "#4ade80",
            }}
          >
            {autoSaveLabel}
          </span>
        )}{" "}
        {draftRestored && (
          <span
            className="text-[10px] font-medium px-2 py-0.5 rounded-full"
            style={{
              background: isDark
                ? "rgba(250,204,21,0.12)"
                : "rgba(234,179,8,0.10)",
              color: "#facc15",
            }}
          >
            {" "}
            {lang === "ar"
              ? "📂 تم استرجاع المسودة"
              : lang === "fr"
                ? "📂 Brouillon restauré"
                : "📂 Draft restored"}{" "}
          </span>
        )}{" "}
      </div>{" "}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        {" "}
        <div
          className="flex gap-1 p-1 rounded-2xl"
          style={{
            background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          {STEPS.map((s) => (
            <button
              key={s.id}
              onClick={() => setStep(s.id)}
              className="flex-1 py-2 text-[10px] font-semibold rounded-xl transition-all"
              style={
                step === s.id
                  ? { background: colors.text, color: colors.bg }
                  : step > s.id
                    ? { color: "#4ade80" }
                    : { color: colors.sub }
              }
            >
              {" "}
              {isAr ? s.label : s.labelEn}{" "}
            </button>
          ))}{" "}
        </div>{" "}
        <AnimatePresence mode="wait">
          {" "}
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {" "}
            {step === 1 && (
              <AppearanceStep
                config={config}
                setConfig={setConfig}
                isAr={isAr}
                colors={colors}
                isDark={isDark}
                updateEmbed={updateEmbed}
              />
            )}{" "}
            {step === 2 && (
              <ButtonsStep
                guildId={guildId!}
                config={config}
                setConfig={setConfig}
                isAr={isAr}
                colors={colors}
                isDark={isDark}
                expandedBtn={expandedBtn}
                setExpandedBtn={setExpandedBtn}
                emojiDisplay={(e) => <span>{e}</span>}
                roles={roles}
              />
            )}{" "}
            {step === 3 && (
              <SelectsStep
                guildId={guildId!}
                config={config}
                setConfig={setConfig}
                isAr={isAr}
                colors={colors}
                isDark={isDark}
                expandedSelect={expandedSelect}
                setExpandedSelect={setExpandedSelect}
                expandedOpt={expandedOpt}
                setExpandedOpt={setExpandedOpt}
                emojiDisplay={(e) => <span>{e}</span>}
                roles={roles}
              />
            )}{" "}
          </motion.div>{" "}
        </AnimatePresence>{" "}
      </motion.div>{" "}
      {upgradeRequired && (
        <UpgradeRequiredModal
          plan="PRO"
          feature={isAr ? "لوحات Custom Actions إضافية" : "Additional Custom Actions panels"}
          onClose={() => setUpgradeRequired(false)}
        />
      )}
    </PageShell>
  );
}
