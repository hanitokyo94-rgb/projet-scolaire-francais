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

function parentIdOf(channel: GuildChannel): string {
  return String((channel as any).parent_id ?? (channel as any).parentId ?? "") || "";
}

/**
 * Discord-sidebar ordering: every category, then its children right below it
 * (in-position), uncategorized channels after. Dropdowns then read like the
 * Discord client instead of a flat position-sorted dump.
 */
export function sortChannelsDiscordStyle(channels: GuildChannel[]): GuildChannel[] {
  const byPos = (a: GuildChannel, b: GuildChannel) =>
    ((a as any).position || 0) - ((b as any).position || 0) || String(a.id).localeCompare(String(b.id));
  const categories = channels.filter(isCategory).sort(byPos);
  const rest = channels.filter((c) => !isCategory(c));
  const out: GuildChannel[] = [];
  const placed = new Set<string>();
  for (const cat of categories) {
    out.push(cat);
    placed.add(String(cat.id));
  }
  for (const c of rest) {
    const pid = parentIdOf(c);
    if (pid && placed.has(pid)) {
      let idx = out.findIndex((x) => String(x.id) === pid);
      idx += 1;
      while (idx < out.length && parentIdOf(out[idx]) === pid) idx += 1;
      out.splice(idx, 0, c);
    } else {
      out.push(c);
    }
  }
  return out;
}

/**
 * Guild-scoped reference data. Roles / channels / emojis load INDEPENDENTLY
 * (Promise.allSettled) so a single failing Discord request no longer blanks
 * every dropdown — channels still show when roles hiccups, etc. `error` is
 * set when any of the core two (roles/channels) failed so pages can offer a
 * retry; emojis are optional and never break the page.
 */
export function useGuildData(guildId: string | undefined) {
  const query = useQuery<GuildData>({
    queryKey: ["guild-data", guildId],
    enabled: Boolean(guildId),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: 2,
    queryFn: async () => {
      if (!guildId) return emptyGuildData;

      const [rolesRes, channelsRes, emojisRes] = await Promise.allSettled([
        api.get<GuildRole[]>(`/guilds/${guildId}/roles`),
        api.get<GuildChannel[]>(`/guilds/${guildId}/channels`),
        api.get<GuildEmoji[]>(`/guilds/${guildId}/emojis`),
      ]);

      const pick = <T,>(r: PromiseSettledResult<{ data: T[] }>): T[] =>
        r.status === "fulfilled" ? r.value.data || [] : [];
      const rejectedCore = [rolesRes, channelsRes].some((r) => r.status === "rejected");
      if (rejectedCore) {
        const firstError = [rolesRes, channelsRes].find(
          (r) => r.status === "rejected",
        ) as PromiseRejectedResult;
        throw Object.assign(
          new Error(firstError.reason?.message || "guild data failed"),
          { partial: { roles: pick(rolesRes), channels: pick(channelsRes) } },
        );
      }

      const channels = sortChannelsDiscordStyle(pick(channelsRes));
      return {
        roles: pick(rolesRes),
        channels,
        categories: channels.filter(isCategory),
        emojis: pick(emojisRes),
      };
    },
  });

  // Partial data (roles loaded, channels failed or vice-versa) is cached by
  // react-query even when we throw — surface whatever arrived so dropdowns
  // that CAN render, do.
  const partial = (query.error as any)?.partial as
    | { roles?: GuildRole[]; channels?: GuildChannel[] }
    | undefined;
  const data = query.data ?? (partial ? {
    roles: partial.roles || [],
    channels: sortChannelsDiscordStyle(partial.channels || []),
    categories: (partial.channels || []).filter(isCategory),
    emojis: [] as GuildEmoji[],
  } : undefined);

  return {
    ...emptyGuildData,
    ...data,
    loading: guildId ? query.isPending : false,
    error: query.error,
    reload: query.refetch,
  };
}
