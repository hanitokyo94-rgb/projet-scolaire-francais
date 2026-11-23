import { useRef, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { PlusCircle, ChevronLeft } from "lucide-react";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { EmojiBadge } from "@/components/ui/discord-emoji";
import { PageShell, PageHeader, UpgradeRequiredModal, GoldenDroxBadge } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { defaultConfig, STEPS } from "./constants";
import ActionList from "./ActionList";
import { useCustomActions } from "./hooks/useCustomActions";

// Directional step slide (mirrored in RTL): the content travels toward the
// step you clicked — forward glides in from the leading edge, back reverses.
const stepVariants = {
  enter: (d: number) => ({ opacity: 0, x: 26 * d }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: -26 * d }),
};
import { AppearanceStep } from "./components/AppearanceStep";
import { ButtonsStep } from "./components/ButtonsStep";
import { SelectsStep } from "./components/SelectsStep";
export default function CustomActions() {
  const { isDark, colors } = useAppTheme();
  const { lang, isAr, t } = useTranslation();
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  // Plan tiers: free = 3 panels, PRO/MAX = 20 (server-side cap stays 20).
  const freePanelCap = useFreeLimit("custom-actions.panels", 3, "custom-actions");
  const panelCap = !planLoading && !hasProAccess ? freePanelCap : 20;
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
  // Direction of the last step change, derived during render so every
  // setStep path (stepper click, programmatic reset to step 1) animates.
  const stepDirRef = useRef(1);
  const prevStepRef = useRef(step);
  if (prevStepRef.current !== step) {
    stepDirRef.current = step > prevStepRef.current ? 1 : -1;
    prevStepRef.current = step;
  }
  const stepDir = stepDirRef.current * (isAr ? -1 : 1);
  if (isLoading) return <PageShell loading />;
  if (view === "list") {
    return (
      <PageShell>
        {" "}
        <PageHeader
          title={t("custom_actions")}
          description={`${panels.length}/${panelCap} ${t("panels_buttons_selects_reactions")}`}
          actions={
            !readOnly ? (
              <div className="flex items-center gap-2">
                {panels.length >= panelCap && (
                  <GoldenDroxBadge
                    feature={isAr ? "لوحات Custom Actions أكثر — بريميوم فقط" : "More Custom Actions panels — Premium only"}
                  />
                )}
                <Button
                  onClick={() => {
                    if (panels.length >= panelCap) {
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
                    opacity: panels.length >= panelCap ? 0.72 : 1,
                  }}
                >
                  {" "}
                  <PlusCircle className="w-4 h-4" /> {t("new_action")}{" "}
                </Button>
              </div>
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
              className="relative flex-1 py-2 text-[10px] font-semibold rounded-[10px]"
            >
              {step === s.id && (
                <motion.span
                  layoutId="ca-step-pill"
                  className="absolute inset-0 rounded-xl"
                  style={{
                    background: colors.text,
                    boxShadow: isDark
                      ? "0 2px 10px rgba(0,0,0,0.35)"
                      : "0 2px 10px rgba(0,0,0,0.12)",
                  }}
                  transition={{ type: "spring", stiffness: 480, damping: 42 }}
                />
              )}
              <span
                className="relative z-10 transition-colors duration-200"
                style={{
                  color:
                    step === s.id
                      ? colors.bg
                      : step > s.id
                        ? colors.text
                        : colors.sub,
                }}
              >
                {" "}
                {isAr ? s.label : s.labelEn}{" "}
              </span>
            </button>
          ))}{" "}
        </div>{" "}
        <AnimatePresence mode="wait" custom={stepDir}>
          {" "}
          <motion.div
            key={step}
            custom={stepDir}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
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
                emojiDisplay={(e) => <EmojiBadge value={e} size={18} />}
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
                emojiDisplay={(e) => <EmojiBadge value={e} size={18} />}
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
