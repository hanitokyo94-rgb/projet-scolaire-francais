import { useState } from "react";
import { X, Loader2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorCode } from "@/lib/api";
import { ModalShell } from "./ModalShell";
import { Role } from "../types";
import { BRAND_ORANGE } from "@/lib/brand";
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
        title: isAr ? "اختر عضواً ودوراً" : "Pick a target and role",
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
      toast({ title: isAr ? "تم التعيين" : "Assigned" });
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
            : code,
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalShell onClose={onClose} colors={colors}>
      {" "}
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: `1px solid ${colors.border}` }}
      >
        {" "}
        <h3 className="font-semibold">
          {isAr ? "تعيين جديد" : "New Assignment"}
        </h3>{" "}
        <button onClick={onClose}>
          <X className="w-5 h-5" style={{ color: colors.sub }} />
        </button>{" "}
      </div>{" "}
      <div
        className="px-5 py-4 space-y-4 overflow-y-auto"
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ background: colors.bg }}
        >
          {" "}
          {(["user", "role"] as const).map((tb) => (
            <button
              key={tb}
              onClick={() => {
                setTab(tb);
                setTargetId("");
                setSearch("");
              }}
              className="flex-1 py-2 rounded-lg text-[13px] font-medium transition-colors"
              style={{
                background: tab === tb ? colors.card : "transparent",
                color: tab === tb ? BRAND_ORANGE : colors.sub,
              }}
            >
              {" "}
              {tb === "user"
                ? isAr
                  ? "مستخدم"
                  : "User"
                : isAr
                  ? "رول Discord"
                  : "Discord Role"}{" "}
            </button>
          ))}{" "}
        </div>{" "}
        <div className="relative">
          {" "}
          <Search
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4"
            style={{ color: colors.sub, [isAr ? "right" : "left"]: 10 }}
          />{" "}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "بحث..." : "Search..."}
            className="w-full py-2 rounded-xl text-[14px] outline-none"
            style={{
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              paddingInlineStart: 34,
              paddingInlineEnd: 12,
            }}
          />{" "}
        </div>{" "}
        <div className="max-h-44 overflow-y-auto space-y-1">
          {" "}
          {list.map((item: any) => (
            <button
              key={item.id}
              onClick={() => setTargetId(item.id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors"
              style={{
                background:
                  targetId === item.id ? "rgba(232,56,13,0.10)" : "transparent",
                border: `1px solid ${targetId === item.id ? BRAND_ORANGE : "transparent"}`,
              }}
            >
              {" "}
              {tab === "user" &&
                (item.avatar ? (
                  <img
                    src={item.avatar}
                    className="w-6 h-6 rounded-full"
                    alt=""
                  />
                ) : (
                  <div
                    className="w-6 h-6 rounded-full"
                    style={{ background: "#5865F2" }}
                  />
                ))}{" "}
              <span
                className="text-[13px] truncate"
                style={{ color: colors.text }}
              >
                {tab === "user" ? item.username : `@${item.name}`}
              </span>{" "}
            </button>
          ))}{" "}
          {list.length === 0 && (
            <p
              className="text-[12px] text-center py-3"
              style={{ color: colors.sub }}
            >
              {isAr ? "لا نتائج" : "No results"}
            </p>
          )}{" "}
        </div>{" "}
        <div className="space-y-1.5">
          {" "}
          <label
            className="text-[12px] font-medium"
            style={{ color: colors.sub }}
          >
            {isAr ? "الدور" : "Dashboard Role"}
          </label>{" "}
          <select
            value={dashboardRoleId}
            onChange={(e) => setDashboardRoleId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-[14px] outline-none"
            style={{
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            {assignableRoles.length === 0 && (
              <option value="">
                {isAr ? "لا أدوار متاحة" : "No assignable roles"}
              </option>
            )}{" "}
            {assignableRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}{" "}
          </select>{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="px-5 py-4 flex gap-2"
        style={{ borderTop: `1px solid ${colors.border}` }}
      >
        {" "}
        <button
          onClick={onClose}
          className="flex-1 py-2.5 rounded-xl text-[14px] font-medium"
          style={{ background: colors.bg, color: colors.text }}
        >
          {isAr ? "إلغاء" : "Cancel"}
        </button>{" "}
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 py-2.5 rounded-xl text-[14px] font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ background: BRAND_ORANGE }}
        >
          {" "}
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}{" "}
          {isAr ? "تعيين" : "Assign"}{" "}
        </button>{" "}
      </div>{" "}
    </ModalShell>
  );
}
