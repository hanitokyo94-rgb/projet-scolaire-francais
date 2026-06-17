import { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Move, Smile, Type, Image as ImageIcon } from "lucide-react";
import { O, type WS, type DK } from "../constants";
import { ImageUploader } from "@/components/ui/image-uploader";

export default function ImagePreview({
  img,
  onChange,
  bgPreviewUrl,
  isDark,
  colors,
  lang = "ar",
}: {
  img: WS["image"];
  onChange: (v: WS["image"]) => void;
  bgPreviewUrl: string;
  isDark: boolean;
  colors: any;
  lang?: string;
}) {
  const isCircle = img.avatarShape !== "square";
  const pr = useRef<HTMLDivElement>(null);

  const isAr = lang === "ar";
  const _ = (ar: string, en: string, fr?: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr || en;
    return en;
  };

  const setImg = (over: Partial<WS["image"]>) => onChange({ ...img, ...over });
  const [drag, setDrag] = useState<DK | null>(null);
  const [resizing, setResizing] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  // Custom background input mode: "upload" or "url"
  const [bgMode, setBgMode] = useState<"upload" | "url">("upload");

  // Dragging / Resizing logic
  const onPointerDown = (k: DK) => (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(k);
  };

  const onResizePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setResizing(true);
  };

  const onResizePointerUp = (e: React.PointerEvent) => {
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    setResizing(false);
  };

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (resizing && avatarRef.current) {
        const rect = avatarRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;
        const newSize = Math.max(30, Math.min(200, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) * 2)));
        setImg({ avatarSize: newSize });
        return;
      }
      if (!drag || !pr.current) return;
      const r = pr.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
      setImg({ [`${drag}Pos`]: { x, y } } as any);
    },
    [drag, resizing]
  );

  const onPointerUp = () => {
    setDrag(null);
    setResizing(false);
  };

  // Tab state
  const [subTab, setSubTab] = useState<"background" | "avatar" | "username" | "subtext">("background");

  const subTabs = [
    { id: "background", name: _("الخلفية", "Background"), icon: ImageIcon },
    { id: "avatar", name: _("الصورة الرمزية", "Avatar"), icon: Smile },
    { id: "username", name: _("اسم المستخدم", "Username"), icon: Type },
    { id: "subtext", name: _("النص الفرعي", "Subtext"), icon: Type },
  ];

  const setS = (k: keyof WS["image"], v: any) => setImg({ [k]: v } as any);

  // Conversions for pixel adjusting
  // X: 0 - 700 (pct 0 - 100)
  // Y: 0 - 300 (pct 0 - 100)
  const getPxX = (pctX: number) => Math.round((pctX / 100) * 700);
  const getPxY = (pctY: number) => Math.round((pctY / 100) * 300);
  const getPctX = (pxX: number) => (pxX / 700) * 100;
  const getPctY = (pxY: number) => (pxY / 300) * 100;

  return (
    <div className="space-y-4">
      {/* Canvas */}
      <div
        ref={pr}
        className="relative overflow-hidden rounded-2xl select-none w-full bg-cover bg-center border border-border shadow-inner"
        style={{
          aspectRatio: "700/300",
          backgroundColor: isDark ? "#1a1a1a" : "#f0f0f0",
          backgroundImage: bgPreviewUrl ? `url(${bgPreviewUrl})` : undefined,
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {drag && <div className="absolute inset-0 z-20 bg-black/10" />}

        {/* Avatar */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${img.avatarPos.x}%`, top: `${img.avatarPos.y}%` }}
        >
          <div ref={avatarRef} className="relative group cursor-grab active:cursor-grabbing" onPointerDown={onPointerDown("avatar")}>
            <div
              className="flex items-center justify-center font-bold animate-smooth"
              style={{
                width: img.avatarSize,
                height: img.avatarSize,
                borderRadius: isCircle ? "50%" : "20%",
                background: `linear-gradient(135deg, ${O}, #ff8c42)`,
                fontSize: img.avatarSize * 0.42,
                color: "white",
                transition: "border-radius 0.3s, width 0.2s, height 0.2s",
                border: "3px solid white",
                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
              }}
            >
              {isDark ? "D" : "U"}
            </div>
            <div
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
              style={{ background: O }}
            >
              <Move className="w-2.5 h-2.5 text-white" />
            </div>

            {/* Resize Handle */}
            <div
              className="absolute bottom-0 right-0 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md border border-white cursor-se-resize z-30"
              style={{ background: O, transform: "translate(25%, 25%)" }}
              onPointerDown={onResizePointerDown}
              onPointerUp={onResizePointerUp}
            >
              <div className="w-1.5 h-1.5 border-r-2 border-b-2 border-white" style={{ transform: "rotate(45deg) translate(-1px, -1px)" }} />
            </div>
          </div>
        </div>

        {/* Name */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
          style={{ left: `${img.namePos.x}%`, top: `${img.namePos.y}%` }}
        >
          <div className="relative group cursor-grab active:cursor-grabbing" onPointerDown={onPointerDown("name")}>
            <span
              className="font-bold leading-tight select-none px-2 py-0.5 rounded border border-transparent group-hover:border-white/30 group-hover:bg-black/20 transition-all"
              style={{
                fontFamily: "'Inter', system-ui, sans-serif",
                color: "white",
                fontSize: img.nameFontSize,
                textShadow: "0 2px 8px rgba(0,0,0,0.8)",
              }}
            >
              {img.welcomeText.split(" ")[0] || "User"}
            </span>
          </div>
        </div>

        {/* Welcome Text */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center"
          style={{ left: `${img.textPos.x}%`, top: `${img.textPos.y}%` }}
        >
          <div className="relative group cursor-grab active:cursor-grabbing" onPointerDown={onPointerDown("text")}>
            <span
              className="font-medium select-none px-3 py-1 rounded border border-transparent group-hover:border-white/30 group-hover:bg-black/20 transition-all inline-block max-w-[90vw] md:max-w-md whitespace-pre-wrap"
              style={{
                fontFamily: "'Inter', system-ui, sans-serif",
                color: "rgba(255,255,255,0.9)",
                fontSize: img.textFontSize,
                textShadow: "0 2px 6px rgba(0,0,0,0.8)",
              }}
            >
              {img.welcomeText}
            </span>
          </div>
        </div>
      </div>

      {/* Editor Sub Tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto no-scrollbar py-0.5">
        {subTabs.map(t => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as any)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all relative whitespace-nowrap active:scale-95"
              style={{
                background: active ? `${O}12` : "transparent",
                color: active ? O : "var(--muted-foreground)",
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.name}
              {active && (
                <motion.div
                  layoutId="subTabLine"
                  className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full"
                  style={{ background: O }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="p-4 rounded-2xl space-y-4 border border-border" style={{ background: "var(--card)" }}>
        {/* Background Tab */}
        {subTab === "background" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setS("useDefault", true)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] border border-border"
                style={{
                  background: img.useDefault ? O : "transparent",
                  color: img.useDefault ? "white" : "var(--muted-foreground)",
                }}
              >
                {_("قالب افتراضي", "Default Template")}
              </button>
              <button
                type="button"
                onClick={() => setS("useDefault", false)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] border border-border"
                style={{
                  background: !img.useDefault ? O : "transparent",
                  color: !img.useDefault ? "white" : "var(--muted-foreground)",
                }}
              >
                {_("صورة مخصصة", "Custom Background")}
              </button>
            </div>
            {!img.useDefault && (
              <div className="space-y-3">
                <div className="flex rounded-xl overflow-hidden p-0.5 border border-border" style={{ background: "var(--background)" }}>
                  <button
                    type="button"
                    onClick={() => setBgMode("upload")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-lg"
                    style={{
                      background: bgMode === "upload" ? O : "transparent",
                      color: bgMode === "upload" ? "white" : "var(--muted-foreground)",
                    }}
                  >
                    {_("رفع صورة", "Upload Image")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBgMode("url")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-lg"
                    style={{
                      background: bgMode === "url" ? O : "transparent",
                      color: bgMode === "url" ? "white" : "var(--muted-foreground)",
                    }}
                  >
                    {_("رابط الصورة", "Image URL")}
                  </button>
                </div>

                {bgMode === "upload" ? (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">{_("رفع صورة الخلفية", "Upload Background Image")}</label>
                    <ImageUploader
                      value={img.backgroundPath}
                      onChange={(url) => setS("backgroundPath", url)}
                      category="welcome"
                      placeholder={_("رفع صورة الخلفية", "Upload Background Image")}
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">{_("رابط الصورة", "Background Image URL")}</label>
                    <Inp
                      value={img.backgroundPath}
                      onChange={(e: any) => setS("backgroundPath", e.target.value)}
                      placeholder="https://example.com/bg.jpg"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Avatar Tab */}
        {subTab === "avatar" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">{_("شكل الصورة", "Avatar Shape")}</label>
                <div className="flex rounded-xl overflow-hidden p-0.5 border border-border" style={{ background: "var(--background)" }}>
                  <button
                    type="button"
                    onClick={() => setS("avatarShape", "circle")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-lg"
                    style={{
                      background: isCircle ? O : "transparent",
                      color: isCircle ? "white" : "var(--muted-foreground)",
                    }}
                  >
                    {_("دائري", "Circle")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setS("avatarShape", "square")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-lg"
                    style={{
                      background: !isCircle ? O : "transparent",
                      color: !isCircle ? "white" : "var(--muted-foreground)",
                    }}
                  >
                    {_("مربع", "Square")}
                  </button>
                </div>
              </div>

              <Adjuster
                label={_("حجم الصورة الرمزية", "Avatar Size (px)")}
                value={img.avatarSize}
                min={30}
                max={200}
                onChange={v => setS("avatarSize", v)}
              />

              <Adjuster
                label={_("إحداثيات (أفقي)", "X Position (px)")}
                value={getPxX(img.avatarPos.x)}
                min={0}
                max={700}
                onChange={v => setImg({ avatarPos: { ...img.avatarPos, x: getPctX(v) } })}
              />

              <Adjuster
                label={_("إحداثيات (رأسي)", "Y Position (px)")}
                value={getPxY(img.avatarPos.y)}
                min={0}
                max={300}
                onChange={v => setImg({ avatarPos: { ...img.avatarPos, y: getPctY(v) } })}
              />
            </div>
            <div className="text-[10px] text-center text-muted-foreground mt-2">
              💡 {_("يمكنك سحب الصورة الرمزية وتعديل موضعها مباشرة من المعاينة فوق.", "You can also drag the avatar directly on the preview above.")}
            </div>
          </div>
        )}

        {/* Username Tab */}
        {subTab === "username" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Adjuster
                  label={_("حجم الخط", "Font Size (px)")}
                  value={img.nameFontSize}
                  min={10}
                  max={44}
                  onChange={v => setS("nameFontSize", v)}
                />
              </div>

              <Adjuster
                label={_("إحداثيات (أفقي)", "X Position (px)")}
                value={getPxX(img.namePos.x)}
                min={0}
                max={700}
                onChange={v => setImg({ namePos: { ...img.namePos, x: getPctX(v) } })}
              />

              <Adjuster
                label={_("إحداثيات (رأسي)", "Y Position (px)")}
                value={getPxY(img.namePos.y)}
                min={0}
                max={300}
                onChange={v => setImg({ namePos: { ...img.namePos, y: getPctY(v) } })}
              />
            </div>
            <div className="text-[10px] text-center text-muted-foreground mt-2">
              💡 {_("يمكنك سحب اسم المستخدم وتعديل موضعه مباشرة من المعاينة فوق.", "You can also drag the username directly on the preview above.")}
            </div>
          </div>
        )}

        {/* Subtext Tab */}
        {subTab === "subtext" && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">{_("نص الترحيب", "Welcome Text")}</label>
              <Inp
                value={img.welcomeText}
                onChange={(e: any) => setS("welcomeText", e.target.value)}
                placeholder={_("مرحباً بك في السيرفر!", "Welcome to the server!")}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Adjuster
                  label={_("حجم الخط", "Font Size (px)")}
                  value={img.textFontSize}
                  min={8}
                  max={32}
                  onChange={v => setS("textFontSize", v)}
                />
              </div>

              <Adjuster
                label={_("إحداثيات (أفقي)", "X Position (px)")}
                value={getPxX(img.textPos.x)}
                min={0}
                max={700}
                onChange={v => setImg({ textPos: { ...img.textPos, x: getPctX(v) } })}
              />

              <Adjuster
                label={_("إحداثيات (رأسي)", "Y Position (px)")}
                value={getPxY(img.textPos.y)}
                min={0}
                max={300}
                onChange={v => setImg({ textPos: { ...img.textPos, y: getPctY(v) } })}
              />
            </div>
            <div className="text-[10px] text-center text-muted-foreground mt-2">
              💡 {_("يمكنك سحب النص وتعديل موضعه مباشرة من المعاينة فوق.", "You can also drag the text directly on the preview above.")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Adjuster({
  label,
  value,
  min,
  max,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  const safe = isNaN(value) ? min : value;
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v * 100) / 100));
  const handleDec = () => onChange(clamp(safe - step));
  const handleInc = () => onChange(clamp(safe + step));
  return (
    <div className="space-y-2 flex-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold text-muted-foreground select-none">{label}</label>
        <div
          className="flex items-center rounded-lg p-0.5 border border-border shrink-0"
          style={{ background: "var(--background)", borderColor: "var(--border)" }}
        >
          <button
            type="button"
            onClick={handleDec}
            className="w-6 h-6 rounded-md flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
          >
            -
          </button>
          <input
            type="number"
            min={min}
            max={max}
            value={safe}
            onChange={e => onChange(clamp(parseFloat(e.target.value) || min))}
            className="w-11 text-center bg-transparent border-0 font-mono text-xs h-6 focus:outline-none focus:ring-0 p-0"
          />
          <button
            type="button"
            onClick={handleInc}
            className="w-6 h-6 rounded-md flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
          >
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safe}
        onChange={e => onChange(clamp(parseFloat(e.target.value)))}
        className="w-full h-1.5 rounded-full cursor-pointer accent-orange-500"
      />
    </div>
  );
}

function Inp({ ...props }: any) {
  return (
    <input
      className="w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-orange-500/20 border border-border"
      style={{ background: "var(--background)", borderColor: "var(--border)" }}
      {...props}
    />
  );
}
