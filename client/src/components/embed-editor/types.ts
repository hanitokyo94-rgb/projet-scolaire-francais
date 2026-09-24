import type { ComponentsV2Message } from "@shared/config/components-v2";

export const ORANGE = "#5865F2"; // Discord blurple style

export interface EmbedFieldData {
    id: string;
    name: string;
    value: string;
    inline: boolean;
}

export type EmbedEditorMode = "classic" | "v2" | "image_only" | "text_only";

export interface EmbedData {
    content?: string;
    authorName?: string;
    authorIconUrl?: string;
    authorUrl?: string;
    title?: string;
    titleUrl?: string;
    description?: string;
    color: string;
    thumbnailUrl?: string;
    imageUrl?: string;
    footerText?: string;
    footerIconUrl?: string;
    showTimestamp?: boolean;
    fields: EmbedFieldData[];
    isComponentsV2?: boolean;
    /** Real persisted Discord Components V2 tree. Legacy fields remain for migration only. */
    componentsV2?: ComponentsV2Message;
    /** Message visual format: classic embed, Component V2 container, image only, or plain text */
    mode?: EmbedEditorMode;
}

export interface EmbedPlaceholder {
    value: string;
    descAr: string;
    descEn: string;
}

export interface EmbedEditorLimits {
    content: number;
    authorName: number;
    title: number;
    description: number;
    fieldName: number;
    fieldValue: number;
    footerText: number;
}

export interface EmbedEditorConfig {
    /** Deprecated — the editor is always Components V2 now. Kept so existing
     *  call sites compile; the value is ignored. */
    mode?: "embed" | "container-v2" | "both";
    isAr: boolean;
    botName?: string;
    botAvatarUrl?: string;
    placeholders?: EmbedPlaceholder[];
    showContent?: boolean;
    showAuthor?: boolean;
    showThumbnail?: boolean;
    showImage?: boolean;
    /** When children (an appended preview, e.g. the welcome card) are present,
     *  hide the manual Media Gallery upload — the bot owns the image role in
     *  that flow. Used by the Welcome message editor only. */
    hideImageWhenChildren?: boolean;
    /** Bot-owned image (e.g. the color panel canvas banner) displayed INSIDE
     *  the container preview exactly where the sender appends it — display
     *  only, no upload/remove controls. Requires hideImageWhenChildren. */
    previewImage?: string;
    /** Lock the image in image_only mode: hide the Change/Remove overlay —
     *  the image is owned elsewhere (e.g. generated in the Showcase tab). */
    lockImage?: boolean;
    showFooter?: boolean;
    showFields?: boolean;
    showTimestampToggle?: boolean;
    maxFields?: number;
    limits?: Partial<EmbedEditorLimits>;
    emptyLabels?: Partial<{
        author: string;
        title: string;
        description: string;
        footer: string;
        fieldName: string;
        fieldValue: string;
        image: string;
    }>;
}

export const DEFAULT_LIMITS: EmbedEditorLimits = {
    content: 2000,
    authorName: 256,
    title: 256,
    description: 4096,
    fieldName: 256,
    fieldValue: 1024,
    footerText: 2048,
};

export const PALETTE_SWATCHES = ["#5865F2", "#248046", "#DA373C", "#F0B232", "#EB459E", "#00B0F4", "#949BA4", "#E8380D"];
