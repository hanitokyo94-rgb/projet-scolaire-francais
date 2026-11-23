import { motion, AnimatePresence } from "framer-motion";
import { ORANGE, PERSONALITIES, PERSONALITY_PROMPTS } from "../../constants";
interface PersonalityTabProps {
  isAr: boolean;
  colors: any;
  isDark: boolean;
  cardStyle: any;
  inputStyle: any;
  personality: string;
  setPersonality: (p: string) => void;
  customPrompt: string;
  setCustomPrompt: (p: string) => void;
}
export default function PersonalityTab({
  isAr,
  colors,
  isDark,
  cardStyle,
  inputStyle,
  personality,
  setPersonality,
  customPrompt,
  setCustomPrompt,
}: PersonalityTabProps) {
  return (
    <motion.div
      key="personality"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
      className="space-y-3"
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
            {isAr ? "اختر شخصية" : "Choose a Personality"}
          </h3>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "اختر الشخصية التي تناسب أسلوب تفاعلك المفضل."
              : "Choose a personality that matches your preferred interaction style."}{" "}
          </p>{" "}
        </div>{" "}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {" "}
          {PERSONALITIES.map((p) => (
            <button
              key={p.id}
              onClick={() => setPersonality(p.id)}
              className={`p-3 rounded-[10px] ${isAr ? "text-right" : "text-left"} transition-all`}
              style={{
                background:
                  personality === p.id
                    ? ORANGE + "15"
                    : isDark
                      ? "rgba(255,255,255,0.03)"
                      : "rgba(0,0,0,0.03)",
                border: `1.5px solid ${personality === p.id ? ORANGE + "60" : colors.border}`,
              }}
              data-testid={`personality-${p.id}`}
            >
              {" "}
              <p
                className="text-sm font-semibold"
                style={{ color: personality === p.id ? ORANGE : colors.text }}
              >
                {" "}
                {isAr ? p.labelAr : p.label}{" "}
              </p>{" "}
              <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                {isAr ? p.descAr : p.desc}
              </p>{" "}
            </button>
          ))}{" "}
        </div>{" "}
        <AnimatePresence>
          {" "}
          {personality === "custom" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="pt-2 space-y-2"
            >
              {" "}
              <label
                className="text-xs font-medium block"
                style={{ color: colors.sub }}
              >
                {" "}
                {isAr
                  ? "برومت الشخصية المخصصة"
                  : "Custom Personality Prompt"}{" "}
              </label>{" "}
              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                rows={5}
                placeholder={
                  isAr
                    ? "اكتب برومت الشخصية هنا..."
                    : "Write your custom personality prompt here..."
                }
                className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none"
                style={inputStyle}
                data-testid="input-custom-prompt"
              />{" "}
              <p className="text-xs" style={{ color: colors.sub }}>
                {customPrompt.length} / 2000
              </p>{" "}
            </motion.div>
          )}{" "}
          {personality !== "custom" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="pt-2 p-3 rounded-xl"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.03)"
                  : "rgba(0,0,0,0.03)",
                border: `1px solid ${colors.border}`,
              }}
            >
              {" "}
              <p className="text-xs" style={{ color: colors.sub }}>
                {PERSONALITY_PROMPTS[personality]}
              </p>{" "}
            </motion.div>
          )}{" "}
        </AnimatePresence>{" "}
      </div>{" "}
    </motion.div>
  );
}
