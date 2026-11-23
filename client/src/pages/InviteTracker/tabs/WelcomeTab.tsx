import React, { useMemo, useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { SectionCard } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import {
  EmbedEditor,
  type EmbedData,
  type EmbedEditorConfig,
} from "@/components/embed-editor/EmbedEditor";
import { api } from "@/lib/api";
import {
  MessageSquare,
  Sparkles,
  Layout,
} from "@/components/ui/glass-icons";
import {
  Copy,
  Check,
  Send,
  Hash,
  Loader2,
} from "lucide-react";
import type { InviteTrackerSettings } from "../types";

const INVITE_VARS = [
  { key: "{user}", labelAr: "منشن العضو الجديد", labelEn: "Member Mention", category: "user" },
  { key: "{user.name}", labelAr: "اسم العضو الجديد", labelEn: "Member Username", category: "user" },
  { key: "{inviter}", labelAr: "منشن الداعي", labelEn: "Inviter Mention", category: "inviter" },
  { key: "{inviter.name}", labelAr: "اسم الداعي", labelEn: "Inviter Name", category: "inviter" },
  { key: "{inviter.count}", labelAr: "صافي دعوات الداعي", labelEn: "Inviter Net Count", category: "inviter" },
  { key: "{guild.name}", labelAr: "اسم السيرفر", labelEn: "Server Name", category: "guild" },
  { key: "{member.count}", labelAr: "إجمالي أعضاء السيرفر", labelEn: "Server Member Count", category: "guild" },
];

export function WelcomeTab({
  guildId,
  config,
  channels,
  readOnly,
  onChange,
}: {
  guildId: string;
  config: InviteTrackerSettings;
  channels: Array<{ id: string; name: string; type?: number }>;
  readOnly?: boolean;
  onChange: (patch: Partial<InviteTrackerSettings>) => void;
}) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const { colors, isDark } = useAppTheme();
  const { toast } = useToast();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const textChannels = useMemo(() => {
    return channels.filter((c) => c.type === 0 || c.type === 5 || c.type === undefined);
  }, [channels]);

  const handleCopyVar = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    toast({
      title: isAr ? `تم نسخ المتغير ${key}` : `Placeholder ${key} copied`,
      description: isAr ? "يمكنك الآن لصقه في أي مكان داخل نص الرسالة أو الإيمبد" : "Paste it anywhere in your message",
    });
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const editorConfig: EmbedEditorConfig = useMemo(() => {
    return {
      isAr,
      botName: "Dorx Bot",
      botAvatarUrl: "/bot-avatar.png",
      showContent: true,
      placeholders: INVITE_VARS.map((v) => ({
        value: v.key,
        descAr: v.labelAr,
        descEn: v.labelEn,
      })),
    };
  }, [isAr]);

  const embedData = useMemo<EmbedData>(() => {
    const raw = config.welcomeContentJson || {};
    return {
      mode: config.welcomeMessageType || raw.mode || "classic",
      content: raw.content || "",
      title: raw.title || "",
      description: raw.description || "",
      color: raw.color || "#3b82f6",
      thumbnailUrl: raw.thumbnailUrl || raw.thumbnail?.url || "",
      imageUrl: raw.imageUrl || raw.image?.url || "",
      footerText: raw.footerText || raw.footer?.text || "",
      authorName: raw.authorName || raw.author?.name || "",
      authorIconUrl: raw.authorIconUrl || raw.author?.icon_url || "",
      fields: Array.isArray(raw.fields) ? raw.fields : [],
      componentsV2: raw.componentsV2 || (raw.version === 2 ? raw : undefined),
    };
  }, [config.welcomeContentJson, config.welcomeMessageType]);

  const handleEmbedChange = (newEmbed: EmbedData) => {
    const nextMode = newEmbed.mode || config.welcomeMessageType;
    onChange({
      welcomeMessageType: nextMode as any,
      welcomeContentJson: newEmbed,
    });
  };

  const handleSendTest = async () => {
    if (!config.welcomeChannelId) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى تحديد القناة أولاً" : "Please select a channel first",
      });
      return;
    }

    setIsSendingTest(true);
    try {
      await api.post(`/guilds/${guildId}/invites/test-welcome`, {
        channel_id: config.welcomeChannelId,
        message_type: config.welcomeMessageType,
        content_json: config.welcomeContentJson,
      });
      toast({
        title: isAr ? "تم إرسال رسالة الترحيب التجريبية بنجاح! 🚀" : "Test welcome message dispatched!",
        description: isAr
          ? "تحقق من القناة المحددة في سيرفر ديسكورد لمعاينة الرسالة الحية."
          : "Check the selected channel in your Discord server.",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر إرسال الرسالة التجريبية" : "Failed to dispatch test message",
        description: err?.response?.data?.error || err?.message,
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Channel and Toggle Bar ── */}
      <SectionCard
        title={isAr ? "إعدادات إرسال رسالة الترحيب بالدعوة" : "Invite Welcome Message Settings"}
        description={
          isAr
            ? "تفعيل إرسال رسالة ترحيبية تلقائية عند انضمام عضو جديد تبين من دعاه وعدد دعوات الداعي وترتيب العضو"
            : "Send an automatic welcome message announcing who invited the member and their invite counts"
        }
        icon={<MessageSquare size={20} />}
      >
        <div className="space-y-5">
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border transition-all"
            style={{
              borderColor: colors.border,
              background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
            }}
          >
            <div className="space-y-1">
              <span className="font-bold text-sm block" style={{ color: colors.text }}>
                {isAr ? "تفعيل رسائل ترحيب الدعوات" : "Enable Invite Welcome Messages"}
              </span>
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "إرسال إشعار ترحيبي في القناة المختارة عند كل عضو جديد ينضم برابط دعوة"
                  : "Post a welcome notification whenever a new member joins via invite"}
              </p>
            </div>
            <Switch
              checked={config.welcomeEnabled}
              disabled={readOnly}
              onCheckedChange={(val) => onChange({ welcomeEnabled: val })}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold block mb-2" style={{ color: colors.text }}>
                {isAr ? "قناة إرسال الترحيب:" : "Welcome Channel:"}
              </label>
              <div className="relative">
                <Hash
                  size={16}
                  className="absolute right-3.5 sm:right-auto sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground"
                />
                <select
                  disabled={readOnly || !config.welcomeEnabled}
                  value={config.welcomeChannelId || ""}
                  onChange={(e) => onChange({ welcomeChannelId: e.target.value || null })}
                  className="w-full pr-10 pl-3.5 sm:pr-3.5 sm:pl-10 py-2.5 rounded-xl border text-sm appearance-none outline-none focus:ring-2 focus:ring-orange-500/20 disabled:opacity-50 transition-all font-medium"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.03)" : "#FFFFFF",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                >
                  <option value="">{isAr ? "اختر قناة الترحيب..." : "Select welcome channel..."}</option>
                  {textChannels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                disabled={readOnly || isSendingTest || !config.welcomeChannelId || !config.welcomeEnabled}
                onClick={handleSendTest}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 text-white shadow-sm transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                style={{ backgroundColor: "#5865F2" }}
              >
                {isSendingTest ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>{isAr ? "جاري الإرسال التجريبي..." : "Sending..."}</span>
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    <span>{isAr ? "إرسال رسالة تجريبية الآن" : "Send Test Message"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* ── Placeholders helper bar ── */}
      <div
        className="p-4 rounded-2xl border space-y-3"
        style={{
          background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)",
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-amber-400" />
            <span className="font-bold text-xs" style={{ color: colors.text }}>
              {isAr
                ? "المتغيرات الديناميكية (انقر على أي متغير لنسخه واستخدامه في الرسالة):"
                : "Dynamic Placeholders (Click to copy):"}
            </span>
          </div>
          <span className="text-[11px] hidden sm:inline" style={{ color: colors.sub }}>
            {isAr ? "يتم استبدالها تلقائياً عند انضمام العضو" : "Auto-replaced on member join"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {INVITE_VARS.map((v) => {
            const isCopied = copiedKey === v.key;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => handleCopyVar(v.key)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-sm"
                style={{
                  background: isCopied
                    ? "rgba(34,197,94,0.15)"
                    : isDark
                    ? "rgba(255,255,255,0.04)"
                    : "#FFFFFF",
                  borderColor: isCopied ? "#22C55E" : colors.border,
                  color: isCopied ? "#22C55E" : colors.text,
                }}
              >
                <code className="font-mono text-[11px] font-bold" style={{ color: colors.text }}>{v.key}</code>
                <span className="text-[11px]" style={{ color: colors.sub }}>
                  {isAr ? v.labelAr : v.labelEn}
                </span>
                {isCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={11} style={{ color: colors.sub }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── EmbedEditor Component ── */}
      <SectionCard
        title={isAr ? "محرر وتصميم الرسالة التفاعلي" : "Interactive Message Designer"}
        description={
          isAr
            ? "قم بتخصيص محتوى الرسالة، الألوان، الحقول، والمعاينة الحية الفورية لما سيراه الأعضاء في ديسكورد"
            : "Customize message content, colors, fields, and live preview exactly as it appears in Discord"
        }
        icon={<Layout size={20} />}
      >
        <div className="py-2">
          <EmbedEditor
            value={embedData}
            onChange={handleEmbedChange}
            config={editorConfig}
            supportedModes={["text_only", "classic", "v2"]}
          />
        </div>
      </SectionCard>
    </div>
  );
}

