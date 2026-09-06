import { useState } from "react";
import { X, Loader2, Shield, Plus, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorCode } from "@/lib/api";
import { ModalShell } from "./ModalShell";
import { Role } from "../types";
import { AppColors } from "@/lib/use-app-theme";
import {
  LEVELS,
  SCOPE_GROUPS,
  SCOPE_LABELS,
  PRESET_ROLE_COLORS,
  getScopeIcon,
} from "../constants";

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
  const [color, setColor] = useState(role?.color || PRESET_ROLE_COLORS[0]);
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
      if (next.has(scope)) {
        next.delete(scope);
      } else {
        next.add(scope);
      }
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
      toast({ title: isAr ? "تم الحفظ بنجاح" : "Saved successfully" });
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
            : code || (isAr ? "فشل حفظ الدور" : "Failed to save role"),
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
    <ModalShell onClose={onClose} colors={colors} size="lg">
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
          <Shield className="w-4 h-4 text-orange-500" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {role
              ? isAr
                ? "تعديل الدور"
                : "Edit Role"
              : isAr
                ? "دور جديد"
                : "New Role"}
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {role
              ? isAr
                ? "تعديل بيانات الدور وصلاحيات الوصول"
                : "Edit role details and section permissions"
              : isAr
                ? "حدّد اسم الدور واللون ومستويات الوصول لأقسام لوحة التحكم"
                : "Specify role name, color, and dashboard section permissions"}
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
        {/* Role Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: colors.sub }}>
            {isAr ? "اسم الدور" : "Role Name"}
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isAr ? "مثال: مشرف المستويات" : "e.g. Level Moderator"}
            className="w-full h-10 px-3 rounded-xl text-sm outline-none transition-all focus:border-orange-500/50"
            style={inputStyle}
          />
        </div>

        {/* Level and Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Level */}
          <div className="space-y-1.5">
            <label
              className="text-xs font-medium"
              style={{ color: colors.sub }}
            >
              {isAr ? "المستوى" : "Level"}
            </label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full h-10 px-3 rounded-xl text-sm outline-none transition-all focus:border-orange-500/50 cursor-pointer"
              style={inputStyle}
            >
              {LEVELS.map((l) => (
                <option
                  key={l.value}
                  value={l.value}
                  className="bg-neutral-900 text-white"
                >
                  {isAr ? l.ar : l.en}
                </option>
              ))}
            </select>
          </div>

          {/* Color picker */}
          <div className="space-y-1.5">
            <label
              className="text-xs font-medium"
              style={{ color: colors.sub }}
            >
              {isAr ? "لون الدور" : "Role Color"}
            </label>
            <div
              className="flex items-center gap-1.5 h-10 px-2 rounded-xl"
              style={inputStyle}
            >
              <div className="flex items-center gap-1.5 flex-1 overflow-x-auto py-1">
                {PRESET_ROLE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="w-6 h-6 rounded-full shrink-0 transition-transform active:scale-95 flex items-center justify-center relative"
                    style={{ background: c }}
                  >
                    {color.toLowerCase() === c.toLowerCase() && (
                      <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                    )}
                  </button>
                ))}
              </div>
              <div className="relative shrink-0 flex items-center">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-6 h-6 rounded-full cursor-pointer opacity-0 absolute inset-0"
                  title={isAr ? "اختر لوناً مخصصاً" : "Pick custom color"}
                />
                <div
                  className="w-6 h-6 rounded-full border border-white/20 shadow-sm flex items-center justify-center cursor-pointer text-[10px] font-bold"
                  style={{ background: color }}
                >
                  +
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Permissions Groups */}
        <div className="space-y-2.5 pt-1">
          <label className="text-xs font-medium" style={{ color: colors.sub }}>
            {isAr ? "صلاحيات الوصول للأقسام" : "Section Access Permissions"}
          </label>

          <div className="space-y-3">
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
                  className="p-3.5 rounded-xl border space-y-2.5"
                  style={{
                    background: "rgba(0,0,0,0.12)",
                    borderColor: colors.border,
                  }}
                >
                  {/* Category Header */}
                  <div
                    className="flex items-center justify-between text-xs font-semibold pb-1 border-b border-dashed"
                    style={{ borderColor: colors.border }}
                  >
                    <span style={{ color: colors.text }}>
                      {isAr ? group.title.ar : group.title.en}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        background:
                          selectedCount > 0
                            ? "rgba(249,115,22,0.12)"
                            : "rgba(255,255,255,0.05)",
                        color: selectedCount > 0 ? "#f97316" : colors.sub,
                      }}
                    >
                      {selectedCount} / {visibleScopes.length}
                    </span>
                  </div>

                  {/* Scopes Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {visibleScopes.map((s) => {
                      const locked = !canToggle(s.id);
                      const checked = selected.has(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggle(s.id)}
                          disabled={locked}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                            isAr ? "text-right" : "text-left"
                          } ${locked ? "opacity-50 cursor-not-allowed" : "cursor-pointer active:scale-[0.99]"}`}
                          style={{
                            background: checked
                              ? "rgba(249,115,22,0.12)"
                              : "rgba(255,255,255,0.02)",
                            border: checked
                              ? "1px solid rgba(249,115,22,0.35)"
                              : `1px solid ${colors.border}`,
                            color: checked ? "#f97316" : colors.text,
                          }}
                        >
                          <div
                            className="shrink-0"
                            style={{
                              color: checked ? "#f97316" : colors.sub,
                            }}
                          >
                            {getScopeIcon(s.icon, "w-4 h-4")}
                          </div>
                          <span className="truncate flex-1">
                            {SCOPE_LABELS[s.id]?.[isAr ? "ar" : "en"] || s.id}
                          </span>
                          <span
                            className="w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              background: checked ? "#f97316" : "transparent",
                              border: checked
                                ? "none"
                                : `1.5px solid ${colors.border}`,
                            }}
                          >
                            {checked && (
                              <Check className="w-3 h-3 text-white stroke-[2.5]" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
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
          disabled={saving || !name.trim()}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all active:scale-95 flex items-center gap-2 shadow-sm"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          {isAr ? "حفظ الدور" : "Save Role"}
        </button>
      </div>
    </ModalShell>
  );
}
