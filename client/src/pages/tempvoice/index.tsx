import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import { Plus, ChevronDown, Loader2 } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { AlertOctagon, Ban, CheckCircle, Crown, Eye, FolderTree, Footprints, Ghost, Globe, Hash, Lock, Mail, MailMinus, MessageCircle, MessageSquare, Mic, Pencil, RefreshCw, RotateCcw, Send, Signal, Smile, Unlock, UserMinus, UserPlus, UserX, Users, Volume2 } from "@/components/ui/glass-icons";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useGate } from "@/hooks/use-premium-gates";
import { PageShell, PageHeader, SaveBar, SubTabs, ProLockedArea } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect } from "@/components/ui/custom-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { EmojiPickerContent } from "@/components/ui/emoji-picker-content";
import {
  EmbedEditor,
  type EmbedData,
} from "@/components/embed-editor/EmbedEditor";
import {
  TVConfig,
  TVButton,
  ACTION_BUTTON_ROWS,
  ALL_BUTTON_DEFS,
  defaultTVConfig,
  normalizeTVConfig,
} from "./constants";

// Helper to render standard unicode emojis or custom Discord server emojis
function renderEmoji(emojiStr?: string) {
  if (!emojiStr) return null;
  const match = emojiStr.match(/^<(a)?:([a-zA-Z0-9_]+):([0-9]+)>$/);
  if (match) {
    const isAnimated = Boolean(match[1]);
    const id = match[3];
    const ext = isAnimated ? "gif" : "png";
    return (
      <img
        src={`https://cdn.discordapp.com/emojis/${id}.${ext}`}
        alt={match[2]}
        className="w-4 h-4 object-contain inline-block"
      />
    );
  }
  return <span className="text-sm">{emojiStr}</span>;
}

export default function TempVoicePage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_tempvoice");
  const { toast } = useToast();
  const { isAr, t } = useTranslation();
  // Custom control panel is admin-gated (dormant in default mode — no fallback lock).
  const { locked: panelLocked } = useGate("tempvoice", "tempvoice.panel");

  const [saving, setSaving] = useState(false);
  const [sendingPanel, setSendingPanel] = useState(false);
  const [activeTab, setActiveTab] = useState<"channels" | "panel">("channels");

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);
  const [isDeletingChannel, setIsDeletingChannel] = useState(false);
  const [categoryMode, setCategoryMode] = useState<"existing" | "new">("new");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [newChannelName, setNewChannelName] = useState("Join To Create");
  const [newCategoryName, setNewCategoryName] = useState("TempVoice Category");

  const [editingBtnKey, setEditingBtnKey] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [btnForm, setBtnForm] = useState<{
    enabled: boolean;
    showText: boolean;
    label: string;
    emoji: string;
  }>({ enabled: true, showText: true, label: "", emoji: "" });

  const {
    data: s,
    setData: setS,
    initial,
    loading: configLoading,
    commit: commitConfig,
    reload,
  } = useGuildConfig<TVConfig>({
    endpoint: `/tempvoice/${guildId}`,
    defaultData: defaultTVConfig,
    enabled: Boolean(guildId),
    normalize: normalizeTVConfig,
  });

  const { dirty: changed, commit: commitDirty } = useDirtyState(s, initial);
  const { channels, loading: guildDataLoading, reload: reloadGuildData } = useGuildData(guildId);

  const voiceChannels = useMemo(
    () => channels.filter((c) => Number(c.type) === 2),
    [channels]
  );
  const textChannels = useMemo(
    () => channels.filter((c) => Number(c.type) === 0 || Number(c.type) === 5),
    [channels]
  );
  const categories = useMemo(
    () => channels.filter((c) => Number(c.type) === 4),
    [channels]
  );

  const save = async () => {
    if (!guildId || readOnly) return;
    setSaving(true);
    try {
      await api.post("/tempvoice/update", { guildId, settings: s });
      commitConfig(s);
      commitDirty(s);
      toast({ title: "✅ " + (isAr ? "تم حفظ التغييرات بنجاح" : "Saved successfully") });
    } catch {
      toast({ variant: "destructive", title: isAr ? "فشل الحفظ" : "Save failed" });
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    if (initial) setS(() => initial);
  };

  const upd = (fn: (d: TVConfig) => TVConfig) => setS((p) => fn(p));

  // EmbedData adapter for EmbedEditor component
  const embedData: EmbedData = useMemo(
    () => ({
      mode: s.embed?.mode,
      content: s.embed?.content || "",
      title: s.embed?.title ?? "Temp Voice Control Panel",
      description:
        s.embed?.description ??
        "Use the buttons below to manage your temporary voice channel.",
      color: s.embed?.color || "#5865F2",
      thumbnailUrl: s.embed?.thumbnail || "",
      imageUrl: s.embed?.banner || "",
      footerText: s.embed?.footer || "Click a button to get started",
      authorName: s.embed?.authorName || "",
      authorIconUrl: s.embed?.authorIconUrl || "",
      authorUrl: s.embed?.authorUrl || "",
      titleUrl: s.embed?.titleUrl || "",
      fields: s.embed?.fields || [],
      showTimestamp: s.embed?.showTimestamp || false,
      isComponentsV2: s.embed?.isComponentsV2 !== false,
      componentsV2: s.embed?.componentsV2,
    }),
    [s.embed]
  );

  const handleEmbedChange = (newEmbed: EmbedData) => {
    upd((d) => ({
      ...d,
      embed: {
        ...d.embed,
        mode: newEmbed.mode,
        content: newEmbed.content || "",
        title: newEmbed.title || "",
        description: newEmbed.description || "",
        color: newEmbed.color || "#5865F2",
        thumbnail: newEmbed.thumbnailUrl || "",
        banner: newEmbed.imageUrl || "",
        footer: newEmbed.footerText || "",
        authorName: newEmbed.authorName || "",
        authorIconUrl: newEmbed.authorIconUrl || "",
        authorUrl: newEmbed.authorUrl || "",
        titleUrl: newEmbed.titleUrl || "",
        fields: newEmbed.fields || [],
        showTimestamp: newEmbed.showTimestamp,
        isComponentsV2: newEmbed.isComponentsV2,
        componentsV2: newEmbed.componentsV2,
      },
    }));
  };

  // Calculate approximate total size for counter
  const calculateEmbedSize = () => {
    let sz = 0;
    if (s.embed?.title) sz += s.embed.title.length;
    if (s.embed?.description) sz += s.embed.description.length;
    if (s.embed?.footer) sz += s.embed.footer.length;
    if (s.embed?.authorName) sz += s.embed.authorName.length;
    if (s.embed?.fields) {
      for (const f of s.embed.fields) {
        sz += (f.name?.length || 0) + (f.value?.length || 0);
      }
    }
    return sz;
  };

  // Button Modal Handlers
  const handleOpenEditButton = (key: string) => {
    const btnDef = ALL_BUTTON_DEFS.find((b) => b.key === key);
    const existing = s.buttons[key];
    setEditingBtnKey(key);
    setShowEmojiPicker(false);
    setBtnForm({
      enabled: existing?.enabled ?? true,
      showText: existing?.showText ?? true,
      label: existing?.label || (isAr ? btnDef?.labelAr : btnDef?.labelEn) || key,
      emoji: existing?.emoji || btnDef?.emoji || "✏️",
    });
  };

  const handleSaveButtonModal = () => {
    if (!editingBtnKey) return;
    upd((d) => ({
      ...d,
      buttons: {
        ...d.buttons,
        [editingBtnKey]: {
          ...d.buttons[editingBtnKey],
          enabled: btnForm.enabled,
          showText: btnForm.showText,
          label: btnForm.label,
          emoji: btnForm.emoji,
        },
      },
    }));
    setEditingBtnKey(null);
    toast({ title: isAr ? "تم تحديث الزر" : "Button updated" });
  };

  // Create Channel Modal Handler
  const handleCreateChannelSubmit = async () => {
    if (!guildId || readOnly) return;
    if (!newChannelName.trim()) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى كتابة اسم القناة" : "Please provide a channel name",
      });
      return;
    }
    if (categoryMode === "existing" && !selectedCategoryId) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى اختيار القسم" : "Please select a category",
      });
      return;
    }
    if (categoryMode === "new" && !newCategoryName.trim()) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى كتابة اسم القسم" : "Please provide a category name",
      });
      return;
    }

    setIsCreatingChannel(true);
    try {
      const res = await api.post("/tempvoice/create-channel", {
        guildId,
        channelName: newChannelName.trim(),
        categoryId: categoryMode === "existing" ? selectedCategoryId : undefined,
        categoryName: categoryMode === "new" ? newCategoryName.trim() : undefined,
      });

      if (res.data?.config) {
        setS(res.data.config);
        commitConfig(res.data.config);
        commitDirty(res.data.config);
      }
      await reloadGuildData();
      setIsCreateModalOpen(false);
      toast({
        title: isAr
          ? "✅ تم إنشاء وتفعيل الروم المؤقت في ديسكورد بنجاح"
          : "✅ Temporary Voice Channel created and configured in Discord",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "فشل إنشاء القناة" : "Failed to create channel",
        description:
          err.response?.data?.error || err.message || (isAr ? "حدث خطأ غير متوقع" : "An unexpected error occurred"),
      });
    } finally {
      setIsCreatingChannel(false);
    }
  };

  // Delete Channel Handler
  const handleDeleteChannel = async () => {
    if (!guildId || readOnly) return;
    setIsDeletingChannel(true);
    try {
      const res = await api.post("/tempvoice/delete-channel", {
        guildId,
        deleteFromDiscord: true,
      });
      if (res.data?.config) {
        setS(res.data.config);
        commitConfig(res.data.config);
        commitDirty(res.data.config);
      }
      await reloadGuildData();
      toast({
        title: isAr ? "تم حذف وتفكيك الروم المؤقت" : "Temporary voice channel removed",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: isAr ? "خطأ في حذف الروم" : "Failed to remove channel",
        description: err.response?.data?.error || err.message,
      });
    } finally {
      setIsDeletingChannel(false);
    }
  };

  // Send Panel Handler
  const handleSendInterface = async () => {
    if (!s.panelChannelId) {
      toast({
        variant: "destructive",
        title: isAr ? "اختر قناة نصية أولاً" : "Please select a channel first",
      });
      return;
    }
    setSendingPanel(true);
    try {
      await api.post("/tempvoice/update", { guildId, settings: s });
      commitConfig(s);
      commitDirty(s);
      toast({
        title: isAr
          ? "✅ تم إرسال لوحة التحكم بنجاح"
          : "✅ Control Panel sent successfully",
      });
    } catch {
      toast({
        variant: "destructive",
        title: isAr ? "فشل إرسال اللوحة" : "Failed to send panel",
      });
    } finally {
      setSendingPanel(false);
    }
  };

  // Reset Panel Handler
  const handleResetPanel = () => {
    upd((d) => ({
      ...d,
      embed: { ...defaultTVConfig.embed },
      buttons: { ...defaultTVConfig.buttons },
    }));
    toast({
      title: isAr
        ? "تم إعادة ضبط اللوحة إلى الإعدادات الافتراضية"
        : "Panel settings reverted to defaults",
    });
  };

  if (configLoading || guildDataLoading) return <PageShell loading />;

  const editingBtnDef = ALL_BUTTON_DEFS.find((b) => b.key === editingBtnKey);
  const configuredChannelCount = s.joinToCreateChannelId ? 1 : 0;

  return (
    <PageShell>
      {/* Top Page Header */}
      <PageHeader
        title="Temp Voice"
        description="Configure temporary voice channels for your server"
        actions={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => reload()}
            className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* Navigation SubTabs */}
      <div className="mb-6 border-b border-border">
        <SubTabs
          tabs={[
            { key: "channels", label: "Channels" },
            { key: "panel", label: "Panel" },
          ]}
          active={activeTab}
          onChange={(k) => setActiveTab(k as "channels" | "panel")}
        />
      </div>

      {/* ================= CHANNELS TAB ================= */}
      {activeTab === "channels" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-semibold text-foreground tracking-tight">
                  Temporary Voice Channels
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {configuredChannelCount} channels configured
                </p>
              </div>
              <Button
                onClick={() => setIsCreateModalOpen(true)}
                disabled={readOnly}
                className="bg-foreground text-background hover:opacity-90 font-medium px-3 sm:px-4 py-2 rounded-xl text-sm flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Channel
              </Button>
            </div>

            {/* Channels Table */}
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary text-[11px] font-bold text-muted-foreground tracking-wider">
                    <th className="py-3.5 px-4 uppercase">Channel Name</th>
                    <th className="py-3.5 px-4 uppercase">Category</th>
                    <th className="py-3.5 px-4 uppercase">Created At</th>
                    <th className="py-3.5 px-4 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {s.joinToCreateChannelId ? (
                    <tr className="hover:bg-muted">
                      <td className="py-4 px-4 font-medium text-foreground flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-muted-foreground" />
                        {voiceChannels.find((c) => c.id === s.joinToCreateChannelId)
                          ?.name || "Join To Create"}
                      </td>
                      <td className="py-4 px-4 text-muted-foreground">
                        {categories.find((c) => c.id === s.categoryId)?.name ||
                          "TempVoice Category"}
                      </td>
                      <td className="py-4 px-4 text-muted-foreground">Configured</td>
                      <td className="py-4 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isDeletingChannel || readOnly}
                          onClick={handleDeleteChannel}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg h-8 w-8"
                          title={isAr ? "حذف الروم المؤقت" : "Delete temporary voice channel"}
                        >
                          {isDeletingChannel ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-12 text-center text-muted-foreground bg-card"
                      >
                        <p className="text-sm font-medium">
                          No temporary voice channels configured yet
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= PANEL TAB ================= */}
      {activeTab === "panel" && (
        <ProLockedArea locked={panelLocked} plan="PRO" feature="لوحة التحكم المخصصة">
        <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* Main Interface Embed Editor Column */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground tracking-tight">
                    Interface Embed
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Customize the embed message for the temporary voice interface
                  </p>
                </div>
                <div className="text-[10px] font-bold text-muted-foreground tracking-wider">
                  SIZE {calculateEmbedSize()}/6000
                </div>
              </div>

              {/* Embed Editor Component with Attached Discord Action Buttons */}
              <div>
                <EmbedEditor
                  value={embedData}
                  onChange={handleEmbedChange}
                  config={{
                    isAr: Boolean(isAr),
                    showContent: false,
                    showAuthor: true,
                    showThumbnail: true,
                    showImage: true,
                    showFooter: true,
                    showFields: true,
                    mode: "container-v2",
                  }}
                >
                  {/* Interactive Discord Action Buttons Grid */}
                  <div className="space-y-2 pt-1">
                    {ACTION_BUTTON_ROWS.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 sm:gap-2"
                      >
                        {row.map((btnDef) => {
                          const btnState = s.buttons[btnDef.key];
                          const isEnabled = btnState?.enabled ?? true;
                          const showText = btnState?.showText ?? true;
                          const labelText =
                            btnState?.label || (isAr ? btnDef.labelAr : btnDef.labelEn);
                          const currentEmoji = btnState?.emoji || btnDef.emoji;

                          return (
                            <button
                              key={btnDef.key}
                              type="button"
                              onClick={() => handleOpenEditButton(btnDef.key)}
                              disabled={readOnly}
                              className={`flex min-w-0 items-center justify-center gap-1 px-1.5 sm:px-2 py-2 rounded-lg text-[10px] sm:text-xs font-semibold border select-none ${
                                isEnabled
                                  ? "bg-secondary border-border text-secondary-foreground"
                                  : "bg-muted border-border text-muted-foreground opacity-60"
                              }`}
                            >
                              {renderEmoji(currentEmoji)}
                              {showText && (
                                <span className="truncate">{labelText}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </EmbedEditor>
              </div>
            </div>
          </div>

          {/* Right Sidebar Column */}
          <div className="space-y-6">
            {/* Send Interface Card */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
              <h3 className="text-base font-semibold text-foreground">
                Send Interface
              </h3>
              <div className="space-y-3">
                <CustomSelect
                  placeholder="Select channel..."
                  searchPlaceholder="Search text channels..."
                  value={s.panelChannelId}
                  onChange={(val) => upd((d) => ({ ...d, panelChannelId: val }))}
                  options={textChannels.map((c) => ({
                    value: c.id,
                    label: `#${c.name}`,
                    icon: <Hash className="w-4 h-4 text-muted-foreground" />,
                  }))}
                />
                <Button
                  onClick={handleSendInterface}
                  disabled={sendingPanel || readOnly}
                  className="w-full bg-foreground text-background hover:opacity-90 font-medium py-2.5 rounded-xl flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {sendingPanel ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>

            {/* Reset Panel Card */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-foreground">Reset Panel</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Revert all panel settings to their default values
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleResetPanel}
                disabled={readOnly}
                className="w-full border-border bg-secondary hover:bg-muted text-secondary-foreground hover:text-foreground font-medium py-2.5 rounded-xl transition-none"
              >
                Revert to Default
              </Button>
            </div>
          </div>
        </div>
        </ProLockedArea>
      )}

      {/* ================= MODAL 1: Create Temp Voice Channel ================= */}
      <Dialog
        open={isCreateModalOpen}
        onOpenChange={(op) => !isCreatingChannel && setIsCreateModalOpen(op)}
      >
        <DialogContent className="bg-popover border-border text-popover-foreground w-[calc(100vw-2rem)] max-w-md p-4 sm:p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold text-foreground">
              {isAr ? "إنشاء روم صوتي مؤقت" : "Create Temp Voice Channel"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {isAr
                ? "إنشاء قناة صوتية في ديسكورد لتوليد غرف صوتية مؤقتة تلقائياً عند دخولها"
                : "Configure a new Join-to-Create temporary voice channel for your server"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            {/* Channel Name */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                {isAr ? "اسم القناة الصوتية" : "Channel Name"}
              </label>
              <Input
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
                placeholder={isAr ? "➕ انقر للإنشاء" : "➕ Join To Create"}
                disabled={isCreatingChannel}
                className="bg-input border-border text-foreground text-sm focus:border-foreground rounded-xl w-full"
              />
            </div>

            {/* Category Mode: New or Existing */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                {isAr ? "القسم (Category)" : "Category"}
              </label>
              <div className="flex rounded-xl p-1 bg-secondary border border-border gap-1 mb-2.5">
                <button
                  type="button"
                  disabled={isCreatingChannel}
                  onClick={() => setCategoryMode("new")}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    categoryMode === "new"
                      ? "bg-card text-foreground shadow-sm font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isAr ? "إنشاء قسم جديد" : "New Category"}
                </button>
                <button
                  type="button"
                  disabled={isCreatingChannel}
                  onClick={() => {
                    setCategoryMode("existing");
                    if (!selectedCategoryId && categories.length > 0) {
                      setSelectedCategoryId(categories[0].id);
                    }
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    categoryMode === "existing"
                      ? "bg-card text-foreground shadow-sm font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isAr ? "اختيار قسم موجود" : "Existing Category"}
                </button>
              </div>

              {categoryMode === "new" ? (
                <Input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={isAr ? "🔊 الرومات المؤقتة" : "🔊 TempVoice Category"}
                  disabled={isCreatingChannel}
                  className="bg-input border-border text-foreground text-sm focus:border-foreground rounded-xl w-full"
                />
              ) : (
                <div className="space-y-1">
                  {categories.length > 0 ? (
                    <select
                      value={selectedCategoryId}
                      onChange={(e) => setSelectedCategoryId(e.target.value)}
                      disabled={isCreatingChannel}
                      className="w-full h-10 px-3 rounded-xl border border-border bg-input text-foreground text-sm outline-none cursor-pointer"
                    >
                      {categories.map((cat) => (
                        <option
                          key={cat.id}
                          value={cat.id}
                          className="bg-popover text-popover-foreground"
                        >
                          📁 {cat.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-muted-foreground py-1">
                      {isAr
                        ? "لا توجد أقسام في السيرفر، يرجى استخدام خيار 'إنشاء قسم جديد'."
                        : "No categories found in server, please select 'New Category'."}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Discord UI Preview Box */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                {isAr ? "معاينة المظهر في ديسكورد" : "Discord Preview"}
              </label>
              <div className="bg-muted border border-border rounded-xl p-3 sm:p-4 space-y-2">
                <div className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
                  <span>
                    {categoryMode === "new"
                      ? newCategoryName || (isAr ? "الرومات المؤقتة" : "TempVoice Category")
                      : categories.find((c) => c.id === selectedCategoryId)?.name ||
                        (isAr ? "قسم مختار" : "Selected Category")}
                  </span>
                  <ChevronDown className="w-3 h-3" />
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-secondary-foreground bg-secondary/50 p-2 rounded-lg">
                  <Volume2 className="w-4 h-4 text-muted-foreground" />
                  <span>
                    {newChannelName || (isAr ? "انقر للإنشاء" : "Join To Create")}
                  </span>
                </div>
                <p className="text-[10px] italic text-muted-foreground pt-1">
                  {isAr
                    ? "هكذا ستظهر القناة في قائمة قنوات ديسكورد"
                    : "This is how it will appear in Discord"}
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              disabled={isCreatingChannel}
              onClick={() => setIsCreateModalOpen(false)}
              className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              onClick={handleCreateChannelSubmit}
              disabled={
                isCreatingChannel ||
                !newChannelName.trim() ||
                (categoryMode === "new" && !newCategoryName.trim()) ||
                (categoryMode === "existing" && !selectedCategoryId)
              }
              className="bg-foreground text-background font-medium rounded-xl px-4 sm:px-5 flex items-center gap-2"
            >
              {isCreatingChannel && <Loader2 className="w-4 h-4 animate-spin" />}
              {isAr ? "إنشاء القناة في ديسكورد" : "Create Channel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 2: Configure Button Modal ================= */}
      <Dialog
        open={Boolean(editingBtnKey)}
        onOpenChange={(op) => !op && setEditingBtnKey(null)}
      >
        <DialogContent className="bg-popover border-border text-popover-foreground w-[calc(100vw-2rem)] max-w-md p-4 sm:p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold text-foreground">
              Configure {btnForm.label || editingBtnDef?.labelEn || "Button"} Button
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 my-3">
            {/* Toggle 1: Disable Button / Limit */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-secondary-foreground">
                Disable {btnForm.label || editingBtnDef?.labelEn || "Button"}
              </span>
              <Switch
                checked={!btnForm.enabled}
                onCheckedChange={(v) =>
                  setBtnForm((p) => ({ ...p, enabled: !v }))
                }
                className=""
              />
            </div>

            {/* Toggle 2: Show Text */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-secondary-foreground">Show Text</span>
              <Switch
                checked={btnForm.showText}
                onCheckedChange={(v) =>
                  setBtnForm((p) => ({ ...p, showText: v }))
                }
                className=""
              />
            </div>

            {/* Field: Emoji Selection with EmojiPickerContent */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                Emoji / الايموجي
              </label>
              <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-secondary border border-border flex items-center justify-center">
                        {renderEmoji(btnForm.emoji)}
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {btnForm.emoji || "Select emoji..."}
                      </span>
                    </div>
                    <Smile className="w-4 h-4 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="p-0 border-0 bg-transparent"
                  align="start"
                >
                  <EmojiPickerContent
                    guildId={guildId}
                    isAr={Boolean(isAr)}
                    onSelect={(selectedEmoji) => {
                      setBtnForm((p) => ({ ...p, emoji: selectedEmoji }));
                      setShowEmojiPicker(false);
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Input: Button Text */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                Button Text
              </label>
              <Input
                maxLength={20}
                value={btnForm.label}
                onChange={(e) =>
                  setBtnForm((p) => ({ ...p, label: e.target.value }))
                }
                className="bg-input border-border text-foreground text-sm focus:border-foreground rounded-xl w-full"
              />
              <div className="text-right text-[10px] text-muted-foreground mt-1">
                {btnForm.label.length}/20
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setEditingBtnKey(null)}
              className="bg-secondary text-secondary-foreground rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveButtonModal}
              className="bg-foreground text-background font-medium rounded-xl px-4 sm:px-5"
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Save Bar */}
      {!readOnly && (
        <SaveBar
          dirty={changed}
          saving={saving}
          onSave={save}
          onReset={reset}
        />
      )}
    </PageShell>
  );
}
