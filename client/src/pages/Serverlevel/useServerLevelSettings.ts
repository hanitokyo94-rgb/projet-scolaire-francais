import { uid } from "./constants";

export function useServerLevelSettings(setSettings: React.Dispatch<React.SetStateAction<any>>) {
  const setNotif = (key: string, value: any) =>
    setSettings((s: any) => ({ ...s, notifications: { ...s.notifications, [key]: value } }));

  const addRewardRole = () =>
    setSettings((s: any) => ({ ...s, rewardRoles: [...s.rewardRoles, { id: uid(), roleId: "", textLevel: 0, voiceLevel: 0, removeHigher: false, dmMessage: false, showInTop: true }] }));

  const updateRewardRole = (id: string, key: string, value: any) =>
    setSettings((s: any) => ({ ...s, rewardRoles: s.rewardRoles.map((r: any) => r.id === id ? { ...r, [key]: value } : r) }));

  const removeRewardRole = (id: string) =>
    setSettings((s: any) => ({ ...s, rewardRoles: s.rewardRoles.filter((r: any) => r.id !== id) }));

  const addRoleMultiplier = () =>
    setSettings((s: any) => ({ ...s, roleMultipliers: [...s.roleMultipliers, { id: uid(), roleId: "", multiplier: 1.5 }] }));

  const updateRoleMultiplier = (id: string, key: string, value: any) =>
    setSettings((s: any) => ({ ...s, roleMultipliers: s.roleMultipliers.map((r: any) => r.id === id ? { ...r, [key]: value } : r) }));

  const removeRoleMultiplier = (id: string) =>
    setSettings((s: any) => ({ ...s, roleMultipliers: s.roleMultipliers.filter((r: any) => r.id !== id) }));

  const addChannelMultiplier = () =>
    setSettings((s: any) => ({ ...s, channelMultipliers: [...s.channelMultipliers, { id: uid(), channelId: "", multiplier: 1.5 }] }));

  const updateChannelMultiplier = (id: string, key: string, value: any) =>
    setSettings((s: any) => ({ ...s, channelMultipliers: s.channelMultipliers.map((c: any) => c.id === id ? { ...c, [key]: value } : c) }));

  const removeChannelMultiplier = (id: string) =>
    setSettings((s: any) => ({ ...s, channelMultipliers: s.channelMultipliers.filter((c: any) => c.id !== id) }));

  const toggleExclusion = (type: "roles" | "channels" | "voiceChannels", id: string) =>
    setSettings((s: any) => {
      const arr = s.exclusions[type];
      return { ...s, exclusions: { ...s.exclusions, [type]: arr.includes(id) ? arr.filter((x: any) => x !== id) : [...arr, id] } };
    });

  return {
    setNotif,
    addRewardRole,
    updateRewardRole,
    removeRewardRole,
    addRoleMultiplier,
    updateRoleMultiplier,
    removeRoleMultiplier,
    addChannelMultiplier,
    updateChannelMultiplier,
    removeChannelMultiplier,
    toggleExclusion,
  };
}
