import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { Sparkles } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorMessage } from "@/lib/api";
import { PageShell, PageHeader, SubTabs, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import {
  AutoSystemsConfig, LineRule, ReactionRule, ReplyRule,
  defaultAutoSystemsConfig, normalizeAutoSystemsConfig,
  newLineRule, newReactionRule, newReplyRule, AUTO_SYSTEMS_CHANNEL_TYPES,
} from "./constants";
import { RuleList } from "./components/RuleList";
import { LineRuleModal } from "./components/LineRuleModal";
import { ReactionRuleModal } from "./components/ReactionRuleModal";
import { ReplyRuleModal } from "./components/ReplyRuleModal";

interface Entity { id: string; name: string }

// Upsert a rule (by id) into an array, or append if new.
function upsert<T extends { id: string }>(list: T[], rule: T): T[] {
  const idx = list.findIndex((r) => r.id === rule.id);
  if (idx === -1) return [...list, rule];
  const next = [...list];
  next[idx] = rule;
  return next;
}

export default function AutoSystems() {
  const { guildId } = useParams<{ guildId: string }>();
  const { _ } = useTranslation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_auto_systems");
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"autoLine" | "autoReaction" | "autoReply">("autoLine");
  const [isSaving, setIsSaving] = useState(false);
  const [editingLine, setEditingLine] = useState<LineRule | null>(null);
  const [editingReaction, setEditingReaction] = useState<ReactionRule | null>(null);
  const [editingReply, setEditingReply] = useState<ReplyRule | null>(null);

  const { data: settings, setData: setSettings, initial, loading, commit } = useGuildConfig<AutoSystemsConfig>({
    endpoint: `/auto-systems/${guildId}`,
    defaultData: defaultAutoSystemsConfig,
    enabled: Boolean(guildId),
    normalize: normalizeAutoSystemsConfig,
  });
  const { dirty, commit: commitDirty } = useDirtyState(settings, initial);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);
  const channels = useMemo<Entity[]>(
    () => allChannels.filter((c) => AUTO_SYSTEMS_CHANNEL_TYPES.includes(Number(c.type))).map((c) => ({ id: c.id, name: c.name })),
    [allChannels],
  );
  const roleEntities = useMemo<Entity[]>(() => roles.map((r) => ({ id: r.id, name: r.name })), [roles]);
  const channelName = (id: string) => { const c = channels.find((ch) => ch.id === id); return c ? `#${c.name}` : id; };

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      const res = await api.post("/auto-systems/update", { guildId, settings });
      const saved = normalizeAutoSystemsConfig(res.data?.config ?? settings);
      setSettings(saved);
      commit(saved);
      commitDirty(saved);
      toast({ title: _("تم الحفظ بنجاح", "Saved successfully"), description: _("تم تحديث إعدادات الأنظمة التلقائية.", "Auto systems config has been updated.") });
    } catch (err) {
      toast({ variant: "destructive", title: _("فشل الحفظ", "Save Failed"), description: getApiErrorMessage(err) });
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => { if (initial) setSettings(initial); };

  if (loading || guildDataLoading) return <PageShell maxWidth="xl" loading />;

  const tabs = [
    { key: "autoLine", label: _("الفاصل التلقائي", "Auto Line") },
    { key: "autoReaction", label: _("التفاعل التلقائي", "Auto Reaction") },
    { key: "autoReply", label: _("الرد التلقائي", "Auto Reply") },
  ];

  return (
    <PageShell maxWidth="xl">
      <PageHeader
        icon={<Sparkles className="w-5 h-5" />}
        title={_("الأنظمة التلقائية", "Auto Systems")}
        description={_("الفواصل والتفاعلات والردود التلقائية على رسائل الأعضاء.", "Automated lines, reactions and replies to member messages.")}
      />

      {readOnly && <ReadOnlyBanner />}

      <SubTabs tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as typeof activeTab)} />

      {activeTab === "autoLine" && (
        <RuleList<LineRule>
          systemTitle={_("تفعيل نظام الفاصل التلقائي", "Enable Auto Line System")}
          systemDescription={_("السماح للبوت بإرسال فواصل تلقائية وفقاً للقواعد المحددة بالأسفل.", "Allow the bot to send automated lines according to the rules below.")}
          enabled={settings.autoLineEnabled}
          onToggleSystem={(v) => setSettings((s) => ({ ...s, autoLineEnabled: v }))}
          rulesTitle={_("قواعد الفاصل التلقائي", "Auto Line Rules")}
          rules={settings.autoLineRules}
          channelName={channelName}
          renderBadge={(r) => (
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.triggerType === "counter" ? "bg-blue-500/20 text-blue-400" : r.triggerType === "keyword" ? "bg-purple-500/20 text-purple-400" : "bg-orange-500/20 text-orange-400"}`}>
              {r.triggerType === "counter" ? _(`كل ${r.counterLimit} رسائل`, `Every ${r.counterLimit} msgs`) : r.triggerType === "keyword" ? _("كلمات مفتاحية", "Keywords") : _("كل الرسائل", "All Messages")}
            </span>
          )}
          renderTitle={(r) => (r.type === "embed" ? (r.embedTitle || _("إيمبد بدون عنوان", "Untitled Embed")) : (r.content || _("نص فارغ", "Empty Content")))}
          onToggleRule={(id, v) => setSettings((s) => ({ ...s, autoLineRules: s.autoLineRules.map((r) => (r.id === id ? { ...r, enabled: v } : r)) }))}
          onEdit={(r) => setEditingLine({ ...r })}
          onDelete={(id) => setSettings((s) => ({ ...s, autoLineRules: s.autoLineRules.filter((r) => r.id !== id) }))}
          onNew={() => setEditingLine(newLineRule())}
          readOnly={readOnly}
        />
      )}

      {activeTab === "autoReaction" && (
        <RuleList<ReactionRule>
          systemTitle={_("تفعيل نظام التفاعل التلقائي", "Enable Auto Reaction System")}
          systemDescription={_("السماح للبوت بالتفاعل تلقائياً على رسائل الأعضاء وفقاً للقواعد.", "Allow the bot to react automatically to member messages.")}
          enabled={settings.autoReactionEnabled}
          onToggleSystem={(v) => setSettings((s) => ({ ...s, autoReactionEnabled: v }))}
          rulesTitle={_("قواعد التفاعل التلقائي", "Auto Reaction Rules")}
          rules={settings.autoReactionRules}
          channelName={channelName}
          renderBadge={(r) => (
            <span className="flex items-center gap-1">
              {r.emojis.slice(0, 5).map((e, i) => (<span key={i} className="text-sm leading-none">{e.match(/<a?:\w+:(\d+)>/) ? "🔸" : e}</span>))}
            </span>
          )}
          renderTitle={(r) => (r.triggerType === "keyword" ? _("عند كلمات مفتاحية", "On keywords") : _("مع كل رسالة", "All messages"))}
          onToggleRule={(id, v) => setSettings((s) => ({ ...s, autoReactionRules: s.autoReactionRules.map((r) => (r.id === id ? { ...r, enabled: v } : r)) }))}
          onEdit={(r) => setEditingReaction({ ...r })}
          onDelete={(id) => setSettings((s) => ({ ...s, autoReactionRules: s.autoReactionRules.filter((r) => r.id !== id) }))}
          onNew={() => setEditingReaction(newReactionRule())}
          readOnly={readOnly}
        />
      )}

      {activeTab === "autoReply" && (
        <RuleList<ReplyRule>
          systemTitle={_("تفعيل نظام الرد التلقائي", "Enable Auto Reply System")}
          systemDescription={_("السماح للبوت بالرد تلقائياً على رسائل الأعضاء وفقاً للكلمات المفتاحية.", "Allow the bot to reply automatically based on trigger keywords.")}
          enabled={settings.autoReplyEnabled}
          onToggleSystem={(v) => setSettings((s) => ({ ...s, autoReplyEnabled: v }))}
          rulesTitle={_("قواعد الرد التلقائي", "Auto Reply Rules")}
          rules={settings.autoReplyRules}
          channelName={channelName}
          renderBadge={(r) => (
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.replyType === "dm" ? "bg-blue-500/20 text-blue-400" : "bg-orange-500/20 text-orange-400"}`}>
              {r.replyType === "dm" ? _("رسالة خاصة", "DM") : _("في القناة", "Channel")}
            </span>
          )}
          renderTitle={(r) => (r.keywords.length ? r.keywords.slice(0, 3).join(", ") : _("بدون كلمات مفتاحية", "No keywords"))}
          onToggleRule={(id, v) => setSettings((s) => ({ ...s, autoReplyRules: s.autoReplyRules.map((r) => (r.id === id ? { ...r, enabled: v } : r)) }))}
          onEdit={(r) => setEditingReply({ ...r })}
          onDelete={(id) => setSettings((s) => ({ ...s, autoReplyRules: s.autoReplyRules.filter((r) => r.id !== id) }))}
          onNew={() => setEditingReply(newReplyRule())}
          readOnly={readOnly}
        />
      )}

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}

      {editingLine && (
        <LineRuleModal
          initial={editingLine}
          channels={channels}
          roles={roleEntities}
          onCancel={() => setEditingLine(null)}
          onSave={(rule) => { setSettings((s) => ({ ...s, autoLineRules: upsert(s.autoLineRules, rule) })); setEditingLine(null); }}
        />
      )}
      {editingReaction && (
        <ReactionRuleModal
          initial={editingReaction}
          channels={channels}
          roles={roleEntities}
          guildId={guildId || ""}
          onCancel={() => setEditingReaction(null)}
          onSave={(rule) => { setSettings((s) => ({ ...s, autoReactionRules: upsert(s.autoReactionRules, rule) })); setEditingReaction(null); }}
        />
      )}
      {editingReply && (
        <ReplyRuleModal
          initial={editingReply}
          channels={channels}
          roles={roleEntities}
          onCancel={() => setEditingReply(null)}
          onSave={(rule) => { setSettings((s) => ({ ...s, autoReplyRules: upsert(s.autoReplyRules, rule) })); setEditingReply(null); }}
        />
      )}
    </PageShell>
  );
}
