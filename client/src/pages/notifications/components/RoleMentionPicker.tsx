import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { Hash } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
interface Role {
  id: string;
  name: string;
  color: number;
}
interface Props {
  guildId: string;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  isDark: boolean;
  lang?: string;
}
export default function RoleMentionPicker({
  guildId,
  selectedIds,
  onChange,
  isDark,
  lang = "en",
}: Props) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!guildId) return;
    const load = async () => {
      try {
        const r = await api.get(`/guilds/${guildId}/roles`);
        setRoles(r.data || []);
      } catch {}
    };
    load();
  }, [guildId]);
  const selectedRoles = roles.filter((r) => selectedIds.includes(r.id));
  const toggle = (roleId: string) => {
    if (selectedIds.includes(roleId)) {
      onChange(selectedIds.filter((id) => id !== roleId));
    } else {
      onChange([...selectedIds, roleId]);
    }
  };
  const textColor = isDark ? "#EBEBF0" : "#3A3A3C";
  const mutedColor = isDark ? "#8E8E93" : "#8E8E93";
  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  return (
    <div className="space-y-2">
      {" "}
      <p className="font-semibold text-sm" style={{ color: textColor }}>
        {" "}
        {lang === "ar" ? "رتب المنشن" : "Mention Roles"}{" "}
      </p>{" "}
      {/* Selected roles */}{" "}
      <div className="flex flex-wrap gap-1.5">
        {" "}
        {selectedRoles.map((role) => (
          <span
            key={role.id}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium"
            style={{
              background: role.color
                ? `${roleColorToHex(role.color)}20`
                : cardBg,
              color: role.color ? roleColorToHex(role.color) : textColor,
            }}
          >
            {" "}
            <Hash className="w-3 h-3" /> {role.name}{" "}
            <button
              onClick={() => toggle(role.id)}
              className="ml-0.5 hover:opacity-60"
            >
              {" "}
              <X className="w-3 h-3" />{" "}
            </button>{" "}
          </span>
        ))}{" "}
        {selectedRoles.length === 0 && (
          <span className="text-xs" style={{ color: mutedColor }}>
            {" "}
            {lang === "ar" ? "لم تختر رتباً" : "No roles selected"}{" "}
          </span>
        )}{" "}
      </div>{" "}
      {/* Dropdown trigger */}{" "}
      <div className="relative">
        {" "}
        <button
          onClick={() => setOpen((o) => !o)}
          className="w-full h-9 rounded-[10px] px-3 text-sm text-left"
          style={{
            background: cardBg,
            border: `1px solid ${borderColor}`,
            color: textColor,
          }}
        >
          {" "}
          {lang === "ar" ? "إضافة رتبة..." : "Add a role..."}{" "}
        </button>{" "}
        {open && (
          <div
            className="absolute left-0 right-0 mt-1 rounded-xl overflow-hidden z-50 shadow-xl max-h-48 overflow-y-auto"
            style={{
              background: isDark ? "#1C1C1C" : "#FFFFFF",
              border: `1px solid ${borderColor}`,
            }}
          >
            {" "}
            {roles.map((role) => {
              const selected = selectedIds.includes(role.id);
              return (
                <button
                  key={role.id}
                  onClick={() => toggle(role.id)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm transition-all"
                  style={{
                    color: textColor,
                    background: selected
                      ? "rgba(232,56,13,0.08)"
                      : "transparent",
                  }}
                  onMouseEnter={(e) =>
                    !selected && (e.currentTarget.style.background = cardBg)
                  }
                  onMouseLeave={(e) =>
                    !selected &&
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  {" "}
                  <Hash
                    className="w-3.5 h-3.5 shrink-0"
                    style={{
                      color: role.color
                        ? roleColorToHex(role.color)
                        : mutedColor,
                    }}
                  />{" "}
                  <span className="truncate flex-1 text-left">{role.name}</span>{" "}
                  {selected && (
                    <span className="text-orange-500 text-xs">
                      {lang === "ar" ? "محدد" : "Selected"}
                    </span>
                  )}{" "}
                </button>
              );
            })}{" "}
            {roles.length === 0 && (
              <p className="px-3 py-2 text-xs" style={{ color: mutedColor }}>
                {" "}
                {lang === "ar" ? "لا توجد رتب" : "No roles"}{" "}
              </p>
            )}{" "}
          </div>
        )}{" "}
      </div>{" "}
      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}{" "}
    </div>
  );
}
function roleColorToHex(color: number): string {
  return "#" + color.toString(16).padStart(6, "0");
}
