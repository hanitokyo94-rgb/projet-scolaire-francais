export interface EmbedAuthor {
  name?: string;
  icon_url?: string;
}

export interface EmbedFooter {
  text?: string;
  icon_url?: string;
}

export interface EmbedConfig {
  title?: string;
  description?: string;
  color?: string;
  author?: EmbedAuthor;
  footer?: EmbedFooter;
  thumbnail?: string;
  image?: string;
}

export interface ReplyConfig {
  content?: string;
  ephemeral?: boolean;
}

export interface ButtonConfig {
  id: string;
  label?: string;
  emoji?: string;
  style?: string;
  actionType?: string;
  reply?: ReplyConfig;
  roleId?: string;
}

export interface SelectOptionConfig {
  id: string;
  label?: string;
  description?: string;
  emoji?: string;
  actionType?: string;
  reply?: ReplyConfig;
  roleId?: string;
}

export interface SelectConfig {
  id: string;
  placeholder?: string;
  options?: SelectOptionConfig[];
}

export interface ReactionConfig {
  id: string;
  emoji?: string;
  actionType?: string;
  roleId?: string;
}

import type { ComponentsV2Message } from "@shared/config/components-v2";

export interface CustomActionConfig {
  name?: string;
  type?: string;
  embeds?: EmbedConfig[];
  /** Real Discord Components V2 tree used by the runtime renderer. */
  componentsV2?: ComponentsV2Message;
  content?: string;
  buttons?: ButtonConfig[];
  selects?: SelectConfig[];
  reactions?: ReactionConfig[];
  targetChannel?: string;
}

export interface EmojiTarget {
  type: string;
  id: string;
  optId?: string;
}
