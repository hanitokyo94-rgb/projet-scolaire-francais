import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Bot, Link2, RotateCcw, Loader2, Plus, Trash2, Pencil } from "lucide-react";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import axios from "axios";
import { O, roleColor, type Role, type InviteRule, type AutoRoleConfig } from "./constants";
import { RolePicker } from "./components/RolePicker";
import { InviteRuleModal } from "./components/InviteRuleModal";

export default function AutoRolePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  const isAr = lang === "ar";
  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialCfg, setInitialCfg] = useState<AutoRoleConfig | null>(null);

  const [cfg, setCfg] = useState<AutoRoleConfig>({ humanRoles: [], botRoles: [], inviteRoles: [], restoreRoles: false });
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
      const loadStart = Date.now();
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
      } catch (e) { console.error(e); } finally { doneLoading(setIsLoading, loadStart); }
    };
    load();
  }, [guildId]);

  useEffect(() => {
    if (initialCfg) setHasChanges(JSON.stringify(cfg) !== JSON.stringify(initialCfg));
  }, [cfg, initialCfg]);

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/autorole/${guildId}`, cfg, { headers: { Authorization: `Bearer ${session.token}` } });
      setInitialCfg({ ...cfg });
      setHasChanges(false);
      toast({ title: _("تم الحفظ", "Saved", "Enregistré") });
    } catch { toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save Error", "Erreur d'enregistrement") }); }
    finally { setIsSaving(false); }
  };

  const openAddModal = () => { setEditingRule(null); setModalOpen(true); };
  const openEditModal = (rule: InviteRule) => { setEditingRule(rule); setModalOpen(true); };
  const handleModalSave = (rule: InviteRule) => {
    setCfg(c => { const exists = c.inviteRoles.find(r => r.id === rule.id); return exists ? { ...c, inviteRoles: c.inviteRoles.map(r => r.id === rule.id ? rule : r) } : { ...c, inviteRoles: [...c.inviteRoles, rule] }; });
  };
  const removeInviteRule = (id: string) => setCfg(c => ({ ...c, inviteRoles: c.inviteRoles.filter(r => r.id !== id) }));

  const subColor = { color: colors.sub };

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto" style={{ background: colors.bg }}>
        <SkeletonConfig />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: colors.bg, color: colors.text }} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto space-y-4">

          {/* Human Roles */}
          <div className="relative p-5 rounded-2xl" style={{ background: colors.card, border: `1px solid ${O}30`, boxShadow: `inset 0 2px 0 0 ${O}, 0 1px 3px rgba(0,0,0,0.04)` }}>
            <div className={`flex items-start gap-3 mb-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                <Users className="w-[18px] h-[18px]" style={{ color: "#4ade80" }} />
              </div>
              <div className={lang === "ar" ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                <h3 className="font-semibold text-sm">{_("رتب البشر", "Human Roles", "Rôles des Utilisateurs")}</h3>
                <p className="text-[11px] mt-0.5" style={subColor}>{_("تُضاف تلقائياً لكل عضو بشري جديد", "Added automatically to every new human member", "Ajouté automatiquement à chaque nouvel utilisateur")}</p>
              </div>
            </div>
            <RolePicker allRoles={allRoles} selectedIds={cfg.humanRoles} onChange={ids => setCfg(c => ({ ...c, humanRoles: ids }))} placeholder={_("اختر رتبة أو أكثر...", "Select one or more roles...", "Sélectionnez un ou plusieurs rôles...")} />
          </div>

          {/* Bot Roles */}
          <div className="p-5 rounded-2xl" style={{ background: colors.card, border: `1px solid ${colors.border}`, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
            <div className={`flex items-start gap-3 mb-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                <Bot className="w-[18px] h-[18px]" style={{ color: "#5865f2" }} />
              </div>
              <div className={lang === "ar" ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                <h3 className="font-semibold text-sm">{_("رتب البوتات", "Bot Roles", "Rôles des Bots")}</h3>
                <p className="text-[11px] mt-0.5" style={subColor}>{_("تُضاف تلقائياً لكل بوت جديد", "Added automatically to every new bot", "Ajouté automatiquement à chaque nouveau bot")}</p>
              </div>
            </div>
            <RolePicker allRoles={allRoles} selectedIds={cfg.botRoles} onChange={ids => setCfg(c => ({ ...c, botRoles: ids }))} placeholder={_("اختر رتبة أو أكثر...", "Select one or more roles...", "Sélectionnez un ou plusieurs rôles...")} />
          </div>

          {/* Restore Roles */}
          <div className="p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${cfg.restoreRoles ? "#22c55e60" : colors.border}`, boxShadow: cfg.restoreRoles ? `inset 0 2px 0 0 #22c55e, 0 1px 3px rgba(0,0,0,0.04)` : "0 1px 3px rgba(0,0,0,0.04)" }}>
            <div className={`flex items-center justify-between gap-4 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
              <div className={`flex items-start gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all" style={{ background: cfg.restoreRoles ? "#22c55e20" : (isDark ? "rgba(255,255,255,0.06)" : "#ebebeb") }}>
                  <RotateCcw className="w-[18px] h-[18px] transition-colors" style={{ color: cfg.restoreRoles ? "#22c55e" : colors.sub }} />
                </div>
                <div className={lang === "ar" ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                  <h3 className="font-semibold text-sm">{_("استرجاع الرتب", "Restore Roles", "Restaurer les Rôles")}</h3>
                  <p className="text-[11px] mt-0.5" style={subColor}>{_("إذا رجع عضو يُعاد له رتبه تلقائياً", "Members rejoining get their roles back", "Les membres qui reviennent récupèrent leurs rôles")}</p>
                </div>
              </div>
              <button type="button" onClick={() => setCfg(c => ({ ...c, restoreRoles: !c.restoreRoles }))}
                className="relative shrink-0 w-11 h-6 rounded-full transition-all duration-200"
                style={{ background: cfg.restoreRoles ? "#22c55e" : (isDark ? "rgba(255,255,255,0.15)" : "#d1d5db") }}>
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200" style={{ left: cfg.restoreRoles ? "calc(100% - 22px)" : "2px" }} />
              </button>
            </div>
            {cfg.restoreRoles && (
              <div className="mt-4 rounded-xl px-4 py-3 text-xs" style={{ background: "#22c55e12", color: "#22c55e", border: "1px solid #22c55e30" }}>
                ✅ {_("مفعّلة — يحفظ الرتب ويعيدها تلقائياً", "Active — Saves & restores roles automatically", "Actif — Enregistre et restaure les rôles automatiquement")}
              </div>
            )}
          </div>

          {/* Invite-Based Roles */}
          <div className="p-5 rounded-2xl" style={{ background: colors.card, border: `1px solid ${cfg.inviteRoles.length > 0 ? O + "30" : colors.border}`, boxShadow: cfg.inviteRoles.length > 0 ? `inset 0 2px 0 0 ${O}, 0 1px 3px rgba(0,0,0,0.04)` : "0 1px 3px rgba(0,0,0,0.04)" }}>
            <div className={`flex items-center justify-between mb-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
              <div className={`flex items-start gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#ebebeb" }}>
                  <Link2 className="w-[18px] h-[18px]" style={{ color: "#f59e0b" }} />
                </div>
                <div className={lang === "ar" ? "text-right" : "text-left"} style={{ marginTop: 2 }}>
                  <h3 className="font-semibold text-sm">{_("رتبة حسب رابط الدعوة", "Invite-Based Roles", "Rôles par Invitation")}</h3>
                  <p className="text-[11px] mt-0.5" style={subColor}>{_("رتب حسب رابط الدعوة المستخدم", "Assign roles based on invite link", "Attribuer des rôles en fonction du lien d'invitation")}</p>
                </div>
              </div>
              <button type="button" onClick={openAddModal} className="flex items-center gap-1.5 h-8 rounded-xl px-3 text-xs font-semibold transition-all active:scale-95" style={{ background: `${O}12`, color: O }}>
                <Plus className="w-3.5 h-3.5" />{_("إضافة", "Add", "Ajouter")}
              </button>
            </div>

            {cfg.inviteRoles.length === 0 ? (
              <div className="text-center py-8 rounded-2xl" style={{ border: `1px dashed ${colors.border}` }}>
                <Link2 className="w-8 h-8 mx-auto mb-2 opacity-30" style={{ color: colors.sub }} />
                <p className="text-xs" style={subColor}>{_("اضغط إضافة لإنشاء قاعدة", "Click Add to create a rule", "Cliquez sur Ajouter pour créer une règle")}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {cfg.inviteRoles.map(rule => {
                  const assignedRoles = allRoles.filter(r => rule.roles.includes(r.id));
                  return (
                    <div key={rule.id} className="p-4 rounded-2xl cursor-pointer transition-all hover:shadow-md active:scale-[0.99]"
                      style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
                      onClick={() => openEditModal(rule)}>
                      <div className={`flex items-center justify-between mb-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${O}12`, color: O }}>#{rule.code || "—"}</span>
                          {rule.label && <span className="text-xs font-medium" style={subColor}>{rule.label}</span>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={e => { e.stopPropagation(); openEditModal(rule); }}
                            className="p-1.5 rounded-lg opacity-50 hover:opacity-100 transition-all hover:bg-white/10">
                            <Pencil className="w-3 h-3" style={{ color: colors.sub }} />
                          </button>
                          <button type="button" onClick={e => { e.stopPropagation(); removeInviteRule(rule.id); }}
                            className="p-1.5 rounded-lg opacity-50 hover:opacity-100 transition-all hover:bg-red-500/10">
                            <Trash2 className="w-3 h-3" style={{ color: "#ef4444" }} />
                          </button>
                        </div>
                      </div>
                      {assignedRoles.length > 0 ? (
                        <div className={`flex flex-wrap gap-1.5 ${lang === "ar" ? "justify-start flex-row-reverse" : ""}`}>
                          {assignedRoles.map(r => (
                            <span key={r.id} className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold"
                              style={{ background: `${roleColor(r.color)}18`, color: roleColor(r.color), border: `1px solid ${roleColor(r.color)}30` }}>
                              {r.name}
                            </span>
                          ))}
                        </div>
                      ) : <p className="text-[10px]" style={subColor}>{_("لم تختر رتباً بعد", "No roles selected", "Aucun rôle sélectionné")}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <AnimatePresence>
          {hasChanges && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4">
              <div className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
                style={{ background: isDark ? "rgba(28,28,32,0.95)" : "rgba(255,255,255,0.95)", backdropFilter: "blur(16px)", border: `1px solid ${O}30` }}>
                <span className="text-xs" style={subColor}>{_("تغييرات غير محفوظة", "Unsaved changes", "Modifications non enregistrées")}</span>
                <button onClick={handleSave} disabled={isSaving}
                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition-all active:scale-95">
                  {isSaving ? <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />{_("حفظ...", "Saving...", "Enregistrement...")}</span> : _("حفظ", "Save", "Enregistrer")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <InviteRuleModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleModalSave} initial={editingRule} allRoles={allRoles} />
    </div>
  );
}


