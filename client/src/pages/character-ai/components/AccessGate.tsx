import { motion } from "framer-motion";
import { GoldenDroxBadge } from "@/components/dashboard";
interface AccessGateProps {
  isAr: boolean;
  colors: any;
  cardStyle: any;
  setShowProModal: (show: boolean) => void;
}
export default function AccessGate({
  isAr,
  colors,
  cardStyle,
  setShowProModal,
}: AccessGateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-8 rounded-2xl space-y-5 text-center"
      style={cardStyle}
    >
      {" "}
      <div className="flex justify-center">
        {" "}
        <GoldenDroxBadge plan="MAX" feature={isAr ? "شخصية الذكاء" : "AI Character"} size={48} onClick={() => setShowProModal(true)} />
      </div>{" "}
      <div>
        {" "}
        <h3 className="font-semibold text-base">
          {isAr ? "هذه الصفحة محمية" : "This Page is Locked"}
        </h3>{" "}
        <p className="text-sm mt-1" style={{ color: colors.sub }}>
          {" "}
          {isAr
            ? "تحتاج اشتراك MAX للوصول إلى شخصية الذكاء الاصطناعي."
            : "You need a MAX subscription to access AI Character."}{" "}
        </p>{" "}
      </div>{" "}
      <button
        onClick={() => setShowProModal(true)}
        className="px-6 py-3 rounded-[10px] text-sm font-semibold text-white"
        style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}
      >
        {" "}
        {isAr ? "الترقية إلى MAX" : "Upgrade to MAX"}{" "}
      </button>{" "}
    </motion.div>
  );
}
