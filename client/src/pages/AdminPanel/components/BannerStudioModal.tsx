import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Download,
  Check,
  Palette,
  Type,
  Eye,
  Sliders,
  X,
  Layers,
  Code,
  Copy,
  Gauge,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { ShaderGradientInspector } from "@/components/ui/ShaderGradientInspector";
import { apiFetch } from "../hooks/core";

export interface BannerPreset {
  id: string;
  name: string;
  nameAr: string;
  type: "waterPlane" | "plane" | "sphere";
  color1: string;
  color2: string;
  color3: string;
}

export const SHADER_PRESETS: BannerPreset[] = [
  {
    id: "halo",
    name: "00 Halo",
    nameAr: "هالو الشمسي (Halo)",
    type: "waterPlane",
    color1: "#ff5005",
    color2: "#dbba95",
    color3: "#d0bce1",
  },
  {
    id: "sunset",
    name: "Eleven Sunset",
    nameAr: "غروب Eleven الشفقي",
    type: "waterPlane",
    color1: "#ff007f",
    color2: "#7f00ff",
    color3: "#00ffff",
  },
  {
    id: "emerald",
    name: "Emerald Nebula",
    nameAr: "سديم Dubbing الأخضر",
    type: "waterPlane",
    color1: "#059669",
    color2: "#14b8a6",
    color3: "#d97706",
  },
  {
    id: "cosmic",
    name: "Cosmic Violet",
    nameAr: "الأرجواني الكوني",
    type: "waterPlane",
    color1: "#8b5cf6",
    color2: "#ec4899",
    color3: "#3b82f6",
  },
  {
    id: "midnight",
    name: "Royal Midnight",
    nameAr: "الأزرق الملكي العميق",
    type: "waterPlane",
    color1: "#1d4ed8",
    color2: "#4338ca",
    color3: "#0284c7",
  },
  {
    id: "crimson",
    name: "Crimson Blaze",
    nameAr: "اللهب القرمزي",
    type: "plane",
    color1: "#ef4444",
    color2: "#b91c1c",
    color3: "#f97316",
  },
  {
    id: "cyber",
    name: "Cyber Neon",
    nameAr: "السايبر النيوني",
    type: "sphere",
    color1: "#06b6d4",
    color2: "#a855f7",
    color3: "#10b981",
  },
  {
    id: "aurora",
    name: "Borealis Sky",
    nameAr: "الشفق القطبي",
    type: "waterPlane",
    color1: "#10b981",
    color2: "#06b6d4",
    color3: "#8b5cf6",
  },
  {
    id: "obsidian",
    name: "Dark Obsidian",
    nameAr: "الأوبسيديان الفاخر",
    type: "plane",
    color1: "#27272a",
    color2: "#18181b",
    color3: "#3f3f46",
  },
];

export const AVAILABLE_EMBLEMS = [
  { id: "none", label: "بدون أيقونة", symbol: "" },
  { id: "sparkles", label: "نجوم ساطعة", symbol: "✦" },
  { id: "blog", label: "قلم تدوين", symbol: "✍️" },
  { id: "news", label: "صحيفة", symbol: "📰" },
  { id: "voice", label: "صوتية", symbol: "🎙" },
  { id: "rocket", label: "صاروخ", symbol: "🚀" },
  { id: "flame", label: "لهب", symbol: "🔥" },
  { id: "zap", label: "برق", symbol: "⚡" },
  { id: "bot", label: "ذكاء اصطناعي", symbol: "🤖" },
  { id: "crown", label: "تاج", symbol: "👑" },
  { id: "shield", label: "حماية", symbol: "🛡" },
  { id: "star", label: "نجمة", symbol: "⭐" },
];

export type BannerStudioMode = "news" | "blog_cover" | "blog_bg";

interface BannerStudioModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTitle?: string;
  initialBadge?: string;
  initialBrand?: string;
  initialMode?: BannerStudioMode;
  onApply: (imageUrl: string) => void;
}

export function BannerStudioModal({
  open,
  onOpenChange,
  initialTitle = "ميزة القنوات الصوتية المؤقتة",
  initialBadge = "v2 alpha",
  initialBrand = "Dorx Creative",
  initialMode = "news",
  onApply,
}: BannerStudioModalProps) {
  const { toast } = useToast();
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Mode: News Banner vs Blog Post Cover vs Blog Reader Background
  const [studioMode, setStudioMode] = useState<BannerStudioMode>(initialMode);

  // Shader Colors (Official ShaderGradient Props)
  const [color1, setColor1] = useState("#ff007f");
  const [color2, setColor2] = useState("#7f00ff");
  const [color3, setColor3] = useState("#00ffff");
  const [activePresetId, setActivePresetId] = useState<string>("sunset");

  // Shader Motion & Mesh settings
  const [uSpeed, setUSpeed] = useState<number>(0.05); // 0.05 = Smooth tranquil, 0 = Static freeze
  const [shaderType, setShaderType] = useState<"waterPlane" | "plane" | "sphere">("waterPlane");
  const [grain, setGrain] = useState<boolean>(true);
  const [brightness, setBrightness] = useState<number>(1.2);

  // Typography & Content
  const [brandText, setBrandText] = useState(initialBrand || "Dorx Creative");
  const [showBrand, setShowBrand] = useState(true);

  const [titleText, setTitleText] = useState(initialTitle || "Introducing Flows Agent");
  const [titleSize, setTitleSize] = useState<"md" | "lg" | "xl">("lg");

  const [badgeText, setBadgeText] = useState(initialBadge || "v2 alpha");
  const [showBadge, setShowBadge] = useState(true);

  const [emblem, setEmblem] = useState<string>("sparkles");
  const [textAlign, setTextAlign] = useState<"center" | "start">("center");
  // Default to false so text floats directly on gradient (like Image 2 / 00 Halo)
  const [frostedBackdrop, setFrostedBackdrop] = useState(false);
  const [fontStyle, setFontStyle] = useState<"sans" | "serif" | "mono">("sans");
  const [showArrows, setShowArrows] = useState<boolean>(false);
  const [showInspectorModal, setShowInspectorModal] = useState<boolean>(false);

  // Export state
  const [isExporting, setIsExporting] = useState(false);

  // Sync initial props
  useEffect(() => {
    if (open) {
      if (initialTitle) setTitleText(initialTitle);
      if (initialBadge) setBadgeText(initialBadge);
      if (initialBrand) setBrandText(initialBrand);
      if (initialMode) setStudioMode(initialMode);
    }
  }, [open, initialTitle, initialBadge, initialBrand, initialMode]);

  const selectPreset = (p: BannerPreset) => {
    setActivePresetId(p.id);
    setColor1(p.color1);
    setColor2(p.color2);
    setColor3(p.color3);
    setShaderType(p.type);
  };

function drawProceduralMesh(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  c1: string,
  c2: string,
  c3: string,
  withGrain: boolean
) {
  // 1. Pure dominant base (e.g. #ff5005 for 00 Halo) - Vibrant and radiant!
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, width, height);

  // 2. Left / Top-Left vibrant wave (c3 - violet/pink/lavender highlight)
  const gLeft = ctx.createRadialGradient(
    width * 0.16, height * 0.35, 20,
    width * 0.22, height * 0.35, width * 0.70
  );
  gLeft.addColorStop(0, c3);
  gLeft.addColorStop(0.42, `${c3}dd`);
  gLeft.addColorStop(0.70, `${c3}55`);
  gLeft.addColorStop(1, "transparent");
  ctx.fillStyle = gLeft;
  ctx.fillRect(0, 0, width, height);

  // 3. Center-right warm peach wave (c2)
  const gCenter = ctx.createRadialGradient(
    width * 0.68, height * 0.58, 25,
    width * 0.68, height * 0.58, width * 0.62
  );
  gCenter.addColorStop(0, c2);
  gCenter.addColorStop(0.55, `${c2}bb`);
  gCenter.addColorStop(1, "transparent");
  ctx.fillStyle = gCenter;
  ctx.fillRect(0, 0, width, height);

  // 4. Luminous 3D specular highlight (emulates WebGL light reflection)
  const gSpec = ctx.createRadialGradient(
    width * 0.45, height * 0.28, 10,
    width * 0.45, height * 0.28, width * 0.50
  );
  gSpec.addColorStop(0, "rgba(255, 255, 255, 0.40)");
  gSpec.addColorStop(0.35, "rgba(255, 255, 255, 0.12)");
  gSpec.addColorStop(1, "transparent");
  ctx.fillStyle = gSpec;
  ctx.fillRect(0, 0, width, height);

  // 5. Dense tactile film grain / stippled shader noise matching WebGL
  if (withGrain) {
    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        // Fine-grained tactile noise (-22 to +22)
        const noise = (Math.random() - 0.5) * 44;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
      ctx.putImageData(imgData, 0, 0);
    } catch {
      // Fallback in case of context security restriction
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      for (let i = 0; i < 25000; i++) {
        ctx.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
      }
    }
  }
}

  // High-Res snapshot capture compositor combining 3D WebGL + 2D Typography with infallible fallback
  const getCompositedCanvas = (): HTMLCanvasElement => {
    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = 1280;
    outputCanvas.height = 720;
    const ctx = outputCanvas.getContext("2d");
    if (!ctx) return outputCanvas;

    // 1. Try to copy live 3D Shader WebGL Canvas if rendered and available
    let webglCaptured = false;
    try {
      const webglCanvas = (
        previewContainerRef.current?.querySelector("canvas") ||
        document.getElementById("gradientCanvas")
      ) as HTMLCanvasElement | null;

      if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
        ctx.drawImage(webglCanvas, 0, 0, 1280, 720);
        webglCaptured = true;
      }
    } catch (e) {
      console.warn("Direct WebGL canvas copy unavailable, using procedural mesh:", e);
      webglCaptured = false;
    }

    // 2. If WebGL was not ready or buffer was cleared, render procedural organic mesh matching Image 2
    if (!webglCaptured) {
      drawProceduralMesh(ctx, 1280, 720, color1, color2, color3, grain);
    }

    // 2. If not Reader Background mode, draw typography and overlay
    if (studioMode !== "blog_bg") {
      // Frosted Glass Card
      if (frostedBackdrop) {
        ctx.save();
        const cardW = 1280 * 0.82;
        const cardH = 720 * 0.55;
        const cardX = (1280 - cardW) / 2;
        const cardY = (720 - cardH) / 2;

        ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 36);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Typography
      ctx.save();
      const isCenter = textAlign === "center";
      const startX = isCenter ? 1280 * 0.5 : 1280 * 0.14;
      ctx.textAlign = isCenter ? "center" : "start";

      const isArabic = /[\u0600-\u06FF]/.test(titleText);
      ctx.direction = isArabic ? "rtl" : "ltr";

      let currentY = 720 * 0.38;

      // Brand line
      if (showBrand && brandText.trim()) {
        ctx.font = "600 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
        ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        const selectedEmblem = AVAILABLE_EMBLEMS.find((e) => e.id === emblem);
        const brandStr = selectedEmblem?.symbol
          ? `${selectedEmblem.symbol}  ${brandText}`
          : brandText;
        ctx.fillText(brandStr, startX, currentY);
        currentY += 60;
      } else {
        currentY += 20;
      }

      // Main Title (Crisp, clean white with subtle soft shadow - zero dark smudging!)
      const fontSize = titleSize === "xl" ? 64 : titleSize === "lg" ? 54 : 44;
      const fontFamily =
        fontStyle === "serif"
          ? "'Playfair Display', Georgia, 'Times New Roman', serif"
          : fontStyle === "mono"
          ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
          : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Cairo', sans-serif";

      ctx.font = `${fontStyle === "serif" ? "700" : "800"} ${fontSize}px ${fontFamily}`;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;

      const maxTextWidth = 1280 * 0.82;
      const words = titleText.split(" ");
      const lines: string[] = [];
      let currentLine = "";

      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(testLine).width > maxTextWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      for (const line of lines) {
        ctx.fillText(line, startX, currentY);
        currentY += fontSize * 1.25;
      }

      // Navigation arrows (↓ ↑) like 00 Halo
      if (showArrows) {
        currentY += 10;
        ctx.font = "400 32px Georgia, serif";
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
        ctx.shadowBlur = 6;
        ctx.fillText("↓  ↑", startX, currentY);
        currentY += 36;
      }

      ctx.shadowColor = "transparent";

      // Badge Pill
      if (showBadge && badgeText.trim()) {
        currentY += 16;
        ctx.font = "700 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        const metrics = ctx.measureText(badgeText);
        const pillW = metrics.width + 44;
        const pillH = 38;
        const pillX = isCenter ? startX - pillW / 2 : startX;
        const pillY = currentY - 24;

        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;

        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 999);
        ctx.fill();
        ctx.stroke();

        ctx.shadowColor = "transparent";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(badgeText, pillX + pillW / 2, pillY + 26);
      }

      ctx.restore();
    }

    return outputCanvas;
  };

  const handleApply = async () => {
    setIsExporting(true);
    try {
      let finalImageUrl = "";

      // Step 1: Attempt to grab dataUrl from infallible composited canvas
      try {
        const compCanvas = getCompositedCanvas();
        finalImageUrl = compCanvas.toDataURL("image/png", 0.92);
      } catch (canvasErr) {
        console.warn("Client canvas export error:", canvasErr);
      }

      // Step 2: If client canvas export was blocked, or to get a clean R2 URL:
      if (!finalImageUrl || finalImageUrl.length < 50) {
        try {
          const res = await apiFetch("/api/admin/generate-gradient-banner", {
            method: "POST",
            body: JSON.stringify({
              title: titleText,
              badge: showBadge ? badgeText : "",
              brand: showBrand ? brandText : "",
              colors: [color1, color2, color3],
              grain,
              mode: studioMode === "blog_bg" ? "background" : "cover",
            }),
          });
          if (res?.imageUrl) {
            finalImageUrl = res.imageUrl;
          }
        } catch (apiErr) {
          console.warn("Server banner generation fallback:", apiErr);
        }
      }

      // Step 3: Ultimate fallback if both failed: generate clean inline SVG data URL
      if (!finalImageUrl) {
        finalImageUrl = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${encodeURIComponent(color1)}"/><stop offset="50%" stop-color="${encodeURIComponent(color2)}"/><stop offset="100%" stop-color="${encodeURIComponent(color3)}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(%23g)"/><text x="50%" y="50%" fill="white" font-size="48" font-family="sans-serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${encodeURIComponent(titleText)}</text></svg>`;
      }

      // Apply to caller
      onApply(finalImageUrl);

      toast({
        title: "تم حفظ واعتماد البانر الشفقي بنجاح ✨",
        description:
          studioMode === "blog_bg"
            ? "تم تطبيق الخلفية الشفقية على المقال."
            : "تم تحديث غلاف المقال أو الإعلان بالبانر الشفقي المولد.",
      });

      onOpenChange(false);
    } catch (fatalErr: any) {
      console.error("Critical banner apply error:", fatalErr);
      onOpenChange(false);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownload = () => {
    try {
      const compCanvas = getCompositedCanvas();
      const dataUrl = compCanvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `shader-gradient-${Date.now()}.png`;
      a.click();
      toast({ title: "تم تنزيل البانر بصيغة PNG عالية الدقة (1280×720)" });
    } catch (err) {
      console.error("Download error:", err);
      toast({ variant: "destructive", title: "فشل التنزيل", description: "تعذر تصدير ملف الصورة." });
    }
  };

  const handleCopyReactCode = () => {
    const code = `<ShaderGradientCanvas
  style={{ position: 'absolute', top: 0, width: '100%', height: '100%' }}
  pixelDensity={1.5}
  fov={45}
>
  <ShaderGradient
    control='props'
    type='${shaderType}'
    animate='${uSpeed > 0 ? "on" : "off"}'
    uSpeed={${uSpeed}}
    color1='${color1}'
    color2='${color2}'
    color3='${color3}'
    grain='${grain ? "on" : "off"}'
    brightness={${brightness}}
  />
</ShaderGradientCanvas>`;

    navigator.clipboard.writeText(code);
    toast({
      title: "تم نسخ كود الـ React بنجاح",
      description: "يمكنك لصقه مباشرة داخل مشروع React / Next.js.",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[96vw] max-w-[1000px] p-0 overflow-hidden border border-white/10 bg-[#0a0b12]/98 backdrop-blur-3xl shadow-2xl rounded-3xl z-[120] text-zinc-100"
        style={{ direction: "rtl" }}
      >
        <DialogTitle className="sr-only">أستوديو Shader Gradient الرسمي</DialogTitle>
        <DialogDescription className="sr-only">
          تحكم دقيق بألوان الشيدر والسرعة وشكل التموج ثلاثي الأبعاد مع تصدير فوري
        </DialogDescription>

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-pink-500/20 via-purple-500/20 to-cyan-500/20 border border-purple-400/30 flex items-center justify-center text-purple-300 shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <span>أستوديو التدرجات الشفقية (ShaderGradient Studio)</span>
                <span className="text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full">
                  @shadergradient/react
                </span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                محرك WebGL ثلاثي الأبعاد الأصلي مع تحكم دقيق بالألوان، السرعة، وتموج الأمواج.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Studio Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 max-h-[78vh] overflow-y-auto">
          {/* Controls Column */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-5 border-l border-white/5 bg-black/30">
            {/* Mode Switcher */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-purple-400" />
                <span>الهدف والاستخدام (Target Context)</span>
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/[0.03] border border-white/10">
                <button
                  type="button"
                  onClick={() => setStudioMode("news")}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all cursor-pointer ${
                    studioMode === "news"
                      ? "bg-purple-600 text-white shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  إعلان خبر
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode("blog_cover")}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all cursor-pointer ${
                    studioMode === "blog_cover"
                      ? "bg-purple-600 text-white shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  غلاف مقال
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode("blog_bg")}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-bold text-center transition-all cursor-pointer ${
                    studioMode === "blog_bg"
                      ? "bg-purple-600 text-white shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  خلفية قراءة
                </button>
              </div>
            </div>

            {/* Presets Gallery */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-purple-400" />
                <span>القوالب الجاهزة (Shader Presets)</span>
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {SHADER_PRESETS.map((p) => {
                  const isActive = activePresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPreset(p)}
                      className={`p-1.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                        isActive
                          ? "bg-purple-500/20 border-purple-400/60 shadow-sm"
                          : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.06]"
                      }`}
                    >
                      <div
                        className="w-5 h-5 rounded-full border border-white/20 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${p.color1}, ${p.color2}, ${p.color3})`,
                        }}
                      />
                      <span className="text-[10px] font-medium text-white truncate max-w-full">
                        {p.nameAr.split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Color Pickers (ShaderGradient Inspector style - Image 2) */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-200">
                  تحديد وتخصيص الألوان (Color Pickers)
                </span>
                <span className="text-[10px] text-zinc-400">Color 1 هو اللون المسيطر</span>
              </div>

              {/* Color 1 - Dominant */}
              <div className="flex items-center gap-2">
                <div className="w-16 shrink-0">
                  <span className="text-xs font-bold text-white block">لون 1</span>
                  <span className="text-[9px] text-purple-300 block font-semibold">(المسيطر)</span>
                </div>
                <label
                  className="flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-white/20 relative overflow-hidden transition-transform active:scale-95"
                  style={{ backgroundColor: color1 }}
                  title="اضغط لاختيار اللون الأول (المسيطر)"
                >
                  <input
                    type="color"
                    value={color1.startsWith("#") ? color1 : "#ff007f"}
                    onChange={(e) => setColor1(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
                <input
                  type="text"
                  value={color1}
                  onChange={(e) => setColor1(e.target.value)}
                  className="w-24 h-8 px-2 rounded-xl bg-white/[0.06] border border-white/10 font-mono text-xs text-center font-bold text-white uppercase outline-none focus:border-purple-400"
                  placeholder="#ff007f"
                  maxLength={7}
                />
              </div>

              {/* Color 2 */}
              <div className="flex items-center gap-2">
                <div className="w-16 shrink-0">
                  <span className="text-xs font-bold text-white block">لون 2</span>
                  <span className="text-[9px] text-zinc-400 block font-normal">ثانوي</span>
                </div>
                <label
                  className="flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-white/20 relative overflow-hidden transition-transform active:scale-95"
                  style={{ backgroundColor: color2 }}
                  title="اضغط لاختيار اللون الثاني"
                >
                  <input
                    type="color"
                    value={color2.startsWith("#") ? color2 : "#7f00ff"}
                    onChange={(e) => setColor2(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
                <input
                  type="text"
                  value={color2}
                  onChange={(e) => setColor2(e.target.value)}
                  className="w-24 h-8 px-2 rounded-xl bg-white/[0.06] border border-white/10 font-mono text-xs text-center font-bold text-white uppercase outline-none focus:border-purple-400"
                  placeholder="#7f00ff"
                  maxLength={7}
                />
              </div>

              {/* Color 3 */}
              <div className="flex items-center gap-2">
                <div className="w-16 shrink-0">
                  <span className="text-xs font-bold text-white block">لون 3</span>
                  <span className="text-[9px] text-zinc-400 block font-normal">إضاءة</span>
                </div>
                <label
                  className="flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-white/20 relative overflow-hidden transition-transform active:scale-95"
                  style={{ backgroundColor: color3 }}
                  title="اضغط لاختيار اللون الثالث"
                >
                  <input
                    type="color"
                    value={color3.startsWith("#") ? color3 : "#00ffff"}
                    onChange={(e) => setColor3(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
                <input
                  type="text"
                  value={color3}
                  onChange={(e) => setColor3(e.target.value)}
                  className="w-24 h-8 px-2 rounded-xl bg-white/[0.06] border border-white/10 font-mono text-xs text-center font-bold text-white uppercase outline-none focus:border-purple-400"
                  placeholder="#00ffff"
                  maxLength={7}
                />
              </div>
            </div>

            {/* Animation Speed & Motion (uSpeed) */}
            <div className="space-y-2 pt-1 border-t border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-purple-400" />
                  <span>سرعة وحركة الأنميشن (uSpeed)</span>
                </span>
                <span className="text-[11px] font-mono text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">
                  {uSpeed.toFixed(2)} {uSpeed === 0 ? "(ثابت تماماً)" : ""}
                </span>
              </div>

              {/* Quick speed buttons */}
              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setUSpeed(0)}
                  className={`py-1 rounded-lg border transition-all cursor-pointer ${
                    uSpeed === 0
                      ? "bg-purple-600 text-white border-purple-500"
                      : "bg-white/5 text-zinc-400 border-white/10 hover:text-white"
                  }`}
                >
                  0.00 (ثابت)
                </button>
                <button
                  type="button"
                  onClick={() => setUSpeed(0.02)}
                  className={`py-1 rounded-lg border transition-all cursor-pointer ${
                    uSpeed === 0.02
                      ? "bg-purple-600 text-white border-purple-500"
                      : "bg-white/5 text-zinc-400 border-white/10 hover:text-white"
                  }`}
                >
                  0.02 (هادئ)
                </button>
                <button
                  type="button"
                  onClick={() => setUSpeed(0.05)}
                  className={`py-1 rounded-lg border transition-all cursor-pointer ${
                    uSpeed === 0.05
                      ? "bg-purple-600 text-white border-purple-500"
                      : "bg-white/5 text-zinc-400 border-white/10 hover:text-white"
                  }`}
                >
                  0.05 (انسيابي)
                </button>
                <button
                  type="button"
                  onClick={() => setUSpeed(0.12)}
                  className={`py-1 rounded-lg border transition-all cursor-pointer ${
                    uSpeed === 0.12
                      ? "bg-purple-600 text-white border-purple-500"
                      : "bg-white/5 text-zinc-400 border-white/10 hover:text-white"
                  }`}
                >
                  0.12 (نشط)
                </button>
              </div>

              {/* Continuous Slider */}
              <input
                type="range"
                min={0}
                max={0.2}
                step={0.01}
                value={uSpeed}
                onChange={(e) => setUSpeed(parseFloat(e.target.value))}
                className="w-full accent-purple-500 cursor-pointer"
              />
            </div>

            {/* Mesh Type & Grain */}
            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-white/5">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400 font-bold">شكل التموج (Mesh Type)</span>
                <div className="flex rounded-xl bg-white/[0.04] border border-white/10 p-0.5">
                  {(["waterPlane", "plane", "sphere"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setShaderType(t)}
                      className={`flex-1 py-1 rounded-lg text-center font-bold text-[9px] transition-all cursor-pointer ${
                        shaderType === t ? "bg-purple-600 text-white" : "text-zinc-400"
                      }`}
                    >
                      {t === "waterPlane" ? "أمواج" : t === "plane" ? "مستوي" : "كروي"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400 font-bold">الحبيبات (Grain)</span>
                <button
                  type="button"
                  onClick={() => setGrain(!grain)}
                  className={`w-full py-1.5 rounded-xl border text-center font-bold text-[10px] transition-all cursor-pointer ${
                    grain
                      ? "bg-purple-500/20 text-purple-300 border-purple-400/40"
                      : "bg-white/[0.04] text-zinc-500 border-white/10"
                  }`}
                >
                  {grain ? "حبيبات رقمية مفعّلة" : "بدون حبيبات"}
                </button>
              </div>
            </div>

            {/* Typography (Hidden in Reader Background mode) */}
            {studioMode !== "blog_bg" && (
              <div className="space-y-3 pt-1 border-t border-white/5">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-purple-400" />
                  <span>النصوص والشارات (Typography)</span>
                </span>

                {/* Text Backdrop Toggle: Bare on Gradient vs Frosted Card */}
                <div className="space-y-2 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-zinc-200 block">
                      خلفية النص (Card Container)
                    </label>
                    <span className="text-[10px] text-purple-300 font-medium">
                      {!frostedBackdrop ? "✨ مباشرة على التدرج" : "🪟 بطاقة زجاجية"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setFrostedBackdrop(false)}
                      className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        !frostedBackdrop
                          ? "bg-purple-600 text-white shadow-md border border-purple-400/50"
                          : "text-zinc-400 hover:text-white border border-transparent"
                      }`}
                    >
                      <span>✨ على التدرج مباشرة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFrostedBackdrop(true)}
                      className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        frostedBackdrop
                          ? "bg-purple-600 text-white shadow-md border border-purple-400/50"
                          : "text-zinc-400 hover:text-white border border-transparent"
                      }`}
                    >
                      <span>🪟 بطاقة زجاجية</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-normal">
                    {!frostedBackdrop
                      ? "النص طافي مباشرة على تموجات وألوان الشيدر بدون أي إطار أو خلفية (مثل نموذج 00 Halo)."
                      : "النص محاط ببطاقة زجاجية شفافة مع تمويه للخلفية وحواف مضيئة."}
                  </p>
                </div>

                {/* Font Style & Navigation Arrows */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 font-bold block">نمط ونوع الخط</label>
                    <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-white/[0.04] border border-white/10 text-center">
                      <button
                        type="button"
                        onClick={() => setFontStyle("sans")}
                        className={`py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                          fontStyle === "sans" ? "bg-purple-600 text-white" : "text-zinc-400"
                        }`}
                        title="عصري عريض"
                      >
                        Sans
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontStyle("serif")}
                        className={`py-1 rounded-lg text-[10px] font-serif font-bold transition-all cursor-pointer ${
                          fontStyle === "serif" ? "bg-purple-600 text-white" : "text-zinc-400"
                        }`}
                        title="كلاسيكي فاخر (مثل 00 Halo)"
                      >
                        Serif
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontStyle("mono")}
                        className={`py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                          fontStyle === "mono" ? "bg-purple-600 text-white" : "text-zinc-400"
                        }`}
                        title="تقني مونو"
                      >
                        Mono
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 font-bold block">أسهم التنقل (↓ ↑)</label>
                    <button
                      type="button"
                      onClick={() => setShowArrows(!showArrows)}
                      className={`w-full py-1.5 rounded-xl border text-center font-bold text-[10px] transition-all cursor-pointer ${
                        showArrows
                          ? "bg-purple-500/20 text-purple-300 border-purple-400/40"
                          : "bg-white/[0.04] text-zinc-400 border-white/10 hover:text-white"
                      }`}
                    >
                      {showArrows ? "مفعّلة (↓ ↑)" : "بدون أسهم"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400">العنوان الرئيسي</label>
                  <input
                    type="text"
                    value={titleText}
                    onChange={(e) => setTitleText(e.target.value)}
                    placeholder="عنوان البانر..."
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-purple-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400">العلامة العلوية</label>
                    <input
                      type="text"
                      value={brandText}
                      onChange={(e) => setBrandText(e.target.value)}
                      placeholder="Dorx Creative"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-purple-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400">شارة النسخة</label>
                    <input
                      type="text"
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                      placeholder="v2 alpha"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-purple-400"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-400">الأيقونة المرافقة</label>
                  <div className="grid grid-cols-6 gap-1">
                    {AVAILABLE_EMBLEMS.map((emb) => (
                      <button
                        key={emb.id}
                        type="button"
                        onClick={() => setEmblem(emb.id)}
                        className={`p-1 rounded-xl border text-center text-sm cursor-pointer ${
                          emblem === emb.id
                            ? "bg-purple-500/20 border-purple-400 text-white"
                            : "bg-white/[0.02] border-white/10 text-zinc-400 hover:text-white"
                        }`}
                        title={emb.label}
                      >
                        {emb.symbol || "—"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live 3D WebGL Canvas Preview Column */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between space-y-5 bg-gradient-to-b from-[#07080f] to-[#0c0d18]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-purple-400" />
                  <span>المعاينة المباشرة (Live 3D WebGL Shader)</span>
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Quick Text Backdrop Toggle */}
                  <div className="flex items-center gap-0.5 bg-white/[0.04] p-0.5 rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => setFrostedBackdrop(false)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                        !frostedBackdrop
                          ? "bg-purple-600 text-white shadow"
                          : "text-zinc-400 hover:text-white"
                      }`}
                      title="عرض النص مباشرة على التدرج بدون خلفية (مثل 00 Halo)"
                    >
                      <span>✨ على التدرج مباشرة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFrostedBackdrop(true)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                        frostedBackdrop
                          ? "bg-purple-600 text-white shadow"
                          : "text-zinc-400 hover:text-white"
                      }`}
                      title="عرض النص داخل بطاقة زجاجية شفافة"
                    >
                      <span>🪟 بطاقة زجاجية</span>
                    </button>
                  </div>

                  {/* Inspector Modal Trigger */}
                  <button
                    type="button"
                    onClick={() => setShowInspectorModal(true)}
                    className="text-[11px] font-semibold text-purple-300 hover:text-white bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                    title="فتح لوحة المفتش الاحترافية الكاملة (Color/Motion/Shape Inspector)"
                  >
                    <Sliders className="w-3 h-3 text-purple-400" />
                    <span className="hidden sm:inline">مفتش الألوان</span>
                  </button>

                  <span className="text-[10px] font-mono text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                    60 FPS WebGL
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyReactCode}
                    className="text-[11px] font-semibold text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                    title="نسخ كود React"
                  >
                    <Code className="w-3 h-3 text-purple-400" />
                    <span>نسخ الكود</span>
                  </button>
                </div>
              </div>

              {/* 3D WebGL Shader Canvas Container */}
              <div
                ref={previewContainerRef}
                className="w-full aspect-[16/9] rounded-3xl overflow-hidden border border-white/15 shadow-2xl relative bg-black/90 group select-none"
              >
                {/* Real @shadergradient/react Canvas */}
                <ShaderGradientCanvas
                  lazyLoad={false}
                  pixelDensity={2}
                  fov={45}
                  pointerEvents="none"
                  preserveDrawingBuffer={true}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                  }}
                >
                  <ShaderGradient
                    control="props"
                    type={shaderType}
                    animate={uSpeed > 0 ? "on" : "off"}
                    uSpeed={uSpeed}
                    uStrength={2.4}
                    uDensity={1.3}
                    uFrequency={5.5}
                    uAmplitude={0}
                    color1={color1}
                    color2={color2}
                    color3={color3}
                    grain={grain ? "on" : "off"}
                    grainBlending={0.5}
                    brightness={brightness}
                    cAzimuthAngle={180}
                    cPolarAngle={90}
                    cDistance={3.6}
                    cameraZoom={1}
                    lightType="3d"
                    envPreset="city"
                  />
                </ShaderGradientCanvas>

                {/* Typography Overlay Simulation (only if not reader background) */}
                {studioMode !== "blog_bg" && (
                  <div className="absolute inset-0 flex items-center justify-center p-6 sm:p-8 pointer-events-none z-10">
                    <div
                      className={`max-w-[88%] w-full transition-all duration-300 ${
                        frostedBackdrop
                          ? "bg-black/30 backdrop-blur-md border border-white/20 shadow-2xl rounded-3xl p-6 sm:p-8"
                          : "p-2 sm:p-4"
                      } ${textAlign === "center" ? "text-center" : "text-right"}`}
                    >
                      {showBrand && brandText.trim() && (
                        <p className="text-xs sm:text-sm font-semibold text-white/90 mb-2 flex items-center gap-1.5 justify-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                          {AVAILABLE_EMBLEMS.find((e) => e.id === emblem)?.symbol && (
                            <span>{AVAILABLE_EMBLEMS.find((e) => e.id === emblem)?.symbol}</span>
                          )}
                          <span>{brandText}</span>
                        </p>
                      )}

                      <h2
                        className={`font-black text-white leading-tight ${
                          fontStyle === "serif"
                            ? "font-serif tracking-normal font-bold"
                            : fontStyle === "mono"
                            ? "font-mono tracking-tight font-bold"
                            : "font-sans font-black"
                        } ${
                          !frostedBackdrop
                            ? "drop-shadow-[0_8px_24px_rgba(0,0,0,0.95)]"
                            : "drop-shadow-lg"
                        } ${
                          titleSize === "xl"
                            ? "text-3xl sm:text-5xl"
                            : titleSize === "lg"
                            ? "text-2xl sm:text-4xl"
                            : "text-xl sm:text-3xl"
                        }`}
                      >
                        {titleText}
                      </h2>

                      {showArrows && (
                        <div className="mt-3 flex items-center justify-center gap-2 text-white/90 text-lg sm:text-xl font-serif drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] select-none">
                          <span>↓</span>
                          <span>↑</span>
                        </div>
                      )}

                      {showBadge && badgeText.trim() && (
                        <div className="mt-3.5 inline-block">
                          <span className="px-3.5 py-1 rounded-full text-xs font-bold bg-white/20 border border-white/30 text-white backdrop-blur-sm shadow-md drop-shadow">
                            {badgeText}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Feed Card Simulation */}
              <div className="pt-2">
                <p className="text-[11px] font-bold text-zinc-400 mb-2">
                  {studioMode === "blog_bg"
                    ? "معاينة الخلفية الشفقية: ستتحرك هذه الأمواج السائلة بهدوء خلف المقال."
                    : studioMode === "blog_cover"
                    ? "معاينة بطاقة المقال في قائمة المدونة العامة:"
                    : "معاينة الإشعار في لوحة التنبيهات:"}
                </p>
                <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center gap-3">
                  <div className="flex-1 min-w-0 space-y-1 text-right">
                    <h5 className="text-xs font-bold text-white truncate">
                      {studioMode === "blog_bg" ? "خلفية شفقية هادئة" : titleText}
                    </h5>
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {studioMode === "blog_bg"
                        ? "تدرج ناعم ومريح للعين يعزز من جمالية قراءة المقال..."
                        : "غلاف تم توليده تلقائياً عبر حزمة ShaderGradient ثلاثية الأبعاد..."}
                    </p>
                    <span className="text-[10px] text-zinc-500 font-medium">الآن</span>
                  </div>
                  <div
                    className="w-16 h-14 rounded-xl overflow-hidden border border-white/10 shrink-0 shadow-inner"
                    style={{
                      background: `linear-gradient(135deg, ${color1}, ${color2}, ${color3})`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-4 border-t border-white/5">
              <Button
                onClick={handleApply}
                disabled={isExporting}
                type="button"
                className="flex-1 h-11 rounded-2xl font-bold text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-xl shadow-purple-500/25 border border-purple-400/30 transition-all flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تصدير المشهد...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {studioMode === "blog_bg"
                        ? "اعتماد وتطبيق الخلفية الشفقية"
                        : studioMode === "blog_cover"
                        ? "اعتماد وتطبيق غلاف المقال"
                        : "اعتماد وتطبيق البانر على الإعلان"}
                    </span>
                  </>
                )}
              </Button>

              <button
                type="button"
                onClick={handleDownload}
                title="تنزيل كملف صورة PNG عالية الدقة"
                className="h-11 px-4 rounded-2xl bg-white/[0.04] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">تحميل PNG</span>
              </button>
            </div>
          </div>
        </div>

        {/* Floating ShaderGradient Inspector Modal Overlay */}
        {showInspectorModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <ShaderGradientInspector
              state={{
                color1,
                color2,
                color3,
                grain,
                brightness,
                animate: uSpeed > 0,
                speed: uSpeed,
                type: shaderType,
              }}
              onChange={(updates) => {
                if (updates.color1 !== undefined) setColor1(updates.color1);
                if (updates.color2 !== undefined) setColor2(updates.color2);
                if (updates.color3 !== undefined) setColor3(updates.color3);
                if (updates.grain !== undefined) setGrain(updates.grain);
                if (updates.brightness !== undefined) setBrightness(updates.brightness);
                if (updates.speed !== undefined) setUSpeed(updates.speed);
                if (updates.animate !== undefined && !updates.animate) setUSpeed(0);
                if (updates.type !== undefined) setShaderType(updates.type);
              }}
              onClose={() => setShowInspectorModal(false)}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
