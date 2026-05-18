export const O = "#E8380D";

export interface Role {
  id: string;
  name: string;
  color: number;
}

export interface InviteRule {
  id: string;
  code: string;
  label: string;
  roles: string[];
}

export interface AutoRoleConfig {
  humanRoles: string[];
  botRoles: string[];
  inviteRoles: InviteRule[];
  restoreRoles: boolean;
}

export function roleColor(color: number) {
  if (!color) return "#5865f2";
  return `#${color.toString(16).padStart(6, "0")}`;
}
