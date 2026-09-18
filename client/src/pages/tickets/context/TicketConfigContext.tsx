import React, { createContext, useContext, useState, useEffect } from "react";
import { api } from "@/lib/api";

interface TicketConfigContextType {
  config: any;
  setConfig: (val: any) => void;
  guildId: string;
  isAr: boolean;
  roles: any[];
  channels: any[];
  categories: any[];
  serverEmojis: any[];
  panelsCount: number;
  updateEmbed: (index: number, field: string, value: any) => void;
  updateOption: (i: number, field: string, value: any) => void;
  updateQuestion: (optIdx: number, qIdx: number, field: string, value: any) => void;
  addQuestion: (optIdx: number) => void;
  removeQuestion: (optIdx: number, qIdx: number) => void;
  addReward: () => void;
  removeReward: (i: number) => void;
  updateReward: (i: number, field: string, value: any) => void;
}

const TicketConfigContext = createContext<TicketConfigContextType | null>(null);

export const useTicketConfig = () => {
  const ctx = useContext(TicketConfigContext);
  if (!ctx) throw new Error("useTicketConfig must be used within TicketConfigProvider");
  return ctx;
};

interface ProviderProps {
  children: React.ReactNode;
  guildId: string;
  isAr: boolean;
  panelsCount: number;
  panelToEdit: any | null;
  onConfigInit?: (cfg: any) => void;
}

export function TicketConfigProvider({
  children, guildId, isAr, panelsCount, panelToEdit, onConfigInit
}: ProviderProps) {
  const defaultConfig = () => ({
    name: `Ticket Panel #${panelsCount + 1}`,
    type: "embed",
    buttonStyle: "Primary",
    embeds: [{
      author: { name: "", icon_url: "" },
      title: "Contact Support",
      description: "Click below to open a ticket",
      thumbnail: "",
      image: "",
      footer: { text: "", icon_url: "" },
      color: ""
    }],
    mode: "button",
    options: [],
    features: ["transcript", "member_manage"],
    targetChannel: "",
    claimRoles: [],
    feedbackChannel: "",
    requireRatingFeedback: false,
    ratingReactions: { 1: "😔", 2: "😐", 3: "🙂", 4: "😄", 5: "🌟" },
    pointsSystem: { enabled: false, claimPoints: 1, rewards: [] },
    welcomeEmbed: {
      title: "", description: "", color: "#5865f2", thumbnail: "", image: "", footer: "", footerIconUrl: ""
    },
    ticketButtons: {
      claim: { label: "استلام", emoji: "🙋‍♂️", style: "Success" },
      unclaim: { label: "إلغاء الاستلام", emoji: "↩️", style: "Secondary" },
      close: { label: "إغلاق", emoji: "🔒", style: "Danger" }
    },
    featuresMenu: {
      placeholder: "⚙️ Features",
      options: [
        { label: "إضافة عضو", value: "add_member", emoji: "👤" },
        { label: "إزالة عضو", value: "remove_member", emoji: "❌" },
        { label: "إغلاق التذكرة", value: "close_ticket", emoji: "🔒" },
        { label: "ترانسكريبت", value: "transcript", emoji: "📄" },
        { label: "نداء عضو (Come)", value: "come", emoji: "📣" }
      ]
    },
    logChannel: "",
    disabled: false,
    supportHours: {
      enabled: false,
      timezone: "Asia/Riyadh",
      days: {
        Sun: { active: false, start: "09:00", end: "22:00" },
        Mon: { active: true, start: "09:00", end: "22:00" },
        Tue: { active: true, start: "09:00", end: "22:00" },
        Wed: { active: true, start: "09:00", end: "22:00" },
        Thu: { active: true, start: "09:00", end: "22:00" },
        Fri: { active: false, start: "09:00", end: "22:00" },
        Sat: { active: false, start: "09:00", end: "22:00" },
      }
    }
  });

  const initConfig = () => {
    if (!panelToEdit) return defaultConfig();
    const def = defaultConfig();
    return {
      ...def,
      ...panelToEdit,
      id: panelToEdit.id,
      // Legacy panels saved before these fields existed may come back from the
      // API without them (or null) — normalizing here prevents
      // "Cannot read properties of undefined (reading 'length')" downstream.
      embeds: Array.isArray(panelToEdit.embeds) && panelToEdit.embeds.length
        ? panelToEdit.embeds
        : def.embeds,
      options: Array.isArray(panelToEdit.options) ? panelToEdit.options : def.options,
      features: Array.isArray(panelToEdit.features) ? panelToEdit.features : def.features,
      claimRoles: Array.isArray(panelToEdit.claimRoles) ? panelToEdit.claimRoles : def.claimRoles,
      welcomeEmbed: panelToEdit.welcomeEmbed || def.welcomeEmbed,
      ticketButtons: panelToEdit.ticketButtons || def.ticketButtons,
      featuresMenu: panelToEdit.featuresMenu || def.featuresMenu,
      disabled: panelToEdit.disabled ?? def.disabled,
      supportHours: panelToEdit.supportHours || def.supportHours,
      logChannel: panelToEdit.logChannel || def.logChannel,
    };
  };

  const [config, setConfig] = useState<any>(initConfig);

  useEffect(() => {
    if (onConfigInit) {
      onConfigInit(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [roles, setRoles] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [serverEmojis, setServerEmojis] = useState<any[]>([]);

  useEffect(() => {
    if (!guildId) return;
    const fetchData = async () => {
      try {
        const [rolesRes, channelsRes, emojisRes] = await Promise.all([
          api.get(`/guilds/${guildId}/roles`),
          api.get(`/guilds/${guildId}/channels`),
          api.get(`/guilds/${guildId}/emojis`).catch(() => ({ data: [] })),
        ]);
        setRoles(rolesRes.data || []);
        const allCh = channelsRes.data || [];
        setChannels(allCh.filter((c: any) => c.type === 0 || c.type === 5));
        setCategories(allCh.filter((c: any) => c.type === 4));
        setServerEmojis(emojisRes.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, [guildId]);

  const updateEmbed = (index: number, field: string, value: any) => {
    const newEmbeds = [...(config.embeds || [])];
    if (!newEmbeds[index]) newEmbeds[index] = { title: "", description: "", color: "" };
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      newEmbeds[index][parent] = { ...newEmbeds[index][parent], [child]: value };
    } else {
      newEmbeds[index][field] = value;
    }
    setConfig({ ...config, embeds: newEmbeds });
  };

  const updateOption = (i: number, field: string, value: any) => {
    const o = [...config.options];
    if (field.includes('.')) {
      const parts = field.split('.');
      if (parts.length === 2) o[i][parts[0]] = { ...o[i][parts[0]], [parts[1]]: value };
    } else {
      o[i][field] = value;
    }
    setConfig({ ...config, options: o });
  };

  const updateQuestion = (optIdx: number, qIdx: number, field: string, value: any) => {
    const o = [...config.options];
    if (!o[optIdx].modal) o[optIdx].modal = { enabled: true, questions: [] };
    if (!o[optIdx].modal.questions) o[optIdx].modal.questions = [];
    o[optIdx].modal.questions[qIdx] = { ...o[optIdx].modal.questions[qIdx], [field]: value };
    setConfig({ ...config, options: o });
  };

  const addQuestion = (optIdx: number) => {
    const o = [...config.options];
    if (!o[optIdx].modal) o[optIdx].modal = { enabled: true, questions: [] };
    if (!o[optIdx].modal.questions) o[optIdx].modal.questions = [];
    if (o[optIdx].modal.questions.length >= 3) return;
    o[optIdx].modal.questions.push({ label: "", placeholder: "", required: true, long: false });
    setConfig({ ...config, options: o });
  };

  const removeQuestion = (optIdx: number, qIdx: number) => {
    const o = [...config.options];
    if (!o[optIdx].modal) o[optIdx].modal = { enabled: true, questions: [] };
    if (!o[optIdx].modal.questions) o[optIdx].modal.questions = [];
    o[optIdx].modal.questions.splice(qIdx, 1);
    setConfig({ ...config, options: o });
  };

  const addReward = () => {
    const ps = config.pointsSystem || { enabled: false, claimPoints: 1, rewards: [] };
    setConfig({ ...config, pointsSystem: { ...ps, rewards: [...(ps.rewards || []), { points: 10, roleId: "" }] } });
  };

  const removeReward = (i: number) => {
    const ps = { ...config.pointsSystem };
    ps.rewards = ps.rewards.filter((_: any, idx: number) => idx !== i);
    setConfig({ ...config, pointsSystem: ps });
  };

  const updateReward = (i: number, field: string, value: any) => {
    const ps = { ...config.pointsSystem };
    ps.rewards = ps.rewards.map((r: any, idx: number) => idx === i ? { ...r, [field]: value } : r);
    setConfig({ ...config, pointsSystem: ps });
  };

  return (
    <TicketConfigContext.Provider value={{ config, setConfig, guildId, isAr, roles, channels, categories, serverEmojis, panelsCount, updateEmbed, updateOption, updateQuestion, addQuestion, removeQuestion, addReward, removeReward, updateReward }}>
      {children}
    </TicketConfigContext.Provider>
  );
}
