import { useState, useEffect, useMemo } from "react";
import { api } from "@/lib/api";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useToast } from "@/hooks/use-toast";
import { useGate } from "@/hooks/use-premium-gates";

export function useCharacterData(guildId: string | undefined, readOnly: boolean, isAr: boolean) {
  const { toast } = useToast();

  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [showProModal, setShowProModal] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);

  const [models, setModels] = useState<{ chatModels: any[]; imageModels: any[] }>({ chatModels: [], imageModels: [] });
  const [channels, setChannels] = useState<any[]>([]);
  const [usage, setUsage] = useState({ tokens: 0, requests: 0, imageRequests: 0 });
  const [stats, setStats] = useState<any>(null);
  
  const [name, setName] = useState("Assistant");
  const [personality, setPersonality] = useState("friendly");
  const [customPrompt, setCustomPrompt] = useState("");
  const [chatModel, setChatModel] = useState("auto");
  const [imageModel, setImageModel] = useState("auto");
  const [features, setFeatures] = useState({ generateImages: false, createFiles: false, voiceMessages: false });
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [initial, setInitial] = useState<any>(null);

  const current = useMemo(
    () => ({ name, personality, customPrompt, chatModel, imageModel, features, channels: selectedChannels }),
    [name, personality, customPrompt, chatModel, imageModel, features, selectedChannels],
  );
  const { dirty, commit: commitDirty } = useDirtyState(current, initial);

  // Accept every MAX billing variant (max / max_monthly / max_yearly) —
  // checking max_monthly only wrongly locked Max-yearly guilds.
  const isMaxSub =
    !!subscription &&
    subscription.status === "active" &&
    ["max", "max_monthly", "max_yearly"].includes(String(subscription.plan));
  // MAX gate overlaid by the admin premium-gates override: when the global
  // admin frees the page, it opens for everyone (server enforces the same).
  const { locked: charaiLocked } = useGate("characterai", "characterai.page", !isMaxSub);
  const pageOpen = !charaiLocked;

  useEffect(() => {
    const fetchSub = async () => {
      if (!guildId) return;
      try {
        const res = await api.get(`/subscriptions/${guildId}`);
        setSubscription(res.data.subscription);
      } catch { setSubscription(null); } finally { setLoadingSub(false); setAccessChecked(true); }
    };
    fetchSub();
  }, [guildId]);

  useEffect(() => { if (accessChecked && charaiLocked) setShowProModal(true); }, [accessChecked, charaiLocked]);

  useEffect(() => {
    if (!pageOpen || !guildId) return;
    setIsLoading(true);

    Promise.all([
      api.get("/modalai"),
      api.get(`/character/${guildId}`),
      api.get(`/character/${guildId}/stats`),
      api.get(`/guilds/${guildId}/channels`),
    ]).then(([mRes, cRes, sRes, chRes]) => {
      // Guard the /modalai payload shape — a bare array or null would poison
      // `models` and crash ModelSelect's `.find/.filter` on first render.
      setModels({
        chatModels: Array.isArray(mRes.data?.chatModels) ? mRes.data.chatModels : [],
        imageModels: Array.isArray(mRes.data?.imageModels) ? mRes.data.imageModels : [],
      });
      const c = cRes.data.character;
      const rawChat = c?.chatModel || "auto";
      const normalizedChat = (rawChat.includes("ktai-inc-provider1") || rawChat === "default") ? "auto" : rawChat;
      const rawImage = c?.imageModel || "auto";
      const normalizedImage = (rawImage.includes("ktai-inc-provider1") || rawImage === "default") ? "auto" : rawImage;

      const loaded = {
        name: c?.name || "Assistant",
        personality: c?.personality || "friendly",
        customPrompt: c?.customPrompt || "",
        chatModel: normalizedChat,
        imageModel: normalizedImage,
        features: c?.features || { generateImages: false, createFiles: false, voiceMessages: false },
        channels: c?.channels || [],
      };
      setName(loaded.name);
      setPersonality(loaded.personality);
      setCustomPrompt(loaded.customPrompt);
      setChatModel(loaded.chatModel);
      setImageModel(loaded.imageModel);
      setFeatures(loaded.features);
      setSelectedChannels(loaded.channels);
      setInitial(loaded);
      const s = sRes.data;
      setUsage(s.usage || { tokens: 0, requests: 0, imageRequests: 0 });
      setStats(s);
      setChannels((chRes.data || []).filter((ch: any) => Number(ch.type) === 0 || Number(ch.type) === 5 || ch.type === "text"));
    }).catch(() => {}).finally(() => setIsLoading(false));
  }, [guildId, pageOpen]);

  const handleSave = async () => {
    if (!guildId || !pageOpen || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/character/${guildId}`, current);
      commitDirty(current);
      setInitial(current);
      toast({ title: isAr ? "تم الحفظ" : "Saved successfully" });
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ في الحفظ" : "Save failed" });
    } finally { setIsSaving(false); }
  };

  const reset = () => {
    if (!initial) return;
    setName(initial.name);
    setPersonality(initial.personality);
    setCustomPrompt(initial.customPrompt);
    setChatModel(initial.chatModel);
    setImageModel(initial.imageModel);
    setFeatures(initial.features);
    setSelectedChannels(initial.channels);
  };

  return {
    subscription, loadingSub, showProModal, setShowProModal, accessChecked,
    models, channels, usage, stats,
    name, setName, personality, setPersonality, customPrompt, setCustomPrompt,
    chatModel, setChatModel, imageModel, setImageModel, features, setFeatures,
    selectedChannels, setSelectedChannels,
    isSaving, isLoading, isMaxSub, pageOpen, dirty, handleSave, reset
  };
}
