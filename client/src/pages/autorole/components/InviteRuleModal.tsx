import { useState, useEffect } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Link2 } from "lucide-react";
import { RolePicker } from "./RolePicker";
import { O, type InviteRule, type Role } from "../constants";

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const { isDark } = useAppTheme();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }} onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl shadow-2xl" style={{ background: isDark ? "#1e1f22" : "#ffffff", border: "1px solid rgba(255,255,255,0.06)" }} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function InviteRuleModal({
  open, onClose, onSave, initial, allRoles,
}: {
  open: boolean; onClose: () => void; onSave: (rule: InviteRule) => void; initial: InviteRule | null; allRoles: Role[];
}) {
  const { isDark, colors } = useAppTheme();
  const isEditing = !!initial;
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [roles, setRoles] = useState<string[]>([]);

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);

  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  useEffect(() => {
    if (open) { setCode(initial?.code || ""); setLabel(initial?.label || ""); setRoles(initial?.roles || []); }
  }, [open, initial]);

  const handleSave = () => { onSave({ id: initial?.id || Date.now().toString(), code, label, roles }); onClose(); };

  const inputStyle = { background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5", border: `1px solid ${colors.border}`, color: colors.text };

  return (
    <Modal open={open} onClose={onClose}>
      <div className={`px-5 pt-5 pb-4 border-b flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse text-right" : "text-left"}`} style={{ borderColor: colors.border }}>
        <div className="p-1.5 rounded-lg shrink-0" style={{ background: `${O}12` }}>
          <Link2 className="w-4 h-4" style={{ color: O }} />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {isEditing ? _("تعديل قاعدة الدعوة", "Edit Invite Rule", "Modifier la règle d'invitation") : _("إضافة قاعدة دعوة جديدة", "Add New Invite Rule", "Ajouter une règle d'invitation")}
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {isEditing ? _("عدّل البيانات ثم احفظ", "Edit the details and save", "Modifiez les détails et enregistrez") : _("حدد كود الدعوة والرتب المرتبطة", "Specify the invite code and associated roles", "Spécifiez le code d'invitation et les rôles associés")}
          </p>
        </div>
      </div>
      <div className={`p-5 space-y-4 ${lang === "ar" ? "text-right" : "text-left"}`} dir={lang === "ar" ? "rtl" : "ltr"}>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium" style={{ color: colors.sub }}>{_("كود الدعوة", "Invite Code", "Code d'invitation")}</Label>
            <Input value={code} onChange={e => setCode(e.target.value)} placeholder="abc123" className="h-10 rounded-xl text-sm" style={inputStyle} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium" style={{ color: colors.sub }}>{_("الوصف (اختياري)", "Description (Optional)", "Description (Optionnel)")}</Label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder={_("مثال: YouTube Member", "e.g. YouTube Member", "Ex: Membre YouTube")} className="h-10 rounded-xl text-sm" style={inputStyle} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium" style={{ color: colors.sub }}>{_("الرتب التي تُعطى", "Roles to Give", "Rôles à attribuer")}</Label>
          <RolePicker allRoles={allRoles} selectedIds={roles} onChange={setRoles} placeholder={_("اختر رتبة أو أكثر...", "Select one or more roles...", "Sélectionnez un ou plusieurs rôles...")} />
        </div>
      </div>
      <div className={`px-5 py-4 border-t flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`} style={{ borderColor: colors.border, background: isDark ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.02)" }}>
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-medium transition-all hover:opacity-70" style={{ color: colors.sub }}>{_("إلغاء", "Cancel", "Annuler")}</button>
        <button type="button" onClick={handleSave} disabled={!code.trim()}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all active:scale-95 flex items-center gap-2">
          <Plus className="w-3.5 h-3.5" /> {_("حفظ", "Save", "Enregistrer")}
        </button>
      </div>
    </Modal>
  );
}
