import { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Trash2, Hash, Sparkles, Loader2, Zap,
  ToggleLeft, Layout, Check, Settings, ShieldAlert,
  Smile, AlignLeft, AlertCircle, PlayCircle, Users
} from "lucide-react";
import axios from "axios";
import { Switch } from "@/components/ui/switch";
import { SkeletonSettings, doneLoading } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { ImageUploader } from "@/components/ui/image-uploader";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { SmartTextarea } from "@/components/ui/smart-textarea";

const ORANGE = "#E8380D";

interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  isDanger?: boolean;
}

function CustomSelect({
  value,
  onChange,
  options,
  disabled,
  placeholder,
  searchable = true,
  searchPlaceholder,
  emptyLabel,
  isAr,
}: {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const panelHeight = 240;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < panelHeight && rect.top > panelHeight;
    setCoords({
      top: openUpward ? rect.top - panelHeight - 8 + window.scrollY : rect.bottom + 8 + window.scrollY,
      left: rect.left + window.scrollX,
      width: rect.width,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handle = () => updatePosition();
    window.addEventListener("scroll", handle, true);
    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("scroll", handle, true);
      window.removeEventListener("resize", handle);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, searchable]);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold select-none transition-all duration-200 cursor-pointer ${
          disabled
            ? "opacity-50 cursor-not-allowed bg-black/5 border-white/5"
            : "bg-black/10 hover:bg-black/20 border-white/10 hover:border-white/20 active:scale-[0.99]"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {selected?.icon}
          <span className={`truncate ${selected?.isDanger ? "text-red-400" : ""}`}>
            {selected ? selected.label : (placeholder ?? "")}
          </span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" className={`w-4 h-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} stroke="currentColor" strokeWidth={2}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {open && (
        <div
          ref={panelRef}
          className="fixed z-[999] rounded-2xl border border-white/10 shadow-2xl overflow-hidden flex flex-col scale-in"
          style={{
            top: coords.top,
            left: coords.left,
            width: coords.width,
            height: 240,
            background: "var(--app-surface)",
          }}
        >
          {searchable && (
            <div className="p-2 border-b border-white/5 flex-shrink-0">
              <input
                ref={searchRef}
                type="text"
                placeholder={searchPlaceholder ?? "Search..."}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg text-xs outline-none bg-white/5 border border-white/5 focus:border-orange-500/50 text-[var(--app-text)]"
              />
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--app-muted)]">
                {emptyLabel ?? "No options found"}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? "bg-orange-500 text-white"
                        : opt.disabled
                        ? "opacity-40 cursor-not-allowed"
                        : "hover:bg-white/5 text-[var(--app-text)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {opt.icon}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && <Check className="w-4 h-4 flex-shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AutoSystems() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_auto_systems");
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"autoLine" | "autoReaction" | "autoReply">("autoLine");
  const [isSaving, setIsSaving] = useState(false);

  // Guild info & rules
  const [channels, setChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({
    autoLineEnabled: false,
    autoLineRules: [],
    autoReactionEnabled: false,
    autoReactionRules: [],
    autoReplyEnabled: false,
    autoReplyRules: []
  });

  // Adding/Editing Rule state (modals)
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [editingReactionRule, setEditingReactionRule] = useState<any | null>(null);
  const [editingReplyRule, setEditingReplyRule] = useState<any | null>(null);

  // New tag/keyword state
  const [newKeyword, setNewKeyword] = useState("");
  const [newEmoji, setNewEmoji] = useState("");
  const [newMemberId, setNewMemberId] = useState("");
  const [newMemberIdReaction, setNewMemberIdReaction] = useState("");
  const [newReplyKeyword, setNewReplyKeyword] = useState("");
  const [newReplyMemberId, setNewReplyMemberId] = useState("");

  const isAr = lang === "ar";
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  useEffect(() => {
    if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
    const loadStart = Date.now();
    const fetchConfig = async () => {
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const headers = { Authorization: `Bearer ${session.token}` };
        const [channelsRes, rolesRes, configRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/channels`, { headers }),
          axios.get(`/api/guilds/${guildId}/roles`, { headers }).catch(() => ({ data: [] })),
          axios.get(`/api/auto-systems/${guildId}`, { headers }),
        ]);

        const allCh = channelsRes.data || [];
        // Text channels, news channels, threads
        setChannels(allCh.filter((c: any) => c.type === 0 || c.type === 5 || c.type === 10 || c.type === 11 || c.type === 12 || c.type === 15));
        setRoles(rolesRes.data || []);
        setSettings(configRes.data);
      } catch (err: any) {
        toast({
          variant: "destructive",
          title: isAr ? "خطأ في التحميل" : "Load Error",
          description: err.message,
        });
      } finally {
        doneLoading(setIsLoading, loadStart);
      }
    };
    fetchConfig();
  }, [guildId]);

  const handleSave = async (updatedSettings = settings) => {
    if (readOnly) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const headers = { Authorization: `Bearer ${session.token}` };
      const res = await axios.post("/api/auto-systems/update", {
        guildId,
        settings: updatedSettings
      }, { headers });

      setSettings(res.data.config);
      toast({
        title: isAr ? "تم الحفظ بنجاح" : "Saved successfully",
        description: isAr ? "تم تحديث إعدادات الأنظمة التلقائية وبدء تطبيقها." : "Auto systems config has been updated and applied.",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "فشل الحفظ" : "Save Failed",
        description: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleSystem = (key: "autoLineEnabled" | "autoReactionEnabled" | "autoReplyEnabled", val: boolean) => {
    const updated = { ...settings, [key]: val };
    setSettings(updated);
    handleSave(updated);
  };

  // Rule management - Auto Line
  const saveAutoLineRule = () => {
    if (!editingRule) return;
    const rules = [...settings.autoLineRules];
    const idx = rules.findIndex(r => r.id === editingRule.id);
    if (idx > -1) {
      rules[idx] = editingRule;
    } else {
      rules.push(editingRule);
    }
    const updated = { ...settings, autoLineRules: rules };
    setSettings(updated);
    setEditingRule(null);
    handleSave(updated);
  };

  const deleteAutoLineRule = (id: string) => {
    const filtered = settings.autoLineRules.filter((r: any) => r.id !== id);
    const updated = { ...settings, autoLineRules: filtered };
    setSettings(updated);
    handleSave(updated);
  };

  // Rule management - Auto Reaction
  const saveAutoReactionRule = () => {
    if (!editingReactionRule) return;
    const rules = [...settings.autoReactionRules];
    const idx = rules.findIndex(r => r.id === editingReactionRule.id);
    if (idx > -1) {
      rules[idx] = editingReactionRule;
    } else {
      rules.push(editingReactionRule);
    }
    const updated = { ...settings, autoReactionRules: rules };
    setSettings(updated);
    setEditingReactionRule(null);
    handleSave(updated);
  };

  const deleteAutoReactionRule = (id: string) => {
    const filtered = settings.autoReactionRules.filter((r: any) => r.id !== id);
    const updated = { ...settings, autoReactionRules: filtered };
    setSettings(updated);
    handleSave(updated);
  };

  // Rule management - Auto Reply
  const saveAutoReplyRule = () => {
    if (!editingReplyRule) return;
    const rules = [...(settings.autoReplyRules || [])];
    const idx = rules.findIndex((r: any) => r.id === editingReplyRule.id);
    if (idx > -1) {
      rules[idx] = editingReplyRule;
    } else {
      rules.push(editingReplyRule);
    }
    const updated = { ...settings, autoReplyRules: rules };
    setSettings(updated);
    setEditingReplyRule(null);
    handleSave(updated);
  };

  const deleteAutoReplyRule = (id: string) => {
    const filtered = (settings.autoReplyRules || []).filter((r: any) => r.id !== id);
    const updated = { ...settings, autoReplyRules: filtered };
    setSettings(updated);
    handleSave(updated);
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <SkeletonSettings />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6" dir={isAr ? "rtl" : "ltr"}>
      {readOnly && <ReadOnlyBanner scope="manage_auto_systems" />}

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div>
          <h1 className="text-2xl font-bold text-[var(--app-text)] flex items-center gap-2">
            <Zap className="w-6 h-6 text-[#E8380D]" />
            {isAr ? "الأنظمة التلقائية" : "Auto Systems"}
          </h1>
          <p className="text-xs text-[var(--app-muted)] mt-1">
            {isAr
              ? "إدارة الفاصل التلقائي والتفاعلات والردود التلقائية في سيرفرك من مكان واحد."
              : "Manage auto lines, auto reactions, and auto replies for your Discord server."}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 rounded-xl bg-black/10 border border-white/5">
        <button
          onClick={() => setActiveTab("autoLine")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === "autoLine"
              ? "bg-orange-500 text-white shadow-md"
              : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
          }`}
        >
          {isAr ? "Auto Line" : "Auto Line"}
        </button>
        <button
          onClick={() => setActiveTab("autoReaction")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === "autoReaction"
              ? "bg-orange-500 text-white shadow-md"
              : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
          }`}
        >
          {isAr ? "Auto Reaction" : "Auto Reaction"}
        </button>
        <button
          onClick={() => setActiveTab("autoReply")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === "autoReply"
              ? "bg-orange-500 text-white shadow-md"
              : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
          }`}
        >
          {isAr ? "Auto Reply" : "Auto Reply"}
        </button>
      </div>

      {/* Active Tab Panel */}
      <div className="space-y-6">
        {activeTab === "autoLine" ? (
          <div className="space-y-6">
            {/* Auto Line System Toggle */}
            <div className="p-5 rounded-2xl flex items-center justify-between" style={cardStyle}>
              <div>
                <h3 className="font-bold text-sm text-[var(--app-text)]">
                  {isAr ? "تفعيل نظام الفاصل التلقائي" : "Enable Auto Line System"}
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  {isAr
                    ? "السماح للبوت بإرسال فواصل تلقائية وفقاً للقواعد المحددة بالأسفل."
                    : "Allow the bot to send automated lines and images according to the rules defined below."}
                </p>
              </div>
              <Switch
                checked={settings.autoLineEnabled}
                onCheckedChange={(val) => handleToggleSystem("autoLineEnabled", val)}
                disabled={readOnly}
              />
            </div>

            {/* Rules list */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[var(--app-text)]">
                  {isAr ? "قواعد الفاصل التلقائي" : "Auto Line Rules"}
                </h3>
                {!readOnly && (
                  <Button
                    onClick={() => setEditingRule({
                      id: "line_" + Date.now(),
                      enabled: true,
                      channels: [],
                      type: "text",
                      content: "https://images-ext-1.discordapp.net/external/...", // Default visual line URL
                      imageUrl: "",
                      embedTitle: "",
                      embedDescription: "",
                      embedColor: "#5865F2",
                      triggerType: "all",
                      keywords: [],
                      counterLimit: 20
                    })}
                    className="h-9 gap-1.5 rounded-lg px-4 bg-orange-600 text-white hover:bg-orange-700 font-semibold cursor-pointer active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    {isAr ? "إضافة قاعدة جديدة" : "New Rule"}
                  </Button>
                )}
              </div>

              {settings.autoLineRules.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-white/10 text-center" style={cardStyle}>
                  <Layout className="w-10 h-10 mx-auto text-[var(--app-muted)] opacity-50" />
                  <p className="text-xs text-[var(--app-muted)] mt-3">
                    {isAr ? "لا توجد أي قواعد مضافة حالياً." : "No rules configured yet."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {settings.autoLineRules.map((rule: any) => (
                    <div key={rule.id} className="p-5 rounded-2xl flex flex-col justify-between space-y-4 relative" style={cardStyle}>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rule.triggerType === "counter" ? "bg-blue-500/20 text-blue-400" :
                            rule.triggerType === "keyword" ? "bg-purple-500/20 text-purple-400" :
                            "bg-orange-500/20 text-orange-400"
                          }`}>
                            {rule.triggerType === "counter" ? (isAr ? `كل ${rule.counterLimit} رسائل` : `Every ${rule.counterLimit} msgs`) :
                             rule.triggerType === "keyword" ? (isAr ? "كلمات مفتاحية" : "Keywords") :
                             (isAr ? "كل الرسائل" : "All Messages")}
                          </span>
                          <Switch
                            checked={rule.enabled}
                            onCheckedChange={(val) => {
                              const rules = settings.autoLineRules.map((r: any) => r.id === rule.id ? { ...r, enabled: val } : r);
                              const updated = { ...settings, autoLineRules: rules };
                              setSettings(updated);
                              handleSave(updated);
                            }}
                            disabled={readOnly}
                          />
                        </div>
                        <h4 className="font-bold text-xs truncate text-[var(--app-text)]">
                          {rule.type === "embed" ? (rule.embedTitle || (isAr ? "إيمبد بدون عنوان" : "Untitled Embed")) : (rule.content || (isAr ? "نص فارغ" : "Empty Content"))}
                        </h4>
                        <div className="text-[11px] text-[var(--app-muted)]">
                          {isAr ? "القنوات المستهدفة:" : "Target Channels:"}{" "}
                          <span className="font-semibold text-white/80">
                            {rule.channels.length === 0 ? (isAr ? "جميع القنوات" : "No channels") : rule.channels.map((cId: string) => {
                              const ch = channels.find(c => c.id === cId);
                              return ch ? `#${ch.name}` : cId;
                            }).join(", ")}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
                        {!readOnly && (
                          <>
                            <Button
                              onClick={() => setEditingRule({ ...rule })}
                              className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? "تعديل" : "Edit"}
                            </Button>
                            <Button
                              onClick={() => deleteAutoLineRule(rule.id)}
                              className="h-8 px-3 rounded-lg bg-red-600/15 hover:bg-red-600/30 text-red-400 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "autoReaction" ? (
          <div className="space-y-6">
            {/* Auto Reaction System Toggle */}
            <div className="p-5 rounded-2xl flex items-center justify-between" style={cardStyle}>
              <div>
                <h3 className="font-bold text-sm text-[var(--app-text)]">
                  {isAr ? "تفعيل نظام التفاعل التلقائي" : "Enable Auto Reaction System"}
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  {isAr
                    ? "السماح للبوت بإضافة Reactions على الرسائل تلقائياً."
                    : "Allow the bot to add reactions to Discord messages automatically."}
                </p>
              </div>
              <Switch
                checked={settings.autoReactionEnabled}
                onCheckedChange={(val) => handleToggleSystem("autoReactionEnabled", val)}
                disabled={readOnly}
              />
            </div>

            {/* Rules list */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[var(--app-text)]">
                  {isAr ? "قواعد التفاعل التلقائي" : "Auto Reaction Rules"}
                </h3>
                {!readOnly && (
                  <Button
                    onClick={() => setEditingReactionRule({
                      id: "rxn_" + Date.now(),
                      enabled: true,
                      channels: [],
                      emojis: ["👍"],
                      triggerType: "all",
                      keywords: []
                    })}
                    className="h-9 gap-1.5 rounded-lg px-4 bg-orange-600 text-white hover:bg-orange-700 font-semibold cursor-pointer active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    {isAr ? "إضافة قاعدة جديدة" : "New Rule"}
                  </Button>
                )}
              </div>

              {settings.autoReactionRules.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-white/10 text-center" style={cardStyle}>
                  <Smile className="w-10 h-10 mx-auto text-[var(--app-muted)] opacity-50" />
                  <p className="text-xs text-[var(--app-muted)] mt-3">
                    {isAr ? "لا توجد أي قواعد تفاعل مضافة حالياً." : "No reaction rules configured yet."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {settings.autoReactionRules.map((rule: any) => (
                    <div key={rule.id} className="p-5 rounded-2xl flex flex-col justify-between space-y-4 relative" style={cardStyle}>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rule.triggerType === "keyword" ? "bg-purple-500/20 text-purple-400" :
                            "bg-orange-500/20 text-orange-400"
                          }`}>
                            {rule.triggerType === "keyword" ? (isAr ? "كلمات مفتاحية" : "Keywords") : (isAr ? "كل الرسائل" : "All Messages")}
                          </span>
                          <Switch
                            checked={rule.enabled}
                            onCheckedChange={(val) => {
                              const rules = settings.autoReactionRules.map((r: any) => r.id === rule.id ? { ...r, enabled: val } : r);
                              const updated = { ...settings, autoReactionRules: rules };
                              setSettings(updated);
                              handleSave(updated);
                            }}
                            disabled={readOnly}
                          />
                        </div>
                        <div className="flex gap-1.5 flex-wrap items-center">
                          {rule.emojis.map((em: string, i: number) => (
                            <span key={i} className="text-lg bg-white/5 p-1 rounded-md">{em}</span>
                          ))}
                        </div>
                        <div className="text-[11px] text-[var(--app-muted)]">
                          {isAr ? "القنوات المستهدفة:" : "Target Channels:"}{" "}
                          <span className="font-semibold text-white/80">
                            {rule.channels.length === 0 ? (isAr ? "جميع القنوات" : "No channels") : rule.channels.map((cId: string) => {
                              const ch = channels.find(c => c.id === cId);
                              return ch ? `#${ch.name}` : cId;
                            }).join(", ")}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
                        {!readOnly && (
                          <>
                            <Button
                              onClick={() => setEditingReactionRule({ ...rule })}
                              className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? "تعديل" : "Edit"}
                            </Button>
                            <Button
                              onClick={() => deleteAutoReactionRule(rule.id)}
                              className="h-8 px-3 rounded-lg bg-red-600/15 hover:bg-red-600/30 text-red-400 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── AUTO REPLY TAB ── */
          <div className="space-y-6">
            {/* Auto Reply Toggle */}
            <div className="p-5 rounded-2xl flex items-center justify-between" style={cardStyle}>
              <div>
                <h3 className="font-bold text-sm text-[var(--app-text)] flex items-center gap-2">
                  <AlignLeft className="w-4 h-4 text-orange-500" />
                  {isAr ? "تفعيل نظام الرد التلقائي" : "Enable Auto Reply System"}
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  {isAr
                    ? "الرد تلقائياً على الرسائل عند مطابقة كلمات مفتاحية أو عبارات معينة."
                    : "Automatically reply to messages that match keywords or phrases."}
                </p>
              </div>
              <Switch
                checked={settings.autoReplyEnabled || false}
                onCheckedChange={(val) => handleToggleSystem("autoReplyEnabled", val)}
                disabled={readOnly}
              />
            </div>

            {/* Variables Reference */}
            <div className="p-4 rounded-2xl bg-black/10 border border-white/5 space-y-2">
              <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                {isAr ? "المتغيرات المدعومة في نص الرد:" : "Supported Placeholders in Reply Text:"}
              </h4>
              <div className="flex flex-wrap gap-2">
                {["{user}", "{username}", "{server}", "{channel}", "{date}", "{time}", "{id}"].map(v => (
                  <code key={v} className="px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400 font-mono">{v}</code>
                ))}
              </div>
              <p className="text-[10px] text-[var(--app-muted)]">e.g. <em>"مرحباً {'{user}'} في {'{server}'}!"</em></p>
            </div>

            {/* Rules list */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[var(--app-text)]">
                  {isAr ? "قواعد الرد التلقائي" : "Auto Reply Rules"}
                </h3>
                {!readOnly && (
                  <Button
                    onClick={() => setEditingReplyRule({
                      id: "rpl_" + Date.now(),
                      enabled: true,
                      channels: [],
                      matchType: "contains",
                      replyType: "channel",
                      type: "text",
                      content: "",
                      imageUrl: "",
                      embedTitle: "",
                      embedDescription: "",
                      embedColor: "#5865F2",
                      keywords: [],
                      deleteTrigger: false,
                      ignoredRoles: [],
                      ignoredMembers: []
                    })}
                    className="h-9 gap-1.5 rounded-lg px-4 bg-orange-600 text-white hover:bg-orange-700 font-semibold cursor-pointer active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    {isAr ? "إضافة قاعدة جديدة" : "New Rule"}
                  </Button>
                )}
              </div>

              {(settings.autoReplyRules || []).length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-white/10 text-center" style={cardStyle}>
                  <AlignLeft className="w-10 h-10 mx-auto text-[var(--app-muted)] opacity-50" />
                  <p className="text-xs text-[var(--app-muted)] mt-3">
                    {isAr ? "لا توجد أي قواعد ردود تلقائية مضافة حالياً." : "No auto reply rules configured yet."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(settings.autoReplyRules || []).map((rule: any) => (
                    <div key={rule.id} className="p-5 rounded-2xl flex flex-col justify-between space-y-4 relative" style={cardStyle}>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-400">
                              {rule.matchType === "exact" ? (isAr ? "تطابق كامل" : "Exact") :
                               rule.matchType === "regex" ? "Regex" :
                               (isAr ? "يحتوي على" : "Contains")}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              rule.replyType === "dm" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                            }`}>
                              {rule.replyType === "dm" ? "DM" : (isAr ? "القناة" : "Channel")}
                            </span>
                            {rule.deleteTrigger && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-400">
                                {isAr ? "يحذف الرسالة" : "Deletes msg"}
                              </span>
                            )}
                          </div>
                          <Switch
                            checked={rule.enabled}
                            onCheckedChange={(val) => {
                              const rules = (settings.autoReplyRules || []).map((r: any) => r.id === rule.id ? { ...r, enabled: val } : r);
                              const updated = { ...settings, autoReplyRules: rules };
                              setSettings(updated);
                              handleSave(updated);
                            }}
                            disabled={readOnly}
                          />
                        </div>
                        <h4 className="font-bold text-xs truncate text-[var(--app-text)]">
                          {rule.type === "embed" ? (rule.embedTitle || (isAr ? "إيمبد بدون عنوان" : "Untitled Embed")) : (rule.content || (isAr ? "نص فارغ" : "Empty Content"))}
                        </h4>
                        <div className="flex flex-wrap gap-1">
                          {(rule.keywords || []).slice(0, 3).map((kw: string, i: number) => (
                            <span key={i} className="px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-400 text-[10px] font-mono">{kw}</span>
                          ))}
                          {(rule.keywords || []).length > 3 && (
                            <span className="px-1.5 py-0.5 rounded bg-white/5 text-[var(--app-muted)] text-[10px]">+{rule.keywords.length - 3}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--app-muted)]">
                          {isAr ? "القنوات:" : "Channels:"}{" "}
                          <span className="font-semibold text-white/80">
                            {(rule.channels || []).length === 0 ? (isAr ? "جميع القنوات" : "All channels") : rule.channels.map((cId: string) => {
                              const ch = channels.find((c: any) => c.id === cId);
                              return ch ? `#${ch.name}` : cId;
                            }).join(", ")}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
                        {!readOnly && (
                          <>
                            <Button
                              onClick={() => setEditingReplyRule({ ...rule })}
                              className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? "تعديل" : "Edit"}
                            </Button>
                            <Button
                              onClick={() => deleteAutoReplyRule(rule.id)}
                              className="h-8 px-3 rounded-lg bg-red-600/15 hover:bg-red-600/30 text-red-400 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Auto Line Edit Modal */}
      {editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/10 p-6 space-y-5" style={{ background: "var(--app-surface)" }}>
            <h3 className="font-bold text-base text-[var(--app-text)]">
              {isAr ? "إعداد قاعدة الفاصل التلقائي" : "Configure Auto Line Rule"}
            </h3>

            <div className="space-y-4">
              {/* Target Channels */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "القنوات" : "Channels"}</Label>
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-black/25 border border-white/5 mb-2">
                  {editingRule.channels.length === 0 ? (
                    <span className="text-[11px] text-[var(--app-muted)]">{isAr ? "اختر القنوات من القائمة..." : "Select channels from list..."}</span>
                  ) : (
                    editingRule.channels.map((cId: string) => {
                      const ch = channels.find(c => c.id === cId);
                      return (
                        <span key={cId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          #{ch ? ch.name : cId}
                          <button
                            onClick={() => {
                              const updated = editingRule.channels.filter((c: string) => c !== cId);
                              setEditingRule({ ...editingRule, channels: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>
                <CustomSelect
                  isAr={isAr}
                  value=""
                  placeholder={isAr ? "إضافة قناة..." : "Add channel..."}
                  onChange={(val) => {
                    if (val && !editingRule.channels.includes(val)) {
                      setEditingRule({ ...editingRule, channels: [...editingRule.channels, val] });
                    }
                  }}
                  options={channels.filter(c => !editingRule.channels.includes(c.id)).map(c => ({
                    value: c.id,
                    label: `# ${c.name}`,
                    icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />
                  }))}
                  emptyLabel={isAr ? "كل القنوات مضافة" : "All channels added"}
                  searchPlaceholder={isAr ? "بحث عن قناة..." : "Search..."}
                />
              </div>

              {/* Trigger Type */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "نوع التشغيل" : "Trigger Type"}</Label>
                <CustomSelect
                  isAr={isAr}
                  value={editingRule.triggerType}
                  placeholder={isAr ? "نوع التشغيل..." : "Trigger Type"}
                  onChange={(val) => setEditingRule({ ...editingRule, triggerType: val })}
                  options={[
                    { value: "all", label: isAr ? "مع كل رسالة" : "All Messages" },
                    { value: "keyword", label: isAr ? "عند كتابة كلمة مفتاحية" : "Keyword match" },
                    { value: "counter", label: isAr ? "بعد عدد معين من الرسائل" : "Counters" },
                  ]}
                  searchable={false}
                />
              </div>

              {/* Conditionally render Keywords */}
              {editingRule.triggerType === "keyword" && (
                <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "الكلمات المفتاحية" : "Keywords"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {editingRule.keywords.map((kw: string, i: number) => (
                      <span key={i} className="flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400">
                        {kw}
                        <button
                          onClick={() => {
                            const updated = editingRule.keywords.filter((k: string) => k !== kw);
                            setEditingRule({ ...editingRule, keywords: updated });
                          }}
                          className="font-bold cursor-pointer text-orange-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder={isAr ? "اكتب الكلمة واضغط إضافة..." : "Type and add..."}
                      className="h-9 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newKeyword.trim()) {
                          e.preventDefault();
                          if (!editingRule.keywords.includes(newKeyword.trim())) {
                            setEditingRule({ ...editingRule, keywords: [...editingRule.keywords, newKeyword.trim()] });
                          }
                          setNewKeyword("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newKeyword.trim()) {
                          if (!editingRule.keywords.includes(newKeyword.trim())) {
                            setEditingRule({ ...editingRule, keywords: [...editingRule.keywords, newKeyword.trim()] });
                          }
                          setNewKeyword("");
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {isAr ? "إضافة" : "Add"}
                    </Button>
                  </div>
                  <p className="text-[10px] text-[var(--app-muted)] mt-1">
                    {isAr ? "💡 ملاحظة: عند كتابة هذه الكلمة، سيتم حذف رسالة العضو وإرسال الفاصل بدلاً منها." : "💡 Tip: Matching message will be deleted, and replaced by the divider."}
                  </p>
                </div>
              )}

              {/* Conditionally render Counter Limit */}
              {editingRule.triggerType === "counter" && (
                <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "أرسل بعد عدد رسائل يساوي:" : "Send line after every X messages:"}</Label>
                  <Input
                    type="number"
                    value={editingRule.counterLimit}
                    onChange={(e) => setEditingRule({ ...editingRule, counterLimit: parseInt(e.target.value) || 20 })}
                    placeholder="20"
                    className="h-9 text-xs"
                  />
                </div>
              )}

              {/* Form Type */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "شكل الفاصل التلقائي" : "Line Format"}</Label>
                <CustomSelect
                  isAr={isAr}
                  value={editingRule.type}
                  placeholder={isAr ? "شكل الفاصل..." : "Format"}
                  onChange={(val) => setEditingRule({ ...editingRule, type: val })}
                  options={[
                    { value: "text", label: isAr ? "نص عادي / رابط مباشر" : "Simple Text / Direct Link" },
                    { value: "embed", label: isAr ? "رسالة ايمبد (Embed)" : "Rich Embed card" },
                  ]}
                  searchable={false}
                />
              </div>

              {editingRule.type === "embed" ? (
                <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "عنوان الإيمبد" : "Embed Title"}</Label>
                    <Input
                      value={editingRule.embedTitle}
                      onChange={(e) => setEditingRule({ ...editingRule, embedTitle: e.target.value })}
                      placeholder={isAr ? "أدخل عنوان البطاقة..." : "Title"}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <SmartTextarea
                      label={isAr ? "محتوى/وصف الإيمبد" : "Embed Description"}
                      value={editingRule.embedDescription}
                      onChange={(val) => setEditingRule({ ...editingRule, embedDescription: val })}
                      placeholder={isAr ? "أدخل الوصف بالتفصيل..." : "Description"}
                      isAr={isAr}
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "رفع صورة أو GIF" : "Upload Image or GIF"}</Label>
                      <ImageUploader
                        value={editingRule.imageUrl || ""}
                        onChange={(val) => setEditingRule({ ...editingRule, imageUrl: val })}
                        isAr={isAr}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "لون الإيمبد" : "Embed Color"}</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={editingRule.embedColor}
                          onChange={(e) => setEditingRule({ ...editingRule, embedColor: e.target.value })}
                          className="h-9 w-10 p-0.5 rounded-lg cursor-pointer"
                        />
                        <Input
                          value={editingRule.embedColor}
                          onChange={(e) => setEditingRule({ ...editingRule, embedColor: e.target.value })}
                          placeholder="#5865F2"
                          className="h-9 text-xs flex-1"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <div className="space-y-1.5">
                    <SmartTextarea
                      label={isAr ? "محتوى النص العادي" : "Content Text"}
                      value={editingRule.content}
                      onChange={(val) => setEditingRule({ ...editingRule, content: val })}
                      placeholder={isAr ? "أدخل محتوى الفاصل أو الرابط هنا..." : "Divider text..."}
                      isAr={isAr}
                      rows={2}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "رفع صورة أو GIF مرفقة" : "Upload Image or GIF"}</Label>
                    <ImageUploader
                      value={editingRule.imageUrl || ""}
                      onChange={(val) => setEditingRule({ ...editingRule, imageUrl: val })}
                      isAr={isAr}
                    />
                  </div>
                </div>
              )}

              {/* Exceptions (Ignored Roles & Members) */}
              <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-orange-500" />
                  {isAr ? "الاستثناءات (الأدوار والأعضاء المستبعدين)" : "Exceptions (Ignored Roles & Members)"}
                </h4>

                {/* Ignored Roles */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأدوار المستثناة" : "Ignored Roles"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingRule.ignoredRoles || []).map((rId: string) => {
                      const role = roles.find(r => r.id === rId);
                      return (
                        <span key={rId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          @{role ? role.name : rId}
                          <button
                            onClick={() => {
                              const updated = (editingRule.ignoredRoles || []).filter((r: string) => r !== rId);
                              setEditingRule({ ...editingRule, ignoredRoles: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                  <CustomSelect
                    isAr={isAr}
                    value=""
                    placeholder={isAr ? "استثناء دور..." : "Ignore role..."}
                    onChange={(val) => {
                      if (val && !(editingRule.ignoredRoles || []).includes(val)) {
                        setEditingRule({ ...editingRule, ignoredRoles: [...(editingRule.ignoredRoles || []), val] });
                      }
                    }}
                    options={roles.filter(r => !(editingRule.ignoredRoles || []).includes(r.id)).map(r => ({
                      value: r.id,
                      label: `@ ${r.name}`,
                    }))}
                    emptyLabel={isAr ? "كل الأدوار مضافة" : "All roles added"}
                    searchPlaceholder={isAr ? "بحث عن دور..." : "Search..."}
                  />
                </div>

                {/* Ignored Members */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأعضاء المستثنون (عبر ID)" : "Ignored Members (by ID)"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingRule.ignoredMembers || []).map((mId: string) => (
                      <span key={mId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                        {mId}
                        <button
                          onClick={() => {
                            const updated = (editingRule.ignoredMembers || []).filter((m: string) => m !== mId);
                            setEditingRule({ ...editingRule, ignoredMembers: updated });
                          }}
                          className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newMemberId}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      placeholder="123456789012345678"
                      className="h-9 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newMemberId.trim()) {
                          e.preventDefault();
                          if (!(editingRule.ignoredMembers || []).includes(newMemberId.trim())) {
                            setEditingRule({ ...editingRule, ignoredMembers: [...(editingRule.ignoredMembers || []), newMemberId.trim()] });
                          }
                          setNewMemberId("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newMemberId.trim()) {
                          if (!(editingRule.ignoredMembers || []).includes(newMemberId.trim())) {
                            setEditingRule({ ...editingRule, ignoredMembers: [...(editingRule.ignoredMembers || []), newMemberId.trim()] });
                          }
                          setNewMemberId("");
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {isAr ? "استثناء" : "Ignore"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
              <Button
                onClick={() => setEditingRule(null)}
                className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                onClick={saveAutoLineRule}
                className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer active:scale-95"
              >
                {isAr ? "حفظ" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Auto Reaction Edit Modal */}
      {editingReactionRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/10 p-6 space-y-5" style={{ background: "var(--app-surface)" }}>
            <h3 className="font-bold text-base text-[var(--app-text)]">
              {isAr ? "إعداد قاعدة التفاعل التلقائي" : "Configure Auto Reaction Rule"}
            </h3>

            <div className="space-y-4">
              {/* Target Channels */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "القنوات" : "Channels"}</Label>
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-black/25 border border-white/5 mb-2">
                  {editingReactionRule.channels.length === 0 ? (
                    <span className="text-[11px] text-[var(--app-muted)]">{isAr ? "اختر القنوات من القائمة..." : "Select channels from list..."}</span>
                  ) : (
                    editingReactionRule.channels.map((cId: string) => {
                      const ch = channels.find(c => c.id === cId);
                      return (
                        <span key={cId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          #{ch ? ch.name : cId}
                          <button
                            onClick={() => {
                              const updated = editingReactionRule.channels.filter((c: string) => c !== cId);
                              setEditingReactionRule({ ...editingReactionRule, channels: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>
                <CustomSelect
                  isAr={isAr}
                  value=""
                  placeholder={isAr ? "إضافة قناة..." : "Add channel..."}
                  onChange={(val) => {
                    if (val && !editingReactionRule.channels.includes(val)) {
                      setEditingReactionRule({ ...editingReactionRule, channels: [...editingReactionRule.channels, val] });
                    }
                  }}
                  options={channels.filter(c => !editingReactionRule.channels.includes(c.id)).map(c => ({
                    value: c.id,
                    label: `# ${c.name}`,
                    icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />
                  }))}
                  emptyLabel={isAr ? "كل القنوات مضافة" : "All channels added"}
                  searchPlaceholder={isAr ? "بحث عن قناة..." : "Search..."}
                />
              </div>

              {/* Trigger Type */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "نوع التشغيل" : "Trigger Type"}</Label>
                <CustomSelect
                  isAr={isAr}
                  value={editingReactionRule.triggerType}
                  placeholder={isAr ? "نوع التشغيل..." : "Trigger Type"}
                  onChange={(val) => setEditingReactionRule({ ...editingReactionRule, triggerType: val })}
                  options={[
                    { value: "all", label: isAr ? "على جميع الرسائل في القنوات" : "React to all messages" },
                    { value: "keyword", label: isAr ? "عند كتابة كلمات مفتاحية معينة" : "React on keywords" },
                  ]}
                  searchable={false}
                />
              </div>

              {/* Conditionally render Keywords */}
              {editingReactionRule.triggerType === "keyword" && (
                <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "الكلمات المفتاحية" : "Keywords"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {editingReactionRule.keywords.map((kw: string, i: number) => (
                      <span key={i} className="flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400">
                        {kw}
                        <button
                          onClick={() => {
                            const updated = editingReactionRule.keywords.filter((k: string) => k !== kw);
                            setEditingReactionRule({ ...editingReactionRule, keywords: updated });
                          }}
                          className="font-bold cursor-pointer text-orange-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder={isAr ? "اكتب الكلمة واضغط إضافة..." : "Type and add..."}
                      className="h-9 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newKeyword.trim()) {
                          e.preventDefault();
                          if (!editingReactionRule.keywords.includes(newKeyword.trim())) {
                            setEditingReactionRule({ ...editingReactionRule, keywords: [...editingReactionRule.keywords, newKeyword.trim()] });
                          }
                          setNewKeyword("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newKeyword.trim()) {
                          if (!editingReactionRule.keywords.includes(newKeyword.trim())) {
                            setEditingReactionRule({ ...editingReactionRule, keywords: [...editingReactionRule.keywords, newKeyword.trim()] });
                          }
                          setNewKeyword("");
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {isAr ? "إضافة" : "Add"}
                    </Button>
                  </div>
                </div>
              )}

              {/* Reaction Emojis list */}
              <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "قائمة التفاعلات (Emojis)" : "Reaction Emojis"}</Label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {editingReactionRule.emojis.map((em: string, i: number) => (
                    <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 text-sm rounded bg-white/5 border border-white/5">
                      {em}
                      <button
                        onClick={() => {
                          const updated = editingReactionRule.emojis.filter((_, idx) => idx !== i);
                          setEditingReactionRule({ ...editingReactionRule, emojis: updated });
                        }}
                        className="text-red-400 font-bold hover:text-red-500 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 items-center">
                  <EmojiPicker
                    guildId={guildId || ""}
                    isAr={isAr}
                    onSelect={(emoji) => {
                      if (!editingReactionRule.emojis.includes(emoji)) {
                        setEditingReactionRule({
                          ...editingReactionRule,
                          emojis: [...editingReactionRule.emojis, emoji]
                        });
                      }
                    }}
                    triggerClassName="h-9 font-semibold text-xs border-orange-500/20 bg-orange-500/10 hover:bg-orange-500/20"
                    placeholderText={isAr ? "اختر إيموجي" : "Pick Emoji"}
                  />
                  <span className="text-[var(--app-muted)] text-[10px]">{isAr ? "أو" : "or"}</span>
                  <Input
                    value={newEmoji}
                    onChange={(e) => setNewEmoji(e.target.value)}
                    placeholder={isAr ? "اكتب أو الصق إيموجي..." : "Type/paste emoji..."}
                    className="h-9 text-xs flex-1"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newEmoji.trim()) {
                        e.preventDefault();
                        if (!editingReactionRule.emojis.includes(newEmoji.trim())) {
                          setEditingReactionRule({ ...editingReactionRule, emojis: [...editingReactionRule.emojis, newEmoji.trim()] });
                        }
                        setNewEmoji("");
                      }
                    }}
                  />
                  <Button
                    onClick={() => {
                      if (newEmoji.trim()) {
                        if (!editingReactionRule.emojis.includes(newEmoji.trim())) {
                          setEditingReactionRule({ ...editingReactionRule, emojis: [...editingReactionRule.emojis, newEmoji.trim()] });
                        }
                        setNewEmoji("");
                      }
                    }}
                    className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                  >
                    {isAr ? "إضافة" : "Add"}
                  </Button>
                </div>
              </div>

              {/* Exceptions (Ignored Roles & Members) */}
              <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-orange-500" />
                  {isAr ? "الاستثناءات (الأدوار والأعضاء المستبعدين)" : "Exceptions (Ignored Roles & Members)"}
                </h4>

                {/* Ignored Roles */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأدوار المستثناة" : "Ignored Roles"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingReactionRule.ignoredRoles || []).map((rId: string) => {
                      const role = roles.find(r => r.id === rId);
                      return (
                        <span key={rId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          @{role ? role.name : rId}
                          <button
                            onClick={() => {
                              const updated = (editingReactionRule.ignoredRoles || []).filter((r: string) => r !== rId);
                              setEditingReactionRule({ ...editingReactionRule, ignoredRoles: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                  <CustomSelect
                    isAr={isAr}
                    value=""
                    placeholder={isAr ? "استثناء دور..." : "Ignore role..."}
                    onChange={(val) => {
                      if (val && !(editingReactionRule.ignoredRoles || []).includes(val)) {
                        setEditingReactionRule({ ...editingReactionRule, ignoredRoles: [...(editingReactionRule.ignoredRoles || []), val] });
                      }
                    }}
                    options={roles.filter(r => !(editingReactionRule.ignoredRoles || []).includes(r.id)).map(r => ({
                      value: r.id,
                      label: `@ ${r.name}`,
                    }))}
                    emptyLabel={isAr ? "كل الأدوار مضافة" : "All roles added"}
                    searchPlaceholder={isAr ? "بحث عن دور..." : "Search..."}
                  />
                </div>

                {/* Ignored Members */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأعضاء المستثنون (عبر ID)" : "Ignored Members (by ID)"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingReactionRule.ignoredMembers || []).map((mId: string) => (
                      <span key={mId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                        {mId}
                        <button
                          onClick={() => {
                            const updated = (editingReactionRule.ignoredMembers || []).filter((m: string) => m !== mId);
                            setEditingReactionRule({ ...editingReactionRule, ignoredMembers: updated });
                          }}
                          className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newMemberIdReaction}
                      onChange={(e) => setNewMemberIdReaction(e.target.value)}
                      placeholder="123456789012345678"
                      className="h-9 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newMemberIdReaction.trim()) {
                          e.preventDefault();
                          if (!(editingReactionRule.ignoredMembers || []).includes(newMemberIdReaction.trim())) {
                            setEditingReactionRule({ ...editingReactionRule, ignoredMembers: [...(editingReactionRule.ignoredMembers || []), newMemberIdReaction.trim()] });
                          }
                          setNewMemberIdReaction("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newMemberIdReaction.trim()) {
                          if (!(editingReactionRule.ignoredMembers || []).includes(newMemberIdReaction.trim())) {
                            setEditingReactionRule({ ...editingReactionRule, ignoredMembers: [...(editingReactionRule.ignoredMembers || []), newMemberIdReaction.trim()] });
                          }
                          setNewMemberIdReaction("");
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {isAr ? "استثناء" : "Ignore"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
              <Button
                onClick={() => setEditingReactionRule(null)}
                className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                onClick={saveAutoReactionRule}
                className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer active:scale-95"
              >
                {isAr ? "حفظ" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Auto Reply Edit Modal */}
      {editingReplyRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/10 p-6 space-y-5" style={{ background: "var(--app-surface)" }}>
            <h3 className="font-bold text-base text-[var(--app-text)] flex items-center gap-2">
              <AlignLeft className="w-4 h-4 text-orange-500" />
              {isAr ? "إعداد قاعدة الرد التلقائي" : "Configure Auto Reply Rule"}
            </h3>

            <div className="space-y-4">
              {/* Target Channels */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "القنوات (اتركها فارغة لكل القنوات)" : "Channels (leave empty = all channels)"}</Label>
                <div className="flex flex-wrap gap-2 min-h-[40px] p-3 rounded-xl bg-black/25 border border-white/5 mb-2">
                  {editingReplyRule.channels.length === 0 ? (
                    <span className="text-[11px] text-[var(--app-muted)]">{isAr ? "جميع القنوات (لا يوجد تحديد)" : "All channels (no filter)"}</span>
                  ) : (
                    editingReplyRule.channels.map((cId: string) => {
                      const ch = channels.find((c: any) => c.id === cId);
                      return (
                        <span key={cId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          #{ch ? ch.name : cId}
                          <button
                            onClick={() => {
                              const updated = editingReplyRule.channels.filter((c: string) => c !== cId);
                              setEditingReplyRule({ ...editingReplyRule, channels: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>
                <CustomSelect
                  isAr={isAr}
                  value=""
                  placeholder={isAr ? "إضافة قناة..." : "Add channel..."}
                  onChange={(val) => {
                    if (val && !editingReplyRule.channels.includes(val)) {
                      setEditingReplyRule({ ...editingReplyRule, channels: [...editingReplyRule.channels, val] });
                    }
                  }}
                  options={channels.filter((c: any) => !editingReplyRule.channels.includes(c.id)).map((c: any) => ({
                    value: c.id,
                    label: `# ${c.name}`,
                    icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />,
                  }))}
                  emptyLabel={isAr ? "كل القنوات مضافة" : "All channels added"}
                  searchPlaceholder={isAr ? "بحث عن قناة..." : "Search..."}
                />
              </div>

              {/* Keywords */}
              <div className="space-y-2 p-4 rounded-2xl bg-black/10 border border-white/5">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "الكلمات / العبارات المحفزة" : "Trigger Keywords / Phrases"}</Label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(editingReplyRule.keywords || []).map((kw: string, i: number) => (
                    <span key={i} className="flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400 font-mono">
                      {kw}
                      <button
                        onClick={() => {
                          const updated = editingReplyRule.keywords.filter((k: string) => k !== kw);
                          setEditingReplyRule({ ...editingReplyRule, keywords: updated });
                        }}
                        className="font-bold cursor-pointer text-orange-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newReplyKeyword}
                    onChange={(e) => setNewReplyKeyword(e.target.value)}
                    placeholder={isAr ? "اكتب الكلمة واضغط إضافة..." : "Type and press Add..."}
                    className="h-9 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newReplyKeyword.trim()) {
                        e.preventDefault();
                        if (!(editingReplyRule.keywords || []).includes(newReplyKeyword.trim())) {
                          setEditingReplyRule({ ...editingReplyRule, keywords: [...(editingReplyRule.keywords || []), newReplyKeyword.trim()] });
                        }
                        setNewReplyKeyword("");
                      }
                    }}
                  />
                  <Button
                    onClick={() => {
                      if (newReplyKeyword.trim()) {
                        if (!(editingReplyRule.keywords || []).includes(newReplyKeyword.trim())) {
                          setEditingReplyRule({ ...editingReplyRule, keywords: [...(editingReplyRule.keywords || []), newReplyKeyword.trim()] });
                        }
                        setNewReplyKeyword("");
                      }
                    }}
                    className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                  >
                    {isAr ? "إضافة" : "Add"}
                  </Button>
                </div>
              </div>

              {/* Match Type & Reply Type */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "نوع المطابقة" : "Match Type"}</Label>
                  <CustomSelect
                    isAr={isAr}
                    value={editingReplyRule.matchType}
                    placeholder="Match Type"
                    onChange={(val) => setEditingReplyRule({ ...editingReplyRule, matchType: val })}
                    options={[
                      { value: "contains", label: isAr ? "يحتوي على الكلمة" : "Contains" },
                      { value: "exact", label: isAr ? "تطابق كامل" : "Exact match" },
                      { value: "regex", label: "Regex pattern" },
                    ]}
                    searchable={false}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "وجهة الرد" : "Reply Destination"}</Label>
                  <CustomSelect
                    isAr={isAr}
                    value={editingReplyRule.replyType}
                    placeholder="Reply in..."
                    onChange={(val) => setEditingReplyRule({ ...editingReplyRule, replyType: val })}
                    options={[
                      { value: "channel", label: isAr ? "في نفس القناة" : "Same channel" },
                      { value: "dm", label: isAr ? "رسالة خاصة (DM)" : "Private DM" },
                    ]}
                    searchable={false}
                  />
                </div>
              </div>

              {/* Toggle: Delete Trigger */}
              <div className="flex items-center justify-between p-4 rounded-2xl bg-black/10 border border-white/5">
                <div>
                  <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "حذف رسالة المستخدم المحفزة" : "Delete the trigger message"}</Label>
                  <p className="text-[10px] text-[var(--app-muted)] mt-0.5">{isAr ? "يحذف البوت رسالة العضو قبل الرد." : "Bot deletes the user's triggering message before replying."}</p>
                </div>
                <Switch
                  checked={editingReplyRule.deleteTrigger || false}
                  onCheckedChange={(val) => setEditingReplyRule({ ...editingReplyRule, deleteTrigger: val })}
                />
              </div>

              {/* Content Format */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[var(--app-text)]">{isAr ? "شكل الرد" : "Reply Format"}</Label>
                <CustomSelect
                  isAr={isAr}
                  value={editingReplyRule.type}
                  placeholder="Format"
                  onChange={(val) => setEditingReplyRule({ ...editingReplyRule, type: val })}
                  options={[
                    { value: "text", label: isAr ? "نص عادي / رابط مباشر" : "Simple Text" },
                    { value: "embed", label: isAr ? "بطاقة Embed" : "Rich Embed" },
                  ]}
                  searchable={false}
                />
              </div>

              {editingReplyRule.type === "embed" ? (
                <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "عنوان الإيمبد" : "Embed Title"}</Label>
                    <Input
                      value={editingReplyRule.embedTitle}
                      onChange={(e) => setEditingReplyRule({ ...editingReplyRule, embedTitle: e.target.value })}
                      placeholder={isAr ? "مثال: عنوان السيرفر هو..." : "e.g. Server IP is..."}
                      className="h-9 text-xs"
                    />
                  </div>
                  <SmartTextarea
                    label={isAr ? "وصف الإيمبد (يدعم {user} وغيرها)" : "Embed Description (supports {user} etc.)"}
                    value={editingReplyRule.embedDescription}
                    onChange={(val) => setEditingReplyRule({ ...editingReplyRule, embedDescription: val })}
                    placeholder={isAr ? "مثال: مرحباً {user}، إليك المعلومات..." : "e.g. Hello {user}, here is the info..."}
                    isAr={isAr}
                    rows={3}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "رفع صورة أو GIF" : "Upload Image or GIF"}</Label>
                      <ImageUploader
                        value={editingReplyRule.imageUrl || ""}
                        onChange={(val) => setEditingReplyRule({ ...editingReplyRule, imageUrl: val })}
                        isAr={isAr}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "لون الإيمبد" : "Embed Color"}</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={editingReplyRule.embedColor}
                          onChange={(e) => setEditingReplyRule({ ...editingReplyRule, embedColor: e.target.value })}
                          className="h-9 w-10 p-0.5 rounded-lg cursor-pointer"
                        />
                        <Input
                          value={editingReplyRule.embedColor}
                          onChange={(e) => setEditingReplyRule({ ...editingReplyRule, embedColor: e.target.value })}
                          placeholder="#5865F2"
                          className="h-9 text-xs flex-1"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                  <SmartTextarea
                    label={isAr ? "نص الرد (يدعم {user} وغيرها)" : "Reply Text (supports {user} etc.)"}
                    value={editingReplyRule.content}
                    onChange={(val) => setEditingReplyRule({ ...editingReplyRule, content: val })}
                    placeholder={isAr ? "مثال: مرحباً {user}! يمكنك إيجاد القوانين هنا..." : "e.g. Hello {user}! Rules are pinned..."}
                    isAr={isAr}
                    rows={3}
                  />
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold text-[var(--app-text)]">{isAr ? "رفع صورة أو GIF مرفقة" : "Upload Image or GIF"}</Label>
                    <ImageUploader
                      value={editingReplyRule.imageUrl || ""}
                      onChange={(val) => setEditingReplyRule({ ...editingReplyRule, imageUrl: val })}
                      isAr={isAr}
                    />
                  </div>
                </div>
              )}

              {/* Exceptions */}
              <div className="space-y-3 p-4 rounded-2xl bg-black/10 border border-white/5">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-orange-500" />
                  {isAr ? "الاستثناءات" : "Exceptions (Ignored Roles & Members)"}
                </h4>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأدوار المستثناة" : "Ignored Roles"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingReplyRule.ignoredRoles || []).map((rId: string) => {
                      const role = roles.find((r: any) => r.id === rId);
                      return (
                        <span key={rId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                          @{role ? role.name : rId}
                          <button
                            onClick={() => {
                              const updated = (editingReplyRule.ignoredRoles || []).filter((r: string) => r !== rId);
                              setEditingReplyRule({ ...editingReplyRule, ignoredRoles: updated });
                            }}
                            className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                  <CustomSelect
                    isAr={isAr}
                    value=""
                    placeholder={isAr ? "استثناء دور..." : "Ignore role..."}
                    onChange={(val) => {
                      if (val && !(editingReplyRule.ignoredRoles || []).includes(val)) {
                        setEditingReplyRule({ ...editingReplyRule, ignoredRoles: [...(editingReplyRule.ignoredRoles || []), val] });
                      }
                    }}
                    options={roles.filter((r: any) => !(editingReplyRule.ignoredRoles || []).includes(r.id)).map((r: any) => ({
                      value: r.id,
                      label: `@ ${r.name}`,
                    }))}
                    emptyLabel={isAr ? "كل الأدوار مضافة" : "All roles added"}
                    searchPlaceholder={isAr ? "بحث عن دور..." : "Search..."}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-[var(--app-muted)]">{isAr ? "الأعضاء المستثنون (عبر ID)" : "Ignored Members (by ID)"}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(editingReplyRule.ignoredMembers || []).map((mId: string) => (
                      <span key={mId} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs text-white">
                        {mId}
                        <button
                          onClick={() => {
                            const updated = (editingReplyRule.ignoredMembers || []).filter((m: string) => m !== mId);
                            setEditingReplyRule({ ...editingReplyRule, ignoredMembers: updated });
                          }}
                          className="text-red-400 font-bold ml-1 hover:text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newReplyMemberId}
                      onChange={(e) => setNewReplyMemberId(e.target.value)}
                      placeholder="123456789012345678"
                      className="h-9 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newReplyMemberId.trim()) {
                          e.preventDefault();
                          if (!(editingReplyRule.ignoredMembers || []).includes(newReplyMemberId.trim())) {
                            setEditingReplyRule({ ...editingReplyRule, ignoredMembers: [...(editingReplyRule.ignoredMembers || []), newReplyMemberId.trim()] });
                          }
                          setNewReplyMemberId("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newReplyMemberId.trim()) {
                          if (!(editingReplyRule.ignoredMembers || []).includes(newReplyMemberId.trim())) {
                            setEditingReplyRule({ ...editingReplyRule, ignoredMembers: [...(editingReplyRule.ignoredMembers || []), newReplyMemberId.trim()] });
                          }
                          setNewReplyMemberId("");
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {isAr ? "استثناء" : "Ignore"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
              <Button
                onClick={() => setEditingReplyRule(null)}
                className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                onClick={saveAutoReplyRule}
                className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer active:scale-95"
              >
                {isAr ? "حفظ القاعدة" : "Save Rule"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
