import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import {
  Mic,
  Hash,
  FolderTree,
  RefreshCw,
  Plus,
  Trash2,
  Send,
  RotateCcw,
  Volume2,
  ChevronDown,
  Lock,
  Eye,
  MessageSquare,
  Globe,
  Signal,
  MessageCircle,
  AlertOctagon,
  Ghost,
  Unlock,
  UserPlus,
  UserMinus,
  Mail,
  MailMinus,
  Footprints,
  UserX,
  Ban,
  CheckCircle,
  Crown,
  Users,
  Pencil,
  Smile,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SaveBar, SubTabs } from "@/components/dashboard";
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

  const [saving, setSaving] = useState(false);
  const [sendingPanel, setSendingPanel] = useState(false);
  const [activeTab, setActiveTab] = useState<"channels" | "panel">("channels");

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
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
  const { channels, loading: guildDataLoading } = useGuildData(guildId);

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
    }),
    [s.embed]
  );

  const handleEmbedChange = (newEmbed: EmbedData) => {
    upd((d) => ({
      ...d,
      embed: {
        ...d.embed,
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
  const handleCreateChannelSubmit = () => {
    const categoryMatch = categories.find(
      (c) => c.name.toLowerCase() === newCategoryName.toLowerCase()
    );
    upd((d) => ({
      ...d,
      enabled: true,
      categoryId: categoryMatch ? categoryMatch.id : d.categoryId,
    }));
    setIsCreateModalOpen(false);
    toast({
      title: isAr
        ? "تم إنشاء الروم المؤقت بنجاح"
        : "Temporary Voice Channel created successfully",
    });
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
        icon={<Mic className="w-5 h-5 text-gray-500" />}
        title="Temp Voice"
        description="Configure temporary voice channels for your server"
        actions={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => reload()}
            className="text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* Navigation SubTabs */}
      <div className="mb-6 border-b border-[#26282e]">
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
          <div className="rounded-2xl border border-[#26282e] bg-[#16171a] p-6 shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  Temporary Voice Channels
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {configuredChannelCount} channels configured
                </p>
              </div>
              <Button
                onClick={() => setIsCreateModalOpen(true)}
                disabled={readOnly}
                className="bg-[#ffffff] hover:bg-[#0052cc] text-white font-medium px-4 py-2 rounded-xl text-sm transition-all shadow-md flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Channel
              </Button>
            </div>

            {/* Channels Table */}
            <div className="overflow-x-auto rounded-xl border border-[#26282e]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#26282e] bg-[#1a1b1e] text-[11px] font-bold text-zinc-400 tracking-wider">
                    <th className="py-3.5 px-4 uppercase">Channel Name</th>
                    <th className="py-3.5 px-4 uppercase">Category</th>
                    <th className="py-3.5 px-4 uppercase">Created At</th>
                    <th className="py-3.5 px-4 uppercase text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26282e] text-xs">
                  {s.joinToCreateChannelId ? (
                    <tr className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 px-4 font-medium text-white flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-gray-400" />
                        {voiceChannels.find((c) => c.id === s.joinToCreateChannelId)
                          ?.name || "Join To Create"}
                      </td>
                      <td className="py-4 px-4 text-zinc-300">
                        {categories.find((c) => c.id === s.categoryId)?.name ||
                          "TempVoice Category"}
                      </td>
                      <td className="py-4 px-4 text-zinc-400">Configured</td>
                      <td className="py-4 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => upd((d) => ({ ...d, joinToCreateChannelId: "" }))}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg h-8 w-8"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-12 text-center text-zinc-400 bg-[#16171a]"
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
        <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* Main Interface Embed Editor Column */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#26282e] bg-[#16171a] p-6 shadow-lg">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-white tracking-tight">
                    Interface Embed
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Customize the embed message for the temporary voice interface
                  </p>
                </div>
                <div className="text-[10px] font-bold text-zinc-500 tracking-wider">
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
                  }}
                >
                  {/* Interactive Discord Action Buttons Grid */}
                  <div className="space-y-2 pt-1">
                    {ACTION_BUTTON_ROWS.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="grid grid-cols-5 gap-2"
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
                              className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-all border shadow-sm select-none ${
                                isEnabled
                                  ? "bg-[#2b2d31] hover:bg-[#35373c] border-white/10 text-zinc-100 hover:text-white"
                                  : "bg-[#1e1f22]/60 border-white/5 text-zinc-500 opacity-60 hover:opacity-100"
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
            <div className="rounded-2xl border border-[#26282e] bg-[#16171a] p-5 shadow-lg space-y-4">
              <h3 className="text-base font-semibold text-white">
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
                    icon: <Hash className="w-4 h-4 text-zinc-400" />,
                  }))}
                />
                <Button
                  onClick={handleSendInterface}
                  disabled={sendingPanel || readOnly}
                  className="w-full bg-[#ffffff] hover:bg-[#0052cc] text-white font-medium py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {sendingPanel ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>

            {/* Reset Panel Card */}
            <div className="rounded-2xl border border-[#26282e] bg-[#16171a] p-5 shadow-lg space-y-4">
              <div>
                <h3 className="text-base font-semibold text-white">Reset Panel</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Revert all panel settings to their default values
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleResetPanel}
                disabled={readOnly}
                className="w-full border-[#26282e] bg-[#1a1b1e] hover:bg-[#222429] text-zinc-200 hover:text-white font-medium py-2.5 rounded-xl transition-all"
              >
                Revert to Default
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 1: Create Temp Voice Channel ================= */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="bg-[#18191c] border-[#26282e] text-white max-w-md p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold text-white">
              Create Temp Voice Channel
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-400">
              Configure a new temporary voice channel for your server
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Channel Name
              </label>
              <Input
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
                className="bg-[#111214] border-[#26282e] text-white text-sm focus:border-[#ffffff] rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Category Name
              </label>
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="bg-[#111214] border-[#26282e] text-white text-sm focus:border-[#ffffff] rounded-xl"
              />
            </div>

            {/* Discord UI Preview Box */}
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Discord Preview
              </label>
              <div className="bg-[#2b2d31] border border-[#35373c] rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-1 text-[11px] font-bold text-zinc-400 uppercase tracking-wide">
                  <span>{newCategoryName || "TempVoice Category"}</span>
                  <ChevronDown className="w-3 h-3" />
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 bg-[#35373c]/50 p-2 rounded-lg">
                  <Volume2 className="w-4 h-4 text-zinc-400" />
                  <span>{newChannelName || "Join To Create"}</span>
                </div>
                <p className="text-[10px] italic text-zinc-500 pt-1">
                  This is how it will appear in Discord
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setIsCreateModalOpen(false)}
              className="text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateChannelSubmit}
              className="bg-[#ffffff] hover:bg-[#0052cc] text-white font-medium rounded-xl px-5"
            >
              Create Channel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 2: Configure Button Modal ================= */}
      <Dialog
        open={Boolean(editingBtnKey)}
        onOpenChange={(op) => !op && setEditingBtnKey(null)}
      >
        <DialogContent className="bg-[#18191c] border-[#26282e] text-white max-w-md p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold text-white">
              Configure {btnForm.label || editingBtnDef?.labelEn || "Button"} Button
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 my-3">
            {/* Toggle 1: Disable Button / Limit */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-200">
                Disable {btnForm.label || editingBtnDef?.labelEn || "Button"}
              </span>
              <Switch
                checked={!btnForm.enabled}
                onCheckedChange={(v) =>
                  setBtnForm((p) => ({ ...p, enabled: !v }))
                }
                className="data-[state=checked]:bg-[#ffffff]"
              />
            </div>

            {/* Toggle 2: Show Text */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-200">Show Text</span>
              <Switch
                checked={btnForm.showText}
                onCheckedChange={(v) =>
                  setBtnForm((p) => ({ ...p, showText: v }))
                }
                className="data-[state=checked]:bg-[#ffffff]"
              />
            </div>

            {/* Field: Emoji Selection with EmojiPickerContent */}
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Emoji / الايموجي
              </label>
              <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl border border-[#26282e] bg-[#111214] hover:bg-[#1a1b1e] text-white text-sm transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#2b2d31] border border-white/10 flex items-center justify-center">
                        {renderEmoji(btnForm.emoji)}
                      </div>
                      <span className="text-xs text-zinc-300 font-mono">
                        {btnForm.emoji || "Select emoji..."}
                      </span>
                    </div>
                    <Smile className="w-4 h-4 text-orange-500" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="p-0 border-0 bg-transparent shadow-none"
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
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Button Text
              </label>
              <Input
                maxLength={20}
                value={btnForm.label}
                onChange={(e) =>
                  setBtnForm((p) => ({ ...p, label: e.target.value }))
                }
                className="bg-[#111214] border-[#26282e] text-white text-sm focus:border-[#ffffff] rounded-xl"
              />
              <div className="text-right text-[10px] text-zinc-500 mt-1">
                {btnForm.label.length}/20
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setEditingBtnKey(null)}
              className="bg-[#2b2d31] hover:bg-[#35373c] text-zinc-300 hover:text-white rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveButtonModal}
              className="bg-[#ffffff] hover:bg-[#0052cc] text-white font-medium rounded-xl px-5"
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
