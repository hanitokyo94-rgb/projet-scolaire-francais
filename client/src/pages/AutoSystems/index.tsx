import { EmojiBadge } from "@/components/ui/discord-emoji";
import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { Sparkles } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorMessage } from "@/lib/api";
import {
  PageShell,
  PageHeader,
  SubTabs,
  SaveBar,
} from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import {
  AutoSystemsConfig,
  LineRule,
  ReactionRule,
  ReplyRule,
  defaultAutoSystemsConfig,
  normalizeAutoSystemsConfig,
  newLineRule,
  newReactionRule,
  newReplyRule,
  AUTO_SYSTEMS_CHANNEL_TYPES,
} from "./constants";
import { RuleList } from "./components/RuleList";
import { LineRuleModal } from "./components/LineRuleModal";
import { ReactionRuleModal } from "./components/ReactionRuleModal";
import { ReplyRuleModal } from "./components/ReplyRuleModal";
interface Entity {
  id: string;
  name: string;
}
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
  const { t, _ } = useTranslation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_auto_systems");
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<
    "autoLine" | "autoReaction" | "autoReply"
  >("autoLine");
  const [isSaving, setIsSaving] = useState(false);
  const [editingLine, setEditingLine] = useState<LineRule | null>(null);
  const [editingReaction, setEditingReaction] = useState<ReactionRule | null>(
    null,
  );
  const [editingReply, setEditingReply] = useState<ReplyRule | null>(null);
  const {
    data: settings,
    setData: setSettings,
    initial,
    loading,
    commit,
  } = useGuildConfig<AutoSystemsConfig>({
    endpoint: `/auto-systems/${guildId}`,
    defaultData: defaultAutoSystemsConfig,
    enabled: Boolean(guildId),
    normalize: normalizeAutoSystemsConfig,
  });
  const { dirty, commit: commitDirty } = useDirtyState(settings, initial);
  const {
    roles,
    channels: allChannels,
    loading: guildDataLoading,
  } = useGuildData(guildId);
  const channels = useMemo<Entity[]>(
    () =>
      allChannels
        .filter((c) => AUTO_SYSTEMS_CHANNEL_TYPES.includes(Number(c.type)))
        .map((c) => ({ id: c.id, name: c.name })),
    [allChannels],
  );
  const roleEntities = useMemo<Entity[]>(
    () => roles.map((r) => ({ id: r.id, name: r.name })),
    [roles],
  );
  const channelName = (id: string) => {
    const c = channels.find((ch) => ch.id === id);
    return c ? `#${c.name}` : id;
  };
  const roleName = (id: string) => {
    const r = roles.find((x) => x.id === id);
    return r ? `@${r.name}` : id;
  };
  /** who the rule responds to — target roles row (Auto Line + Auto Reply) */
  const renderTargets = (r: { targetRoles?: string[] }) => (
    <div className="text-[11px] text-muted-foreground">
      {_("يستجيب له:", "Responds to:")}{" "}
      <span className="font-semibold text-foreground/80">
        {!r.targetRoles?.length
          ? _("الجميع", "Everyone")
          : r.targetRoles.map(roleName).join(", ")}
      </span>
    </div>
  );
  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      const res = await api.post("/auto-systems/update", { guildId, settings });
      const saved = normalizeAutoSystemsConfig(res.data?.config ?? settings);
      setSettings(saved);
      commit(saved);
      commitDirty(saved);
      toast({
        title: t("saved_successfully"),
        description: t("auto_systems_config_has"),
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: t("save_failed_1"),
        description: getApiErrorMessage(err),
      });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => {
    if (initial) setSettings(initial);
  };
  if (loading || guildDataLoading) return <PageShell loading />;
  const tabs = [
    { key: "autoLine", label: t("auto_line") },
    { key: "autoReaction", label: t("auto_reaction") },
    { key: "autoReply", label: t("auto_reply") },
  ];
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={t("auto_systems")}
        description={t("automated_lines_reactions_and")}
      />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      <SubTabs
        tabs={tabs}
        active={activeTab}
        onChange={(k) => setActiveTab(k as typeof activeTab)}
      />{" "}
      {activeTab === "autoLine" && (
        <RuleList<LineRule>
          systemTitle={t("enable_auto_line_system")}
          systemDescription={t("allow_the_bot_to")}
          enabled={settings.autoLineEnabled}
          onToggleSystem={(v) =>
            setSettings((s) => ({ ...s, autoLineEnabled: v }))
          }
          rulesTitle={t("auto_line_rules")}
          rules={settings.autoLineRules}
          channelName={channelName}
          renderTargets={renderTargets}
          renderBadge={(r) => (
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.triggerType === "counter" ? "bg-gray-500/20 text-gray-400" : r.triggerType === "keyword" ? "bg-purple-500/20 text-purple-400" : "bg-orange-500/20 text-orange-400"}`}
            >
              {" "}
              {r.triggerType === "counter"
                ? t("every_msgs", { limit: r.counterLimit })
                : r.triggerType === "keyword"
                  ? t("keywords")
                  : t("all_messages")}{" "}
            </span>
          )}
          renderTitle={(r) =>
            r.type === "embed"
              ? r.embedTitle || t("untitled_embed")
              : r.content || t("empty_content")
          }
          onToggleRule={(id, v) =>
            setSettings((s) => ({
              ...s,
              autoLineRules: s.autoLineRules.map((r) =>
                r.id === id ? { ...r, enabled: v } : r,
              ),
            }))
          }
          onEdit={(r) => setEditingLine({ ...r })}
          onDelete={(id) =>
            setSettings((s) => ({
              ...s,
              autoLineRules: s.autoLineRules.filter((r) => r.id !== id),
            }))
          }
          onNew={() => setEditingLine(newLineRule())}
          readOnly={readOnly}
        />
      )}{" "}
      {activeTab === "autoReaction" && (
        <RuleList<ReactionRule>
          systemTitle={t("enable_auto_reaction_system")}
          systemDescription={t("allow_the_bot_to_1")}
          enabled={settings.autoReactionEnabled}
          onToggleSystem={(v) =>
            setSettings((s) => ({ ...s, autoReactionEnabled: v }))
          }
          rulesTitle={t("auto_reaction_rules")}
          rules={settings.autoReactionRules}
          channelName={channelName}
          renderBadge={(r) => (
            <span className="flex items-center gap-1">
              {" "}
              {r.emojis.slice(0, 5).map((e, i) => (
                <EmojiBadge key={i} value={e} size={16} />
              ))}{" "}
            </span>
          )}
          renderTitle={(r) =>
            r.triggerType === "keyword" ? t("on_keywords") : t("all_messages_1")
          }
          onToggleRule={(id, v) =>
            setSettings((s) => ({
              ...s,
              autoReactionRules: s.autoReactionRules.map((r) =>
                r.id === id ? { ...r, enabled: v } : r,
              ),
            }))
          }
          onEdit={(r) => setEditingReaction({ ...r })}
          onDelete={(id) =>
            setSettings((s) => ({
              ...s,
              autoReactionRules: s.autoReactionRules.filter((r) => r.id !== id),
            }))
          }
          onNew={() => setEditingReaction(newReactionRule())}
          readOnly={readOnly}
        />
      )}{" "}
      {activeTab === "autoReply" && (
        <RuleList<ReplyRule>
          systemTitle={t("enable_auto_reply_system")}
          systemDescription={t("allow_the_bot_to_2")}
          enabled={settings.autoReplyEnabled}
          onToggleSystem={(v) =>
            setSettings((s) => ({ ...s, autoReplyEnabled: v }))
          }
          rulesTitle={t("auto_reply_rules")}
          rules={settings.autoReplyRules}
          channelName={channelName}
          renderTargets={renderTargets}
          renderBadge={(r) => (
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.replyType === "dm" ? "bg-gray-500/20 text-gray-400" : "bg-orange-500/20 text-orange-400"}`}
            >
              {" "}
              {r.replyType === "dm" ? t("dm") : t("channel")}{" "}
            </span>
          )}
          renderTitle={(r) =>
            r.keywords.length
              ? r.keywords.slice(0, 3).join(", ")
              : t("no_keywords")
          }
          onToggleRule={(id, v) =>
            setSettings((s) => ({
              ...s,
              autoReplyRules: s.autoReplyRules.map((r) =>
                r.id === id ? { ...r, enabled: v } : r,
              ),
            }))
          }
          onEdit={(r) => setEditingReply({ ...r })}
          onDelete={(id) =>
            setSettings((s) => ({
              ...s,
              autoReplyRules: s.autoReplyRules.filter((r) => r.id !== id),
            }))
          }
          onNew={() => setEditingReply(newReplyRule())}
          readOnly={readOnly}
        />
      )}{" "}
      {!readOnly && (
        <SaveBar
          dirty={dirty}
          saving={isSaving}
          onSave={handleSave}
          onReset={reset}
        />
      )}{" "}
      {editingLine && (
        <LineRuleModal
          initial={editingLine}
          channels={channels}
          roles={roleEntities}
          onCancel={() => setEditingLine(null)}
          onSave={(rule) => {
            setSettings((s) => ({
              ...s,
              autoLineRules: upsert(s.autoLineRules, rule),
            }));
            setEditingLine(null);
          }}
        />
      )}{" "}
      {editingReaction && (
        <ReactionRuleModal
          initial={editingReaction}
          channels={channels}
          roles={roleEntities}
          guildId={guildId || ""}
          onCancel={() => setEditingReaction(null)}
          onSave={(rule) => {
            setSettings((s) => ({
              ...s,
              autoReactionRules: upsert(s.autoReactionRules, rule),
            }));
            setEditingReaction(null);
          }}
        />
      )}{" "}
      {editingReply && (
        <ReplyRuleModal
          initial={editingReply}
          channels={channels}
          roles={roleEntities}
          onCancel={() => setEditingReply(null)}
          onSave={(rule) => {
            setSettings((s) => ({
              ...s,
              autoReplyRules: upsert(s.autoReplyRules, rule),
            }));
            setEditingReply(null);
          }}
        />
      )}{" "}
    </PageShell>
  );
}
