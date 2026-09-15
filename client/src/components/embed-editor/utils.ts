import { EmbedData, ORANGE } from "./types";

export function uid() {
    return Math.random().toString(36).slice(2, 9);
}

export function emptyEmbed(color: string = "#5865F2"): EmbedData {
    return {
        content: "",
        authorName: "",
        authorIconUrl: "",
        authorUrl: "",
        title: "",
        titleUrl: "",
        description: "",
        color,
        thumbnailUrl: "",
        imageUrl: "",
        footerText: "",
        footerIconUrl: "",
        showTimestamp: false,
        fields: [],
        isComponentsV2: true,
    };
}

export function insertAtCursor(
    el: HTMLTextAreaElement | HTMLInputElement,
    currentValue: string,
    setValue: (v: string) => void,
    text: string
) {
    const start = el.selectionStart ?? currentValue.length;
    const end = el.selectionEnd ?? currentValue.length;
    const next = currentValue.slice(0, start) + text + currentValue.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
        el.focus();
        const pos = start + text.length;
        try {
            el.setSelectionRange(pos, pos);
        } catch { }
    });
}

export function sectionToEmbed(section: any): EmbedData {
    return {
        content: section.content || "",
        authorName: section.authorName || "",
        authorIconUrl: section.authorIconUrl || "",
        authorUrl: section.authorUrl || "",
        title: section.embedTitle || "",
        titleUrl: section.titleUrl || "",
        description: section.embedDescription || "",
        color: section.embedColor || ORANGE,
        thumbnailUrl: section.thumbnailUrl || "",
        imageUrl: section.imageUrl || "",
        footerText: section.footerText || "",
        footerIconUrl: section.footerIconUrl || "",
        showTimestamp: !!section.showTimestamp,
        fields: section.fields || [],
        isComponentsV2: section.isComponentsV2 !== false,
        componentsV2: section.componentsV2,
    };
}

export function applyEmbedToSection<T extends Record<string, any>>(section: T, embed: EmbedData): T {
    return {
        ...section,
        content: embed.content,
        authorName: embed.authorName,
        authorIconUrl: embed.authorIconUrl,
        authorUrl: embed.authorUrl,
        embedTitle: embed.title,
        titleUrl: embed.titleUrl,
        embedDescription: embed.description,
        embedColor: embed.color,
        thumbnailUrl: embed.thumbnailUrl,
        imageUrl: embed.imageUrl,
        footerText: embed.footerText,
        footerIconUrl: embed.footerIconUrl,
        showTimestamp: embed.showTimestamp,
        fields: embed.fields,
        isComponentsV2: embed.isComponentsV2,
        // Persist the real Components V2 tree so the bot can send it as-is.
        componentsV2: embed.componentsV2,
    };
}
