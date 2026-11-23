import React, { useState } from "react";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { Sparkles, Palette, Play, Pause, Sliders, SlidersHorizontal } from "lucide-react";
import { ShaderGradientInspector } from "@/components/ui/ShaderGradientInspector";

export interface ShaderPreset {
  id: string;
  name: string;
  color1: string;
  color2: string;
  color3: string;
  type: "waterPlane" | "plane" | "sphere";
}

export const ADMIN_SHADER_PRESETS: Record<string, ShaderPreset> = {
  halo: {
    id: "halo",
    name: "00 Halo",
    color1: "#ff5005",
    color2: "#dbba95",
    color3: "#d0bce1",
    type: "waterPlane",
  },
  sunset: {
    id: "sunset",
    name: "Eleven Sunset",
    color1: "#ff007f",
    color2: "#7f00ff",
    color3: "#00ffff",
    type: "waterPlane",
  },
  cosmic: {
    id: "cosmic",
    name: "Cosmic Violet",
    color1: "#8b5cf6",
    color2: "#ec4899",
    color3: "#3b82f6",
    type: "waterPlane",
  },
  emerald: {
    id: "emerald",
    name: "Emerald Nebula",
    color1: "#059669",
    color2: "#14b8a6",
    color3: "#d97706",
    type: "waterPlane",
  },
  cyber: {
    id: "cyber",
    name: "Cyber Neon",
    color1: "#06b6d4",
    color2: "#a855f7",
    color3: "#10b981",
    type: "sphere",
  },
  aurora: {
    id: "aurora",
    name: "Borealis Sky",
    color1: "#10b981",
    color2: "#06b6d4",
    color3: "#8b5cf6",
    type: "waterPlane",
  },
  midnight: {
    id: "midnight",
    name: "Royal Midnight",
    color1: "#1d4ed8",
    color2: "#4338ca",
    color3: "#0284c7",
    type: "waterPlane",
  },
  crimson: {
    id: "crimson",
    name: "Crimson Blaze",
    color1: "#ef4444",
    color2: "#b91c1c",
    color3: "#f97316",
    type: "plane",
  },
  obsidian: {
    id: "obsidian",
    name: "Dark Obsidian",
    color1: "#27272a",
    color2: "#18181b",
    color3: "#3f3f46",
    type: "plane",
  },
};

export interface AdminBannerProps {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeIcon?: React.ReactNode;
  initialPreset?: keyof typeof ADMIN_SHADER_PRESETS;
  color1?: string;
  color2?: string;
  color3?: string;
  defaultSpeed?: number;
  type?: "waterPlane" | "plane" | "sphere";
  grain?: boolean;
  heightClassName?: string;
  actions?: React.ReactNode;
  showControls?: boolean;
  onOpenStudio?: () => void;
  className?: string;
  children?: React.ReactNode;
}

class WebGLBannerErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackColors: [string, string, string] },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    // Graceful fallback if WebGL context is lost
  }
  render() {
    if (this.state.hasError) {
      const [c1, c2, c3] = this.props.fallbackColors;
      return (
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(at 10% 20%, ${c1}44 0px, transparent 50%), radial-gradient(at 80% 0%, ${c2}55 0px, transparent 50%), radial-gradient(at 0% 50%, ${c3}44 0px, transparent 50%), #07080f`,
          }}
        />
      );
    }
    return this.props.children;
  }
}

export function AdminBanner({
  title,
  subtitle,
  badge = "Shader Gradient Official",
  badgeIcon,
  initialPreset = "sunset",
  color1: customC1,
  color2: customC2,
  color3: customC3,
  defaultSpeed = 0.05,
  type: customType,
  grain = true,
  heightClassName = "min-h-[220px] sm:min-h-[260px]",
  actions,
  showControls = true,
  onOpenStudio,
  className = "",
  children,
}: AdminBannerProps) {
  const [activePresetKey, setActivePresetKey] = useState<string>(initialPreset);
  const [speed, setSpeed] = useState<number>(defaultSpeed);
  const [showPresetPicker, setShowPresetPicker] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [inspectorOverrides, setInspectorOverrides] = useState<Record<string, any>>({});

  const activePreset = ADMIN_SHADER_PRESETS[activePresetKey] || ADMIN_SHADER_PRESETS.sunset;
  const c1 = inspectorOverrides.color1 || customC1 || activePreset.color1;
  const c2 = inspectorOverrides.color2 || customC2 || activePreset.color2;
  const c3 = inspectorOverrides.color3 || customC3 || activePreset.color3;
  const meshType = inspectorOverrides.type || customType || activePreset.type;
  const isGrain = inspectorOverrides.grain !== undefined ? inspectorOverrides.grain : grain;
  const bannerBrightness = inspectorOverrides.brightness !== undefined ? inspectorOverrides.brightness : 1.15;
  const bannerSpeed = inspectorOverrides.speed !== undefined ? inspectorOverrides.speed : speed;

  const isFrozen = bannerSpeed === 0;

  return (
    <div
      className={`relative w-full ${heightClassName} rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#090a12] select-none group transition-all ${className}`}
      dir="rtl"
    >
      {/* 3D WebGL ShaderGradient Canvas */}
      <div className="absolute inset-0 pointer-events-none">
        <WebGLBannerErrorBoundary fallbackColors={[c1, c2, c3]}>
          <ShaderGradientCanvas
            pixelDensity={1.25}
            fov={45}
            preserveDrawingBuffer={false}
            pointerEvents="none"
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
              type={meshType}
              animate={isFrozen ? "off" : "on"}
              uSpeed={bannerSpeed}
              uStrength={2.2}
              uDensity={1.2}
              uFrequency={5.5}
              uAmplitude={0}
              color1={c1}
              color2={c2}
              color3={c3}
              grain={isGrain ? "on" : "off"}
              grainBlending={0.45}
              brightness={bannerBrightness}
              cAzimuthAngle={180}
              cPolarAngle={90}
              cDistance={3.6}
              cameraZoom={1}
              lightType="3d"
              envPreset="city"
            />
          </ShaderGradientCanvas>
        </WebGLBannerErrorBoundary>
      </div>

      {/* Atmospheric dark gradient overlays for maximum text legibility & contrast */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20 pointer-events-none z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent pointer-events-none z-[1]" />

      {/* Interactive Quick Control Bar in Top Left */}
      {showControls && (
        <div className="absolute top-4 left-4 z-20 flex items-center gap-1.5 p-1 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 shadow-lg">
          {/* Toggle Speed: Smooth tranquil 0.05 vs Freeze 0.00 */}
          <button
            type="button"
            onClick={() => setSpeed(isFrozen ? 0.05 : 0)}
            className={`h-7 px-2.5 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              !isFrozen
                ? "bg-purple-500/30 text-purple-200 border border-purple-400/40"
                : "bg-white/5 text-zinc-400 hover:text-white border border-transparent"
            }`}
            title={isFrozen ? "تفعيل الحركة الانسيابية الهادئة (0.05)" : "تجميد البانر كصورة جمالية ثابتة (0.00)"}
          >
            {!isFrozen ? (
              <>
                <Pause className="w-3 h-3 text-purple-300" />
                <span>انسيابي (0.05)</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 text-zinc-300" />
                <span>ثابت (0.00)</span>
              </>
            )}
          </button>

          {/* Preset Palettes Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPresetPicker(!showPresetPicker)}
              className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5 bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white border border-white/10 transition-all cursor-pointer"
              title="تغيير ألوان وتدرجات الشيدر"
            >
              <Palette className="w-3 h-3 text-cyan-300" />
              <span className="hidden sm:inline">{activePreset.name}</span>
            </button>

            {/* Dropdown Menu for Presets */}
            {showPresetPicker && (
              <div
                className="absolute top-9 left-0 w-52 p-2 rounded-2xl bg-black/90 backdrop-blur-2xl border border-white/15 shadow-2xl z-30 space-y-1 animate-in fade-in zoom-in-95 duration-150"
                onMouseLeave={() => setShowPresetPicker(false)}
              >
                <p className="text-[10px] font-bold text-zinc-400 px-2 py-1">قوالب الألوان الرسمية:</p>
                {Object.values(ADMIN_SHADER_PRESETS).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActivePresetKey(p.id);
                      setShowPresetPicker(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-[10px] text-right text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      activePresetKey === p.id
                        ? "bg-purple-600/30 text-white border border-purple-400/40"
                        : "text-zinc-300 hover:bg-white/10 hover:text-white border border-transparent"
                    }`}
                  >
                    <span>{p.name}</span>
                    <div
                      className="w-4 h-4 rounded-full border border-white/20 shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${p.color1}, ${p.color2}, ${p.color3})`,
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Open Inspector Button */}
          <button
            type="button"
            onClick={() => setShowInspector(true)}
            className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5 bg-white/5 hover:bg-white/15 text-purple-300 hover:text-white border border-white/10 transition-all cursor-pointer"
            title="فتح مفتش ألوان وتدرجات الشيدر (Shader Inspector)"
          >
            <SlidersHorizontal className="w-3 h-3 text-purple-400" />
            <span className="hidden md:inline">مفتش الألوان</span>
          </button>

          {/* Open Studio Button */}
          {onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="h-7 px-2.5 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5 bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white border border-white/10 transition-all cursor-pointer"
              title="فتح أستوديو التدرجات الكامل"
            >
              <Sliders className="w-3 h-3 text-amber-300" />
              <span className="hidden md:inline">الأستوديو</span>
            </button>
          )}
        </div>
      )}

      {/* Main Content Overlay */}
      <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-end space-y-3">
        {/* Badge */}
        {badge && (
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/15 border border-white/25 text-white backdrop-blur-md shadow-md">
              {badgeIcon || <Sparkles className="w-3.5 h-3.5 text-purple-300" />}
              <span>{badge}</span>
            </span>
          </div>
        )}

        {/* Title & Subtitle */}
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight drop-shadow-md leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-zinc-300/90 leading-relaxed font-medium drop-shadow">
              {subtitle}
            </p>
          )}
        </div>

        {/* Actions & Custom Children */}
        {(actions || children) && (
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {actions}
            {children}
          </div>
        )}
      </div>

      {/* Floating ShaderGradient Inspector Modal */}
      {showInspector && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150">
          <ShaderGradientInspector
            state={{
              color1: c1,
              color2: c2,
              color3: c3,
              grain: isGrain,
              brightness: bannerBrightness,
              animate: bannerSpeed > 0,
              speed: bannerSpeed,
              type: meshType,
            }}
            onChange={(updates) => setInspectorOverrides((prev) => ({ ...prev, ...updates }))}
            onClose={() => setShowInspector(false)}
          />
        </div>
      )}
    </div>
  );
}
