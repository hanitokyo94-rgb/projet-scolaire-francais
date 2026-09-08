import { motion } from "framer-motion";
import { FileText, Image, Mic } from "@/components/ui/glass-icons";
import FeatureToggle from "../FeatureToggle";
import { ORANGE } from "../../constants";
interface FeaturesTabProps {
  isAr: boolean;
  colors: any;
  cardStyle: any;
  features: {
    generateImages: boolean;
    createFiles: boolean;
    voiceMessages: boolean;
  };
  setFeatures: React.Dispatch<
    React.SetStateAction<{
      generateImages: boolean;
      createFiles: boolean;
      voiceMessages: boolean;
    }>
  >;
}
export default function FeaturesTab({
  isAr,
  colors,
  cardStyle,
  features,
  setFeatures,
}: FeaturesTabProps) {
  return (
    <motion.div
      key="features"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
    >
      {" "}
      <div
        className="p-5 rounded-2xl space-y-1"
        style={cardStyle}
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div className="mb-4">
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "مميزات الشخصية" : "Character Features"}
          </h3>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "فعّل أو عطّل مميزات لهذه الشخصية."
              : "Enable or disable capabilities for this character."}{" "}
          </p>{" "}
        </div>{" "}
        <FeatureToggle
          icon={Image}
          label={isAr ? "توليد الصور" : "Generate Images"}
          desc={
            isAr
              ? "يسمح للشخصية بتوليد صور بالذكاء الاصطناعي"
              : "Allow the character to generate AI images"
          }
          enabled={features.generateImages}
          onChange={(v) => setFeatures((f) => ({ ...f, generateImages: v }))}
          colors={colors}
        />{" "}
        <div
          className="my-2"
          style={{ borderTop: `1px solid ${colors.border}` }}
        />{" "}
        <FeatureToggle
          icon={FileText}
          label={isAr ? "إنشاء ملفات" : "Create Files"}
          desc={
            isAr
              ? "يسمح للشخصية بإنشاء وإرسال ملفات نصية"
              : "Allow the character to create and send text files"
          }
          enabled={features.createFiles}
          onChange={(v) => setFeatures((f) => ({ ...f, createFiles: v }))}
          colors={colors}
        />{" "}
        <div
          className="my-2"
          style={{ borderTop: `1px solid ${colors.border}` }}
        />{" "}
        <FeatureToggle
          icon={Mic}
          label={isAr ? "الرسائل الصوتية" : "Voice Messages"}
          desc={
            isAr
              ? "يسمح للشخصية بإرسال رسائل صوتية"
              : "Allow the character to send voice messages"
          }
          enabled={features.voiceMessages}
          onChange={(v) => setFeatures((f) => ({ ...f, voiceMessages: v }))}
          colors={colors}
        />{" "}
        <div
          className="mt-4 p-3 rounded-xl"
          style={{ background: ORANGE + "08", border: `1px solid ${ORANGE}20` }}
        >
          {" "}
          <p className="text-xs" style={{ color: ORANGE }}>
            {" "}
            {isAr
              ? "💡 الميزات المفعّلة ستزيد من استهلاك التوكنات والطلبات."
              : "💡 Enabled features will increase token and request consumption."}{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </motion.div>
  );
}
