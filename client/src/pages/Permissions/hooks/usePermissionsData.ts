import { useState, useEffect, useMemo } from "react";
import { api, getApiErrorCode } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { Role, Assignment } from "../types";

export function usePermissionsData(guildId: string) {
  const { toast } = useToast();
  const { isAr } = useTranslation();

  const [roles, setRoles] = useState<Role[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [grantable, setGrantable] = useState<string[] | null>(null);
  const [discordRoles, setDiscordRoles] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<{ id: string; username: string; avatar: string | null }[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    if (!guildId) return;
    try {
      const [permsRes, guildRes] = await Promise.all([
        api.get(`/guilds/${guildId}/permissions`),
        api.get(`/guilds/${guildId}`).catch(() => ({ data: { roles: [], members: [] } })),
      ]);
      setRoles(permsRes.data.roles || []);
      setAssignments(permsRes.data.assignments || []);
      setGrantable(permsRes.data.grantable ?? null);
      setDiscordRoles(guildRes.data.roles || []);
      setMembers(guildRes.data.members || []);
    } catch (err) {
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: getApiErrorCode(err) || "Failed to load" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [guildId]);

  const groupedAssignments = useMemo(() => {
    const groups: Record<string, Assignment[]> = {};
    assignments.forEach((a) => {
      if (!groups[a.dashboardRoleId]) {
        groups[a.dashboardRoleId] = [];
      }
      groups[a.dashboardRoleId].push(a);
    });
    return groups;
  }, [assignments]);

  return { roles, assignments, grantable, discordRoles, members, isLoading, groupedAssignments, loadData };
}
