export interface MessageButton {
  label: string;
  url?: string;
  emoji?: string;
  style?: "link" | "primary" | "secondary" | "danger";
}

export interface EmbedField {
  name: string;
  value: string;
  inline: boolean;
}

export interface MessageConfig {
  type: "embed" | "plain";
  content?: string;

  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  embedColorEnabled?: boolean;

  embedThumbnail?: string;
  embedImage?: string;
  embedFooterText?: string;
  embedFooterIcon?: string;

  fields?: EmbedField[];
  buttons?: MessageButton[];

  /** Real Components V2 tree authored by the shared EmbedEditor. */
  isComponentsV2?: boolean;
  componentsV2?: import("@shared/config/components-v2").ComponentsV2Message;
}
