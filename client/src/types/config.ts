export interface GuildRole {
  id: string;
  name: string;
  color: number;
}

export interface GuildChannel {
  id: string;
  name: string;
  type: number | string;
  parent_id?: string | null;
}

export interface GuildEmoji {
  id: string;
  name: string;
  animated?: boolean;
}

export interface InviteRoleRule {
  id: string;
  code: string;
  label: string;
  roles: string[];
}

export interface AutoRoleConfig {
  humanRoles: string[];
  botRoles: string[];
  inviteRoles: InviteRoleRule[];
  restoreRoles: boolean;
}

export interface WelcomeConfig {
  enabled?: boolean;
  channelId?: string;
  message?: string;
  embed?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface TicketPanelConfig {
  id?: string;
  name: string;
  type: string;
  buttonStyle: string;
  embeds: Array<Record<string, unknown>>;
  mode: string;
  [key: string]: unknown;
}

export const defaultAutoRoleConfig: AutoRoleConfig = {
  humanRoles: [],
  botRoles: [],
  inviteRoles: [],
  restoreRoles: false,
};

export function normalizeAutoRoleConfig(config: Partial<AutoRoleConfig> | null | undefined): AutoRoleConfig {
  return {
    humanRoles: Array.isArray(config?.humanRoles) ? config.humanRoles : [],
    botRoles: Array.isArray(config?.botRoles) ? config.botRoles : [],
    inviteRoles: Array.isArray(config?.inviteRoles) ? config.inviteRoles : [],
    restoreRoles: Boolean(config?.restoreRoles),
  };
}
