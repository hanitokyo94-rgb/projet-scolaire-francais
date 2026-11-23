import { useState, useEffect } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import { Link2 } from "@/components/ui/glass-icons";
import { RolePicker } from "./RolePicker";
import { O, type InviteRule, type Role } from "../constants";
function Modal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { isDark } = useAppTheme();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={onClose}
    >
      {" "}
      <div
        className="w-full max-w-md rounded-t-[24px] sm:rounded-2xl shadow-2xl"
        style={{
          background: isDark ? "#1e1f22" : "#ffffff",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {" "}
        {children}{" "}
      </div>{" "}
    </div>
  );
}
export function InviteRuleModal({
  open,
  onClose,
  onSave,
  initial,
  allRoles,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (rule: InviteRule) => void;
  initial: InviteRule | null;
  allRoles: Role[];
}) {
  const { isDark, colors } = useAppTheme();
  const { lang, t } = useTranslation();
  const isEditing = !!initial;
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setCode(initial?.code || "");
      setLabel(initial?.label || "");
      setRoles(initial?.roles || []);
    }
  }, [open, initial]);
  const handleSave = () => {
    onSave({ id: initial?.id || Date.now().toString(), code, label, roles });
    onClose();
  };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  return (
    <Modal open={open} onClose={onClose}>
      {" "}
      <div
        className={`px-5 pt-5 pb-4 border-b flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse text-right" : "text-left"}`}
        style={{ borderColor: colors.border }}
      >
        {" "}
        <div
          className="p-1.5 rounded-lg shrink-0"
          style={{ background: `${O}12` }}
        >
          {" "}
          <Link2 className="w-4 h-4" style={{ color: O }} />{" "}
        </div>{" "}
        <div className="flex-1">
          {" "}
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {" "}
            {isEditing ? t("edit_invite_rule") : t("add_new_invite_rule")}{" "}
          </h3>{" "}
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {" "}
            {isEditing
              ? t("edit_the_details_and")
              : t("specify_the_invite_code")}{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
      <div
        className={`p-5 space-y-4 ${lang === "ar" ? "text-right" : "text-left"}`}
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        {" "}
        <div className="grid grid-cols-2 gap-3">
          {" "}
          <div className="space-y-1.5">
            {" "}
            <Label
              className="text-xs font-medium"
              style={{ color: colors.sub }}
            >
              {t("invite_code")}
            </Label>{" "}
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="abc123"
              className="h-10 rounded-xl text-sm"
              style={inputStyle}
            />{" "}
          </div>{" "}
          <div className="space-y-1.5">
            {" "}
            <Label
              className="text-xs font-medium"
              style={{ color: colors.sub }}
            >
              {t("description_optional")}
            </Label>{" "}
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t("eg_youtube_member")}
              className="h-10 rounded-xl text-sm"
              style={inputStyle}
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="space-y-1.5">
          {" "}
          <Label className="text-xs font-medium" style={{ color: colors.sub }}>
            {t("roles_to_give")}
          </Label>{" "}
          <RolePicker
            allRoles={allRoles}
            selectedIds={roles}
            onChange={setRoles}
            placeholder={t("select_one_or_more")}
          />{" "}
        </div>{" "}
      </div>{" "}
      <div
        className={`px-5 py-4 border-t flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}
        style={{
          borderColor: colors.border,
          background: isDark ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.02)",
        }}
      >
        {" "}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-[10px] text-xs font-medium transition-all hover:opacity-70"
          style={{ color: colors.sub }}
        >
          {t("cancel")}
        </button>{" "}
        <button
          type="button"
          onClick={handleSave}
          disabled={!code.trim()}
          className="bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 disabled:opacity-40 px-5 h-10 rounded-[10px] text-xs font-semibold transition-all active:scale-[0.97] flex items-center gap-2"
        >
          {" "}
          <Plus className="w-3.5 h-3.5" /> {t("save")}{" "}
        </button>{" "}
      </div>{" "}
    </Modal>
  );
}
