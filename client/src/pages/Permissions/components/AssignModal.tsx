import { useState } from "react";
import { X, Loader2, Search, Users, Plus, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorCode } from "@/lib/api";
import { ModalShell } from "./ModalShell";
import { Role } from "../types";
import { AppColors } from "@/lib/use-app-theme";

export function AssignModal({
  guildId,
  roles,
  allowedScopes,
  members,
  discordRoles,
  isAr,
  colors,
  onClose,
  onSaved,
}: {
  guildId: string;
  roles: Role[];
  allowedScopes: Set<string> | null;
  members: { id: string; username: string; avatar: string | null }[];
  discordRoles: { id: string; name: string }[];
  isAr: boolean;
  colors: AppColors;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<"user" | "role">("user");
  const [search, setSearch] = useState("");
  const [targetId, setTargetId] = useState("");
  const [dashboardRoleId, setDashboardRoleId] = useState(roles[0]?.id || "");
  const [saving, setSaving] = useState(false);

  // Hide roles the actor cannot grant (anti-escalation)
  const assignableRoles = roles.filter(
    (r) =>
      allowedScopes === null ||
      r.permissions.every((p) => allowedScopes.has(p)),
  );

  const list =
    tab === "user"
      ? members
          .filter((m) =>
            m.username.toLowerCase().includes(search.toLowerCase()),
          )
          .slice(0, 50)
      : discordRoles
          .filter((r) => r.name.toLowerCase().includes(search.toLowerCase()))
          .slice(0, 50);

  const save = async () => {
    if (!targetId || !dashboardRoleId) {
      toast({
        variant: "destructive",
        title: isAr ? "تنبيه" : "Notice",
        description: isAr
          ? "يرجى اختيار عضو أو رول وتحديد الدور المطلوب"
          : "Please select a target and a dashboard role",
      });
      return;
    }
    setSaving(true);
    try {
      await api.post(`/guilds/${guildId}/permissions/assign`, {
        discordUserId: tab === "user" ? targetId : null,
        discordRoleId: tab === "role" ? targetId : null,
        dashboardRoleId,
      });
      toast({ title: isAr ? "تم التعيين بنجاح" : "Assigned successfully" });
      onSaved();
    } catch (err) {
      const code = getApiErrorCode(err);
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description:
          code === "ESCALATION_BLOCKED"
            ? isAr
              ? "لا يمكنك تعيين دور بصلاحيات أعلى من صلاحياتك"
              : "You can't assign a role above your own permissions"
            : code || (isAr ? "فشل التعيين" : "Failed to assign"),
      });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    background: "rgba(0,0,0,0.2)",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };

  return (
    <ModalShell onClose={onClose} colors={colors} size="md">
      {/* Header */}
      <div
        className={`px-5 pt-5 pb-4 border-b flex items-center gap-3 ${
          isAr ? "flex-row-reverse text-right" : "text-left"
        }`}
        style={{ borderColor: colors.border }}
      >
        <div
          className="p-2 rounded-xl shrink-0"
          style={{ background: "rgba(249,115,22,0.12)" }}
        >
          <Users className="w-4 h-4 text-orange-500" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {isAr ? "تعيين جديد" : "New Assignment"}
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {isAr
              ? "عيّن مستخدماً أو رتبة ديسكورد لدور محدد في لوحة التحكم"
              : "Assign a member or Discord role to a dashboard role"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-all hover:bg-white/10"
          style={{ color: colors.sub }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div
        className={`p-5 space-y-4 overflow-y-auto max-h-[68vh] ${
          isAr ? "text-right" : "text-left"
        }`}
        dir={isAr ? "rtl" : "ltr"}
      >
        {/* Segmented Tab */}
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ background: "rgba(0,0,0,0.25)" }}
        >
          {(["user", "role"] as const).map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => {
                setTab(tb);
                setTargetId("");
                setSearch("");
              }}
              className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{
                background:
                  tab === tb ? "rgba(255,255,255,0.08)" : "transparent",
                color: tab === tb ? "#f97316" : colors.sub,
              }}
            >
              {tb === "user"
                ? isAr
                  ? "مستخدم"
                  : "User"
                : isAr
                  ? "رول Discord"
                  : "Discord Role"}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4"
            style={{
              color: colors.sub,
              [isAr ? "right" : "left"]: 12,
            }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "user"
                ? isAr
                  ? "بحث عن مستخدم..."
                  : "Search for a user..."
                : isAr
                  ? "بحث عن رول ديسكورد..."
                  : "Search for a Discord role..."
            }
            className="w-full h-10 rounded-xl text-sm outline-none transition-all focus:border-orange-500/50"
            style={{
              ...inputStyle,
              paddingInlineStart: 36,
              paddingInlineEnd: 12,
            }}
          />
        </div>

        {/* List */}
        <div
          className="max-h-48 overflow-y-auto space-y-1 p-1 rounded-xl border"
          style={{
            background: "rgba(0,0,0,0.12)",
            borderColor: colors.border,
          }}
        >
          {list.map((item: any) => {
            const isSelected = targetId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTargetId(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isAr ? "text-right" : "text-left"
                }`}
                style={{
                  background: isSelected
                    ? "rgba(249,115,22,0.12)"
                    : "transparent",
                  border: isSelected
                    ? "1px solid rgba(249,115,22,0.35)"
                    : "1px solid transparent",
                  color: isSelected ? "#f97316" : colors.text,
                }}
              >
                {tab === "user" ? (
                  item.avatar ? (
                    <img
                      src={item.avatar}
                      className="w-6 h-6 rounded-full shrink-0 border border-white/10"
                      alt=""
                    />
                  ) : (
                    <div
                      className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[10px] text-white"
                      style={{ background: "#5865F2" }}
                    >
                      {item.username.slice(0, 1).toUpperCase()}
                    </div>
                  )
                ) : (
                  <div
                    className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      color: "#f97316",
                    }}
                  >
                    @
                  </div>
                )}
                <span className="truncate flex-1">
                  {tab === "user" ? item.username : item.name}
                </span>
                {isSelected && (
                  <span className="text-[10px] font-bold text-orange-500">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
          {list.length === 0 && (
            <p
              className="text-xs text-center py-5"
              style={{ color: colors.sub }}
            >
              {isAr ? "لا توجد نتائج مطابقة" : "No matching results"}
            </p>
          )}
        </div>

        {/* Target Dashboard Role */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: colors.sub }}>
            {isAr ? "الدور المطلوب منحه" : "Target Dashboard Role"}
          </label>
          <select
            value={dashboardRoleId}
            onChange={(e) => setDashboardRoleId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl text-sm outline-none transition-all focus:border-orange-500/50 cursor-pointer"
            style={inputStyle}
          >
            {assignableRoles.length === 0 && (
              <option value="" className="bg-neutral-900 text-white">
                {isAr ? "لا توجد أدوار متاحة" : "No assignable roles"}
              </option>
            )}
            {assignableRoles.map((r) => (
              <option
                key={r.id}
                value={r.id}
                className="bg-neutral-900 text-white"
              >
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Footer */}
      <div
        className={`px-5 py-4 border-t flex items-center justify-between ${
          isAr ? "flex-row-reverse" : ""
        }`}
        style={{
          borderColor: colors.border,
          background: "rgba(0,0,0,0.14)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-medium transition-all hover:opacity-70"
          style={{ color: colors.sub }}
        >
          {isAr ? "إلغاء" : "Cancel"}
        </button>

        <button
          type="button"
          onClick={save}
          disabled={saving || !targetId || !dashboardRoleId}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all active:scale-95 flex items-center gap-2 shadow-sm"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          {isAr ? "تأكيد التعيين" : "Assign Role"}
        </button>
      </div>
    </ModalShell>
  );
}
