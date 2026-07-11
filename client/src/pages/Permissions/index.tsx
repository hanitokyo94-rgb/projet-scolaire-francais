import { useState, useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Plus, Trash2, Shield, X, Search, Users, Crown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { BRAND_ORANGE } from "@/lib/brand";
import { usePermissions } from "@/hooks/use-permissions";
import MaskedAvatars from "@/components/ui/masked-avatars";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";

const SCOPE_LABELS: Record<string, { ar: string; en: string }> = {
  manage_permissions: { ar: "إدارة الصلاحيات", en: "Manage Permissions" },
  manage_protection: { ar: "الحماية", en: "Protection" },
  manage_welcome: { ar: "الترحيب", en: "Welcome" },
  manage_levels: { ar: "المستويات", en: "Leveling" },
  manage_tickets: { ar: "التذاكر", en: "Tickets" },
  manage_tempvoice: { ar: "الرومات المؤقتة", en: "Temp Voice" },
  manage_scheduler: { ar: "جدولة المهام", en: "Task Scheduler" },
  manage_autorole: { ar: "الرتب التلقائية", en: "Auto Role" },
  manage_botprofile: { ar: "ملف البوت", en: "Bot Profile" },
  manage_character: { ar: "شخصية الذكاء", en: "AI Character" },
  manage_custom_actions: { ar: "الإجراءات المخصصة", en: "Custom Actions" },
  manage_rollback: { ar: "النسخ الاحتياطي", en: "Rollback" },
  manage_notifications: { ar: "الإشعارات", en: "Notifications" },
  manage_server_setup: { ar: "إعداد السيرفر", en: "Server Setup" },
  manage_logs: { ar: "سجلات السيرفر", en: "Server Logs" },
  manage_auto_systems: { ar: "الأنظمة التلقائية", en: "Auto Systems" },
  manage_custom_messages: { ar: "تخصيص الرسائل", en: "Customize Messages" },
  view_logs: { ar: "عرض السجلات", en: "View Logs" },
  view_usage: { ar: "عرض الاستخدام", en: "View Usage" },
  view_overview: { ar: "عرض النظرة العامة", en: "View Overview" },
};

const ALL_SCOPES = Object.keys(SCOPE_LABELS);

const LEVELS = [
  { value: "co-admin", ar: "مساعد أونر", en: "Co-Admin" },
  { value: "moderator", ar: "مشرف", en: "Moderator" },
  { value: "viewer", ar: "مشاهد", en: "Viewer" },
  { value: "custom", ar: "مخصص", en: "Custom" },
];

interface Role {
  id: string;
  name: string;
  level: string;
  permissions: string[];
  color: string | null;
}
interface Assignment {
  id: string;
  discordUserId: string | null;
  discordRoleId: string | null;
  dashboardRoleId: string;
  assignedBy: string;
}

export default function PermissionsPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { toast } = useToast();
  const perms = usePermissions(guildId);
  const readOnly = !perms.canManage("manage_permissions");
  const { isAr } = useTranslation();

  const [roles, setRoles] = useState<Role[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [grantable, setGrantable] = useState<string[] | null>(null); // null = unrestricted
  const [isLoading, setIsLoading] = useState(true);

  // Discord roles + members (for assignment picker)
  const [discordRoles, setDiscordRoles] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<{ id: string; username: string; avatar: string | null }[]>([]);

  const [roleModal, setRoleModal] = useState<Role | "new" | null>(null);
  const [assignModal, setAssignModal] = useState(false);
  const [manageRoleAssignments, setManageRoleAssignments] = useState<string | null>(null);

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

  const getAvatarData = (a: Assignment) => {
    if (a.discordUserId) {
      const m = members.find((x) => x.id === a.discordUserId);
      return {
        avatar: m?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(memberName(a.discordUserId))}`,
        name: memberName(a.discordUserId),
      };
    } else {
      const roleNameStr = discordRoleName(a.discordRoleId!);
      return {
        avatar: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(roleNameStr)}`,
        name: `@${roleNameStr}`,
      };
    }
  };

  const loadData = async () => {
    if (!guildId) return;
    try {
      const [permsRes, guildRes] = await Promise.all([
        api.get(`/guilds/${guildId}/permissions`),
        api.get(`/guilds/${guildId}`).catch(() => ({ data: { roles: [], members: [] } })),
      ]);
      setRoles(permsRes.data.roles || []);
      setAssignments(permsRes.data.assignments || []);
      setGrantable(permsRes.data.grantable ?? null);
      setDiscordRoles(guildRes.data.roles || []);
      setMembers(guildRes.data.members || []);
    } catch (err: any) {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: err?.response?.data?.error || "Failed to load" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guildId]);

  const allowedScopes = useMemo(() => (grantable === null ? null : new Set(grantable)), [grantable]);

  const deleteRole = async (id: string) => {
    try {
      await api.delete(`/guilds/${guildId}/permissions/roles/${id}`);
      toast({ title: isAr ? "تم الحذف" : "Deleted" });
      loadData();
    } catch (err: any) {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: err?.response?.data?.error });
    }
  };

  const removeAssignment = async (id: string) => {
    try {
      await api.delete(`/guilds/${guildId}/permissions/assign/${id}`);
      loadData();
    } catch (err: any) {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: err?.response?.data?.error });
    }
  };

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name || "—";
  const memberName = (id: string) => members.find((m) => m.id === id)?.username || id;
  const discordRoleName = (id: string) => discordRoles.find((r) => r.id === id)?.name || id;

  if (isLoading || perms.isLoading) return <PageShell maxWidth="3xl" loading />;

  return (
    <PageShell maxWidth="3xl">
      <PageHeader
        icon={<Shield className="w-5 h-5" />}
        title={isAr ? "إدارة الصلاحيات" : "Permissions"}
        description={isAr
          ? "تحكّم في وصول الأعضاء لأقسام لوحة التحكم عبر أدوار مخصصة."
          : "Control member access to dashboard sections via custom roles."}
      />

      {readOnly && <ReadOnlyBanner />}

      <div className="space-y-8">
          {/* Info card */}
          <div className="flex items-start gap-3.5 p-5 rounded-2xl transition-all duration-300 hover:shadow-lg" style={{ background: "rgba(232,56,13,0.06)", border: `1px solid rgba(232,56,13,0.18)` }}>
            <Crown className="w-5 h-5 mt-0.5 shrink-0" style={{ color: BRAND_ORANGE }} />
            <p className="text-[13px] leading-relaxed" style={{ color: colors.text }}>
              {isAr
                ? "أونر السيرفر ومن لديه صلاحية Administrator في Discord لديهم كل الصلاحيات تلقائياً. الأدوار أدناه تمنح وصولاً إضافياً للأعضاء العاديين."
                : "The server owner and anyone with Discord Administrator have all permissions automatically. The roles below grant additional access to regular members."}
            </p>
          </div>

          {/* Roles */}
          <section className="space-y-3">
            <div className="flex items-center justify-between" dir={isAr ? "rtl" : "ltr"}>
              <h2 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: colors.sub }}>{isAr ? "الأدوار" : "Roles"}</h2>
              <button
                onClick={() => setRoleModal("new")}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-bold text-white transition-all hover:bg-orange-600 active:scale-95 shadow-md shadow-orange-500/10"
                style={{ background: BRAND_ORANGE }}
              >
                <Plus className="w-3.5 h-3.5" /> {isAr ? "دور جديد" : "New Role"}
              </button>
            </div>

            {roles.length === 0 && (
              <p className="text-[13px] py-6 text-center" style={{ color: colors.sub }}>{isAr ? "لا توجد أدوار بعد." : "No roles yet."}</p>
            )}

            <div className="grid gap-4">
              {roles.map((role) => (
                <div
                  key={role.id}
                  className="p-5 rounded-2xl transition-all duration-300 hover:shadow-xl hover:translate-y-[-1px]"
                  style={{ background: colors.card, border: `1px solid ${colors.border}` }}
                >
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3.5 h-3.5 rounded-full shadow-inner animate-pulse" style={{ background: role.color || BRAND_ORANGE }} />
                      <span className="font-bold text-[15px]">{role.name}</span>
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium" style={{ background: colors.bg, color: colors.sub, border: `1px solid ${colors.border}` }}>
                        {LEVELS.find((l) => l.value === role.level)?.[isAr ? "ar" : "en"] || role.level}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setRoleModal(role)}
                        className="text-[12px] font-semibold px-3 py-1.5 rounded-xl hover:bg-orange-500/10 transition-colors"
                        style={{ color: BRAND_ORANGE }}
                      >
                        {isAr ? "تعديل" : "Edit"}
                      </button>
                      <button
                        onClick={() => deleteRole(role.id)}
                        className="p-2 rounded-xl hover:bg-red-500/10 transition-colors"
                        style={{ color: "#D0524A" }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {role.permissions.length === 0 && (
                      <span className="text-[12px] font-medium" style={{ color: colors.sub }}>
                        {isAr ? "بدون صلاحيات" : "No permissions"}
                      </span>
                    )}
                    {role.permissions.map((p) => (
                      <span
                        key={p}
                        className="text-[11px] px-2.5 py-1 rounded-lg font-medium transition-all"
                        style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        {SCOPE_LABELS[p]?.[isAr ? "ar" : "en"] || p}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] mt-3.5 font-medium" style={{ color: colors.sub }}>
                    {assignments.filter((a) => a.dashboardRoleId === role.id).length} {isAr ? "تعيين" : "assignments"}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Assignments */}
          <section className="space-y-4">
            <div className="flex items-center justify-between" dir={isAr ? "rtl" : "ltr"}>
              <h2 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: colors.sub }}>{isAr ? "التعيينات" : "Assignments"}</h2>
              <button
                onClick={() => setAssignModal(true)}
                disabled={roles.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-bold text-white transition-all hover:bg-orange-600 active:scale-95 disabled:opacity-40 shadow-md shadow-orange-500/10"
                style={{ background: BRAND_ORANGE }}
              >
                <Plus className="w-3.5 h-3.5" /> {isAr ? "تعيين جديد" : "Assign"}
              </button>
            </div>

            {assignments.length === 0 ? (
              <p className="text-[13px] py-6 text-center" style={{ color: colors.sub }}>{isAr ? "لا توجد تعيينات بعد." : "No assignments yet."}</p>
            ) : (
              <div className="space-y-3">
                {roles
                  .filter((role) => (groupedAssignments[role.id] || []).length > 0)
                  .map((role) => {
                    const roleAssigns = groupedAssignments[role.id] || [];
                    const avatarsData = roleAssigns.map(getAvatarData);
                    return (
                      <div
                        key={role.id}
                        className="p-4 rounded-2xl transition-all duration-300 hover:shadow-md flex items-center justify-between gap-4"
                        style={{ background: colors.card, border: `1px solid ${colors.border}` }}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-3.5 h-3.5 rounded-full shadow-inner animate-pulse shrink-0" style={{ background: role.color || BRAND_ORANGE }} />
                          <div className="min-w-0">
                            <h3 className="font-bold text-[14px] leading-tight mb-1" style={{ color: colors.text }}>{role.name}</h3>
                            <p className="text-[11px] font-medium" style={{ color: colors.sub }}>
                              {roleAssigns.length} {isAr ? "تعيينات" : "assignments"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 sm:gap-6 overflow-visible relative shrink-0">
                          <div className="overflow-visible relative flex items-center min-h-[48px] py-1">
                            <MaskedAvatars avatars={avatarsData} size={36} border={3} column={22} ringed={true} max={5} />
                          </div>
                          <button
                            onClick={() => setManageRoleAssignments(role.id)}
                            className="text-[12px] font-semibold px-4 py-2 rounded-xl hover:bg-orange-500/10 transition-colors shrink-0 border"
                            style={{ color: BRAND_ORANGE, borderColor: `rgba(232, 56, 13, 0.15)` }}
                          >
                            {isAr ? "إدارة" : "Manage"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
      </div>

      <AnimatePresence>
        {roleModal && (
          <RoleModal
            guildId={guildId!}
            role={roleModal === "new" ? null : roleModal}
            allowedScopes={allowedScopes}
            isAr={isAr}
            colors={colors}
            onClose={() => setRoleModal(null)}
            onSaved={() => { setRoleModal(null); loadData(); }}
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
            onSaved={() => { setAssignModal(false); loadData(); }}
          />
        )}
        {manageRoleAssignments && (() => {
          const role = roles.find((r) => r.id === manageRoleAssignments);
          const roleAssigns = assignments.filter((a) => a.dashboardRoleId === manageRoleAssignments);
          if (!role) return null;
          return (
            <ModalShell onClose={() => setManageRoleAssignments(null)} colors={colors}>
              <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${colors.border}` }}>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: role.color || BRAND_ORANGE }} />
                  <h3 className="font-semibold">{isAr ? `تعيينات ${role.name}` : `Assignments for ${role.name}`}</h3>
                </div>
                <button onClick={() => setManageRoleAssignments(null)}><X className="w-5 h-5" style={{ color: colors.sub }} /></button>
              </div>
              <div className="px-5 py-4 space-y-3 overflow-y-auto max-h-[50vh]" dir={isAr ? "rtl" : "ltr"}>
                {roleAssigns.length === 0 ? (
                  <p className="text-[13px] py-6 text-center" style={{ color: colors.sub }}>
                    {isAr ? "لا توجد تعيينات لهذا الدور." : "No assignments for this role."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {roleAssigns.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-3 rounded-xl border transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                        style={{ background: colors.bg, borderColor: colors.border }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {a.discordUserId ? (
                            <>
                              {(() => {
                                const m = members.find((x) => x.id === a.discordUserId);
                                return m?.avatar ? (
                                  <img src={m.avatar} className="w-8 h-8 rounded-full border shadow-sm" style={{ borderColor: colors.border }} alt="" />
                                ) : (
                                  <div className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm" style={{ background: "#5865F2" }}>
                                    <Users className="w-4 h-4 text-white" />
                                  </div>
                                );
                              })()}
                              <span className="text-[13px] font-bold truncate" style={{ color: colors.text }}>{memberName(a.discordUserId)}</span>
                            </>
                          ) : (
                            <>
                              <div className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                                <span className="text-[12px] font-bold text-orange-500">@</span>
                              </div>
                              <span className="text-[13px] font-bold truncate" style={{ color: colors.text }}>{discordRoleName(a.discordRoleId!)}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: colors.card, color: colors.sub, border: `1px solid ${colors.border}` }}>{isAr ? "رول" : "Role"}</span>
                            </>
                          )}
                        </div>
                        <button
                          onClick={async () => {
                            await removeAssignment(a.id);
                            const updatedAssigns = assignments.filter((x) => x.dashboardRoleId === manageRoleAssignments && x.id !== a.id);
                            if (updatedAssigns.length === 0) {
                              setManageRoleAssignments(null);
                            }
                          }}
                          className="p-2 rounded-xl hover:bg-red-500/10 transition-colors shrink-0"
                          style={{ color: "#D0524A" }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-5 py-4 flex" style={{ borderTop: `1px solid ${colors.border}` }}>
                <button
                  onClick={() => setManageRoleAssignments(null)}
                  className="flex-1 py-2.5 rounded-xl text-[14px] font-medium"
                  style={{ background: colors.bg, color: colors.text }}
                >
                  {isAr ? "إغلاق" : "Close"}
                </button>
              </div>
            </ModalShell>
          );
        })()}
      </AnimatePresence>
    </PageShell>
  );
}

function ModalShell({ children, onClose, colors }: { children: React.ReactNode; onClose: () => void; colors: any }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
        className="w-full max-w-md rounded-3xl overflow-hidden max-h-[85vh] flex flex-col"
        style={{ background: colors.card, border: `1px solid ${colors.border}` }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function RoleModal({
  guildId, role, allowedScopes, isAr, colors, onClose, onSaved,
}: {
  guildId: string;
  role: Role | null;
  allowedScopes: Set<string> | null;
  isAr: boolean;
  colors: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(role?.name || "");
  const [level, setLevel] = useState(role?.level || "custom");
  const [color, setColor] = useState(role?.color || BRAND_ORANGE);
  const [selected, setSelected] = useState<Set<string>>(new Set(role?.permissions || []));
  const [saving, setSaving] = useState(false);

  // A scope is shown as toggleable if the actor can grant it. Scopes the actor
  // can't grant but the role already has are shown locked (preserved, not editable).
  const canToggle = (scope: string) => allowedScopes === null || allowedScopes.has(scope);

  const toggle = (scope: string) => {
    if (!canToggle(scope)) return;
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(scope) ? next.delete(scope) : next.add(scope);
      return next;
    });
  };

  const save = async () => {
    if (!name.trim()) { toast({ variant: "destructive", title: isAr ? "الاسم مطلوب" : "Name required" }); return; }
    setSaving(true);
    try {
      const body = { name: name.trim(), level, color, permissions: Array.from(selected) };
      if (role) {
        await api.put(`/guilds/${guildId}/permissions/roles/${role.id}`, body);
      } else {
        await api.post(`/guilds/${guildId}/permissions/roles`, body);
      }
      toast({ title: isAr ? "تم الحفظ" : "Saved" });
      onSaved();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: code === "ESCALATION_BLOCKED" ? (isAr ? "لا يمكنك منح صلاحيات أعلى من صلاحياتك" : "You can't grant permissions above your own") : code });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell onClose={onClose} colors={colors}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${colors.border}` }}>
        <h3 className="font-semibold">{role ? (isAr ? "تعديل الدور" : "Edit Role") : (isAr ? "دور جديد" : "New Role")}</h3>
        <button onClick={onClose}><X className="w-5 h-5" style={{ color: colors.sub }} /></button>
      </div>
      <div className="px-5 py-4 space-y-4 overflow-y-auto" dir={isAr ? "rtl" : "ltr"}>
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium" style={{ color: colors.sub }}>{isAr ? "اسم الدور" : "Role Name"}</label>
          <input
            value={name} onChange={(e) => setName(e.target.value)}
            placeholder={isAr ? "مثال: مشرف المستويات" : "e.g. Level Moderator"}
            className="w-full px-3 py-2 rounded-xl text-[14px] outline-none"
            style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
          />
        </div>
        <div className="flex gap-3">
          <div className="flex-1 space-y-1.5">
            <label className="text-[12px] font-medium" style={{ color: colors.sub }}>{isAr ? "النوع" : "Level"}</label>
            <select
              value={level} onChange={(e) => setLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-[14px] outline-none"
              style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
            >
              {LEVELS.map((l) => <option key={l.value} value={l.value}>{isAr ? l.ar : l.en}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium" style={{ color: colors.sub }}>{isAr ? "اللون" : "Color"}</label>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-12 h-[38px] rounded-xl cursor-pointer bg-transparent" />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-[12px] font-medium" style={{ color: colors.sub }}>{isAr ? "الصلاحيات" : "Permissions"}</label>
          <div className="grid grid-cols-1 gap-1.5">
            {ALL_SCOPES.map((scope) => {
              const locked = !canToggle(scope);
              const checked = selected.has(scope);
              if (locked && !checked) return null; // hide ungranted scopes the actor can't grant
              return (
                <button
                  key={scope}
                  onClick={() => toggle(scope)}
                  disabled={locked}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-colors disabled:opacity-60"
                  style={{ background: checked ? "rgba(232,56,13,0.10)" : colors.bg, border: `1px solid ${checked ? BRAND_ORANGE : colors.border}` }}
                >
                  <span style={{ color: colors.text }}>{SCOPE_LABELS[scope]?.[isAr ? "ar" : "en"] || scope}</span>
                  <span className="w-4 h-4 rounded-md flex items-center justify-center" style={{ background: checked ? BRAND_ORANGE : "transparent", border: checked ? "none" : `1.5px solid ${colors.border}` }}>
                    {checked && <span className="text-white text-[10px]">✓</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="px-5 py-4 flex gap-2" style={{ borderTop: `1px solid ${colors.border}` }}>
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-[14px] font-medium" style={{ background: colors.bg, color: colors.text }}>{isAr ? "إلغاء" : "Cancel"}</button>
        <button onClick={save} disabled={saving} className="flex-1 py-2.5 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: BRAND_ORANGE }}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} {isAr ? "حفظ" : "Save"}
        </button>
      </div>
    </ModalShell>
  );
}

function AssignModal({
  guildId, roles, allowedScopes, members, discordRoles, isAr, colors, onClose, onSaved,
}: {
  guildId: string;
  roles: Role[];
  allowedScopes: Set<string> | null;
  members: { id: string; username: string; avatar: string | null }[];
  discordRoles: { id: string; name: string }[];
  isAr: boolean;
  colors: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<"user" | "role">("user");
  const [search, setSearch] = useState("");
  const [targetId, setTargetId] = useState("");
  const [dashboardRoleId, setDashboardRoleId] = useState(roles[0]?.id || "");
  const [saving, setSaving] = useState(false);

  // Hide roles the actor can't fully grant (anti-escalation, mirrors the server).
  const assignableRoles = roles.filter((r) => allowedScopes === null || r.permissions.every((p) => allowedScopes.has(p)));

  const list = tab === "user"
    ? members.filter((m) => m.username.toLowerCase().includes(search.toLowerCase())).slice(0, 50)
    : discordRoles.filter((r) => r.name.toLowerCase().includes(search.toLowerCase())).slice(0, 50);

  const save = async () => {
    if (!targetId || !dashboardRoleId) { toast({ variant: "destructive", title: isAr ? "اختر عضواً ودوراً" : "Pick a target and role" }); return; }
    setSaving(true);
    try {
      await api.post(`/guilds/${guildId}/permissions/assign`, {
        discordUserId: tab === "user" ? targetId : null,
        discordRoleId: tab === "role" ? targetId : null,
        dashboardRoleId,
      });
      toast({ title: isAr ? "تم التعيين" : "Assigned" });
      onSaved();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: code === "ESCALATION_BLOCKED" ? (isAr ? "لا يمكنك تعيين دور بصلاحيات أعلى من صلاحياتك" : "You can't assign a role above your own permissions") : code });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell onClose={onClose} colors={colors}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${colors.border}` }}>
        <h3 className="font-semibold">{isAr ? "تعيين جديد" : "New Assignment"}</h3>
        <button onClick={onClose}><X className="w-5 h-5" style={{ color: colors.sub }} /></button>
      </div>
      <div className="px-5 py-4 space-y-4 overflow-y-auto" dir={isAr ? "rtl" : "ltr"}>
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: colors.bg }}>
          {(["user", "role"] as const).map((tb) => (
            <button
              key={tb}
              onClick={() => { setTab(tb); setTargetId(""); setSearch(""); }}
              className="flex-1 py-2 rounded-lg text-[13px] font-medium transition-colors"
              style={{ background: tab === tb ? colors.card : "transparent", color: tab === tb ? BRAND_ORANGE : colors.sub }}
            >
              {tb === "user" ? (isAr ? "مستخدم" : "User") : (isAr ? "رول Discord" : "Discord Role")}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: colors.sub, [isAr ? "right" : "left"]: 10 }} />
          <input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "بحث..." : "Search..."}
            className="w-full py-2 rounded-xl text-[14px] outline-none"
            style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text, paddingInlineStart: 34, paddingInlineEnd: 12 }}
          />
        </div>

        <div className="max-h-44 overflow-y-auto space-y-1">
          {list.map((item: any) => (
            <button
              key={item.id}
              onClick={() => setTargetId(item.id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors"
              style={{ background: targetId === item.id ? "rgba(232,56,13,0.10)" : "transparent", border: `1px solid ${targetId === item.id ? BRAND_ORANGE : "transparent"}` }}
            >
              {tab === "user" && (
                item.avatar
                  ? <img src={item.avatar} className="w-6 h-6 rounded-full" alt="" />
                  : <div className="w-6 h-6 rounded-full" style={{ background: "#5865F2" }} />
              )}
              <span className="text-[13px] truncate" style={{ color: colors.text }}>{tab === "user" ? item.username : `@${item.name}`}</span>
            </button>
          ))}
          {list.length === 0 && <p className="text-[12px] text-center py-3" style={{ color: colors.sub }}>{isAr ? "لا نتائج" : "No results"}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="text-[12px] font-medium" style={{ color: colors.sub }}>{isAr ? "الدور" : "Dashboard Role"}</label>
          <select
            value={dashboardRoleId} onChange={(e) => setDashboardRoleId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-[14px] outline-none"
            style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
          >
            {assignableRoles.length === 0 && <option value="">{isAr ? "لا أدوار متاحة" : "No assignable roles"}</option>}
            {assignableRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>
      <div className="px-5 py-4 flex gap-2" style={{ borderTop: `1px solid ${colors.border}` }}>
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-[14px] font-medium" style={{ background: colors.bg, color: colors.text }}>{isAr ? "إلغاء" : "Cancel"}</button>
        <button onClick={save} disabled={saving} className="flex-1 py-2.5 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: BRAND_ORANGE }}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} {isAr ? "تعيين" : "Assign"}
        </button>
      </div>
    </ModalShell>
  );
}
