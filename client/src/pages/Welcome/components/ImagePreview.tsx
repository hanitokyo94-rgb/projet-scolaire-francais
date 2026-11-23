import { useState, useRef, useCallback, useLayoutEffect, useEffect } from "react";
import type { AppColors } from "@/lib/use-app-theme";
import { motion } from "framer-motion";
import { ImageIcon, Smile, Type } from "@/components/ui/glass-icons";
import { O, type WS, type DK } from "../constants";
import { ImageUploader } from "@/components/ui/image-uploader";
import { ProLockedArea } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";

/** Card design box shared with the bot's canvas renderer: every configured
 *  px size lives on a 700-unit-wide card and is scaled to the real frame.
 *  The bot scales by canvasWidth/700 — same math, so preview = sent image. */
const CARD_REF_W = 700;
const DEFAULT_ASPECT = 700 / 300;

/** Measure an element's rendered width (updated on resize). */
function useElementWidth(ref: React.RefObject<HTMLElement | null>) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(el.getBoundingClientRect().width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

export default function ImagePreview({
  img,
  onChange,
  bgPreviewUrl,
  isDark,
  colors,
  lang = "ar",
  guildId,
}: {
  img: WS["image"];
  onChange: (v: WS["image"]) => void;
  bgPreviewUrl: string;
  isDark: boolean;
  colors: AppColors;
  lang?: string;
  guildId?: string;
}) {
  const isCircle = img.avatarShape !== "square";
  const pr = useRef<HTMLDivElement>(null);
  // Pro gating: "خلفية البطاقة المخصصة" (custom card background) freezes the
  // custom-upload section of the background editor; the default template stays free.
  const { locked: bgCustomLocked } = useGate("welcome", "welcome.image.background");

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

  // The frame adopts the background's real aspect ratio so the uploaded image
  // shows COMPLETELY — exactly what the bot renders when sending the card.
  const [bgAspect, setBgAspect] = useState<number | null>(null);
  useEffect(() => {
    if (!bgPreviewUrl) {
      setBgAspect(null);
      return;
    }
    const probe = new window.Image();
    probe.onload = () => {
      const w = probe.naturalWidth || 0;
      const h = probe.naturalHeight || 0;
      if (w > 0 && h > 0) setBgAspect(w / h);
    };
    probe.onerror = () => setBgAspect(null);
    probe.src = bgPreviewUrl;
  }, [bgPreviewUrl]);

  // Rendered frame width → design→CSS scale factor (identical to the bot's
  // canvasWidth/700 scaling, so element proportions match the sent image).
  const frameW = useElementWidth(pr);
  const scale = frameW > 0 ? frameW / CARD_REF_W : 0.6;

  // Dragging / Resizing logic
  const onPointerDown = (k: DK) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(k);
    setSelected(k);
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
        const newSize = Math.max(30, Math.min(200, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) * 2 / scale)));
        setImg({ avatarSize: newSize });
        return;
      }
      if (!drag || !pr.current) return;
      const r = pr.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
      setImg({ [`${drag}Pos`]: { x, y } } as any);
    },
    [drag, resizing, scale]
  );

  const onPointerUp = () => {
    setDrag(null);
    setResizing(false);
  };

  // Tab state
  const [subTab, setSubTab] = useState<"background" | "avatar" | "username" | "subtext">("background");

  // Currently selected element on the canvas (shows the selection frame + handles)
  const [selected, setSelected] = useState<DK | null>(null);

  const subTabs = [
    { id: "background", name: _("الخلفية", "Background"), icon: ImageIcon },
    { id: "avatar", name: _("الصورة الرمزية", "Avatar"), icon: Smile },
    { id: "username", name: _("اسم المستخدم", "Username"), icon: Type },
    { id: "subtext", name: _("النص الفرعي", "Subtext"), icon: Type },
  ];

  const setS = (k: keyof WS["image"], v: any) => setImg({ [k]: v } as any);

  return (
    <div className="space-y-4">
      {/* Canvas — mirrors the bot's renderer 1:1: same aspect as the uploaded
          background, same 45% overlay, same relative element sizes. */}
      <div
        ref={pr}
        className="relative overflow-hidden rounded-2xl select-none w-full max-w-full mx-auto border shadow-inner"
        style={{
          aspectRatio: String(bgAspect || DEFAULT_ASPECT),
          backgroundColor: isDark ? "#1a1a1a" : "#f0f0f0",
          backgroundImage: bgPreviewUrl ? `url(${bgPreviewUrl})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          touchAction: "none",
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerDown={() => setSelected(null)}
      >
        {/* Default template gradient (matches the bot's drawDefaultBg) */}
        {!bgPreviewUrl && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: "linear-gradient(135deg, #1a1c2e 0%, #2d1b69 50%, #11101d 100%)" }}
          />
        )}

        {/* Dark overlay — the exact layer the bot draws before text/avatar */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: "rgba(0,0,0,0.45)" }} />

        {/* Avatar */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${img.avatarPos.x}%`, top: `${img.avatarPos.y}%` }}
        >
          <div ref={avatarRef} className="relative cursor-grab active:cursor-grabbing touch-none" onPointerDown={onPointerDown("avatar")}>
            <div
              className="flex items-center justify-center font-bold animate-smooth"
              style={{
                width: Math.round(img.avatarSize * scale),
                height: Math.round(img.avatarSize * scale),
                borderRadius: isCircle ? "50%" : "20%",
                background: `linear-gradient(135deg, ${O}, #b6b6bc)`,
                fontSize: Math.round(img.avatarSize * scale * 0.42),
                color: "white",
                transition: "border-radius 0.3s, width 0.2s, height 0.2s",
                border: `${Math.max(2, Math.round(3 * scale))}px solid white`,
                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
              }}
            >
              {isDark ? "D" : "U"}
            </div>

            {/* Selection frame + handles (shown only when this element is selected) */}
            {selected === "avatar" && (
              <SelectionFrame
                rounded={isCircle}
                onResizeDown={onResizePointerDown}
                onResizeUp={onResizePointerUp}
              />
            )}
          </div>
        </div>

        {/* Name */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
          style={{ left: `${img.namePos.x}%`, top: `${img.namePos.y}%` }}
        >
          <div className="relative cursor-grab active:cursor-grabbing touch-none" onPointerDown={onPointerDown("name")}>
            <span
              className="font-bold leading-tight select-none px-2 py-0.5 inline-block"
              style={{
                fontFamily: "'Inter', system-ui, sans-serif",
                color: "white",
                fontSize: Math.round(img.nameFontSize * scale),
                textShadow: "0 2px 8px rgba(0,0,0,0.8)",
              }}
            >
              {img.welcomeText.split(" ")[0] || "User"}
            </span>
            {selected === "name" && <SelectionFrame />}
          </div>
        </div>

        {/* Welcome Text */}
        <div
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center"
          style={{ left: `${img.textPos.x}%`, top: `${img.textPos.y}%` }}
        >
          <div className="relative cursor-grab active:cursor-grabbing touch-none" onPointerDown={onPointerDown("text")}>
            <span
              className="font-medium select-none px-3 py-1 inline-block whitespace-pre-wrap"
              style={{
                fontFamily: "'Inter', system-ui, sans-serif",
                color: "rgba(255,255,255,0.9)",
                fontSize: Math.round(img.textFontSize * scale),
                textShadow: "0 2px 6px rgba(0,0,0,0.8)",
              }}
            >
              {img.welcomeText}
            </span>
            {selected === "text" && <SelectionFrame />}
          </div>
        </div>
      </div>

      <p className="text-[10px] text-center text-muted-foreground">
        {_("اضغط على أي عنصر لتحديده ثم اسحبه لتغيير موضعه.", "Tap any element to select it, then drag to reposition.")}
      </p>

      {/* Editor Sub Tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto no-scrollbar py-0.5">
        {subTabs.map(t => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setSubTab(t.id as any);
                setSelected(t.id === "avatar" ? "avatar" : t.id === "username" ? "name" : t.id === "subtext" ? "text" : null);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-semibold transition-all relative whitespace-nowrap active:scale-95"
              style={{
                background: active ? `${O}12` : "transparent",
                color: active ? O : "hsl(var(--muted-foreground))",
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
      <div className="p-4 rounded-2xl space-y-4 border" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--card-border))" }}>
        {/* Background Tab */}
        {subTab === "background" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setS("useDefault", true)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-[10px] text-xs font-semibold transition-all active:scale-[0.98] border"
                style={{
                  background: img.useDefault ? O : "transparent",
                  color: img.useDefault ? "white" : "hsl(var(--muted-foreground))",
                  borderColor: "hsl(var(--card-border))",
                }}
              >
                {_("قالب افتراضي", "Default Template")}
              </button>
              <button
                type="button"
                onClick={() => setS("useDefault", false)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-[10px] text-xs font-semibold transition-all active:scale-[0.98] border"
                style={{
                  background: !img.useDefault ? O : "transparent",
                  color: !img.useDefault ? "white" : "hsl(var(--muted-foreground))",
                  borderColor: "hsl(var(--card-border))",
                }}
              >
                {_("صورة مخصصة", "Custom Background")}
              </button>
            </div>
            {!img.useDefault && (
              <ProLockedArea locked={bgCustomLocked} plan="PRO" feature="خلفية البطاقة المخصصة">
              <div className="space-y-3">
                <div className="flex rounded-xl overflow-hidden p-0.5 border" style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--card-border))" }}>
                  <button
                    type="button"
                    onClick={() => setBgMode("upload")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-[10px]"
                    style={{
                      background: bgMode === "upload" ? O : "transparent",
                      color: bgMode === "upload" ? "white" : "hsl(var(--muted-foreground))",
                    }}
                  >
                    {_("رفع صورة", "Upload Image")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBgMode("url")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-[10px]"
                    style={{
                      background: bgMode === "url" ? O : "transparent",
                      color: bgMode === "url" ? "white" : "hsl(var(--muted-foreground))",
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
                      guildId={guildId}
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
                <p className="text-[10px] text-center text-muted-foreground">
                  {_("إطار المعاينة يتبع أبعاد صورتك تماماً مثل الصورة المُرسلة في الروم — ما تراه هنا هو ما يصل.", "The preview frame follows your image's exact aspect ratio like the sent card — what you see is what arrives.")}
                </p>
              </div>
              </ProLockedArea>
            )}
          </div>
        )}

        {/* Avatar Tab */}
        {subTab === "avatar" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">{_("شكل الصورة", "Avatar Shape")}</label>
                <div className="flex rounded-xl overflow-hidden p-0.5 border" style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--card-border))" }}>
                  <button
                    type="button"
                    onClick={() => setS("avatarShape", "circle")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-[10px]"
                    style={{
                      background: isCircle ? O : "transparent",
                      color: isCircle ? "white" : "hsl(var(--muted-foreground))",
                    }}
                  >
                    {_("دائري", "Circle")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setS("avatarShape", "square")}
                    className="flex-1 py-1.5 text-xs font-semibold transition-all rounded-[10px]"
                    style={{
                      background: !isCircle ? O : "transparent",
                      color: !isCircle ? "white" : "hsl(var(--muted-foreground))",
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
                label={_("الموضع الأفقي %", "X Position %")}
                value={Math.round(img.avatarPos.x)}
                min={0}
                max={100}
                onChange={v => setImg({ avatarPos: { ...img.avatarPos, x: v } })}
              />

              <Adjuster
                label={_("الموضع الرأسي %", "Y Position %")}
                value={Math.round(img.avatarPos.y)}
                min={0}
                max={100}
                onChange={v => setImg({ avatarPos: { ...img.avatarPos, y: v } })}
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
                label={_("الموضع الأفقي %", "X Position %")}
                value={Math.round(img.namePos.x)}
                min={0}
                max={100}
                onChange={v => setImg({ namePos: { ...img.namePos, x: v } })}
              />

              <Adjuster
                label={_("الموضع الرأسي %", "Y Position %")}
                value={Math.round(img.namePos.y)}
                min={0}
                max={100}
                onChange={v => setImg({ namePos: { ...img.namePos, y: v } })}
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
                label={_("الموضع الأفقي %", "X Position %")}
                value={Math.round(img.textPos.x)}
                min={0}
                max={100}
                onChange={v => setImg({ textPos: { ...img.textPos, x: v } })}
              />

              <Adjuster
                label={_("الموضع الرأسي %", "Y Position %")}
                value={Math.round(img.textPos.y)}
                min={0}
                max={100}
                onChange={v => setImg({ textPos: { ...img.textPos, y: v } })}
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

/** A clean ProBot-style selection box: thin outline + corner squares, with an
 *  optional interactive resize handle (bottom-right) when onResizeDown is given. */
function SelectionFrame({
  rounded = false,
  onResizeDown,
  onResizeUp,
}: {
  rounded?: boolean;
  onResizeDown?: (e: React.PointerEvent) => void;
  onResizeUp?: (e: React.PointerEvent) => void;
}) {
  const corner = "absolute w-2 h-2 bg-white border z-30";
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        inset: -6,
        border: `1.5px solid ${O}`,
        borderRadius: rounded ? "50%" : 6,
      }}
    >
      {/* Corner squares */}
      <span className={corner} style={{ top: -4, left: -4, borderColor: O }} />
      <span className={corner} style={{ top: -4, right: -4, borderColor: O }} />
      <span className={corner} style={{ bottom: -4, left: -4, borderColor: O }} />
      {onResizeDown ? (
        <span
          className="absolute w-3.5 h-3.5 rounded-sm bg-white border-2 cursor-se-resize pointer-events-auto z-40 touch-none"
          style={{ bottom: -7, right: -7, borderColor: O }}
          onPointerDown={onResizeDown}
          onPointerUp={onResizeUp}
        />
      ) : (
        <span className={corner} style={{ bottom: -4, right: -4, borderColor: O }} />
      )}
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
          className="flex items-center rounded-lg p-0.5 border shrink-0"
          style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--card-border))" }}
        >
          <button
            type="button"
            onClick={handleDec}
            className="w-6 h-6 rounded-[10px] flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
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
            className="w-6 h-6 rounded-[10px] flex items-center justify-center text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all select-none"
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
        className="w-full h-1.5 rounded-full cursor-pointer accent-gray-500"
      />
    </div>
  );
}

function Inp({ ...props }: any) {
  return (
    <input
      className="w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-gray-500/20 border"
      style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--card-border))" }}
      {...props}
    />
  );
}
