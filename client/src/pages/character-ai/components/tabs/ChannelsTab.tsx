import { motion } from "framer-motion";
import ChannelPicker from "../ChannelPicker";
interface ChannelsTabProps {
  isAr: boolean;
  colors: any;
  isDark: boolean;
  cardStyle: any;
  channels: any[];
  selectedChannels: string[];
  setSelectedChannels: (c: string[]) => void;
}
export default function ChannelsTab({
  isAr,
  colors,
  isDark,
  cardStyle,
  channels,
  selectedChannels,
  setSelectedChannels,
}: ChannelsTabProps) {
  return (
    <motion.div
      key="channels"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.15 }}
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
            {isAr ? "قنوات الاستجابة" : "Response Channels"}
          </h3>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "اختر القنوات التي تستجيب فيها هذه الشخصية. يمكنك تحديد أكثر من قناة."
              : "Select which channels this character responds in. You can pick multiple."}{" "}
          </p>{" "}
        </div>{" "}
        <ChannelPicker
          channels={channels}
          selected={selectedChannels}
          onChange={setSelectedChannels}
          isDark={isDark}
          colors={colors}
          isAr={isAr}
        />{" "}
        {selectedChannels.length > 0 && (
          <p className="text-xs" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? `${selectedChannels.length} قناة محددة`
              : `${selectedChannels.length} channel${selectedChannels.length !== 1 ? "s" : ""} selected`}{" "}
          </p>
        )}{" "}
        <div
          className="mt-2 p-3 rounded-xl"
          style={{
            background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)",
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <p className="text-xs" style={{ color: colors.sub }}>
            {" "}
            {isAr
              ? "إذا لم تختر أي قناة، ستستجيب الشخصية وفق إعدادات طريقة الرد في صفحة إعداد السيرفر."
              : "If no channels are selected, the character follows the response method set in Server Setup."}{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </motion.div>
  );
}
