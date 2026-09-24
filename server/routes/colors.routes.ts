import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  mergeColorRolesSettings,
  buildColorPanelControls,
} from "../../shared/config/color-roles-defaults.js";
import { sendMessage, sendMessageWithFiles } from "../lib/discord-rest.js";

// Color Roles system — per-guild settings + real panel publishing.
// Settings: one jsonb document per guild (key "color_roles_settings").
// Panel send: a REAL Components V2 message — accent container with the panel
// text + the canvas showcase image (media gallery) + numbered/name/emoji
// buttons or a select menu, matching the dashboard editor exactly.
const NS = "color_roles_settings";
const COMPONENTS_V2_FLAG = 1 << 15;

/** `{ name, id, animated }` from a unicode emoji or a <a:name:id> tag. */
function emojiField(e: string): Record<string, unknown> | undefined {
  const tag = /^<a?:([A-Za-z0-9_~]+):(\d+)>$/.exec(e.trim());
  if (tag) return { name: tag[1], id: tag[2], animated: e.trim().startsWith("<a:") };
  return e.trim() ? { name: e.trim() } : undefined;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Action rows for the palette controls (buttons / select / reset). */
function buildControlRows(controls: ReturnType<typeof buildColorPanelControls>): any[] {
  const rows: any[] = [];
  if (controls.select) {
    rows.push({
      type: 1,
      components: [
        {
          type: 3,
          custom_id: controls.select.customId,
          placeholder: controls.select.placeholder,
          min_values: 1,
          max_values: 1,
          options: controls.select.options.map((o) => ({
            label: o.label,
            value: o.value,
            description: o.desc || undefined,
            emoji: emojiField(o.emoji),
          })),
        },
      ],
    });
  } else {
    for (const row of chunk(controls.buttons, 5)) {
      rows.push({
        type: 1,
        components: row.map((b) => ({
          type: 2,
          style: b.style === "primary" ? 1 : b.style === "success" ? 3 : b.style === "danger" ? 4 : 2,
          custom_id: b.customId,
          label: b.label || undefined,
          emoji: emojiField(b.emoji),
        })),
      });
    }
  }
  if (controls.reset) {
    rows.push({
      type: 1,
      components: [
        {
          type: 2,
          style: 4,
          custom_id: controls.reset.customId,
          label: controls.reset.label,
          emoji: emojiField(controls.reset.emoji),
        },
      ],
    });
  }
  return rows;
}

/** The Components V2 payload — container body + appended control rows. */
function buildPanelPayload(config: ReturnType<typeof mergeColorRolesSettings>, imageUrl: string) {
  const controls = buildColorPanelControls(config);
  const accent = parseInt(String(config.image.titleColor || "#5865F2").replace("#", ""), 16) || 0x5865f2;

  let containerComponents: any[];
  if (config.panel.design?.components?.length) {
    // Custom body from the dashboard V2 editor — reuse its container.
    const designed = config.panel.design.components.find((c: any) => c.type === 17) as any;
    containerComponents = Array.isArray(designed?.components) ? [...designed.components] : [];
  } else {
    containerComponents = [];
    if (config.panel.message?.trim()) {
      containerComponents.push({ type: 10, content: config.panel.message });
    }
    if (config.panel.message?.trim()) {
      containerComponents.push({ type: 14, divider: true, spacing: 1 });
    }
  }
  // The showcase image is appended at the END of the container (mirrors the
  // welcome card flow) unless the design already includes a gallery with it.
  const hasGallery = containerComponents.some((c: any) => c.type === 12);
  const designHasImage = hasGallery && containerComponents.some((c: any) =>
    c.type === 12 && JSON.stringify(c).includes(imageUrl));
  if (imageUrl && !designHasImage) {
    containerComponents.push({ type: 12, items: [{ media: { url: imageUrl } }] });
  }
  if (!containerComponents.length) {
    containerComponents.push({ type: 10, content: "🎨 **ألوان السيرفر**" });
  }

  return {
    flags: COMPONENTS_V2_FLAG,
    components: [
      { type: 17, accent_color: accent, components: containerComponents },
      ...buildControlRows(controls),
    ],
  };
}

/** Fetch the showcase banner bytes so the image-only mode can attach the
 *  file directly (Discord then renders it as a plain image — GIFs animate). */
async function fetchImageAttachment(url: string): Promise<{ data: Buffer; contentType: string; name: string } | null> {
  try {
    const target = /^https?:\/\//i.test(url)
      ? url
      : new URL(url, process.env.DISCORD_REDIRECT_URI || process.env.DASHBOARD_URL || `http://localhost:${process.env.PORT || 3000}`).toString();
    const res = await fetch(target, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > 10 * 1024 * 1024) return null;
    const ct = (res.headers.get("content-type") || "").split(";")[0].trim();
    const ext =
      ct === "image/gif" ? ".gif"
      : ct === "image/webp" ? ".webp"
      : ct === "image/jpeg" ? ".jpg"
      : ".png";
    return { data: buf, contentType: ct || "image/png", name: `color-showcase${ext}` };
  } catch {
    return null;
  }
}

export function registerColorsRoutes(app: Express): void {
  app.get(
    "/api/colors/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeColorRolesSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/colors/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_colors"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const config = mergeColorRolesSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated color roles settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Send the color panel to a channel — a REAL Components V2 message built
  // from the live settings (container + showcase image + numbered/name/emoji
  // buttons or select menu + reset). A freshly exported canvas PNG can be
  // supplied via body.imageUrl — it is persisted as panel.image and sent.
  app.post(
    "/api/colors/panel/send",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_colors"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, channelId, imageUrl: freshImage } = req.body as {
          guildId: string;
          channelId: string;
          imageUrl?: string;
        };
        if (!guildId || !channelId)
          return res.status(400).json({ error: "Missing guildId or channelId" });

        const config = mergeColorRolesSettings(
          await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {}),
        );
        if (!config.enabled)
          return res.status(400).json({ error: "نظام الألوان معطل — فعّله من الأعلى أولاً" });
        if (config.gradients.length === 0)
          return res.status(400).json({ error: "لا توجد تدرجات في اللوحة — أضف واحداً أولاً" });

        let image = String(freshImage || "").trim() || config.panel.image || "";
        // The upload endpoint can hand out a site-relative path — Discord
        // only accepts absolute https URLs, so resolve it against the
        // dashboard origin before persisting/sending.
        if (image && !/^https?:\/\//i.test(image)) {
          image = new URL(
            image,
            process.env.DISCORD_REDIRECT_URI || process.env.DASHBOARD_URL || `http://localhost:${process.env.PORT || 3000}`,
          ).toString();
        }
        if (image && image !== config.panel.image) {
          config.panel.image = image;
          await repos.jsonDocumentRepo.save(NS, guildId, config);
          await auditGuildAction(req, guildId, "Color panel showcase image set", { image });
        }

        // Image-only publish mode: NO V2 container, NO text — just the
        // showcase banner attached as a real file (PNG still or animated
        // GIF) with the same interactive color controls as the V2 panel
        // (buttons / select menu + reset), so members can still claim a
        // color. Text is intentionally NOT sent in this mode.
        if (config.panel.mode === "image") {
          if (!image) {
            return res.status(400).json({
              error: "صورة المعرض غير موجودة — ولّدها من تاب Showcase ثم اضغط «صورة اللوحة PNG» أو «صورة اللوحة GIF»",
            });
          }
          const file = await fetchImageAttachment(image);
          if (!file) {
            return res.status(400).json({ error: "تعذر تحميل صورة المعرض من الرابط المحفوظ — ولّدها من جديد من تاب Showcase" });
          }
          const controlRows = buildControlRows(buildColorPanelControls(config));
          const msg = await sendMessageWithFiles(
            channelId,
            controlRows.length ? { components: controlRows } : {},
            [file],
          );
          await auditGuildAction(req, guildId, "Color panel sent (image only + controls)", { channelId, messageId: msg?.id, image });
          return res.json({ success: true, messageId: msg?.id, imageUrl: image, mode: "image" });
        }

        const payload = buildPanelPayload(config, image);
        const msg = await sendMessage(channelId, payload);
        await auditGuildAction(req, guildId, "Color panel sent (V2)", { channelId, messageId: msg?.id });
        res.json({ success: true, messageId: msg?.id, imageUrl: image || undefined });
      } catch (error: any) {
        res.status(502).json({ error: `تعذر إرسال اللوحة: ${error.message}` });
      }
    },
  );
}
