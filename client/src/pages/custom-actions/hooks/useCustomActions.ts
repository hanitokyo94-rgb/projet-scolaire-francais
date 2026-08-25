import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorCode } from "@/lib/api";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { defaultConfig } from "../constants";
import { CustomActionConfig, EmojiTarget } from "../types";

export function useCustomActions() {
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_custom_actions");
  const { isAr, lang } = useTranslation();
  const { toast } = useToast();

  const [view, setView] = useState<"list" | "edit">("list");
  const [isLoading, setIsLoading] = useState(true);
  const [panels, setPanels] = useState<any[]>([]);
  const [step, setStep] = useState(1);
  const [config, setConfig] = useState<CustomActionConfig>(defaultConfig(0) as any);
  const [roles, setRoles] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [serverEmojis, setServerEmojis] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [upgradeRequired, setUpgradeRequired] = useState(false);

  const [expandedBtn, setExpandedBtn] = useState<string | null>(null);
  const [expandedSelect, setExpandedSelect] = useState<string | null>(null);
  const [expandedOpt, setExpandedOpt] = useState<string | null>(null);
  const [expandedRxn, setExpandedRxn] = useState<string | null>(null);

  const [emojiTarget, setEmojiTarget] = useState<EmojiTarget | null>(null);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);

  const DRAFT_KEY = `custom_actions_draft_${guildId}`;

  useEffect(() => {
    if (!guildId) {
      setIsLoading(false);
      return;
    }
    const fetch = async () => {
      try {
        const [rolesRes, channelsRes, panelsRes, emojisRes] = await Promise.all([
          api.get(`/guilds/${guildId}/roles`),
          api.get(`/guilds/${guildId}/channels`),
          api.get(`/custom-actions/${guildId}`).catch(() => ({ data: [] })),
          api.get(`/guilds/${guildId}/emojis`).catch(() => ({ data: [] })),
        ]);
        setRoles(rolesRes.data || []);
        const all = channelsRes.data || [];
        setChannels(all.filter((c: any) => c.type === 0 || c.type === 5));
        setPanels(panelsRes.data || []);
        setServerEmojis(emojisRes.data || []);

        const draftStr = localStorage.getItem(DRAFT_KEY);
        if (draftStr) {
          try {
            const d = JSON.parse(draftStr);
            if (d.config && d.step) {
              setConfig(d.config);
              setStep(d.step);
              setView("edit");
              setDraftRestored(true);
            }
          } catch {}
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    fetch();
  }, [guildId]);

  useEffect(() => {
    if (view !== "edit" || !guildId) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ config, step, savedAt: Date.now() }));
      setAutoSaveLabel(isAr ? "💾 تم الحفظ التلقائي" : "💾 Auto-saved");
      const t = setTimeout(() => setAutoSaveLabel(null), 1800);
      return () => clearTimeout(t);
    } catch {}
  }, [config, step]);

  useEffect(() => {
    if (!draftRestored) return;
    const t = setTimeout(() => setDraftRestored(false), 4000);
    return () => clearTimeout(t);
  }, [draftRestored]);

  const handleFinish = async () => {
    if (!guildId || readOnly || !config.targetChannel) return;
    setIsSaving(true);
    try {
      await api.post(`/custom-actions/${guildId}`, { config });
      const res = await api.get(`/custom-actions/${guildId}`);
      setPanels(res.data || []);
      localStorage.removeItem(DRAFT_KEY);
      toast({ title: isAr ? "تم الحفظ!" : "Saved!" });
      setView("list");
      setStep(1);
    } catch (err) {
      const code = getApiErrorCode(err);
      const msg = String(code || "");
      if (code === "PLAN_LIMIT_REACHED" || msg.toLowerCase().includes("maximum")) {
        setUpgradeRequired(true);
      } else {
        toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: code || (isAr ? "حدث خطأ" : "Something went wrong") });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const deletePanel = async (id: string) => {
    if (readOnly) return;
    try {
      await api.delete(`/custom-actions/${guildId}/${id}`);
      setPanels(panels.filter((p) => p.id !== id));
      toast({ title: isAr ? "تم الحذف" : "Deleted" });
    } catch {
      toast({ variant: "destructive", title: "Error" });
    }
  };

  const updateEmbed = (idx: number, field: string, value: any) => {
    const e = [...(config.embeds || [])] as any[];
    if (field.includes(".")) {
      const [p, c] = field.split(".");
      e[idx][p] = { ...e[idx][p], [c]: value };
    } else {
      e[idx][field] = value;
    }
    setConfig({ ...config, embeds: e });
  };

  const resolveEmoji = (emoji: any): string => {
    if (emoji.src) {
      const se = serverEmojis.find((e: any) => e.id === emoji.id);
      return `<${se?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;
    }
    return emoji.native;
  };

  const onEmojiSelect = (emoji: any) => {
    if (!emojiTarget) return;
    const str = resolveEmoji(emoji);
    const { type, id, optId } = emojiTarget;
    if (type === "button") {
      setConfig({
        ...config,
        buttons: (config.buttons || []).map((b: any) => (b.id === id ? { ...b, emoji: str } : b)),
      });
    } else if (type === "select_opt") {
      setConfig({
        ...config,
        selects: (config.selects || []).map((s: any) =>
          s.id === id
            ? { ...s, options: (s.options || []).map((o: any) => (o.id === optId ? { ...o, emoji: str } : o)) }
            : s
        ),
      });
    } else if (type === "reaction") {
      setConfig({
        ...config,
        reactions: (config.reactions || []).map((r: any) => (r.id === id ? { ...r, emoji: str } : r)),
      });
    }
    setEmojiTarget(null);
  };

  return {
    guildId,
    readOnly,
    isAr,
    lang,
    view,
    setView,
    isLoading,
    panels,
    setPanels,
    step,
    setStep,
    config,
    setConfig,
    roles,
    channels,
    serverEmojis,
    isSaving,
    upgradeRequired,
    setUpgradeRequired,
    expandedBtn,
    setExpandedBtn,
    expandedSelect,
    setExpandedSelect,
    expandedOpt,
    setExpandedOpt,
    expandedRxn,
    setExpandedRxn,
    emojiTarget,
    setEmojiTarget,
    autoSaveLabel,
    draftRestored,
    DRAFT_KEY,
    handleFinish,
    deletePanel,
    updateEmbed,
    onEmojiSelect,
  };
}
