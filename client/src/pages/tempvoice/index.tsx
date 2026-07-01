import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useParams } from "wouter";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Mic, Hash, FolderTree, LayoutPanelTop, Palette,
  MousePointerClick, MessageCircle, Sliders, Shield, Eye, Save,
  ChevronDown, Search, Check,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Card, Hdr, Inp, TA, CP, EP, TRow } from "../Welcome/components/UI";
import { RolePicker } from "../autorole/components/RolePicker";

const O = "#E8380D";

type TVButton = { enabled: boolean; label: string; emoji: string };
type TVConfig = {
  enabled: boolean;
  joinToCreateChannelId: string;
  categoryId: string;
  panelChannelId: string;
  defaults: { userLimit: number; locked: boolean; bitrate: number; nameTemplate: string };
  embed: { title: string; description: string; color: string; thumbnail: string; banner: string; footer: string };
  buttons: Record<string, TVButton>;
  messages: { created: string; deleted: string; noPermission: string; transferred: string; limitChanged: string };
  permissions: { mode: "everyone" | "roles" | "owner"; allowedRoleIds: string[] };
};

const CONTROL_BTN_KEYS = ["lock", "unlock", "limit", "rename", "transfer", "invite", "kick", "delete"] as const;
const MUSIC_BTN_KEYS = ["music_play", "music_pause", "music_skip", "vol_up", "vol_down"] as const;

const BTN_LABELS_AR: Record<string, string> = {
  lock: "قفل الروم", unlock: "فتح الروم", limit: "الحد الأقصى", rename: "تغيير الاسم",
  transfer: "نقل الملكية", invite: "دعوة عضو", kick: "طرد عضو", delete: "حذف الروم",
  music_play: "تشغيل الموسيقى", music_pause: "إيقاف", music_skip: "تخطي", vol_up: "رفع الصوت", vol_down: "خفض الصوت",
};

export default function TempVoicePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tempvoice");
  const { toast } = useToast();

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const isAr = lang === "ar";
  const _ = (ar: string, en: string) => (lang === "ar" ? ar : en);

  const [s, setS] = useState<TVConfig | null>(null);
  const [init, setInit] = useState<TVConfig | null>(null);
  const [channels, setChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const voiceChannels = channels.filter((c) => c.type === 2);
  const textChannels = channels.filter((c) => c.type === 0 || c.type === 5);
  const categories = channels.filter((c) => c.type === 4);

  const changed = init && s ? JSON.stringify(s) !== JSON.stringify(init) : false;

  useEffect(() => {
    if (!guildId) return;
    (async () => {
      const loadStart = Date.now();
      setLoading(true);
      try {
        const ses = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const hd = { Authorization: `Bearer ${ses.token}` };
        const [chRes, roRes, cfgRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/channels`, { headers: hd }).catch(() => ({ data: [] })),
          axios.get(`/api/guilds/${guildId}/roles`, { headers: hd }).catch(() => ({ data: [] })),
          axios.get(`/api/tempvoice/${guildId}`, { headers: hd }).catch(() => ({ data: null })),
        ]);
        setChannels(Array.isArray(chRes.data) ? chRes.data : []);
        setRoles(Array.isArray(roRes.data) ? roRes.data : []);
        if (cfgRes.data) {
          setS(cfgRes.data);
          setInit(JSON.parse(JSON.stringify(cfgRes.data)));
        }
      } catch (e) {
        console.error(e);
      } finally {
        doneLoading(setLoading, loadStart);
      }
    })();
  }, [guildId]);

  const save = async () => {
    if (!guildId || !s) return;
    setSaving(true);
    try {
      const ses = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post("/api/tempvoice/update", { guildId, settings: s }, { headers: { Authorization: `Bearer ${ses.token}` } });
      setInit(JSON.parse(JSON.stringify(s)));
      toast({ title: "✅ " + _("تم الحفظ بنجاح", "Saved successfully") });
    } catch {
      toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed") });
    } finally {
      setSaving(false);
    }
  };

  const upd = (fn: (d: TVConfig) => TVConfig) => setS((p) => (p ? fn(p) : p));
  const updBtn = (key: string, patch: Partial<TVButton>) =>
    upd((d) => ({ ...d, buttons: { ...d.buttons, [key]: { ...d.buttons[key], ...patch } } }));

  if (loading || !s) return <SkeletonConfig />;
  if (readOnly) return <ReadOnlyBanner lang={lang} />;

  const labelCls = "text-[11px] font-medium mb-1.5 block";
  const inpStyle = { background: isDark ? "rgba(0,0,0,0.2)" : "#fff", border: `1px solid ${colors.border}`, color: colors.text };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-4" dir={isAr ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl" style={{ background: `${O}15` }}>
            <Mic className="w-5 h-5" style={{ color: O }} />
          </div>
          <div>
            <h1 className="text-lg font-bold">{_("الرومات الصوتية المؤقتة", "Temporary Voice")}</h1>
            <p className="text-xs" style={{ color: colors.sub }}>{_("Join-to-Create — رومات صوتية تُنشأ تلقائياً", "Join-to-Create auto voice rooms")}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={s.enabled} onCheckedChange={(v) => upd((d) => ({ ...d, enabled: v }))} className="data-[state=checked]:bg-orange-500" />
          <button
            onClick={save}
            disabled={!changed || saving}
            className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-40"
            style={{ background: O }}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {_("حفظ", "Save")}
          </button>
        </div>
      </div>

      {/* ── Section 1: Setup — where rooms live & how they start ── */}
      <p className="text-[11px] font-bold uppercase tracking-wide px-1" style={{ color: colors.sub }}>
        {_("الإعداد الأساسي", "Basic Setup")}
      </p>
      <div className="grid lg:grid-cols-2 gap-4">
        {/* ── Channels ── */}
        <Card accent>
          <Hdr icon={Hash} title={_("القنوات", "Channels")} />
          <div className="p-5 space-y-4">
            <div>
              <label className={labelCls}>🎧 {_("روم الإنشاء (Join to Create)", "Join to Create channel")}</label>
              <CustomSelect
                isDark={isDark}
                colors={colors}
                isAr={isAr}
                placeholder={_("— اختر روم صوتي —", "— select voice —")}
                searchPlaceholder={_("بحث عن روم صوتي...", "Search voice channels...")}
                value={s.joinToCreateChannelId}
                onChange={(val) => upd((d) => ({ ...d, joinToCreateChannelId: val }))}
                options={voiceChannels.map((c) => ({
                  value: c.id,
                  label: c.name,
                  icon: <span className="text-sm">🔊</span>,
                }))}
              />
            </div>
            <div>
              <label className={labelCls}><FolderTree className="w-3 h-3 inline" /> {_("كاتيجوري الرومات", "Rooms category")}</label>
              <CustomSelect
                isDark={isDark}
                colors={colors}
                isAr={isAr}
                placeholder={_("— اختر كاتيجوري —", "— select category —")}
                searchPlaceholder={_("بحث عن كاتيجوري...", "Search categories...")}
                value={s.categoryId}
                onChange={(val) => upd((d) => ({ ...d, categoryId: val }))}
                options={categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                  icon: <FolderTree className="w-4 h-4" style={{ color: colors.sub }} />,
                }))}
              />
            </div>
            <div>
              <label className={labelCls}><LayoutPanelTop className="w-3 h-3 inline" /> {_("روم إرسال البانل (نصي)", "Panel text channel")}</label>
              <CustomSelect
                isDark={isDark}
                colors={colors}
                isAr={isAr}
                placeholder={_("— اختر قناة نصية —", "— select text —")}
                searchPlaceholder={_("بحث عن قناة...", "Search channels...")}
                value={s.panelChannelId}
                onChange={(val) => upd((d) => ({ ...d, panelChannelId: val }))}
                options={textChannels.map((c) => ({
                  value: c.id,
                  label: `#${c.name}`,
                  icon: <Hash className="w-4 h-4" style={{ color: colors.sub }} />,
                }))}
              />
            </div>
          </div>
        </Card>

        {/* ── Default room settings ── */}
        <Card>
          <Hdr icon={Sliders} title={_("الإعدادات الافتراضية للروم", "Default room settings")} />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{_("الحد الأقصى (0 = بلا حد)", "User limit (0 = none)")}</label>
                <Inp type="number" min={0} max={99} value={s.defaults.userLimit} style={inpStyle}
                  onChange={(e: any) => upd((d) => ({ ...d, defaults: { ...d.defaults, userLimit: Math.max(0, Math.min(99, +e.target.value || 0)) } }))} />
              </div>
              <div>
                <label className={labelCls}>{_("جودة الصوت (Bitrate)", "Bitrate")}</label>
                <CustomSelect
                  isDark={isDark}
                  colors={colors}
                  isAr={isAr}
                  searchable={false}
                  value={String(s.defaults.bitrate)}
                  onChange={(val) => upd((d) => ({ ...d, defaults: { ...d.defaults, bitrate: +val } }))}
                  options={[64000, 96000, 128000, 256000, 384000].map((b) => ({
                    value: String(b),
                    label: `${b / 1000} kbps`,
                  }))}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>{_("قالب الاسم — {user}", "Name template — {user}")}</label>
              <Inp value={s.defaults.nameTemplate} style={inpStyle}
                onChange={(e: any) => upd((d) => ({ ...d, defaults: { ...d.defaults, nameTemplate: e.target.value } }))} />
            </div>
            <TRow icon={Shield} label={_("يبدأ الروم مقفلاً", "Start locked")} checked={s.defaults.locked} isAr={isAr}
              onChange={(v) => upd((d) => ({ ...d, defaults: { ...d.defaults, locked: v } }))} />
          </div>
        </Card>
      </div>

      {/* ── Section 2: Design — the panel embed & how it looks ── */}
      <p className="text-[11px] font-bold uppercase tracking-wide px-1 pt-2" style={{ color: colors.sub }}>
        {_("تصميم اللوحة والمعاينة", "Panel Design & Preview")}
      </p>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* ── Embed design ── */}
        <Card>
          <Hdr icon={Palette} title={_("تصميم اللوحة (Embed)", "Panel design (Embed)")} />
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <div>
                <label className={labelCls}>{_("العنوان", "Title")}</label>
                <Inp value={s.embed.title} style={inpStyle} onChange={(e: any) => upd((d) => ({ ...d, embed: { ...d.embed, title: e.target.value } }))} />
              </div>
              <div>
                <label className={labelCls}>{_("اللون", "Color")}</label>
                <CP value={s.embed.color} onChange={(v) => upd((d) => ({ ...d, embed: { ...d.embed, color: v } }))} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{_("الوصف", "Description")}</label>
              <TA rows={3} value={s.embed.description} style={inpStyle} onChange={(e: any) => upd((d) => ({ ...d, embed: { ...d.embed, description: e.target.value } }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{_("صورة مصغّرة (Thumbnail)", "Thumbnail URL")}</label>
                <Inp value={s.embed.thumbnail} style={inpStyle} placeholder="https://..." onChange={(e: any) => upd((d) => ({ ...d, embed: { ...d.embed, thumbnail: e.target.value } }))} />
              </div>
              <div>
                <label className={labelCls}>{_("بانر (Banner)", "Banner URL")}</label>
                <Inp value={s.embed.banner} style={inpStyle} placeholder="https://..." onChange={(e: any) => upd((d) => ({ ...d, embed: { ...d.embed, banner: e.target.value } }))} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{_("الفوتر", "Footer")}</label>
              <Inp value={s.embed.footer} style={inpStyle} onChange={(e: any) => upd((d) => ({ ...d, embed: { ...d.embed, footer: e.target.value } }))} />
            </div>
          </div>
        </Card>

        {/* ── Live preview ── */}
        <Card accent>
          <Hdr icon={Eye} title={_("معاينة مباشرة", "Live preview")} />
          <div className="p-5 space-y-3">
            <EP color={s.embed.color} title={s.embed.title} description={s.embed.description}
              thumbnail={s.embed.thumbnail} footer={s.embed.footer} isDark={isDark} isAr={isAr} />
            <div className="flex flex-wrap gap-1.5">
              {[...CONTROL_BTN_KEYS, ...MUSIC_BTN_KEYS].filter((k) => s.buttons[k]?.enabled).map((k) => (
                <span key={k} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                  style={{ background: isDark ? "#1e1f22" : "#e6e8ea", color: colors.text }}>
                  <span>{s.buttons[k]?.emoji}</span>{s.buttons[k]?.label}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Section 3: Behavior — buttons, messages & access control ── */}
      <p className="text-[11px] font-bold uppercase tracking-wide px-1 pt-2" style={{ color: colors.sub }}>
        {_("الأزرار والرسائل والصلاحيات", "Buttons, Messages & Access")}
      </p>

      {/* ── Buttons customization ── */}
      <Card>
        <Hdr icon={MousePointerClick} title={_("تخصيص الأزرار", "Buttons")} />
        <div className="p-5 space-y-2">
          {CONTROL_BTN_KEYS.map((k) => (
            <BtnRow key={k} k={k} btn={s.buttons[k]} updBtn={updBtn} isDark={isDark} colors={colors} inpStyle={inpStyle} />
          ))}
          <div className="pt-3 mt-2 border-t" style={{ borderColor: colors.border }}>
            <p className="text-[11px] mb-2" style={{ color: colors.sub }}>🎵 {_("أزرار الموسيقى (قريباً)", "Music buttons (soon)")}</p>
            {MUSIC_BTN_KEYS.map((k) => (
              <BtnRow key={k} k={k} btn={s.buttons[k]} updBtn={updBtn} isDark={isDark} colors={colors} inpStyle={inpStyle} soon />
            ))}
          </div>
        </div>
      </Card>


      {/* ── Messages ── */}
      <Card>
        <Hdr icon={MessageCircle} title={_("الرسائل", "Messages")} />
        <div className="p-5 grid md:grid-cols-2 gap-3">
          {([
            ["created", _("إنشاء الروم", "Room created")],
            ["deleted", _("حذف الروم", "Room deleted")],
            ["noPermission", _("لا صلاحية", "No permission")],
            ["transferred", _("نقل الملكية", "Ownership transferred")],
            ["limitChanged", _("تغيير الحد", "Limit changed")],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className={labelCls}>{label}</label>
              <Inp value={(s.messages as any)[key]} style={inpStyle}
                onChange={(e: any) => upd((d) => ({ ...d, messages: { ...d.messages, [key]: e.target.value } }))} />
            </div>
          ))}
        </div>
      </Card>

      {/* ── Permissions ── */}
      <Card>
        <Hdr icon={Shield} title={_("الصلاحيات", "Permissions")} />
        <div className="p-5 space-y-4">
          <div className="flex gap-2">
            {([
              ["everyone", _("الجميع", "Everyone")],
              ["roles", _("رتب محددة", "Specific roles")],
              ["owner", _("المالك فقط", "Owner only")],
            ] as const).map(([mode, label]) => (
              <button key={mode} onClick={() => upd((d) => ({ ...d, permissions: { ...d.permissions, mode } }))}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all"
                style={{
                  background: s.permissions.mode === mode ? O : (isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5"),
                  color: s.permissions.mode === mode ? "#fff" : colors.text,
                  border: `1px solid ${colors.border}`,
                }}>
                {label}
              </button>
            ))}
          </div>
          {s.permissions.mode === "roles" && (
            <RolePicker allRoles={roles as any} selectedIds={s.permissions.allowedRoleIds}
              onChange={(ids) => upd((d) => ({ ...d, permissions: { ...d.permissions, allowedRoleIds: ids } }))}
              placeholder={_("اختر الرتب المسموح لها...", "Select allowed roles...")} />
          )}
        </div>
      </Card>
    </div>
  );
}

interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

/* ---------------------------------------------------------------------- */
/*  CustomSelect — branded combobox replacing native <select> elements.   */
/*  Unified 1:1 with the Server Logs / Scheduler pages: same sizing,      */
/*  spacing, motion and interaction. Only the theming plumbing differs    */
/*  here (colors/isDark props instead of --app-* CSS vars), since this    */
/*  page doesn't use that variable system.                                */
/* ---------------------------------------------------------------------- */
function CustomSelect({
  value,
  onChange,
  options,
  isDark,
  colors,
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
  isDark: boolean;
  colors: any;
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
    const panelHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < panelHeight && rect.top > panelHeight;
    setCoords({
      top: openUpward ? rect.top - panelHeight - 8 : rect.bottom + 8,
      left: rect.left,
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
    if (!open) setQuery("");
  }, [open, searchable]);

  // Theming bridge: this page passes colors/isDark instead of using
  // --app-* CSS vars, but the resulting visual values match 1:1.
  const surfaceHoverBg = isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5";
  const surfaceBg = isDark ? "#1c1c1c" : "#ffffff";
  const optionHoverBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`group w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none transition-all
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        style={{
          background: surfaceHoverBg,
          color: colors.text,
          borderColor: open ? O : colors.border,
          boxShadow: open ? `0 0 0 2px ${O}26` : "none",
        }}
        onMouseEnter={(e) => { if (!disabled && !open) e.currentTarget.style.borderColor = `${O}80`; }}
        onMouseLeave={(e) => { if (!open) e.currentTarget.style.borderColor = colors.border; }}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.icon}
          <span className="truncate" style={{ color: selected ? colors.text : colors.sub, fontWeight: selected ? 600 : 400 }}>
            {selected ? selected.label : (placeholder ?? "")}
          </span>
        </span>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform duration-200"
          style={{ color: open ? O : colors.sub, transform: open ? "rotate(180deg)" : "none" }}
        />
      </button>

      {open &&
        createPortal(
          <AnimatePresence>
            <motion.div
              ref={panelRef}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                width: coords.width,
                zIndex: 9999,
                background: surfaceBg,
                border: `1px solid ${colors.border}`,
              }}
              className="rounded-2xl shadow-2xl shadow-black/30 overflow-hidden flex flex-col"
            >
              {searchable && (
                <div className="p-2 flex-shrink-0" style={{ borderBottom: `1px solid ${colors.border}` }}>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3" style={{ color: colors.sub }} />
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchPlaceholder ?? (isAr ? "بحث..." : "Search...")}
                      className="w-full rounded-lg pl-9 pr-3 py-2 text-sm outline-none"
                      style={{
                        background: surfaceHoverBg,
                        border: `1px solid ${colors.border}`,
                        color: colors.text,
                        textAlign: isAr ? "right" : "left",
                        paddingRight: isAr ? "0.75rem" : undefined,
                        paddingLeft: isAr ? "2.25rem" : undefined,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="overflow-y-auto py-1.5 px-1.5 max-h-[260px]">
                {filtered.length === 0 ? (
                  <div className="px-3 py-6 text-center text-xs" style={{ color: colors.sub }}>
                    {emptyLabel ?? (isAr ? "لا توجد نتائج" : "No results found")}
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value || "__none__"}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => {
                          if (opt.disabled) return;
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors mb-0.5"
                        style={{
                          background: isSelected ? O : "transparent",
                          color: isSelected ? "#fff" : colors.text,
                          opacity: opt.disabled ? 0.4 : 1,
                          cursor: opt.disabled ? "not-allowed" : "pointer",
                          textAlign: isAr ? "right" : "left",
                        }}
                        onMouseEnter={(e) => { if (!isSelected && !opt.disabled) e.currentTarget.style.background = optionHoverBg; }}
                        onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = "transparent"; }}
                      >
                        <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
                          {opt.icon}
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 flex-shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

function BtnRow({ k, btn, updBtn, isDark, colors, inpStyle, soon }: {
  k: string; btn: TVButton; updBtn: (k: string, p: Partial<TVButton>) => void;
  isDark: boolean; colors: any; inpStyle: any; soon?: boolean;
}) {
  if (!btn) return null;
  return (
    <div className="flex items-center gap-2">
      <Switch checked={btn.enabled} onCheckedChange={(v) => updBtn(k, { enabled: v })} className="data-[state=checked]:bg-orange-500 shrink-0" />
      <input value={btn.emoji} onChange={(e) => updBtn(k, { emoji: e.target.value })}
        className="w-12 h-9 text-center rounded-lg text-sm outline-none shrink-0" style={inpStyle} />
      <input value={btn.label} onChange={(e) => updBtn(k, { label: e.target.value })}
        className="flex-1 h-9 rounded-lg px-3 text-sm outline-none" style={inpStyle}
        placeholder={BTN_LABELS_AR[k]} />
      {soon && <span className="text-[10px] shrink-0" style={{ color: colors.sub }}>🔒</span>}
    </div>
  );
}