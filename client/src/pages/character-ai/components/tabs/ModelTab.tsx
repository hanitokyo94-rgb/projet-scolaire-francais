import { motion } from "framer-motion";
import ModelSelect from "../ModelSelect";
interface ModelTabProps {
  isAr: boolean;
  colors: any;
  isDark: boolean;
  cardStyle: any;
  models: { chatModels: any[]; imageModels: any[] };
  chatModel: string;
  setChatModel: (m: string) => void;
  imageModel: string;
  setImageModel: (m: string) => void;
}
export default function ModelTab({
  isAr,
  colors,
  isDark,
  cardStyle,
  models,
  chatModel,
  setChatModel,
  imageModel,
  setImageModel,
}: ModelTabProps) {
  return (
    <motion.div
      key="model"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
      className="space-y-3"
    >
      {" "}
      {/* Chat Models */}{" "}
      <div
        className="p-5 rounded-2xl space-y-3"
        style={cardStyle}
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "موديل المحادثة" : "Chat AI Model"}
          </h3>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "اختر الموديل الذي يشغّل محادثاتك."
              : "Choose which AI model powers your conversations."}{" "}
          </p>{" "}
        </div>{" "}
        <ModelSelect
          models={models.chatModels}
          selected={chatModel}
          onChange={setChatModel}
          isDark={isDark}
          colors={colors}
          isAr={isAr}
          placeholder={isAr ? "اختر موديل المحادثة..." : "Select chat model..."}
        />{" "}
      </div>{" "}
      {/* Image Models */}{" "}
      <div
        className="p-5 rounded-2xl space-y-3"
        style={cardStyle}
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "موديل توليد الصور" : "Image Generation Model"}
          </h3>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "موديل توليد الصور المستخدم مع هذه الشخصية."
              : "The image generation model used with this character."}{" "}
          </p>{" "}
        </div>{" "}
        <ModelSelect
          models={models.imageModels}
          selected={imageModel}
          onChange={setImageModel}
          isDark={isDark}
          colors={colors}
          isAr={isAr}
          placeholder={isAr ? "اختر موديل الصور..." : "Select image model..."}
        />{" "}
      </div>{" "}
    </motion.div>
  );
}
