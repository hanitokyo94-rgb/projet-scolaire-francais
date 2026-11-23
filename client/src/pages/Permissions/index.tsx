import { useState, useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { api, getApiErrorCode } from "@/lib/api";
import { AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Crown, Pencil, Shield, Users } from "@/components/ui/glass-icons";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import MaskedAvatars from "@/components/ui/masked-avatars";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader, ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Role, Assignment } from "./types";
import {
  SCOPE_LABELS,
  LEVELS,
  getScopeIcon,
} from "./constants";
import { RoleModal } from "./components/RoleModal";
import { AssignModal } from "./components/AssignModal";
import { AssignmentList } from "./components/AssignmentList";

export default function PermissionsPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { isDark, colors } = useAppTheme();
  const { toast } = useToast();
  const perms = usePermissions(guildId);
  // Owner-only surface (per product spec): the server owner — plus the
  // platform-level global admin — manages dashboard permissions. Everyone
  // else (Discord admins, delegated managers) gets a locked state, and the
  // server enforces the same rule with 403 OWNER_ONLY.
  const ownerAccess = perms.isOwner || perms.isGlobalAdmin;
  const readOnly = !perms.canManage("manage_permissions");
  const { isAr } = useTranslation();
  // Creating custom dashboard roles is admin-gated (dormant in default mode).
  const { locked: rolesLocked } = useGate("permissions", "permissions.roles");

  const [roles, setRoles] = useState<Role[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [grantable, setGrantable] = useState<string[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Discord roles + members
  const [discordRoles, setDiscordRoles] = useState<
    { id: string; name: string }[]
  >([]);
  const [members, setMembers] = useState<
    { id: string; username: string; avatar: string | null }[]
  >([]);

  const [roleModal, setRoleModal] = useState<Role | "new" | null>(null);
  const [assignModal, setAssignModal] = useState(false);
  const [manageRoleAssignments, setManageRoleAssignments] = useState<
    string | null
  >(null);

  // Group assignments by dashboard role
  const groupedAssignments = useMemo(() => {
    const groups: Record<string, Assignment[]> = {};
    assignments.forEach((a) => {
      if (!groups[a.dashboardRoleId]) {
        groups[a.dashboardRoleId] = [];
      }
      groups[a.dashboardRoleId].push(a);
    });
    return groups;
  }, [assignments]);

  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.username || id;
  const discordRoleName = (id: string) =>
    discordRoles.find((r) => r.id === id)?.name || id;

  const getAvatarData = (a: Assignment) => {
    if (a.discordUserId) {
      const m = members.find((x) => x.id === a.discordUserId);
      return {
        avatar:
          m?.avatar ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
            memberName(a.discordUserId),
          )}`,
        name: memberName(a.discordUserId),
      };
    } else {
      const roleNameStr = discordRoleName(a.discordRoleId!);
      return {
        avatar: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(
          roleNameStr,
        )}`,
        name: `@${roleNameStr}`,
      };
    }
  };

  const loadData = async () => {
    if (!guildId) return;
    try {
      const [permsRes, guildRes] = await Promise.all([
        api.get(`/guilds/${guildId}/permissions`),
        api
          .get(`/guilds/${guildId}`)
          .catch(() => ({ data: { roles: [], members: [] } })),
      ]);
      setRoles(permsRes.data.roles || []);
      setAssignments(permsRes.data.assignments || []);
      setGrantable(permsRes.data.grantable ?? null);
      setDiscordRoles(guildRes.data.roles || []);
      setMembers(guildRes.data.members || []);
    } catch (err) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: getApiErrorCode(err) || "Failed to load permissions",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Owner-only page: fetch roles only for owner-level viewers — everyone
    // else never hits the API (the server would 403 OWNER_ONLY anyway).
    if (ownerAccess) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guildId, ownerAccess]);

  const allowedScopes = useMemo(
    () => (grantable === null ? null : new Set(grantable)),
    [grantable],
  );

  const deleteRole = async (id: string) => {
    try {
      await api.delete(`/guilds/${guildId}/permissions/roles/${id}`);
      toast({ title: isAr ? "تم الحذف بنجاح" : "Role deleted" });
      loadData();
    } catch (err) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: getApiErrorCode(err),
      });
    }
  };

  const removeAssignment = async (id: string) => {
    try {
      await api.delete(`/guilds/${guildId}/permissions/assign/${id}`);
      const updated = assignments.filter((x) => x.id !== id);
      setAssignments(updated);
      if (
        manageRoleAssignments &&
        updated.filter((x) => x.dashboardRoleId === manageRoleAssignments)
          .length === 0
      ) {
        setManageRoleAssignments(null);
      }
    } catch (err) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description: getApiErrorCode(err),
      });
    }
  };

  if (perms.isLoading) return <PageShell loading />;

  // Owner-only gate — mirrors the server's 403 OWNER_ONLY on every
  // /permissions management route.
  if (!ownerAccess) {
    return (
      <PageShell>
        <PageHeader
          title={isAr ? "إدارة الصلاحيات" : "Permissions"}
          description={
            isAr
              ? "تحكّم في وصول الأعضاء لأقسام لوحة التحكم عبر أدوار مخصصة."
              : "Control member access to dashboard sections via custom roles."
          }
          icon={<Shield className="w-5 h-5 text-orange-500" />}
        />
        <div
          className="flex flex-col items-center justify-center gap-3 py-16 rounded-2xl text-center"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          dir={isAr ? "rtl" : "ltr"}
        >
          <Crown className="w-10 h-10 opacity-40 text-orange-500" />
          <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
            {isAr ? "هذه الصفحة لصاحب السيرفر فقط" : "Server owner only"}
          </h3>
          <p className="text-xs max-w-xs leading-relaxed" style={{ color: colors.sub }}>
            {isAr
              ? "فقط مالك السيرفر يمكنه إدارة أدوار وصلاحيات لوحة التحكم. إذا كنت تعتقد أن هذا خطأ، تواصل مع مالك السيرفر."
              : "Only the server owner can manage dashboard roles and permissions. If you think this is a mistake, contact the server owner."}
          </p>
        </div>
      </PageShell>
    );
  }

  if (isLoading) return <PageShell loading />;

  return (
    <PageShell>
      <PageHeader
        title={isAr ? "إدارة الصلاحيات" : "Permissions"}
        description={
          isAr
            ? "تحكّم في وصول الأعضاء لأقسام لوحة التحكم عبر أدوار مخصصة."
            : "Control member access to dashboard sections via custom roles."
        }
        icon={<Shield className="w-5 h-5 text-orange-500" />}
      />

      {readOnly && <ReadOnlyBanner />}

      <div className="space-y-6" dir={isAr ? "rtl" : "ltr"}>
        {/* Info card */}
        <div
          className="flex items-start gap-4 p-5 rounded-2xl transition-all"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          <Crown className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
          <div className="space-y-1 text-right">
            <h4 className="font-semibold text-xs" style={{ color: colors.text }}>
              {isAr ? "صلاحيات الوصول التلقائية" : "Default Administrator Access"}
            </h4>
            <p className="text-xs leading-relaxed" style={{ color: colors.sub }}>
              {isAr
                ? "أونر السيرفر ومن لديه صلاحية Administrator في Discord لديهم كل الصلاحيات تلقائياً. الأدوار أدناه تمنح وصولاً إضافياً للأعضاء والرتب المحددة."
                : "The server owner and anyone with Discord Administrator have all permissions automatically. The roles below grant additional access to regular members."}
            </p>
          </div>
        </div>

        {/* Roles Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p
              className="text-[10px] font-bold uppercase tracking-widest text-right"
              style={{ color: colors.sub }}
            >
              <ProLockedTitle
                locked={rolesLocked}
                feature="أدوار لوحة مخصصة"
                title={isAr ? "أدوار لوحة التحكم" : "Dashboard Roles"}
              />
            </p>
            {!readOnly && (
              <ProLockedControl locked={rolesLocked}>
                <button
                  type="button"
                  onClick={() => setRoleModal("new")}
                  className="bg-[hsl(var(--foreground))] hover:opacity-90 active:scale-95 text-[hsl(var(--background))] font-semibold rounded-[10px] text-xs h-8 px-3.5 flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> {isAr ? "دور جديد" : "New Role"}
                </button>
              </ProLockedControl>
            )}
          </div>

          {roles.length === 0 ? (
            <div
              className="text-center py-10 rounded-2xl"
              style={{
                border: `1px dashed ${colors.border}`,
                background: colors.card,
              }}
            >
              <Shield
                className="w-8 h-8 mx-auto mb-2 opacity-30"
                style={{ color: colors.sub }}
              />
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "لا توجد أدوار لوحة تحكم مخصصة بعد."
                  : "No custom dashboard roles yet."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {roles.map((role) => {
                const roleAssignsCount =
                  groupedAssignments[role.id]?.length || 0;
                return (
                  <div
                    key={role.id}
                    className="p-5 rounded-2xl transition-all space-y-4"
                    style={{
                      background: colors.card,
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    {/* Header of card */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                          style={{ background: role.color || "#f97316" }}
                        />
                        <span
                          className="font-semibold text-sm truncate"
                          style={{ color: colors.text }}
                        >
                          {role.name}
                        </span>
                        <span
                          className="text-[11px] px-2.5 py-0.5 rounded-full font-medium shrink-0"
                          style={{
                            background: isDark
                              ? "rgba(255,255,255,0.06)"
                              : "#ebebeb",
                            color: colors.sub,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          {LEVELS.find((l) => l.value === role.level)?.[
                            isAr ? "ar" : "en"
                          ] || role.level}
                        </span>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRoleModal(role)}
                            className="p-1.5 rounded-[10px] opacity-60 hover:opacity-100 transition-all hover:bg-white/10"
                            title={isAr ? "تعديل" : "Edit"}
                          >
                            <Pencil
                              className="w-3.5 h-3.5"
                              style={{ color: colors.text }}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRole(role.id)}
                            className="p-1.5 rounded-[10px] opacity-60 hover:opacity-100 transition-all hover:bg-red-500/10 text-red-400 hover:text-red-500"
                            title={isAr ? "حذف" : "Delete"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Permissions list */}
                    <div className="flex flex-wrap gap-1.5">
                      {role.permissions.length === 0 ? (
                        <span
                          className="text-xs"
                          style={{ color: colors.sub }}
                        >
                          {isAr
                            ? "بدون صلاحيات وصول"
                            : "No access permissions"}
                        </span>
                      ) : (
                        role.permissions.map((p) => (
                          <span
                            key={p}
                            className="text-[11px] px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1.5 transition-all"
                            style={{
                              background: isDark
                                ? "rgba(255,255,255,0.04)"
                                : "rgba(0,0,0,0.03)",
                              border: `1px solid ${colors.border}`,
                              color: colors.text,
                            }}
                          >
                            {getScopeIcon(p, "w-3 h-3 text-orange-500")}
                            <span>
                              {SCOPE_LABELS[p]?.[isAr ? "ar" : "en"] || p}
                            </span>
                          </span>
                        ))
                      )}
                    </div>

                    {/* Card Footer: assignments count */}
                    <div
                      className="flex items-center gap-1.5 pt-3 border-t text-xs font-medium"
                      style={{
                        borderColor: colors.border,
                        color: colors.sub,
                      }}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>
                        {roleAssignsCount}{" "}
                        {isAr ? "تعيين نشط" : "active assignments"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Assignments Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p
              className="text-[10px] font-bold uppercase tracking-widest text-right"
              style={{ color: colors.sub }}
            >
              {isAr ? "التعيينات الحالية" : "Current Assignments"}
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setAssignModal(true)}
                disabled={roles.length === 0}
                className="bg-[hsl(var(--foreground))] hover:opacity-90 active:scale-95 disabled:opacity-40 text-[hsl(var(--background))] font-semibold rounded-[10px] text-xs h-8 px-3.5 flex items-center gap-1.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> {isAr ? "تعيين جديد" : "Assign Role"}
              </button>
            )}
          </div>

          {assignments.length === 0 ? (
            <div
              className="text-center py-10 rounded-2xl"
              style={{
                border: `1px dashed ${colors.border}`,
                background: colors.card,
              }}
            >
              <Users
                className="w-8 h-8 mx-auto mb-2 opacity-30"
                style={{ color: colors.sub }}
              />
              <p className="text-xs" style={{ color: colors.sub }}>
                {isAr
                  ? "لا توجد تعيينات بعد. انقر على \"تعيين جديد\" لربط أعضاء أو رتب بأدوار الداشبورد."
                  : "No assignments yet. Click \"Assign Role\" to connect members or Discord roles."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {roles
                .filter(
                  (role) => (groupedAssignments[role.id] || []).length > 0,
                )
                .map((role) => {
                  const roleAssigns = groupedAssignments[role.id] || [];
                  const avatarsData = roleAssigns.map(getAvatarData);
                  return (
                    <div
                      key={role.id}
                      className="p-4 rounded-2xl transition-all flex items-center justify-between gap-4"
                      style={{
                        background: colors.card,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                          style={{ background: role.color || "#f97316" }}
                        />
                        <div className="min-w-0">
                          <h3
                            className="font-semibold text-sm leading-tight truncate"
                            style={{ color: colors.text }}
                          >
                            {role.name}
                          </h3>
                          <p
                            className="text-xs mt-0.5"
                            style={{ color: colors.sub }}
                          >
                            {roleAssigns.length}{" "}
                            {isAr ? "أعضاء ورتب" : "members & roles"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-5 overflow-visible relative shrink-0">
                        <div className="overflow-visible relative flex items-center min-h-[44px]">
                          <MaskedAvatars
                            avatars={avatarsData}
                            size={32}
                            border={2}
                            column={18}
                            ringed={true}
                            max={5}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setManageRoleAssignments(role.id)}
                          className="text-xs font-semibold px-3.5 py-1.5 rounded-[10px] border transition-all hover:bg-white/5 shrink-0"
                          style={{
                            borderColor: colors.border,
                            color: colors.text,
                          }}
                        >
                          {isAr ? "إدارة" : "Manage"}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {roleModal && (
          <RoleModal
            guildId={guildId!}
            role={roleModal === "new" ? null : roleModal}
            allowedScopes={allowedScopes}
            isAr={isAr}
            colors={colors}
            onClose={() => setRoleModal(null)}
            onSaved={() => {
              setRoleModal(null);
              loadData();
            }}
          />
        )}

        {assignModal && (
          <AssignModal
            guildId={guildId!}
            roles={roles}
            allowedScopes={allowedScopes}
            members={members}
            discordRoles={discordRoles}
            isAr={isAr}
            colors={colors}
            onClose={() => setAssignModal(false)}
            onSaved={() => {
              setAssignModal(false);
              loadData();
            }}
          />
        )}

        {manageRoleAssignments && (() => {
          const role = roles.find((r) => r.id === manageRoleAssignments);
          const roleAssigns = assignments.filter(
            (a) => a.dashboardRoleId === manageRoleAssignments,
          );
          if (!role) return null;
          return (
            <AssignmentList
              role={role}
              roleAssigns={roleAssigns}
              members={members}
              discordRoles={discordRoles}
              isAr={isAr}
              colors={colors}
              onClose={() => setManageRoleAssignments(null)}
              removeAssignment={removeAssignment}
            />
          );
        })()}
      </AnimatePresence>
    </PageShell>
  );
}
