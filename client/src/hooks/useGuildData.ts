import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { GuildChannel, GuildEmoji, GuildRole } from "@/types/config";

interface GuildData {
  roles: GuildRole[];
  channels: GuildChannel[];
  categories: GuildChannel[];
  emojis: GuildEmoji[];
}

const emptyGuildData: GuildData = {
  roles: [],
  channels: [],
  categories: [],
  emojis: [],
};

function isCategory(channel: GuildChannel): boolean {
  return channel.type === 4 || channel.type === "GUILD_CATEGORY" || channel.type === "category";
}

export function useGuildData(guildId: string | undefined) {
  const query = useQuery<GuildData>({
    queryKey: ["guild-data", guildId],
    enabled: Boolean(guildId),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      if (!guildId) return emptyGuildData;

      const [rolesRes, channelsRes, emojisRes] = await Promise.all([
        api.get<GuildRole[]>(`/guilds/${guildId}/roles`),
        api.get<GuildChannel[]>(`/guilds/${guildId}/channels`),
        api.get<GuildEmoji[]>(`/guilds/${guildId}/emojis`).catch(() => ({ data: [] as GuildEmoji[] })),
      ]);

      const channels = channelsRes.data || [];
      return {
        roles: rolesRes.data || [],
        channels,
        categories: channels.filter(isCategory),
        emojis: emojisRes.data || [],
      };
    },
  });

  return {
    ...emptyGuildData,
    ...query.data,
    loading: guildId ? query.isPending : false,
    error: query.error,
    reload: query.refetch,
  };
}
