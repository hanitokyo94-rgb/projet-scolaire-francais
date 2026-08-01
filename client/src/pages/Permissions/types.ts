export interface Role {
  id: string;
  name: string;
  level: string;
  permissions: string[];
  color: string | null;
}

export interface Assignment {
  id: string;
  discordUserId: string | null;
  discordRoleId: string | null;
  dashboardRoleId: string;
  assignedBy: string;
}
