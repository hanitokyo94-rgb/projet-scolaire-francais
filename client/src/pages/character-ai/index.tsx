import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

import { useParams, useLocation } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { openUpgradeGate } from "@/components/dashboard/UpgradeGateOverlay";
import { ORANGE } from "./constants";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { useCharacterData } from "./hooks/useCharacterData";
import OverviewTab from "./components/tabs/OverviewTab";
import PersonalityTab from "./components/tabs/PersonalityTab";
import ModelTab from "./components/tabs/ModelTab";
import FeaturesTab from "./components/tabs/FeaturesTab";
import ChannelsTab from "./components/tabs/ChannelsTab";
export default function CharacterAI() {
  const { isDark, colors } = useAppTheme();
  const { isAr } = useTranslation();
  const { guildId } = useParams<{ guildId: string }>();
  const [, navigate] = useLocation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_character");
  const {
    loadingSub,
    accessChecked,
    models,
    channels,
    usage,
    stats,
    name,
    setName,
    personality,
    setPersonality,
    customPrompt,
    setCustomPrompt,
    chatModel,
    setChatModel,
    imageModel,
    setImageModel,
    features,
    setFeatures,
    selectedChannels,
    setSelectedChannels,
    isSaving,
    isLoading,
    isMaxSub,
    pageOpen,
    dirty,
    handleSave,
    reset,
  } = useCharacterData(guildId, readOnly, isAr);
  // MAX gate — the page NEVER opens for non-MAX users: bounce back to the
  // overview and float the "Please upgrade" frame above the current screen.
  useEffect(() => {
    if (accessChecked && !pageOpen && guildId) {
      openUpgradeGate({
        plan: "MAX",
        feature: isAr ? "شخصية الذكاء الاصطناعي" : "AI Character",
      });
      navigate(`/dashboard/${guildId}/overview`);
    }
  }, [accessChecked, pageOpen, guildId, isAr, navigate]);
  const [activeTab, setActiveTab] = useState<
    "overview" | "personality" | "model" | "features" | "channels"
  >("overview");
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const TABS = [
    { id: "overview", label: isAr ? "نظرة عامة" : "Overview" },
    { id: "personality", label: isAr ? "الشخصية" : "Personality" },
    { id: "model", label: isAr ? "الموديل" : "AI Model" },
    { id: "features", label: isAr ? "الميزات" : "Features" },
    { id: "channels", label: isAr ? "القنوات" : "Channels" },
  ] as const;
  if (loadingSub) return <PageShell loading />;
  if (!pageOpen) return null; // gated — effect already bounced back with the upgrade frame
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={isAr ? "شخصية الذكاء الاصطناعي" : "AI Character"}
        description={
          isAr
            ? "خصّص شخصية البوت وموديلاته وقنوات ردّه."
            : "Customize the bot's personality, models and response channels."
        }
      />{" "}
      <div className="space-y-4">
        {" "}
        {readOnly && <ReadOnlyBanner />}{" "}

        {isLoading && (
          <div className="py-20 flex justify-center">
            {" "}
            <div
              className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{
                borderColor: `${ORANGE} transparent ${ORANGE} ${ORANGE}`,
              }}
            />{" "}
          </div>
        )}{" "}
        {!isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {" "}
            <div
              className="p-5 rounded-2xl space-y-3"
              style={cardStyle}
              dir={isAr ? "rtl" : "ltr"}
            >
              {" "}
              <div>
                {" "}
                <h3 className="font-medium text-sm">
                  {isAr ? "اسم الشخصية" : "Character Name"}
                </h3>{" "}
                <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                  {isAr
                    ? "الاسم الذي يعرّف بها البوت نفسه."
                    : "The name the bot uses to introduce itself."}
                </p>{" "}
              </div>{" "}
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Assistant"
                maxLength={32}
                className="w-full h-12 rounded-xl px-4 text-sm outline-none"
                style={inputStyle}
                data-testid="input-character-name"
              />{" "}
            </div>{" "}
            <div
              className="flex rounded-2xl p-1 gap-1"
              style={{
                background: isDark ? "rgba(255,255,255,0.04)" : "#EEEAE5",
              }}
            >
              {" "}
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className="flex-1 py-2 rounded-[10px] text-xs font-semibold transition-all"
                  style={{
                    background: activeTab === tab.id ? ORANGE : "transparent",
                    color: activeTab === tab.id ? "white" : colors.sub,
                  }}
                  data-testid={`tab-${tab.id}`}
                >
                  {" "}
                  {tab.label}{" "}
                </button>
              ))}{" "}
            </div>{" "}
            <AnimatePresence mode="wait">
              {" "}
              {activeTab === "overview" && (
                <OverviewTab
                  isAr={isAr}
                  colors={colors}
                  usage={usage}
                  stats={stats}
                  cardStyle={cardStyle}
                />
              )}{" "}
              {activeTab === "personality" && (
                <PersonalityTab
                  isAr={isAr}
                  colors={colors}
                  isDark={isDark}
                  cardStyle={cardStyle}
                  inputStyle={inputStyle}
                  personality={personality}
                  setPersonality={setPersonality}
                  customPrompt={customPrompt}
                  setCustomPrompt={setCustomPrompt}
                />
              )}{" "}
              {activeTab === "model" && (
                <ModelTab
                  isAr={isAr}
                  colors={colors}
                  isDark={isDark}
                  cardStyle={cardStyle}
                  models={models}
                  chatModel={chatModel}
                  setChatModel={setChatModel}
                  imageModel={imageModel}
                  setImageModel={setImageModel}
                />
              )}{" "}
              {activeTab === "features" && (
                <FeaturesTab
                  isAr={isAr}
                  colors={colors}
                  cardStyle={cardStyle}
                  features={features}
                  setFeatures={setFeatures as any}
                />
              )}{" "}
              {activeTab === "channels" && (
                <ChannelsTab
                  isAr={isAr}
                  colors={colors}
                  isDark={isDark}
                  cardStyle={cardStyle}
                  channels={channels}
                  selectedChannels={selectedChannels}
                  setSelectedChannels={setSelectedChannels}
                />
              )}{" "}
            </AnimatePresence>{" "}
          </motion.div>
        )}{" "}
      </div>{" "}
      {!isLoading && !readOnly && (
        <SaveBar
          dirty={dirty}
          saving={isSaving}
          onSave={handleSave}
          onReset={reset}
        />
      )}{" "}
    </PageShell>
  );
}
