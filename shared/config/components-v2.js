/** Discord Components V2 persisted model shared by dashboard and bot runtime. */
export const COMPONENTS_V2_FLAG = 1 << 15;
export const emptyComponentsV2Message = () => ({
    version: 2,
    components: [
        {
            type: 17,
            components: [
                { type: 10, content: "## New message" },
            ],
            accent_color: 0x5865f2,
        },
    ],
});
export function createComponentsV2Message(options) {
    const rawColor = options.color;
    const accentColor = typeof rawColor === "number"
        ? rawColor
        : rawColor && Number.isFinite(parseInt(rawColor.replace("#", ""), 16))
            ? parseInt(rawColor.replace("#", ""), 16)
            : 0x5865f2;
    const body = options.content || "";
    const container = { type: 17, accent_color: accentColor, components: [] };
    if (body) {
        if (options.thumbnailUrl) {
            container.components.push({ type: 9, components: [{ type: 10, content: body }], accessory: { type: 11, media: { url: options.thumbnailUrl } } });
        }
        else {
            container.components.push({ type: 10, content: body });
        }
    }
    if (options.imageUrl)
        container.components.push({ type: 12, items: [{ media: { url: options.imageUrl } }] });
    if (options.footerText || options.showTimestamp) {
        container.components.push({ type: 14, divider: true, spacing: 1 });
        container.components.push({ type: 10, content: `-# ${[options.footerText, options.showTimestamp ? "<t:TIMESTAMP:f>" : ""].filter(Boolean).join(" • ")}` });
    }
    if (!container.components.length)
        container.components.push({ type: 10, content: "" });
    return { version: 2, components: [container] };
}
export const isComponentsV2Message = (value) => {
    if (!value || typeof value !== "object")
        return false;
    const message = value;
    return message.version === 2 && Array.isArray(message.components);
};
const countNodes = (nodes) => {
    if (!Array.isArray(nodes))
        return 0;
    return nodes.reduce((total, node) => total + 1 + countNodes(node?.components) + countNodes(node?.items), 0);
};
const fail = (path, message) => ({ ok: false, error: `${path}: ${message}` });
function validateNode(node, path, topLevel) {
    if (!node || typeof node !== "object" || typeof node.type !== "number")
        return fail(path, "component type is required");
    switch (node.type) {
        case 17: {
            if (!topLevel)
                return fail(path, "Container is only allowed at message top level");
            if (!Array.isArray(node.components))
                return fail(path, "Container.components must be an array");
            for (let i = 0; i < node.components.length; i += 1) {
                const result = validateNode(node.components[i], `${path}.components[${i}]`, false);
                if ("error" in result)
                    return { ok: false, error: result.error };
            }
            return { ok: true };
        }
        case 10:
            return typeof node.content === "string" ? { ok: true } : fail(path, "Text Display.content must be a string");
        case 14:
            return node.spacing === undefined || node.spacing === 1 || node.spacing === 2
                ? { ok: true }
                : fail(path, "Separator.spacing must be 1 or 2");
        case 12:
            if (!Array.isArray(node.items) || node.items.length < 1 || node.items.length > 10)
                return fail(path, "Media Gallery.items must contain 1 to 10 items");
            return node.items.every((item) => typeof item?.media?.url === "string" && item.media.url.length > 0)
                ? { ok: true }
                : fail(path, "Media Gallery items need media.url");
        case 9:
            if (!Array.isArray(node.components) || node.components.length < 1 || node.components.length > 3)
                return fail(path, "Section.components must contain 1 to 3 Text Displays");
            if (!node.components.every((child) => child?.type === 10 && typeof child.content === "string"))
                return fail(path, "Section children must be Text Displays");
            return node.accessory === undefined || node.accessory?.type === 2 || node.accessory?.type === 11
                ? { ok: true }
                : fail(path, "Section.accessory must be a Button or Thumbnail");
        case 1:
            if (!Array.isArray(node.components) || node.components.length < 1 || node.components.length > 5)
                return fail(path, "Action Row must contain 1 to 5 buttons");
            return node.components.every((button) => button?.type === 2 && typeof button.custom_id === "string" && button.custom_id.length >= 1)
                ? { ok: true }
                : fail(path, "Action Row buttons need custom_id");
        case 13:
            return typeof node.file?.url === "string" && node.file.url.length > 0 ? { ok: true } : fail(path, "File.file.url is required");
        default:
            return fail(path, `unsupported message component type ${node.type}`);
    }
}
export function validateComponentsV2Message(value) {
    if (!isComponentsV2Message(value))
        return { ok: false, error: "componentsV2 must be a version 2 message with a components array" };
    if (value.components.length === 0)
        return { ok: false, error: "componentsV2 must contain at least one component" };
    if (countNodes(value.components) > 40)
        return { ok: false, error: "componentsV2 cannot contain more than 40 total components" };
    if (!value.components.some((component) => component.type === 17))
        return { ok: false, error: "componentsV2 must contain a Container component" };
    for (let i = 0; i < value.components.length; i += 1) {
        const result = validateNode(value.components[i], `components[${i}]`, true);
        if ("error" in result)
            return { ok: false, error: result.error };
    }
    return { ok: true, value: JSON.parse(JSON.stringify(value)) };
}
export function normalizeComponentsV2Message(value) {
    const result = validateComponentsV2Message(value);
    return result.ok ? result.value : undefined;
}
