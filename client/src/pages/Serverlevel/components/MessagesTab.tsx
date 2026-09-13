import { Bell, Heart, MessageSquare, Mic } from "@/components/ui/glass-icons";
import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { NotifBlock } from "./NotifBlock";
import { BRAND_ORANGE } from "@/lib/brand";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { ProLockedArea } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
export function MessagesTab({ settings, setNotif, channels, cardStyle }: any) {
  const { lang, t } = useTranslation();
  const { isDark, colors } = useAppTheme();
  // Pro gating: "رسالة الترقية الخاصة" (level-up DM card) — admin override only.
  const { locked: levelupDmLocked } = useGate("level", "level.levelupDm");
  return (
    <>
      {" "}
      <NotifBlock
        title={t("text_levelup_message")}
        icon={MessageSquare}
        channelKey="textChannel"
        typeKey="textType"
        msgKey="textMessage"
        settings={settings.notifications}
        onChange={setNotif}
        channels={channels}
        colors={colors}
        isDark={isDark}
      />{" "}
      <NotifBlock
        title={t("voice_levelup_message")}
        icon={Mic}
        channelKey="voiceChannel"
        typeKey="voiceType"
        msgKey="voiceMessage"
        settings={settings.notifications}
        onChange={setNotif}
        channels={channels}
        colors={colors}
        isDark={isDark}
      />{" "}
      <NotifBlock
        title={t("reaction_levelup_message")}
        icon={Heart}
        channelKey="reactionChannel"
        typeKey="reactionType"
        msgKey="reactionMessage"
        settings={settings.notifications}
        onChange={setNotif}
        channels={channels}
        colors={colors}
        isDark={isDark}
      />{" "}
      {/* DM Toggle + Block */}{" "}
      <ProLockedArea locked={levelupDmLocked} plan="PRO" feature="رسالة الترقية الخاصة">
      <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className={`flex items-center gap-2.5 ${lang === "ar" ? "flex-row-reverse text-right" : ""}`}
          >
            {" "}
            <Bell className="w-4 h-4" style={{ color: BRAND_ORANGE }} />{" "}
            <div>
              {" "}
              <p className="text-sm font-medium">
                {t("direct_dm_message")}
              </p>{" "}
              <p className="text-xs" style={{ color: colors.sub }}>
                {t("send_levelup_message_in")}
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <Switch
            checked={!!settings.notifications.dmEnabled}
            onCheckedChange={(v) => setNotif("dmEnabled", v)}
            className="data-[state=checked]:bg-orange-500"
            data-testid="switch-dm-enabled"
          />{" "}
        </div>{" "}
        {settings.notifications.dmEnabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-3 pt-1"
          >
            {" "}
            <div
              className="flex rounded-xl overflow-hidden"
              style={{ border: `1px solid ${colors.border}` }}
            >
              {" "}
              {["text", "embed"].map((item) => (
                <button
                  key={item}
                  onClick={() => setNotif("dmType", item)}
                  className="flex-1 py-2 text-xs font-medium transition-all"
                  style={{
                    background:
                      settings.notifications.dmType === item
                        ? BRAND_ORANGE
                        : "transparent",
                    color:
                      settings.notifications.dmType === item
                        ? "white"
                        : colors.sub,
                  }}
                >
                  {" "}
                  {item === "text" ? t("text") : "Container V2"}{" "}
                </button>
              ))}{" "}
            </div>{" "}
            <textarea
              value={settings.notifications.dmMessage || ""}
              onChange={(e) => setNotif("dmMessage", e.target.value)}
              placeholder={t("enter_message_text")}
              rows={3}
              className={`w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none ${lang === "ar" ? "text-right" : "text-left"}`}
              style={{
                background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
              data-testid="textarea-dm-message"
            />{" "}
            <p className="text-[10px]" style={{ color: colors.sub }}>
              {" "}
              {t("variables_user_level_role")}{" "}
            </p>{" "}
          </motion.div>
        )}{" "}
      </div>{" "}
      </ProLockedArea>
    </>
  );
}
