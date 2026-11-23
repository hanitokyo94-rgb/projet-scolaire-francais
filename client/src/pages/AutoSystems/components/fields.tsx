import { useState } from "react";
import { X } from "lucide-react";
import { Hash, Users } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { CustomSelect } from "@/components/ui/custom-select";
interface Entity {
  id: string;
  name: string;
}
function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-foreground">
      {" "}
      {label}{" "}
      <button
        type="button"
        onClick={onRemove}
        className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
      >
        {" "}
        <X className="w-3 h-3" />{" "}
      </button>{" "}
    </span>
  );
}
// Channel multi-select: chips of selected channels + an add dropdown.
export function ChannelMultiSelect({ channels, value, onChange, allChannelsHint }: { channels: Entity[]; value: string[]; onChange: (ids: string[]) => void; allChannelsHint?: boolean }) { const { t } = useTranslation(); return ( <div className="space-y-2"> <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-black/25 border border-white/5"> {value.length === 0 ? ( <span className="text-[11px] text-muted-foreground">{allChannelsHint ? t("all_channels_no_filter") : t("select_channels_from_list")}</span> ) : ( value.map((cId) => { const ch = channels.find((c) => c.id === cId); return <Chip key={cId} label={`#${ch ? ch.name : cId}`} onRemove={() => onChange(value.filter((c) => c !== cId))} />; }) )} </div> <CustomSelect value="" placeholder={t("add_channel")} onChange={(v) => { if (v && !value.includes(v)) onChange([...value, v]); }} options={channels.filter((c) => !value.includes(c.id)).map((c) => ({ value: c.id, label: `# ${c.name}`, icon: <Hash className="w-4 h-4 text-muted-foreground" /> }))} emptyLabel={t("all_channels_added")} /> </div> ); }

// A chip list fed by free-text input (keywords, member IDs).
export function ChipInput({ value, onChange, placeholder, addLabel, mono }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; addLabel: string; mono?: boolean }) { const [draft, setDraft] = useState(""); const add = () => { const t = draft.trim(); if (t && !value.includes(t)) onChange([...value, t]); setDraft(""); }; return ( <div className="space-y-2"> {value.length > 0 && ( <div className="flex flex-wrap gap-1.5"> {value.map((v) => ( <span key={v} className={`flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400 ${mono ? "font-mono" : ""}`}> {v} <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} className="font-bold cursor-pointer text-orange-500"> <X className="w-3 h-3" /> </button> </span> ))} </div> )} <div className="flex gap-2"> <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} className="h-9 text-xs" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /> <Button onClick={add} className="h-9 px-3 rounded-[10px] bg-[hsl(var(--foreground))] text-[hsl(var(--background))] font-semibold cursor-pointer hover:opacity-90">{addLabel}</Button> </div> </div> ); }

// The "Exceptions" block shared by all three rule modals.
export function ExceptionsBlock({ roles, ignoredRoles, ignoredMembers, onRolesChange, onMembersChange }: { roles: Entity[]; ignoredRoles: string[]; ignoredMembers: string[]; onRolesChange: (ids: string[]) => void; onMembersChange: (ids: string[]) => void; }) { const { t } = useTranslation(); return ( <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5"> <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5"> <Users className="w-4 h-4 text-orange-500" /> {t("exceptions_ignored_roles_members")} </h4> <div className="space-y-1.5"> <label className="text-[11px] text-muted-foreground">{t("ignored_roles")}</label> <div className="flex flex-wrap gap-1.5"> {ignoredRoles.map((rId) => { const role = roles.find((r) => r.id === rId); return <Chip key={rId} label={`@${role ? role.name : rId}`} onRemove={() => onRolesChange(ignoredRoles.filter((r) => r !== rId))} />; })} </div> <CustomSelect value="" placeholder={t("ignore_role")} onChange={(v) => { if (v && !ignoredRoles.includes(v)) onRolesChange([...ignoredRoles, v]); }} options={roles.filter((r) => !ignoredRoles.includes(r.id)).map((r) => ({ value: r.id, label: `@ ${r.name}` }))} emptyLabel={t("all_roles_added")} /> </div> <div className="space-y-1.5"> <label className="text-[11px] text-muted-foreground">{t("ignored_members_by_id")}</label> <ChipInput value={ignoredMembers} onChange={onMembersChange} placeholder="123456789012345678" addLabel={t("ignore")} mono /> </div> </div> ); }

// The "Target roles" block — who the rule RESPONDS to (Auto Line + Auto
// Reply). Empty list = responds to everyone; picking roles narrows the rule
// to members holding at least one of them.
export function TargetRolesBlock({ roles, targetRoles, onChange }: { roles: Entity[]; targetRoles: string[]; onChange: (ids: string[]) => void; }) { const { isAr, _ } = useTranslation(); return ( <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5"> <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5"> <Users className="w-4 h-4 text-emerald-500" /> {_("الرتب المستجاب لها", "Responds to roles")} </h4> <p className="text-[10px] text-muted-foreground">{_("حدّد مين يستجيب له النظام — اتركها فارغة ليستجيب للجميع.", "Pick who the rule responds to — leave empty to respond to everyone.")}</p> <div className="space-y-1.5"> <div className="flex flex-wrap gap-1.5 min-h-[24px]"> {targetRoles.map((rId) => { const role = roles.find((r) => r.id === rId); return <Chip key={rId} label={`@${role ? role.name : rId}`} onRemove={() => onChange(targetRoles.filter((r) => r !== rId))} />; })} {targetRoles.length === 0 && <span className="text-[11px] text-muted-foreground">{_("الجميع", "Everyone")}</span>} </div> <CustomSelect value="" placeholder={_("أضف رتبة يستجيب لها", "Add a target role")} onChange={(v) => { if (v && !targetRoles.includes(v)) onChange([...targetRoles, v]); }} options={roles.filter((r) => !targetRoles.includes(r.id)).map((r) => ({ value: r.id, label: `@ ${r.name}` }))} emptyLabel={_("كل الرتب مضافة", "All roles added")} /> </div> </div> ); }

