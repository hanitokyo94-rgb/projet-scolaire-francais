import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, Users, Bot, Link2, ChevronDown, Loader2, X, RotateCcw } from "lucide-react";
import axios from "axios";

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
  const { isDark } = useAppTheme();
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

  const addInviteRule = () => {
    setCfg(c => ({
      ...c,
      inviteRoles: [...c.inviteRoles, { id: Date.now().toString(), code: "", label: "", roles: [] }],
    }));
  };

  const removeInviteRule = (id: string) => {
    setCfg(c => ({ ...c, inviteRoles: c.inviteRoles.filter(r => r.id !== id) }));
  };

  const updateInviteRule = (id: string, field: keyof InviteRule, val: any) => {
    setCfg(c => ({
      ...c,
      inviteRoles: c.inviteRoles.map(r => r.id === id ? { ...r, [field]: val } : r),
    }));
  };

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const subColor = { color: colors.sub };
  const inputCls = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-8 pb-32">
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-4">

          {isLoading ? (
            <div className="flex items-center justify-center py-32">
              <Loader2 className="w-7 h-7 animate-spin" style={subColor} />
            </div>
          ) : (
            <>
              {/* ─── Human Roles ─── */}
              <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                <div className={`flex items-start gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                    <Users className="w-5 h-5" style={{ color: "#4ade80" }} />
                  </div>
                  <div className={isAr ? "text-right" : "text-left"}>
                    <h3 className="font-semibold text-sm">{isAr ? "رتب البشر" : "Human Roles"}</h3>
                    <p className="text-xs mt-0.5" style={subColor}>{isAr ? "تُضاف هذه الرتب تلقائياً لكل عضو بشري جديد" : "Added automatically to every new human member"}</p>
                  </div>
                </div>
                <RolePicker
                  allRoles={allRoles}
                  selectedIds={cfg.humanRoles}
                  onChange={ids => setCfg(c => ({ ...c, humanRoles: ids }))}
                  placeholder={isAr ? "اختر رتبة أو أكثر..." : "Select one or more roles..."}
                />
              </div>

              {/* ─── Bot Roles ─── */}
              <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                <div className={`flex items-start gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                    <Bot className="w-5 h-5" style={{ color: "#5865f2" }} />
                  </div>
                  <div className={isAr ? "text-right" : "text-left"}>
                    <h3 className="font-semibold text-sm">{isAr ? "رتب البوتات" : "Bot Roles"}</h3>
                    <p className="text-xs mt-0.5" style={subColor}>{isAr ? "تُضاف هذه الرتب تلقائياً لكل بوت جديد يُضاف للسيرفر" : "Added automatically to every new bot added to the server"}</p>
                  </div>
                </div>
                <RolePicker
                  allRoles={allRoles}
                  selectedIds={cfg.botRoles}
                  onChange={ids => setCfg(c => ({ ...c, botRoles: ids }))}
                  placeholder={isAr ? "اختر رتبة أو أكثر..." : "Select one or more roles..."}
                />
              </div>

              {/* ─── Restore Roles Toggle ─── */}
              <div
                className="p-6 rounded-2xl transition-all"
                style={{
                  ...cardStyle,
                  ...(cfg.restoreRoles ? { borderColor: "#22c55e60", boxShadow: "0 0 0 1px #22c55e30" } : {}),
                }}
              >
                <div className={`flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
                  <div className={`flex items-start gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all"
                      style={{ background: cfg.restoreRoles ? "#22c55e20" : (isDark ? "rgba(255,255,255,0.06)" : "#ebebeb") }}
                    >
                      <RotateCcw className="w-5 h-5 transition-colors" style={{ color: cfg.restoreRoles ? "#22c55e" : colors.sub }} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-semibold text-sm">{isAr ? "استرجاع الرتب" : "Restore Roles"}</h3>
                      <p className="text-xs mt-0.5" style={subColor}>
                        {isAr
                          ? "عند تفعيلها، إذا طلع عضو ورجع يُعاد له كل رتبه تلقائياً"
                          : "When enabled, members who rejoin automatically get their roles back"}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    data-testid="toggle-restore-roles"
                    onClick={() => setCfg(c => ({ ...c, restoreRoles: !c.restoreRoles }))}
                    className="relative shrink-0 w-11 h-6 rounded-full transition-all duration-200 focus:outline-none"
                    style={{ background: cfg.restoreRoles ? "#22c55e" : (isDark ? "rgba(255,255,255,0.15)" : "#d1d5db") }}
                  >
                    <span
                      className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200"
                      style={{ left: cfg.restoreRoles ? "calc(100% - 22px)" : "2px" }}
                    />
                  </button>
                </div>

                {cfg.restoreRoles && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 rounded-xl px-4 py-3 text-xs"
                    style={{ background: "#22c55e12", color: "#22c55e", border: "1px solid #22c55e30" }}
                  >
                    {isAr
                      ? "✅ الميزة مفعّلة — البوت يحفظ رتب كل عضو يطلع ويعيدها له تلقائياً عند رجوعه"
                      : "✅ Active — The bot saves roles when a member leaves and restores them when they rejoin"}
                  </motion.div>
                )}
              </div>

              {/* ─── Invite-Based Roles ─── */}
              <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                <div className={`flex items-center justify-between ${isAr ? "flex-row-reverse" : ""}`}>
                  <div className={`flex items-start gap-4 ${isAr ? "flex-row-reverse" : ""}`}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                      <Link2 className="w-5 h-5" style={{ color: "#f59e0b" }} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-semibold text-sm">{isAr ? "رتبة حسب رابط الدعوة" : "Invite-Based Roles"}</h3>
                      <p className="text-xs mt-0.5" style={subColor}>{isAr ? "عيّن رتباً بناءً على رابط الدعوة المستخدم" : "Assign roles based on the invite link used"}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={addInviteRule}
                    className="gap-1.5 rounded-xl h-8 text-xs shrink-0 flex items-center px-3 transition-all"
                    style={{ background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)", color: colors.text }}
                    data-testid="button-add-invite-rule"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    {isAr ? "إضافة" : "Add"}
                  </button>
                </div>

                {cfg.inviteRoles.length === 0 ? (
                  <div className="text-center py-8 rounded-2xl" style={{ border: `1px dashed ${colors.border}` }}>
                    <Link2 className="w-8 h-8 mx-auto mb-2 opacity-30" style={{ color: colors.sub }} />
                    <p className="text-xs" style={subColor}>{isAr ? "اضغط «إضافة» لإنشاء قاعدة دعوة" : "Click Add to create an invite rule"}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <AnimatePresence>
                      {cfg.inviteRoles.map((rule, idx) => (
                        <motion.div
                          key={rule.id}
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.15 }}
                          className="p-4 rounded-2xl space-y-3"
                          style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-widest" style={subColor}>
                              {isAr ? `قاعدة #${idx + 1}` : `Rule #${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeInviteRule(rule.id)}
                              className="text-red-400/60 hover:text-red-400 transition-colors"
                              data-testid={`button-remove-invite-${rule.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[10px]" style={subColor}>{isAr ? "كود الدعوة" : "Invite Code"}</Label>
                              <Input
                                value={rule.code}
                                onChange={e => updateInviteRule(rule.id, "code", e.target.value)}
                                placeholder="abc123"
                                className={inputCls}
                                data-testid={`input-invite-code-${rule.id}`}
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px]" style={subColor}>{isAr ? "الوصف (اختياري)" : "Label (optional)"}</Label>
                              <Input
                                value={rule.label}
                                onChange={e => updateInviteRule(rule.id, "label", e.target.value)}
                                placeholder={isAr ? "مثال: YouTube Member" : "e.g. YouTube Member"}
                                className={inputCls}
                                data-testid={`input-invite-label-${rule.id}`}
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "الرتب التي تُعطى" : "Roles to assign"}</Label>
                            <RolePicker
                              allRoles={allRoles}
                              selectedIds={rule.roles}
                              onChange={ids => updateInviteRule(rule.id, "roles", ids)}
                              placeholder={isAr ? "اختر رتبة أو أكثر..." : "Select roles..."}
                            />
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </>
          )}
        </motion.div>

        <AnimatePresence>
          {hasChanges && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4"
            >
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
                data-testid="button-save-autorole"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                <span className="text-sm font-semibold text-white">
                  {isSaving ? (isAr ? "جاري الحفظ..." : "Saving...") : (isAr ? "حفظ التغييرات" : "Save Changes")}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
