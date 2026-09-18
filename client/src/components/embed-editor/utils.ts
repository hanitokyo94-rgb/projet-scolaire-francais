import { EmbedData, ORANGE } from "./types";
import type {
    ComponentsV2Message,
    V2Container,
    V2MediaGallery,
    V2Section,
    V2TextDisplay,
} from "@shared/config/components-v2";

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
        mode: section.mode,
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
        mode: embed.mode,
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

/* ─── Mode conversion (Classic ↔ Components V2) ──────────────────────── */

const DEFAULT_V2_ACCENT = 0x5865f2;

function toColorInt(raw: string | number | undefined): number {
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw !== "string") return DEFAULT_V2_ACCENT;
    const parsed = parseInt(raw.replace("#", ""), 16);
    return Number.isFinite(parsed) ? parsed : DEFAULT_V2_ACCENT;
}

function legacyMarkdown(value: EmbedData): string {
    const parts: string[] = [];
    if (value.authorName) parts.push(`-# ${value.authorName}`);
    if (value.title) parts.push(`## ${value.title}`);
    if (value.description) parts.push(value.description);
    for (const field of value.fields || []) {
        if (field.name || field.value) parts.push(`**${field.name}**\n${field.value}`);
    }
    return parts.join("\n\n");
}

/** Build a real Components V2 tree from legacy flat fields (Classic → V2). */
export function buildV2MessageFromLegacy(value: EmbedData): ComponentsV2Message {
    const text = legacyMarkdown(value) || value.content || "";
    const textComponent: V2TextDisplay = { type: 10, content: text };
    const container: V2Container = {
        type: 17,
        accent_color: toColorInt(value.color),
        components: [textComponent],
    };

    if (value.thumbnailUrl) {
        const section: V2Section = {
            type: 9,
            components: [textComponent],
            accessory: { type: 11, media: { url: value.thumbnailUrl } },
        };
        container.components = [section];
    }
    if (value.imageUrl) {
        const gallery: V2MediaGallery = { type: 12, items: [{ media: { url: value.imageUrl } }] };
        container.components.push(gallery);
    }
    if (value.footerText || value.showTimestamp) {
        container.components.push({ type: 14, divider: true, spacing: 1 });
        container.components.push({
            type: 10,
            content: `-# ${[value.footerText, value.showTimestamp ? "<t:TIMESTAMP:f>" : ""].filter(Boolean).join(" • ")}`,
        });
    }
    return { version: 2, components: [container] };
}

/** Best-effort extraction of legacy flat fields from a V2 tree (V2 → Classic). */
export function v2TreeToLegacy(message: ComponentsV2Message): Partial<EmbedData> {
    const container = message.components.find(
        (component): component is V2Container => component.type === 17,
    );
    if (!container) return {};

    const out: Partial<EmbedData> = {};
    if (typeof container.accent_color === "number") {
        out.color = `#${container.accent_color.toString(16).padStart(6, "0")}`;
    }

    const first = container.components[0];
    let body = "";
    if (first?.type === 10) body = first.content;
    else if (first?.type === 9) body = first.components.map((c) => c.content).join("\n\n");

    // Pull a leading "## Title" heading back out into the classic title field.
    const titleMatch = body.match(/^##\s+(.+?)(?:\n|$)/);
    if (titleMatch) {
        out.title = titleMatch[1].trim();
        body = body.slice(titleMatch[0].length).replace(/^\s+/, "");
    }
    out.description = body;

    const section = container.components.find(
        (component): component is V2Section => component.type === 9,
    );
    if (section?.accessory?.type === 11) out.thumbnailUrl = section.accessory.media.url;

    const gallery = container.components.find(
        (component): component is V2MediaGallery => component.type === 12,
    );
    if (gallery?.items?.[0]?.media?.url) out.imageUrl = gallery.items[0].media.url;

    const textNodes = container.components.filter(
        (component): component is V2TextDisplay => component.type === 10,
    );
    const footerNode = textNodes[textNodes.length - 1];
    if (textNodes.length > 1 && footerNode?.content.startsWith("-# ")) {
        const raw = footerNode.content.slice(3);
        out.showTimestamp = raw.includes("<t:TIMESTAMP:f>");
        out.footerText = raw
            .replace(/ • <t:TIMESTAMP:f>/g, "")
            .replace(/<t:TIMESTAMP:f>/g, "")
            .replace(/ •\s*$/, "")
            .trim();
    }
    return out;
}
