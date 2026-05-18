import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, Users, Bot, Link2, ChevronDown, Loader2, X, RotateCcw, Pencil } from "lucide-react";
import axios from "axios";

const O = "#E8380D";

interface Role {
  id: string;
  name: string;
  color: number;
}

interface InviteRule {
  id: string;
  code: string;
  label: string;
  roles: string[];
}

interface AutoRoleConfig {
  humanRoles: string[];
  botRoles: string[];
  inviteRoles: InviteRule[];
  restoreRoles: boolean;
}

function roleColor(color: number) {
  if (!color) return "#5865f2";
  return `#${color.toString(16).padStart(6, "0")}`;
}

function RoleTag({ role, onRemove }: { role: Role; onRemove: () => void }) {
  const color = roleColor(role.color);
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold"
      style={{ background: `${color}20`, color, border: `1px solid ${color}40` }}
    >
      {role.name}
      <button type="button" onClick={onRemove} className="opacity-60 hover:opacity-100 transition-opacity">
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}

function RolePicker({
  allRoles,
  selectedIds,
  onChange,
  placeholder,
}: {
  allRoles: Role[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
}) {
  const { isDark, colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = allRoles.filter(r =>
    !selectedIds.includes(r.id) &&
    r.name.toLowerCase().includes(search.toLowerCase()) &&
    r.name !== "@everyone"
  );

  const selected = allRoles.filter(r => selectedIds.includes(r.id));

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter(x => x !== id));
    else onChange([...selectedIds, id]);
  };

  return (
    <div ref={ref} className="relative">
      <div
        className="min-h-[42px] rounded-xl px-3 py-2 flex flex-wrap gap-1.5 items-center cursor-pointer transition-all"
        style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5", border: `1px solid ${open ? colors.text + "50" : colors.border}` }}
        onClick={() => setOpen(o => !o)}
      >
        {selected.length === 0 && (
          <span className="text-xs" style={{ color: colors.sub }}>{placeholder || "اختر رتبة..."}</span>
        )}
        {selected.map(role => (
          <RoleTag key={role.id} role={role} onRemove={(e?: any) => { e?.stopPropagation?.(); toggle(role.id); }} />
        ))}
        <ChevronDown className="w-3.5 h-3.5 ml-auto shrink-0 transition-transform" style={{ color: colors.sub, transform: open ? "rotate(180deg)" : "rotate(0deg)" }} />
      </div>

      {open && (
        <div
          className="absolute z-50 mt-1.5 left-0 right-0 rounded-2xl overflow-hidden shadow-2xl"
          style={{ background: colors.card, border: `1px solid ${colors.border}` }}
        >
          <div className="p-2">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث عن رتبة..."
              className="w-full h-8 rounded-lg px-3 text-xs outline-none"
              style={{ background: isDark ? "rgba(0,0,0,0.3)" : "#f0f0f0", color: colors.text }}
            />
          </div>
          <div className="max-h-48 overflow-y-auto pb-2">
            {filtered.length === 0 ? (
              <p className="text-xs text-center py-4" style={{ color: colors.sub }}>لا توجد رتب</p>
            ) : filtered.map(role => (
              <button
                key={role.id}
                type="button"
                onClick={() => { toggle(role.id); setSearch(""); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left transition-all text-xs font-medium"
                style={{ color: colors.text }}
                onMouseEnter={e => (e.currentTarget.style.background = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: roleColor(role.color) }} />
                {role.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const { isDark } = useAppTheme();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl shadow-2xl"
        style={{ background: isDark ? "#1e1f22" : "#ffffff", border: "1px solid rgba(255,255,255,0.06)" }}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function InviteRuleModal({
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
    onSave({
      id: initial?.id || Date.now().toString(),
      code,
      label,
      roles,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="px-5 pt-5 pb-4 border-b flex items-center gap-3" style={{ borderColor: colors.border }}>
        <div className="p-1.5 rounded-lg shrink-0" style={{ background: `${O}12` }}>
          <Link2 className="w-4 h-4" style={{ color: O }} />
        </div>
        <div>
          <h3 className="text-sm font-semibold" style={{ color: colors.text }}>
            {isEditing ? "تعديل قاعدة الدعوة" : "إضافة قاعدة دعوة جديدة"}
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {isEditing ? "عدّل البيانات ثم احفظ" : "حدد كود الدعوة والرتب المرتبطة"}
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium" style={{ color: colors.sub }}>كود الدعوة</Label>
            <Input
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="abc123"
              className="h-10 rounded-xl text-sm"
              style={{
                background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5",
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium" style={{ color: colors.sub }}>الوصف (اختياري)</Label>
            <Input
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="مثال: YouTube Member"
              className="h-10 rounded-xl text-sm"
              style={{
                background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5",
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium" style={{ color: colors.sub }}>الرتب التي تُعطى</Label>
          <RolePicker
            allRoles={allRoles}
            selectedIds={roles}
            onChange={setRoles}
            placeholder="اختر رتبة أو أكثر..."
          />
        </div>
      </div>

      <div className="px-5 py-4 border-t flex items-center justify-between" style={{ borderColor: colors.border, background: isDark ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.02)" }}>
        <button type="button" onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-medium transition-all hover:opacity-70"
          style={{ color: colors.sub }}>
          إلغاء
        </button>
        <button type="button" onClick={handleSave} disabled={!code.trim()}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all active:scale-95 flex items-center gap-2">
          <Plus className="w-3.5 h-3.5" />
          حفظ
        </button>
      </div>
    </Modal>
  );
}

export default function AutoRolePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  const isAr = lang === "ar";

  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialCfg, setInitialCfg] = useState<AutoRoleConfig | null>(null);

  const [cfg, setCfg] = useState<AutoRoleConfig>({
    humanRoles: [],
    botRoles: [],
    inviteRoles: [],
    restoreRoles: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<InviteRule | null>(null);

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  useEffect(() => {
    if (!guildId) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const h = { Authorization: `Bearer ${session.token}` };
        const [rolesRes, cfgRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/roles`, { headers: h }),
          axios.get(`/api/autorole/${guildId}`, { headers: h }),
        ]);
        setAllRoles((rolesRes.data || []).sort((a: Role, b: Role) => b.color - a.color));
        const loaded = cfgRes.data || { humanRoles: [], botRoles: [], inviteRoles: [], restoreRoles: false };
        if (loaded.restoreRoles === undefined) loaded.restoreRoles = false;
        setCfg(loaded);
        setInitialCfg(loaded);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [guildId]);

  useEffect(() => {
    if (initialCfg) {
      setHasChanges(JSON.stringify(cfg) !== JSON.stringify(initialCfg));
    }
  }, [cfg, initialCfg]);

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/autorole/${guildId}`, cfg, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      setInitialCfg({ ...cfg });
      setHasChanges(false);
      toast({ title: isAr ? "تم الحفظ" : "Saved" });
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ في الحفظ" : "Save Error" });
    } finally {
      setIsSaving(false);
    }
  };

  const openAddModal = () => { setEditingRule(null); setModalOpen(true); };
  const openEditModal = (rule: InviteRule) => { setEditingRule(rule); setModalOpen(true); };

  const handleModalSave = (rule: InviteRule) => {
    setCfg(c => {
      const exists = c.inviteRoles.find(r => r.id === rule.id);
      if (exists) return { ...c, inviteRoles: c.inviteRoles.map(r => r.id === rule.id ? rule : r) };
      return { ...c, inviteRoles: [...c.inviteRoles, rule] };
    });
  };

  const removeInviteRule = (id: string) => {
    setCfg(c => ({ ...c, inviteRoles: c.inviteRoles.filter(r => r.id !== id) }));
  };

  const subColor = { color: colors.sub };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-7 h-7 animate-spin" style={{ color: O }} />
          <span className="text-xs font-medium" style={subColor}>{isAr ? "جاري التحميل..." : "Loading..."}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto space-y-4">

          {/* Human Roles */}
          <div className="relative p-5 rounded-2xl"
            style={{
              background: colors.card,
              border: `1px solid ${O}30`,
              boxShadow: `inset 0 2px 0 0 ${O}, 0 1px 3px rgba(0,0,0,0.04)`,
            }}>
            <div className={`flex items-start gap-3 mb-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                <Users className="w-[18px] h-[18px]" style={{ color: "#4ade80" }} />
              </div>
              <div className={isAr ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                <h3 className="font-semibold text-sm">{isAr ? "رتب البشر" : "Human Roles"}</h3>
                <p className="text-[11px] mt-0.5" style={subColor}>{isAr ? "تُضاف تلقائياً لكل عضو بشري جديد" : "Added automatically to every new human member"}</p>
              </div>
            </div>
            <RolePicker
              allRoles={allRoles}
              selectedIds={cfg.humanRoles}
              onChange={ids => setCfg(c => ({ ...c, humanRoles: ids }))}
              placeholder={isAr ? "اختر رتبة أو أكثر..." : "Select one or more roles..."}
            />
          </div>

          {/* Bot Roles */}
          <div className="p-5 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}`, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
            <div className={`flex items-start gap-3 mb-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                <Bot className="w-[18px] h-[18px]" style={{ color: "#5865f2" }} />
              </div>
              <div className={isAr ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                <h3 className="font-semibold text-sm">{isAr ? "رتب البوتات" : "Bot Roles"}</h3>
                <p className="text-[11px] mt-0.5" style={subColor}>{isAr ? "تُضاف تلقائياً لكل بوت جديد" : "Added automatically to every new bot"}</p>
              </div>
            </div>
            <RolePicker
              allRoles={allRoles}
              selectedIds={cfg.botRoles}
              onChange={ids => setCfg(c => ({ ...c, botRoles: ids }))}
              placeholder={isAr ? "اختر رتبة أو أكثر..." : "Select one or more roles..."}
            />
          </div>

          {/* Restore Roles */}
          <div className="p-5 rounded-2xl transition-all"
            style={{
              background: colors.card,
              border: `1px solid ${cfg.restoreRoles ? "#22c55e60" : colors.border}`,
              boxShadow: cfg.restoreRoles ? `inset 0 2px 0 0 #22c55e, 0 1px 3px rgba(0,0,0,0.04)` : "0 1px 3px rgba(0,0,0,0.04)",
            }}>
            <div className={`flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className={`flex items-start gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all"
                  style={{ background: cfg.restoreRoles ? "#22c55e20" : (isDark ? "rgba(255,255,255,0.06)" : "#ebebeb") }}>
                  <RotateCcw className="w-[18px] h-[18px] transition-colors" style={{ color: cfg.restoreRoles ? "#22c55e" : colors.sub }} />
                </div>
                <div className={isAr ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                  <h3 className="font-semibold text-sm">{isAr ? "استرجاع الرتب" : "Restore Roles"}</h3>
                  <p className="text-[11px] mt-0.5" style={subColor}>
                    {isAr ? "إذا رجع عضو يُعاد له رتبه تلقائياً" : "Members rejoining get their roles back"}
                  </p>
                </div>
              </div>
              <button type="button"
                onClick={() => setCfg(c => ({ ...c, restoreRoles: !c.restoreRoles }))}
                className="relative shrink-0 w-11 h-6 rounded-full transition-all duration-200"
                style={{ background: cfg.restoreRoles ? "#22c55e" : (isDark ? "rgba(255,255,255,0.15)" : "#d1d5db") }}>
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200"
                  style={{ left: cfg.restoreRoles ? "calc(100% - 22px)" : "2px" }} />
              </button>
            </div>
            {cfg.restoreRoles && (
              <div className="mt-4 rounded-xl px-4 py-3 text-xs"
                style={{ background: "#22c55e12", color: "#22c55e", border: "1px solid #22c55e30" }}>
                ✅ {isAr ? "مفعّلة — يحفظ الرتب ويعيدها تلقائياً" : "Active — Saves & restores roles automatically"}
              </div>
            )}
          </div>

          {/* Invite-Based Roles */}
          <div className="p-5 rounded-2xl"
            style={{
              background: colors.card,
              border: `1px solid ${cfg.inviteRoles.length > 0 ? O + "30" : colors.border}`,
              boxShadow: cfg.inviteRoles.length > 0 ? `inset 0 2px 0 0 ${O}, 0 1px 3px rgba(0,0,0,0.04)` : "0 1px 3px rgba(0,0,0,0.04)",
            }}>
            <div className={`flex items-center justify-between mb-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className={`flex items-start gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                  <Link2 className="w-[18px] h-[18px]" style={{ color: "#f59e0b" }} />
                </div>
                <div className={isAr ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                  <h3 className="font-semibold text-sm">{isAr ? "رتبة حسب رابط الدعوة" : "Invite-Based Roles"}</h3>
                  <p className="text-[11px] mt-0.5" style={subColor}>{isAr ? "رتب حسب رابط الدعوة المستخدم" : "Assign roles based on invite link"}</p>
                </div>
              </div>
              <button type="button" onClick={openAddModal}
                className="flex items-center gap-1.5 h-8 rounded-xl px-3 text-xs font-semibold transition-all active:scale-95"
                style={{ background: `${O}12`, color: O }}>
                <Plus className="w-3.5 h-3.5" />
                {isAr ? "إضافة" : "Add"}
              </button>
            </div>

            {cfg.inviteRoles.length === 0 ? (
              <div className="text-center py-8 rounded-2xl" style={{ border: `1px dashed ${colors.border}` }}>
                <Link2 className="w-8 h-8 mx-auto mb-2 opacity-30" style={{ color: colors.sub }} />
                <p className="text-xs" style={subColor}>{isAr ? "اضغط إضافة لإنشاء قاعدة" : "Click Add to create a rule"}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {cfg.inviteRoles.map(rule => {
                  const assignedRoles = allRoles.filter(r => rule.roles.includes(r.id));
                  return (
                    <div key={rule.id}
                      className="p-4 rounded-2xl cursor-pointer transition-all hover:shadow-md active:scale-[0.99]"
                      style={{
                        background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                        border: `1px solid ${colors.border}`,
                      }}
                      onClick={() => openEditModal(rule)}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${O}12`, color: O }}>
                            #{rule.code || "—"}
                          </span>
                          {rule.label && <span className="text-xs font-medium" style={subColor}>{rule.label}</span>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button type="button"
                            onClick={e => { e.stopPropagation(); openEditModal(rule); }}
                            className="p-1.5 rounded-lg opacity-50 hover:opacity-100 transition-all hover:bg-white/10">
                            <Pencil className="w-3 h-3" style={{ color: colors.sub }} />
                          </button>
                          <button type="button"
                            onClick={e => { e.stopPropagation(); removeInviteRule(rule.id); }}
                            className="p-1.5 rounded-lg opacity-50 hover:opacity-100 transition-all hover:bg-red-500/10">
                            <Trash2 className="w-3 h-3" style={{ color: "#ef4444" }} />
                          </button>
                        </div>
                      </div>
                      {assignedRoles.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {assignedRoles.map(r => (
                            <span key={r.id}
                              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold"
                              style={{ background: `${roleColor(r.color)}18`, color: roleColor(r.color), border: `1px solid ${roleColor(r.color)}30` }}>
                              {r.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[10px]" style={subColor}>{isAr ? "لم تختر رتباً بعد" : "No roles selected"}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Save bar */}
        <AnimatePresence>
          {hasChanges && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4">
              <div className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
                style={{
                  background: isDark ? "rgba(28,28,32,0.95)" : "rgba(255,255,255,0.95)",
                  backdropFilter: "blur(16px)",
                  border: `1px solid ${O}30`,
                }}>
                <span className="text-xs" style={subColor}>{isAr ? "تغييرات غير محفوظة" : "Unsaved changes"}</span>
                <button onClick={handleSave} disabled={isSaving}
                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition-all active:scale-95">
                  {isSaving ? (
                    <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />{isAr ? "حفظ..." : "Saving..."}</span>
                  ) : (isAr ? "حفظ" : "Save")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <InviteRuleModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
        initial={editingRule}
        allRoles={allRoles}
      />
    </div>
  );
}
