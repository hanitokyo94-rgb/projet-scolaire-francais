import * as fs from "node:fs";
import * as path from "node:path";
import { createCanvas } from "canvas";
import { getObjectStorage } from "./object-storage.js";

export interface BannerOptions {
  title?: string;
  badge?: string;
  brand?: string;
  theme?: string;
  colors?: string[];
  emblem?: string;
  grain?: boolean;
  mode?: "cover" | "background";
}

export const PRESET_THEMES: Record<string, { base: string; colors: string[] }> = {
  halo: {
    base: "#ff5005",
    colors: ["#ff5005", "#dbba95", "#d0bce1", "#ff7330"],
  },
  sunset: {
    base: "#ff007f",
    colors: ["#ff007f", "#7f00ff", "#00ffff", "#3b82f6"],
  },
  emerald: {
    base: "#059669",
    colors: ["#059669", "#14b8a6", "#d97706", "#10b981"],
  },
  cosmic: {
    base: "#8b5cf6",
    colors: ["#8b5cf6", "#ec4899", "#3b82f6", "#06b6d4"],
  },
  midnight: {
    base: "#1d4ed8",
    colors: ["#1d4ed8", "#4338ca", "#0284c7", "#38bdf8"],
  },
  crimson: {
    base: "#ef4444",
    colors: ["#ef4444", "#b91c1c", "#f97316", "#fbbf24"],
  },
  cyber: {
    base: "#06b6d4",
    colors: ["#06b6d4", "#a855f7", "#10b981", "#f43f5e"],
  },
  aurora: {
    base: "#10b981",
    colors: ["#10b981", "#06b6d4", "#8b5cf6", "#3b82f6"],
  },
  obsidian: {
    base: "#18181b",
    colors: ["#27272a", "#18181b", "#3f3f46", "#52525b"],
  },
};

const EMBLEM_SYMBOLS: Record<string, string> = {
  sparkles: "✦",
  voice: "🎙",
  rocket: "🚀",
  flame: "🔥",
  zap: "⚡",
  bot: "🤖",
  crown: "👑",
  shield: "🛡",
  star: "⭐",
  news: "📰",
  blog: "✍️",
};

const IMAGES_DIR = path.join(process.cwd(), "server", "data", "generated-images");

/**
 * Generates an ultra-high-resolution photorealistic 1280x720 Shader Gradient Banner
 * using node-canvas with organic wave interpolation, noise grain, and glassmorphic typography.
 * Automatically saves and uploads directly to Cloudflare R2 / S3 Object Storage!
 */
export async function generateGradientBannerSvg(opts: BannerOptions): Promise<{ imageUrl: string; fileName: string }> {
  const width = 1280;
  const height = 720;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const themeKey = (opts.theme || "halo").toLowerCase();
  const theme = PRESET_THEMES[themeKey] || PRESET_THEMES.halo || PRESET_THEMES.sunset;
  const colors = Array.isArray(opts.colors) && opts.colors.length >= 2 ? opts.colors : theme.colors;
  const baseColor = colors[0] || theme.base || "#ff5005";

  const c1 = colors[0] || "#ff5005";
  const c2 = colors[1] || "#dbba95";
  const c3 = colors[2] || "#d0bce1";
  const c4 = colors[3] || colors[0] || "#ff7330";

  const isBackgroundOnly = opts.mode === "background";

  // 1. Pure Vibrant Base
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, width, height);

  // 2. Multi-point organic shader mesh gradient simulation
  // Blob 1: Left / Top-Left Wave (c3 - lavender/violet)
  const g1 = ctx.createRadialGradient(width * 0.18, height * 0.35, 20, width * 0.22, height * 0.35, width * 0.70);
  g1.addColorStop(0, c3);
  g1.addColorStop(0.45, `${c3}dd`);
  g1.addColorStop(0.72, `${c3}55`);
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  // Blob 2: Center-Right Wave (c2 - warm peach/wheat)
  const g2 = ctx.createRadialGradient(width * 0.68, height * 0.58, 25, width * 0.68, height * 0.58, width * 0.62);
  g2.addColorStop(0, c2);
  g2.addColorStop(0.55, `${c2}bb`);
  g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  // Blob 3: Bottom Edge Flow
  const g3 = ctx.createRadialGradient(width * 0.85, height * 0.75, 20, width * 0.85, height * 0.75, width * 0.55);
  g3.addColorStop(0, c1);
  g3.addColorStop(0.6, `${c1}88`);
  g3.addColorStop(1, "transparent");
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, width, height);

  // Blob 4: Counter-glow
  const g4 = ctx.createRadialGradient(width * 0.5, height * 0.85, 20, width * 0.5, height * 0.85, width * 0.5);
  g4.addColorStop(0, c4);
  g4.addColorStop(0.5, `${c4}66`);
  g4.addColorStop(1, "transparent");
  ctx.fillStyle = g4;
  ctx.fillRect(0, 0, width, height);

  // Luminous 3D specular highlight (emulates WebGL light reflection)
  const centerGlow = ctx.createRadialGradient(width * 0.45, height * 0.28, 10, width * 0.45, height * 0.28, width * 0.50);
  centerGlow.addColorStop(0, "rgba(255, 255, 255, 0.40)");
  centerGlow.addColorStop(0.35, "rgba(255, 255, 255, 0.12)");
  centerGlow.addColorStop(1, "transparent");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  // 3. Digital Grain / Film Noise (tactile texture)
  if (opts.grain !== false) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const len = data.length;
    // Apply subtle high-frequency monochromatic noise
    for (let i = 0; i < len; i += 4) {
      const noise = (Math.random() - 0.5) * 16;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // 4. Glassmorphism Card & Typography (If not background only mode)
  if (!isBackgroundOnly) {
    const cardW = width * 0.84;
    const cardH = height * 0.58;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2;

    // Outer Card Glow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 12;

    // Translucent Frosted Glass Card
    ctx.fillStyle = "rgba(10, 12, 22, 0.45)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 32);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle inner top highlight
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cardX + 2, cardY + 2, cardW - 4, cardH * 0.4, 30);
    ctx.stroke();
    ctx.restore();

    // Typography
    const brand = opts.brand !== undefined ? opts.brand : "Dorx Creative";
    const title = opts.title || "تحديث وإعلان جديد";
    const badge = opts.badge || "v2 alpha";
    const emblemKey = (opts.emblem || "sparkles").toLowerCase();
    const emblemSymbol = EMBLEM_SYMBOLS[emblemKey] || "✦";

    let currentY = cardY + 70;
    ctx.textAlign = "center";

    // Brand with Emblem
    if (brand && brand.trim()) {
      ctx.font = "600 22px 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.fillText(`${emblemSymbol}  ${brand}`, width / 2, currentY);
      currentY += 65;
    } else {
      currentY += 25;
    }

    // Main Title
    ctx.save();
    ctx.font = "bold 50px 'Segoe UI', Roboto, 'Cairo', sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;

    // Word wrap if title is long
    const words = title.split(" ");
    const lines: string[] = [];
    let currentLine = "";
    const maxTextW = cardW * 0.88;

    for (const w of words) {
      const test = currentLine ? `${currentLine} ${w}` : w;
      if (ctx.measureText(test).width > maxTextW && currentLine) {
        lines.push(currentLine);
        currentLine = w;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, width / 2, currentY);
      currentY += 60;
    }
    ctx.restore();

    // Badge Pill
    if (badge && badge.trim()) {
      currentY += 10;
      ctx.font = "bold 18px 'Segoe UI', Roboto, sans-serif";
      const metrics = ctx.measureText(badge);
      const pillW = metrics.width + 44;
      const pillH = 36;
      const pillX = (width - pillW) / 2;
      const pillY = currentY - 22;

      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.fillText(badge, width / 2, currentY + 3);
      ctx.restore();
    }
  }

  // 5. Export PNG Buffer
  const pngBuffer = canvas.toBuffer("image/png");
  const fileName = `banner-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.png`;
  const key = `banners/${fileName}`;

  // 6. Direct Cloudflare R2 Upload
  const isS3Configured = !!(
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY &&
    process.env.S3_SECRET_KEY
  );

  if (isS3Configured) {
    try {
      const storage = getObjectStorage();
      await storage.put(key, pngBuffer, "image/png");
      // Durable canonical URL (never store expiring presigned links in DB).
      // Display links are re-signed fresh at read time (image-url-resolver).
      const { canonicalObjectUrl } = await import("./image-url-resolver.js");
      const imageUrl = canonicalObjectUrl(key);
      console.log("[GradientBanner] Successfully uploaded high-res PNG to Cloudflare R2:", imageUrl);
      return { imageUrl, fileName };
    } catch (err: any) {
      console.warn("[GradientBanner] Failed to upload to Cloudflare R2, falling back to local:", err?.message);
    }
  }

  // Local fallback if R2 is not reachable
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  const filePath = path.join(IMAGES_DIR, fileName);
  fs.writeFileSync(filePath, pngBuffer);

  return {
    imageUrl: `/api/generated-images/${fileName}`,
    fileName,
  };
}
