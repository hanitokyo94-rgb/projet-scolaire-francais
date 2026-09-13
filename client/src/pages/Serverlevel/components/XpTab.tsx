import { Heart, MessageSquare, Mic } from "@/components/ui/glass-icons";
import { XpSlider } from "./XpSlider";
import { BRAND_ORANGE } from "@/lib/brand";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { ProLockedArea } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
export function XpTab({ settings, setSettings }: any) {
  const { lang, t } = useTranslation();
  const { isDark, colors } = useAppTheme();
  // Pro gating: "خبرة القنوات الصوتية" (voice XP card) — admin override only.
  const { locked: voiceXpLocked } = useGate("level", "level.voiceXp");
  return (
    <>
      {" "}
      <XpSlider
        label={t("text_messages")}
        icon={MessageSquare}
        value={settings.xpText}
        min={0}
        max={200}
        onChange={(v) => setSettings((s: any) => ({ ...s, xpText: v }))}
        colors={colors}
        isDark={isDark}
      />{" "}
      <ProLockedArea locked={voiceXpLocked} plan="PRO" feature="خبرة القنوات الصوتية">
      <XpSlider
        label={t("voice_channels")}
        icon={Mic}
        value={settings.xpVoice}
        min={0}
        max={100}
        onChange={(v) => setSettings((s: any) => ({ ...s, xpVoice: v }))}
        colors={colors}
        isDark={isDark}
      />{" "}
      </ProLockedArea>
      <XpSlider
        label={t("reactions")}
        icon={Heart}
        value={settings.xpReaction}
        min={0}
        max={50}
        onChange={(v) => setSettings((s: any) => ({ ...s, xpReaction: v }))}
        colors={colors}
        isDark={isDark}
      />{" "}
      <div
        className="p-4 rounded-xl"
        style={{
          background: isDark ? "rgba(232,56,13,0.06)" : "rgba(232,56,13,0.04)",
          border: "1px solid rgba(232,56,13,0.15)",
        }}
      >
        {" "}
        <p className="text-xs" style={{ color: colors.sub }}>
          {" "}
          <span style={{ color: BRAND_ORANGE, fontWeight: 600 }}>
            Cooldown
          </span>{" "}
          — {t("the_time_in_seconds")}{" "}
        </p>{" "}
      </div>{" "}
    </>
  );
}
