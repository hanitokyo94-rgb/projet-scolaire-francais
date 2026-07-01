// Dashboard permission scopes — single source of truth shared by client & server.

export const PERMISSION_SCOPES = [
  "manage_permissions",
  "manage_protection",
  "manage_welcome",
  "manage_levels",
  "manage_tickets",
  "manage_tempvoice",
  "manage_scheduler",
  "manage_autorole",
  "manage_botprofile",
  "manage_character",
  "manage_custom_actions",
  "manage_rollback",
  "manage_notifications",
  "manage_server_setup",
  "manage_logs",
  "view_logs",
  "view_usage",
  "view_overview",
  "manage_auto_systems",
  "manage_custom_messages",
  "manage_applications",
] as const;

export type PermissionScope = (typeof PERMISSION_SCOPES)[number];

export const DASHBOARD_ROLE_LEVELS = ["co-admin", "moderator", "viewer", "custom"] as const;
export type DashboardRoleLevel = (typeof DASHBOARD_ROLE_LEVELS)[number];

export function isValidScope(scope: string): scope is PermissionScope {
  return (PERMISSION_SCOPES as readonly string[]).includes(scope);
}
