import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorCode } from "@/lib/api";
import { ModalShell } from "./ModalShell";
import { Role } from "../types";
import { BRAND_ORANGE } from "@/lib/brand";
import { AppColors } from "@/lib/use-app-theme";
import { LEVELS, SCOPE_GROUPS, SCOPE_LABELS, getScopeIcon } from "../constants";
export function RoleModal({
  guildId,
  role,
  allowedScopes,
  isAr,
  colors,
  onClose,
  onSaved,
}: {
  guildId: string;
  role: Role | null;
  allowedScopes: Set<string> | null;
  isAr: boolean;
  colors: AppColors;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(role?.name || "");
  const [level, setLevel] = useState(role?.level || "custom");
  const [color, setColor] = useState(role?.color || BRAND_ORANGE);
  const [selected, setSelected] = useState<Set<string>>(
    new Set(role?.permissions || []),
  );
  const [saving, setSaving] = useState(false);
  const canToggle = (scope: string) =>
    allowedScopes === null || allowedScopes.has(scope);
  const toggle = (scope: string) => {
    if (!canToggle(scope)) return;
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(scope) ? next.delete(scope) : next.add(scope);
      return next;
    });
  };
  const save = async () => {
    if (!name.trim()) {
      toast({
        variant: "destructive",
        title: isAr ? "الاسم مطلوب" : "Name required",
      });
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        level,
        color,
        permissions: Array.from(selected),
      };
      if (role) {
        await api.put(`/guilds/${guildId}/permissions/roles/${role.id}`, body);
      } else {
        await api.post(`/guilds/${guildId}/permissions/roles`, body);
      }
      toast({ title: isAr ? "تم الحفظ" : "Saved" });
      onSaved();
    } catch (err) {
      const code = getApiErrorCode(err);
      toast({
        variant: "destructive",
        title: isAr ? "خطأ" : "Error",
        description:
          code === "ESCALATION_BLOCKED"
            ? isAr
              ? "لا يمكنك منح صلاحيات أعلى من صلاحياتك"
              : "You can't grant permissions above your own"
            : code,
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalShell onClose={onClose} colors={colors} size="lg">
      {" "}
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: `1px solid ${colors.border}` }}
      >
        {" "}
        <h3 className="font-semibold text-sm">
          {role
            ? isAr
              ? "تعديل الدور"
              : "Edit Role"
            : isAr
              ? "دور جديد"
              : "New Role"}
        </h3>{" "}
        <button onClick={onClose}>
          <X className="w-5 h-5" style={{ color: colors.sub }} />
        </button>{" "}
      </div>{" "}
      <div
        className="px-5 py-4 space-y-5 overflow-y-auto max-h-[70vh]"
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <div className="space-y-1.5">
          {" "}
          <label
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: colors.sub }}
          >
            {isAr ? "اسم الدور" : "Role Name"}
          </label>{" "}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isAr ? "مثال: مشرف المستويات" : "e.g. Level Moderator"}
            className="w-full px-3 py-2 rounded-xl text-[13px] outline-none"
            style={{
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          />{" "}
        </div>{" "}
        <div className="flex gap-3">
          {" "}
          <div className="flex-1 space-y-1.5">
            {" "}
            <label
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: colors.sub }}
            >
              {isAr ? "النوع" : "Level"}
            </label>{" "}
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-[13px] outline-none"
              style={{
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            >
              {" "}
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {isAr ? l.ar : l.en}
                </option>
              ))}{" "}
            </select>{" "}
          </div>{" "}
          <div className="space-y-1.5">
            {" "}
            <label
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: colors.sub }}
            >
              {isAr ? "اللون" : "Color"}
            </label>{" "}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-12 h-[38px] rounded-xl cursor-pointer bg-transparent"
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-4">
          {" "}
          <label
            className="text-[11px] font-bold uppercase tracking-wider block"
            style={{ color: colors.sub }}
          >
            {isAr ? "صلاحيات الوصول للأقسام" : "Section Access Permissions"}
          </label>{" "}
          <div className="space-y-4">
            {" "}
            {SCOPE_GROUPS.map((group, groupIdx) => {
              const visibleScopes = group.scopes.filter((s) => {
                const locked = !canToggle(s.id);
                const checked = selected.has(s.id);
                return !(locked && !checked);
              });
              if (visibleScopes.length === 0) return null;
              const selectedCount = visibleScopes.filter((s) =>
                selected.has(s.id),
              ).length;
              return (
                <div
                  key={groupIdx}
                  className="space-y-2 p-4 rounded-2xl border"
                  style={{ background: colors.bg, borderColor: colors.border }}
                >
                  {" "}
                  <div
                    className="flex items-center justify-between text-xs font-bold border-b pb-2 border-dashed"
                    style={{ borderColor: colors.border }}
                  >
                    {" "}
                    <span style={{ color: colors.text }}>
                      {isAr ? group.title.ar : group.title.en}
                    </span>{" "}
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: colors.card, color: colors.sub }}
                    >
                      {" "}
                      {selectedCount} / {visibleScopes.length}{" "}
                    </span>{" "}
                  </div>{" "}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {" "}
                    {visibleScopes.map((s) => {
                      const locked = !canToggle(s.id);
                      const checked = selected.has(s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => toggle(s.id)}
                          disabled={locked}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all ${checked ? "bg-[#ffffff]/10 border border-[#ffffff]/20 text-[#ffffff]" : "border border-transparent hover:bg-muted/50"}`}
                          style={{
                            background: checked ? undefined : colors.card,
                            borderColor: checked ? undefined : colors.border,
                            color: checked ? undefined : colors.text,
                            opacity: locked ? 0.6 : 1,
                          }}
                        >
                          {" "}
                          {getScopeIcon(
                            s.icon,
                            `w-4 h-4 shrink-0 ${checked ? "text-[#ffffff]" : ""}`,
                          )}{" "}
                          <span className="truncate flex-1">
                            {" "}
                            {SCOPE_LABELS[s.id]?.[isAr ? "ar" : "en"] ||
                              s.id}{" "}
                          </span>{" "}
                          <span
                            className="w-4 h-4 rounded-md flex items-center justify-center shrink-0"
                            style={{
                              background: checked ? "#ffffff" : "transparent",
                              border: checked
                                ? "none"
                                : `1.5px solid ${colors.border}`,
                            }}
                          >
                            {" "}
                            {checked && (
                              <span className="text-white text-[9px]">✓</span>
                            )}{" "}
                          </span>{" "}
                        </button>
                      );
                    })}{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="px-5 py-4 flex gap-2"
        style={{ borderTop: `1px solid ${colors.border}` }}
      >
        {" "}
        <button
          onClick={onClose}
          className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold"
          style={{ background: colors.bg, color: colors.text }}
        >
          {isAr ? "إلغاء" : "Cancel"}
        </button>{" "}
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ background: "#ffffff" }}
        >
          {" "}
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}{" "}
          {isAr ? "حفظ" : "Save"}{" "}
        </button>{" "}
      </div>{" "}
    </ModalShell>
  );
}
