import React, { useState } from "react";
import {
  RotateCcw,
  Code,
  Check,
  ChevronDown,
  ChevronUp,
  X,
  Sliders,
  Sparkles,
  Info,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface ShaderInspectorState {
  color1: string;
  color2: string;
  color3: string;
  grain: boolean;
  brightness: number;
  animate: boolean;
  speed: number;
  type: "waterPlane" | "plane" | "sphere";
  uStrength?: number;
  uDensity?: number;
  uFrequency?: number;
}

export interface InspectorPreset {
  id: string;
  index: string;
  name: string;
  color1: string;
  color2: string;
  color3: string;
  type: "waterPlane" | "plane" | "sphere";
  grain: boolean;
  brightness: number;
  speed: number;
}

export const OFFICIAL_INSPECTOR_PRESETS: InspectorPreset[] = [
  {
    id: "halo",
    index: "00",
    name: "Halo",
    color1: "#ff5005",
    color2: "#dbba95",
    color3: "#d0bce1",
    type: "waterPlane",
    grain: true,
    brightness: 1.2,
    speed: 0.05,
  },
  {
    id: "sunset",
    index: "01",
    name: "Sunset Eleven",
    color1: "#ff007f",
    color2: "#7f00ff",
    color3: "#00ffff",
    type: "waterPlane",
    grain: true,
    brightness: 1.2,
    speed: 0.05,
  },
  {
    id: "cosmic",
    index: "02",
    name: "Cosmic Violet",
    color1: "#8b5cf6",
    color2: "#ec4899",
    color3: "#3b82f6",
    type: "waterPlane",
    grain: true,
    brightness: 1.15,
    speed: 0.05,
  },
  {
    id: "emerald",
    index: "03",
    name: "Emerald Nebula",
    color1: "#059669",
    color2: "#14b8a6",
    color3: "#d97706",
    type: "waterPlane",
    grain: true,
    brightness: 1.2,
    speed: 0.05,
  },
  {
    id: "cyber",
    index: "04",
    name: "Cyber Neon",
    color1: "#06b6d4",
    color2: "#a855f7",
    color3: "#10b981",
    type: "sphere",
    grain: true,
    brightness: 1.3,
    speed: 0.05,
  },
  {
    id: "aurora",
    index: "05",
    name: "Borealis Sky",
    color1: "#10b981",
    color2: "#06b6d4",
    color3: "#8b5cf6",
    type: "waterPlane",
    grain: true,
    brightness: 1.15,
    speed: 0.05,
  },
  {
    id: "midnight",
    index: "06",
    name: "Royal Midnight",
    color1: "#1d4ed8",
    color2: "#4338ca",
    color3: "#0284c7",
    type: "waterPlane",
    grain: true,
    brightness: 1.1,
    speed: 0.05,
  },
  {
    id: "crimson",
    index: "07",
    name: "Crimson Blaze",
    color1: "#ef4444",
    color2: "#b91c1c",
    color3: "#f97316",
    type: "plane",
    grain: true,
    brightness: 1.2,
    speed: 0.05,
  },
  {
    id: "obsidian",
    index: "08",
    name: "Dark Obsidian",
    color1: "#27272a",
    color2: "#18181b",
    color3: "#3f3f46",
    type: "plane",
    grain: true,
    brightness: 1.0,
    speed: 0.05,
  },
];

export interface ShaderGradientInspectorProps {
  state: ShaderInspectorState;
  onChange: (updates: Partial<ShaderInspectorState>) => void;
  onClose?: () => void;
  className?: string;
}

export function ShaderGradientInspector({
  state,
  onChange,
  onClose,
  className = "",
}: ShaderGradientInspectorProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"shape" | "colors" | "motion" | "view">("colors");
  const [presetIndex, setPresetIndex] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const currentPreset = OFFICIAL_INSPECTOR_PRESETS[presetIndex] || OFFICIAL_INSPECTOR_PRESETS[0];

  const handleNextPreset = () => {
    const next = (presetIndex + 1) % OFFICIAL_INSPECTOR_PRESETS.length;
    setPresetIndex(next);
    const p = OFFICIAL_INSPECTOR_PRESETS[next];
    onChange({
      color1: p.color1,
      color2: p.color2,
      color3: p.color3,
      type: p.type,
      grain: p.grain,
      brightness: p.brightness,
      speed: p.speed,
    });
  };

  const handlePrevPreset = () => {
    const prev = (presetIndex - 1 + OFFICIAL_INSPECTOR_PRESETS.length) % OFFICIAL_INSPECTOR_PRESETS.length;
    setPresetIndex(prev);
    const p = OFFICIAL_INSPECTOR_PRESETS[prev];
    onChange({
      color1: p.color1,
      color2: p.color2,
      color3: p.color3,
      type: p.type,
      grain: p.grain,
      brightness: p.brightness,
      speed: p.speed,
    });
  };

  const handleReset = () => {
    const p = OFFICIAL_INSPECTOR_PRESETS[presetIndex];
    onChange({
      color1: p.color1,
      color2: p.color2,
      color3: p.color3,
      type: p.type,
      grain: p.grain,
      brightness: p.brightness,
      speed: p.speed,
      animate: true,
    });
    toast({ title: "تمت استعادة إعدادات القالب الأصلي" });
  };

  const handleCopyReactCode = () => {
    const code = `<ShaderGradientCanvas
  style={{ position: 'absolute', top: 0, width: '100%', height: '100%' }}
  pixelDensity={1.5}
  fov={45}
>
  <ShaderGradient
    control='props'
    type='${state.type}'
    animate='${state.animate ? "on" : "off"}'
    uSpeed={${state.speed}}
    color1='${state.color1}'
    color2='${state.color2}'
    color3='${state.color3}'
    grain='${state.grain ? "on" : "off"}'
    brightness={${state.brightness}}
  />
</ShaderGradientCanvas>`;

    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "تم نسخ كود الـ React بنجاح",
      description: "يمكنك استخدامه مباشرة داخل أي مكوّن في المشروع.",
    });
  };

  return (
    <div
      className={`w-full max-w-[440px] rounded-3xl bg-white/95 text-zinc-900 shadow-2xl border border-zinc-200/80 backdrop-blur-2xl overflow-hidden font-sans select-none animate-in fade-in zoom-in-95 duration-200 ${className}`}
      dir="ltr"
    >
      {/* Top Preset Heading (e.g. 00 Halo / 01 Sunset with arrows) */}
      <div className="flex items-center justify-between px-5 pt-3 pb-2 border-b border-zinc-100 bg-zinc-50/50">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-wider text-zinc-800 font-serif">
            {currentPreset.index} {currentPreset.name}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handlePrevPreset}
              className="w-5 h-5 rounded hover:bg-zinc-200/60 flex items-center justify-center text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
              title="القالب السابق"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNextPreset}
              className="w-5 h-5 rounded hover:bg-zinc-200/60 flex items-center justify-center text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
              title="القالب التالي"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-full hover:bg-zinc-200/70 flex items-center justify-center text-zinc-400 hover:text-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Main Tab Body */}
      <div className="p-5 space-y-4 text-xs font-medium text-zinc-700 min-h-[220px]">
        {/* ── Tab: COLORS ──────────────────────────────────────── */}
        {activeTab === "colors" && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            {/* Color 1 (Dominant / Primary Color) */}
            <div className="flex items-center justify-between gap-3">
              <div className="w-20 shrink-0">
                <span className="text-zinc-800 font-semibold block">Color 1</span>
                <span className="text-[10px] text-zinc-400 block font-normal">المسيطر</span>
              </div>
              {/* Wide Color Preview Bar (opens native color picker on click) */}
              <label
                className="relative flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-black/5 overflow-hidden group transition-transform active:scale-[0.98]"
                style={{ backgroundColor: state.color1 }}
                title="اضغط لتغيير اللون الأول (المسيطر)"
              >
                <input
                  type="color"
                  value={state.color1.startsWith("#") ? state.color1 : "#ff5005"}
                  onChange={(e) => onChange({ color1: e.target.value })}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              {/* Hex Input */}
              <input
                type="text"
                value={state.color1}
                onChange={(e) => onChange({ color1: e.target.value })}
                className="w-24 h-8 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200/80 font-mono text-[11px] text-center font-bold text-zinc-800 outline-none focus:border-red-500 focus:bg-white transition-all uppercase"
                placeholder="#ff5005"
                maxLength={7}
              />
            </div>

            {/* Color 2 */}
            <div className="flex items-center justify-between gap-3">
              <span className="w-20 shrink-0 text-zinc-800 font-semibold">Color 2</span>
              <label
                className="relative flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-black/5 overflow-hidden group transition-transform active:scale-[0.98]"
                style={{ backgroundColor: state.color2 }}
                title="اضغط لتغيير اللون الثاني"
              >
                <input
                  type="color"
                  value={state.color2.startsWith("#") ? state.color2 : "#dbba95"}
                  onChange={(e) => onChange({ color2: e.target.value })}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              <input
                type="text"
                value={state.color2}
                onChange={(e) => onChange({ color2: e.target.value })}
                className="w-24 h-8 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200/80 font-mono text-[11px] text-center font-bold text-zinc-800 outline-none focus:border-red-500 focus:bg-white transition-all uppercase"
                placeholder="#dbba95"
                maxLength={7}
              />
            </div>

            {/* Color 3 */}
            <div className="flex items-center justify-between gap-3">
              <span className="w-20 shrink-0 text-zinc-800 font-semibold">Color 3</span>
              <label
                className="relative flex-1 h-8 rounded-xl cursor-pointer shadow-inner border border-black/5 overflow-hidden group transition-transform active:scale-[0.98]"
                style={{ backgroundColor: state.color3 }}
                title="اضغط لتغيير اللون الثالث"
              >
                <input
                  type="color"
                  value={state.color3.startsWith("#") ? state.color3 : "#d0bce1"}
                  onChange={(e) => onChange({ color3: e.target.value })}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              <input
                type="text"
                value={state.color3}
                onChange={(e) => onChange({ color3: e.target.value })}
                className="w-24 h-8 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200/80 font-mono text-[11px] text-center font-bold text-zinc-800 outline-none focus:border-red-500 focus:bg-white transition-all uppercase"
                placeholder="#d0bce1"
                maxLength={7}
              />
            </div>

            {/* Grain ⓘ Segmented Toggle */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1 text-zinc-800 font-semibold">
                <span>Grain</span>
                <Info className="w-3 h-3 text-zinc-400" />
              </div>
              <div className="flex p-0.5 rounded-xl bg-zinc-100 border border-zinc-200/70 w-44">
                <button
                  type="button"
                  onClick={() => onChange({ grain: true })}
                  className={`flex-1 py-1 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer ${
                    state.grain
                      ? "bg-white text-red-600 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  On
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ grain: false })}
                  className={`flex-1 py-1 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer ${
                    !state.grain
                      ? "bg-white text-red-600 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  Off
                </button>
              </div>
            </div>

            {/* Brightness */}
            <div className="flex items-center justify-between pt-1 gap-3">
              <span className="text-zinc-800 font-semibold w-20 shrink-0">Brightness</span>
              <span className="w-14 h-7 rounded-lg bg-zinc-100 border border-zinc-200/80 font-mono text-[11px] flex items-center justify-center font-bold text-zinc-800 shrink-0">
                {state.brightness.toFixed(1)}
              </span>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={state.brightness}
                onChange={(e) => onChange({ brightness: parseFloat(e.target.value) })}
                className="flex-1 accent-red-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* ── Tab: MOTION ──────────────────────────────────────── */}
        {activeTab === "motion" && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Animate Segmented Toggle */}
            <div className="flex items-center justify-between">
              <span className="text-zinc-800 font-semibold">Animate</span>
              <div className="flex p-0.5 rounded-xl bg-zinc-100 border border-zinc-200/70 w-44">
                <button
                  type="button"
                  onClick={() => onChange({ animate: true, speed: state.speed === 0 ? 0.05 : state.speed })}
                  className={`flex-1 py-1 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer ${
                    state.animate && state.speed > 0
                      ? "bg-white text-red-600 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  On
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ animate: false, speed: 0 })}
                  className={`flex-1 py-1 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer ${
                    !state.animate || state.speed === 0
                      ? "bg-white text-red-600 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  Off (ثابت)
                </button>
              </div>
            </div>

            {/* Speed Slider */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-zinc-800 font-semibold">Speed</span>
                <span className="px-2.5 py-0.5 rounded-lg bg-zinc-100 border border-zinc-200/80 font-mono text-[11px] font-bold text-red-600">
                  {state.speed.toFixed(2)} {state.speed === 0 ? "(مجمّد)" : state.speed <= 0.05 ? "(انسيابي)" : ""}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.01}
                value={state.speed}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onChange({ speed: val, animate: val > 0 });
                }}
                className="w-full accent-red-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-zinc-400 pt-0.5">
                <button type="button" onClick={() => onChange({ speed: 0, animate: false })} className="hover:text-zinc-700">
                  0.00 (ثابت)
                </button>
                <button type="button" onClick={() => onChange({ speed: 0.05, animate: true })} className="font-bold text-red-500">
                  0.05 (انسيابي موصى به)
                </button>
                <button type="button" onClick={() => onChange({ speed: 0.2, animate: true })} className="hover:text-zinc-700">
                  0.20 (حيوي)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Tab: SHAPE ───────────────────────────────────────── */}
        {activeTab === "shape" && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div>
              <span className="text-zinc-800 font-semibold block mb-1.5">Mesh Type (شكل التموج)</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-zinc-100 border border-zinc-200/70">
                {(
                  [
                    { id: "waterPlane", label: "Water Plane (أمواج)" },
                    { id: "plane", label: "Plane (مستوي)" },
                    { id: "sphere", label: "Sphere (كروي)" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ type: t.id })}
                    className={`py-2 px-1 rounded-xl text-center font-bold text-[10px] transition-all cursor-pointer ${
                      state.type === t.id
                        ? "bg-white text-red-600 shadow-sm"
                        : "text-zinc-500 hover:text-zinc-800"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Tab: VIEW ────────────────────────────────────────── */}
        {activeTab === "view" && (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/60 text-xs text-zinc-600 leading-relaxed">
              <p className="font-bold text-zinc-900 mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-red-500" />
                <span>محرك التدرجات الشفقية الرسمي (@shadergradient/react)</span>
              </p>
              <p>
                يتم توليد المشهد مباشرة عبر WebGL ثلاثي الأبعاد مع إمكانية التصدير الفوري أو تجميد الحركة كصورة جمالية فائقة الخفة على الأجهزة.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Tabs on Left, Action Icons on Right */}
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-zinc-100 bg-zinc-50/70 text-xs">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-3">
          {(["shape", "colors", "motion", "view"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`capitalize font-bold transition-colors cursor-pointer ${
                activeTab === tab
                  ? "text-red-600 border-b-2 border-red-500 pb-0.5"
                  : "text-zinc-400 hover:text-zinc-700"
              }`}
            >
              {tab === "colors" ? "Colors" : tab === "motion" ? "Motion" : tab === "shape" ? "Shape" : "View"}
            </button>
          ))}
        </div>

        {/* Right Tools Icons */}
        <div className="flex items-center gap-1 text-zinc-500">
          <button
            type="button"
            onClick={handleReset}
            className="w-7 h-7 rounded-lg hover:bg-zinc-200/60 flex items-center justify-center hover:text-zinc-900 transition-colors cursor-pointer"
            title="إعادة التعيين (Reset)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCopyReactCode}
            className="w-7 h-7 rounded-lg hover:bg-zinc-200/60 flex items-center justify-center hover:text-zinc-900 transition-colors cursor-pointer"
            title="نسخ كود React للمكوّن"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Code className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
