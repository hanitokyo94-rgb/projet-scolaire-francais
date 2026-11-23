import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Bot, Link2, Pencil, RotateCcw, Users } from "@/components/ui/glass-icons";
import { Switch } from "@/components/ui/switch";
import { SectionCard } from "@/components/ui/section-card";
import {
  PageShell,
  PageHeader,
  SettingRow,
  SaveBar,
  GoldenDroxBadge,
  ProLockedControl,
  ProLockedTitle,
} from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { api } from "@/lib/api";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { defaultAutoRoleConfig, normalizeAutoRoleConfig } from "@/types/config";
import {
  O,
  roleColor,
  type Role,
  type InviteRule,
  type AutoRoleConfig,
} from "./constants";
import { RolePicker } from "./components/RolePicker";
import { InviteRuleModal } from "./components/InviteRuleModal";
export default function AutoRolePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const { lang, t } = useTranslation();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_autorole");
  const { hasProAccess, loading: planLoading } = useGuildPlan(guildId);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<InviteRule | null>(null);
  const { roles, loading: guildDataLoading } = useGuildData(guildId);
  const {
    data: cfg,
    setData: setCfg,
    initial: initialCfg,
    loading: configLoading,
    commit: commitConfig,
  } = useGuildConfig<AutoRoleConfig>({
    endpoint: guildId ? `/autorole/${guildId}` : "/autorole",
    defaultData: defaultAutoRoleConfig,
    enabled: Boolean(guildId),
    normalize: normalizeAutoRoleConfig,
  });
  const { dirty: hasChanges, commit: commitDirtyState } = useDirtyState(
    cfg,
    initialCfg,
  );
  // Free plan: 1 invite-based role rule; PRO/MAX unlimited.
  const freeInviteRules = useFreeLimit("autorole.inviteRules", 1, "autorole");
  const atInviteLimit = !planLoading && !hasProAccess && cfg.inviteRoles.length >= freeInviteRules;
  // Pro gating: "استعادة الأدوار عند العودة" (restore roles on rejoin) — admin override only.
  const { locked: restoreLocked } = useGate("autorole", "autorole.restore");
  const allRoles = useMemo<Role[]>(
    () => [...roles].sort((a, b) => b.color - a.color),
    [roles],
  );
  const isLoading = configLoading || guildDataLoading;
  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      await api.post(`/autorole/${guildId}`, cfg);
      commitConfig(cfg);
      commitDirtyState(cfg);
      toast({ title: t("saved") });
    } catch {
      toast({ variant: "destructive", title: t("save_error") });
    } finally {
      setIsSaving(false);
    }
  };
  const openAddModal = () => {
    setEditingRule(null);
    setModalOpen(true);
  };
  const openEditModal = (rule: InviteRule) => {
    setEditingRule(rule);
    setModalOpen(true);
  };
  const handleModalSave = (rule: InviteRule) => {
    setCfg((c) => {
      const exists = c.inviteRoles.find((r) => r.id === rule.id);
      return exists
        ? {
            ...c,
            inviteRoles: c.inviteRoles.map((r) =>
              r.id === rule.id ? rule : r,
            ),
          }
        : { ...c, inviteRoles: [...c.inviteRoles, rule] };
    });
  };
  const removeInviteRule = (id: string) =>
    setCfg((c) => ({
      ...c,
      inviteRoles: c.inviteRoles.filter((r) => r.id !== id),
    }));
  if (isLoading) return <PageShell loading />;
  const rtl = lang === "ar";
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={t("auto_role")}
        description={t("roles_granted_automatically_on")}
      />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {" "}
        <SectionCard
          title={t("human_roles")}
          description={t("added_automatically_to_every")}
          accent={cfg.humanRoles.length > 0}
        >
          {" "}
          <RolePicker
            allRoles={allRoles}
            selectedIds={cfg.humanRoles}
            onChange={(ids) => setCfg((c) => ({ ...c, humanRoles: ids }))}
            placeholder={t("select_one_or_more")}
            disabled={readOnly}
          />{" "}
        </SectionCard>{" "}
        <SectionCard
          title={t("bot_roles")}
          description={t("added_automatically_to_every_1")}
        >
          {" "}
          <RolePicker
            allRoles={allRoles}
            selectedIds={cfg.botRoles}
            onChange={(ids) => setCfg((c) => ({ ...c, botRoles: ids }))}
            placeholder={t("select_one_or_more")}
            disabled={readOnly}
          />{" "}
        </SectionCard>{" "}
      </div>{" "}
      <SectionCard accent={cfg.restoreRoles}>
        {" "}
        <SettingRow
          label={
            <ProLockedTitle
              locked={restoreLocked}
              feature="استعادة الأدوار عند العودة"
              title={t("restore_roles")}
            />
          }
          hint={t("members_rejoining_get_their")}
        >
          {" "}
          <ProLockedControl locked={restoreLocked}>
          <Switch
            checked={cfg.restoreRoles}
            onCheckedChange={(v) => setCfg((c) => ({ ...c, restoreRoles: v }))}
            disabled={readOnly}
          />{" "}
          </ProLockedControl>
        </SettingRow>{" "}
      </SectionCard>{" "}
      <SectionCard
        title={t("invitebased_roles")}
        description={t("assign_roles_based_on")}
        accent={cfg.inviteRoles.length > 0}
        actions={
          !readOnly && (
            <div className="flex items-center gap-2">
              {atInviteLimit && (
                <GoldenDroxBadge
                  feature={lang === "ar" ? "قواعد أدوار دعوات أكثر — بريميوم فقط" : "More invite-based role rules — Premium only"}
                />
              )}
              <button
                type="button"
                onClick={openAddModal}
                disabled={atInviteLimit}
                className="flex items-center gap-1.5 h-8 rounded-[10px] px-3 text-xs font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: `${O}12`, color: O }}
              >
                {" "}
                <Plus className="w-3.5 h-3.5" /> {t("add_1")}{" "}
              </button>
            </div>
          )
        }
      >
        {" "}
        {cfg.inviteRoles.length === 0 ? (
          <div
            className="text-center py-8 rounded-2xl"
            style={{ border: `1px dashed ${colors.border}` }}
          >
            {" "}
            <Link2
              className="w-8 h-8 mx-auto mb-2 opacity-30"
              style={{ color: colors.sub }}
            />{" "}
            <p className="text-xs" style={{ color: colors.sub }}>
              {" "}
              {t("click_add_to_create_1")}{" "}
            </p>{" "}
          </div>
        ) : (
          <div className="space-y-2">
            {" "}
            {cfg.inviteRoles.map((rule) => {
              const assignedRoles = allRoles.filter((r) =>
                rule.roles.includes(r.id),
              );
              return (
                <div
                  key={rule.id}
                  className={`p-4 rounded-2xl transition-all ${readOnly ? "" : "cursor-pointer hover:shadow-md active:scale-[0.99]"}`}
                  style={{
                    background: isDark
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(0,0,0,0.03)",
                    border: `1px solid ${colors.border}`,
                  }}
                  onClick={() => !readOnly && openEditModal(rule)}
                >
                  {" "}
                  <div
                    className={`flex items-center justify-between mb-2 ${rtl ? "flex-row-reverse" : ""}`}
                  >
                    {" "}
                    <div className="flex items-center gap-2">
                      {" "}
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: `${O}12`, color: O }}
                      >
                        #{rule.code || "—"}
                      </span>{" "}
                      {rule.label && (
                        <span
                          className="text-xs font-medium"
                          style={{ color: colors.sub }}
                        >
                          {rule.label}
                        </span>
                      )}{" "}
                    </div>{" "}
                    {!readOnly && (
                      <div className="flex items-center gap-1">
                        {" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(rule);
                          }}
                          className="p-1.5 rounded-[10px] opacity-50 hover:opacity-100 transition-all hover:bg-white/10"
                        >
                          {" "}
                          <Pencil
                            className="w-3 h-3"
                            style={{ color: colors.sub }}
                          />{" "}
                        </button>{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeInviteRule(rule.id);
                          }}
                          className="p-1.5 rounded-[10px] opacity-50 hover:opacity-100 transition-all hover:bg-red-500/10"
                        >
                          {" "}
                          <Trash2
                            className="w-3 h-3"
                            style={{ color: "#ef4444" }}
                          />{" "}
                        </button>{" "}
                      </div>
                    )}{" "}
                  </div>{" "}
                  {assignedRoles.length > 0 ? (
                    <div
                      className={`flex flex-wrap gap-1.5 ${rtl ? "justify-start flex-row-reverse" : ""}`}
                    >
                      {" "}
                      {assignedRoles.map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold"
                          style={{
                            background: `${roleColor(r.color)}18`,
                            color: roleColor(r.color),
                            border: `1px solid ${roleColor(r.color)}30`,
                          }}
                        >
                          {" "}
                          {r.name}{" "}
                        </span>
                      ))}{" "}
                    </div>
                  ) : (
                    <p className="text-[10px]" style={{ color: colors.sub }}>
                      {t("no_roles_selected")}
                    </p>
                  )}{" "}
                </div>
              );
            })}{" "}
          </div>
        )}{" "}
      </SectionCard>{" "}
      {!readOnly && (
        <SaveBar dirty={hasChanges} saving={isSaving} onSave={handleSave} />
      )}{" "}
      <InviteRuleModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
        initial={editingRule}
        allRoles={allRoles}
      />{" "}
    </PageShell>
  );
}
