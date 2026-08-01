export const O = "#006bff";

export type { AutoRoleConfig, GuildRole as Role, InviteRoleRule as InviteRule } from "@/types/config";

export function roleColor(color: number) {
  if (!color) return "#5865f2";
  return `#${color.toString(16).padStart(6, "0")}`;
}
