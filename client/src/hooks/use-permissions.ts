import { useQuery } from "@tanstack/react-query";

export interface MyPermissions {
  isOwner: boolean;
  isDiscordAdmin: boolean;
  isGlobalAdmin: boolean;
  isFullAccess: boolean;
  permissions: string[];
}

// Maps a manage_* scope to the view-level access it implies. A user holding the
// manage scope can both view and edit; view_* scopes grant view-only.
const VIEW_ONLY_SCOPES = new Set(["view_overview", "view_usage", "view_logs"]);

export function usePermissions(guildId?: string) {
  const enabled = !!guildId && guildId !== "default_server";

  const { data, isLoading } = useQuery<MyPermissions>({
    queryKey: [`/api/guilds/${guildId}/permissions/my`],
    enabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
  });

  const isFullAccess = data?.isFullAccess ?? false;
  const permissions = data?.permissions ?? [];

  const hasPermission = (scope: string): boolean => {
    if (isFullAccess) return true;
    return permissions.includes(scope);
  };

  // canView: full access, holds the scope itself, or holds the matching manage
  // scope (manage implies view). view-only scopes are checked directly.
  const canView = (scope: string): boolean => {
    if (isFullAccess) return true;
    if (permissions.includes(scope)) return true;
    if (VIEW_ONLY_SCOPES.has(scope)) return permissions.includes(scope);
    return false;
  };

  // canManage: only true with full access or the explicit manage scope.
  const canManage = (scope: string): boolean => {
    if (isFullAccess) return true;
    return permissions.includes(scope);
  };

  return {
    permissions,
    isOwner: data?.isOwner ?? false,
    isDiscordAdmin: data?.isDiscordAdmin ?? false,
    isGlobalAdmin: data?.isGlobalAdmin ?? false,
    isFullAccess,
    isLoading: enabled ? isLoading : false,
    hasPermission,
    canView,
    canManage,
  };
}
