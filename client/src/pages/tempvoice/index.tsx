import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import {
  Mic, Hash, FolderTree, LayoutPanelTop, Palette,
  MousePointerClick, MessageCircle, Sliders, Shield, Eye,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme, type AppColors } from "@/lib/use-app-theme";
import { BRAND_ORANGE } from "@/lib/brand";
import { Switch } from "@/components/ui/switch";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect } from "@/components/ui/custom-select";
import { Card, Hdr, Inp, TA, CP, EP, TRow } from "../Welcome/components/UI";
import { RolePicker } from "../autorole/components/RolePicker";
import {
  TVConfig, TVButton, CONTROL_BTN_KEYS, MUSIC_BTN_KEYS, BTN_LABELS_AR,
  defaultTVConfig, normalizeTVConfig,
} from "./constants";

export default function TempVoicePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tempvoice");
  const { toast } = useToast();
  const { isAr, _ } = useTranslation();

  const [saving, setSaving] = useState(false);

  const {
    data: s, setData: setS, initial, loading: configLoading, commit: commitConfig,
  } = useGuildConfig<TVConfig>({
    endpoint: `/tempvoice/${guildId}`,
    defaultData: defaultTVConfig,
    enabled: Boolean(guildId),
    normalize: normalizeTVConfig,
  });
  const { dirty: changed, commit: commitDirty } = useDirtyState(s, initial);

  const { roles, channels, loading: guildDataLoading } = useGuildData(guildId);
  const voiceChannels = useMemo(() => channels.filter((c) => Number(c.type) === 2), [channels]);
  const textChannels = useMemo(() => channels.filter((c) => Number(c.type) === 0 || Number(c.type) === 5), [channels]);
  const categories = useMemo(() => channels.filter((c) => Number(c.type) === 4), [channels]);

  const save = async () => {
    if (!guildId || readOnly) return;
    setSaving(true);
    try {
      await api.post("/tempvoice/update", { guildId, settings: s });
      commitConfig(s);
      commitDirty(s);
      toast({ title: "✅ " + _("تم الحفظ بنجاح", "Saved successfully") });
    } catch {
      toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed") });
    } finally {
      setSaving(false);
    }
  };
  const reset = () => { if (initial) setS(() => initial); };

  const upd = (fn: (d: TVConfig) => TVConfig) => setS((p) => fn(p));
  const updBtn = (key: string, patch: Partial<TVButton>) =>
    upd((d) => ({ ...d, buttons: { ...d.buttons, [key]: { ...d.buttons[key], ...patch } } }));

  if (configLoading || guildDataLoading) return <PageShell maxWidth="5xl" loading />;

  const labelCls = "text-[11px] font-medium mb-1.5 block";
  const inpStyle = { background: isDark ? "rgba(0,0,0,0.2)" : "#fff", border: `1px solid ${colors.border}`, color: colors.text };

  return (
    <PageShell maxWidth="5xl">
      <PageHeader
        icon={<Mic className="w-5 h-5" />}
        title={_("الرومات الصوتية المؤقتة", "Temporary Voice")}
        description={_("Join-to-Create — رومات صوتية تُنشأ تلقائياً", "Join-to-Create auto voice rooms")}
        actions={
          <Switch checked={s.enabled} disabled={readOnly} onCheckedChange={(v) => upd((d) => ({ ...d, enabled: v }))} className="data-[state=checked]:bg-orange-500" />
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <p className="text-[11px] font-bold uppercase tracking-wide px-1" style={{ color: colors.sub }}>
        {_("الإعداد الأساسي", "Basic Setup")}
      </p>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card accent>
          <Hdr icon={Hash} title={_("القنوات", "Channels")} />
          <div className="p-5 space-y-4">
            <div>
              <label className={labelCls}>🎧 {_("روم الإنشاء (Join to Create)", "Join to Create channel")}</label>
              <CustomSelect
                placeholder={_("— اختر روم صوتي —", "— select voice —")}
                searchPlaceholder={_("بحث عن روم صوتي...", "Search voice channels...")}
                value={s.joinToCreateChannelId}
                onChange={(val) => upd((d) => ({ ...d, joinToCreateChannelId: val }))}
                options={voiceChannels.map((c) => ({ value: c.id, label: c.name, icon: <span className="text-sm">🔊</span> }))}
              />
            </div>
            <div>
              <label className={labelCls}><FolderTree className="w-3 h-3 inline" /> {_("كاتيجوري الرومات", "Rooms category")}</label>
              <CustomSelect
                placeholder={_("— اختر كاتيجوري —", "— select category —")}
                searchPlaceholder={_("بحث عن كاتيجوري...", "Search categories...")}
                value={s.categoryId}
                onChange={(val) => upd((d) => ({ ...d, categoryId: val }))}
                options={categories.map((c) => ({ value: c.id, label: c.name, icon: <FolderTree className="w-4 h-4" style={{ color: colors.sub }} /> }))}
              />
            </div>
            <div>
              <label className={labelCls}><LayoutPanelTop className="w-3 h-3 inline" /> {_("روم إرسال البانل (نصي)", "Panel text channel")}</label>
              <CustomSelect
                placeholder={_("— اختر قناة نصية —", "— select text —")}
                searchPlaceholder={_("بحث عن قناة...", "Search channels...")}
                value={s.panelChannelId}
                onChange={(val) => upd((d) => ({ ...d, panelChannelId: val }))}
                options={textChannels.map((c) => ({ value: c.id, label: `#${c.name}`, icon: <Hash className="w-4 h-4" style={{ color: colors.sub }} /> }))}
              />
            </div>
          </div>
        </Card>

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
                  searchable={false}
                  value={String(s.defaults.bitrate)}
                  onChange={(val) => upd((d) => ({ ...d, defaults: { ...d.defaults, bitrate: +val } }))}
                  options={[64000, 96000, 128000, 256000, 384000].map((b) => ({ value: String(b), label: `${b / 1000} kbps` }))}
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

      <p className="text-[11px] font-bold uppercase tracking-wide px-1 pt-2" style={{ color: colors.sub }}>
        {_("تصميم اللوحة والمعاينة", "Panel Design & Preview")}
      </p>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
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

      <p className="text-[11px] font-bold uppercase tracking-wide px-1 pt-2" style={{ color: colors.sub }}>
        {_("الأزرار والرسائل والصلاحيات", "Buttons, Messages & Access")}
      </p>

      <Card>
        <Hdr icon={MousePointerClick} title={_("تخصيص الأزرار", "Buttons")} />
        <div className="p-5 space-y-2">
          {CONTROL_BTN_KEYS.map((k) => (
            <BtnRow key={k} k={k} btn={s.buttons[k]} updBtn={updBtn} colors={colors} inpStyle={inpStyle} />
          ))}
          <div className="pt-3 mt-2 border-t" style={{ borderColor: colors.border }}>
            <p className="text-[11px] mb-2" style={{ color: colors.sub }}>🎵 {_("أزرار الموسيقى (قريباً)", "Music buttons (soon)")}</p>
            {MUSIC_BTN_KEYS.map((k) => (
              <BtnRow key={k} k={k} btn={s.buttons[k]} updBtn={updBtn} colors={colors} inpStyle={inpStyle} soon />
            ))}
          </div>
        </div>
      </Card>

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
                  background: s.permissions.mode === mode ? BRAND_ORANGE : (isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5"),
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

      {!readOnly && <SaveBar dirty={changed} saving={saving} onSave={save} onReset={reset} />}
    </PageShell>
  );
}

function BtnRow({ k, btn, updBtn, colors, inpStyle, soon }: {
  k: string; btn: TVButton; updBtn: (k: string, p: Partial<TVButton>) => void;
  colors: AppColors; inpStyle: any; soon?: boolean;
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
