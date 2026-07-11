import { useRef, useState, useEffect, useCallback } from "react";
import {
    Palette,
    Braces,
    Smile,
    Link2,
    Image as ImageIcon,
    Plus,
    Trash2,
    Eye,
    EyeOff,
    GripVertical,
} from "lucide-react";

/* ============================================================================
 * EmbedEditor
 * -----------------------------------------------------------------------
 * كومبوننت واحد قابل لإعادة الاستخدام في أي صفحة محتاجة "تحرير مباشر" على
 * شكل إيمبيد ديسكورد (زي الصورة اللي بعتها بالظبط): بتدوس على أي جزء من
 * الإيمبيد (العنوان / الوصف / الأتور / الفوتر / الفيلدز) وتكتب فيه على طول،
 * من غير فورم منفصل وبريفيو منفصل.
 *
 * الاستخدام في أي صفحة:
 *
 *   const [embed, setEmbed] = useState<EmbedData>(emptyEmbed());
 *   <EmbedEditor
 *     value={embed}
 *     onChange={setEmbed}
 *     config={{
 *       isAr: true,
 *       botName: "Dorx Bot",
 *       placeholders: GIVEAWAY_PLACEHOLDERS,
 *       showFields: true,
 *       showImage: true,
 *     }}
 *   />
 *
 * الداتا (EmbedData) عامة ومش مربوطة بأي صفحة معينة، فتقدر تحطها جوه أي
 * "section" في أي config عندك، وتحول منها وإليها بفنكشنز صغيرة (شوف
 * sectionToEmbed / embedToSection في آخر الملف كمثال).
 * ==========================================================================
 */

export const ORANGE = "#E8380D";

export interface EmbedFieldData {
    id: string;
    name: string;
    value: string;
    inline: boolean;
}

export interface EmbedData {
    content?: string;
    authorName?: string;
    authorIconUrl?: string;
    title?: string;
    titleUrl?: string;
    description?: string;
    color: string;
    thumbnailUrl?: string;
    imageUrl?: string;
    footerText?: string;
    footerIconUrl?: string;
    showTimestamp?: boolean;
    fields: EmbedFieldData[];
    isComponentsV2?: boolean;
}

export interface EmbedPlaceholder {
    value: string;
    descAr: string;
    descEn: string;
}

export interface EmbedEditorLimits {
    content: number;
    authorName: number;
    title: number;
    description: number;
    fieldName: number;
    fieldValue: number;
    footerText: number;
}

export interface EmbedEditorConfig {
    isAr: boolean;
    /** اسم وصورة البوت اللي هيظهر فوق الرسالة في البريفيو */
    botName?: string;
    botAvatarUrl?: string;
    /** المتغيرات المتاحة للإدراج ({prize}, {user}...) */
    placeholders?: EmbedPlaceholder[];
    showContent?: boolean;
    showAuthor?: boolean;
    showThumbnail?: boolean;
    showImage?: boolean;
    showFooter?: boolean;
    showFields?: boolean;
    showTimestampToggle?: boolean;
    maxFields?: number;
    limits?: Partial<EmbedEditorLimits>;
    /** نصوص placeholder لكل جزء (اختياري) */
    emptyLabels?: Partial<{
        author: string;
        title: string;
        description: string;
        footer: string;
        fieldName: string;
        fieldValue: string;
    }>;
}

const DEFAULT_LIMITS: EmbedEditorLimits = {
    content: 2000,
    authorName: 256,
    title: 256,
    description: 4096,
    fieldName: 256,
    fieldValue: 1024,
    footerText: 2048,
};

const PALETTE_SWATCHES = ["#E8380D", "#5865F2", "#248046", "#DA373C", "#F0B232", "#EB459E", "#00B0F4", "#949BA4"];

export function uid() {
    return Math.random().toString(36).slice(2, 9);
}

export function emptyEmbed(color: string = ORANGE): EmbedData {
    return {
        content: "",
        authorName: "",
        authorIconUrl: "",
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

/* -------------------------------------------------------------------------
 * أدوات مساعدة صغيرة
 * ---------------------------------------------------------------------- */

function insertAtCursor(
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

function AutoTextarea({
    value,
    onChange,
    onFocusTarget,
    placeholder,
    className,
    rows = 1,
}: {
    value: string;
    onChange: (v: string) => void;
    onFocusTarget: (el: HTMLTextAreaElement, set: (v: string) => void) => void;
    placeholder?: string;
    className?: string;
    rows?: number;
}) {
    const ref = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (ref.current) {
            ref.current.style.height = "0px";
            ref.current.style.height = ref.current.scrollHeight + "px";
        }
    }, [value]);

    return (
        <textarea
            ref={ref}
            value={value}
            rows={rows}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => ref.current && onFocusTarget(ref.current, onChange)}
            className={`w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-white/25 ${className || ""}`}
        />
    );
}

function CharCounter({ value, max }: { value: string; max: number }) {
    const over = value.length > max;
    return (
        <span className={`text-[10px] tabular-nums select-none ${over ? "text-red-400" : "text-white/25"}`}>
            {value.length}/{max}
        </span>
    );
}

/* -------------------------------------------------------------------------
 * Popovers صغيرة: لون + متغيرات
 * ---------------------------------------------------------------------- */

function ColorPopover({
    color,
    onChange,
    onClose,
}: {
    color: string;
    onChange: (c: string) => void;
    onClose: () => void;
}) {
    return (
        <div className="absolute z-30 top-9 left-0 w-56 rounded-xl border border-white/10 bg-neutral-900 p-3 shadow-2xl space-y-3">
            <div className="grid grid-cols-8 gap-1.5">
                {PALETTE_SWATCHES.map((c) => (
                    <button
                        key={c}
                        onClick={() => {
                            onChange(c);
                            onClose();
                        }}
                        className="w-5 h-5 rounded-full ring-1 ring-white/10 hover:scale-110 transition-transform"
                        style={{ backgroundColor: c }}
                    />
                ))}
            </div>
            <div className="flex gap-2">
                <input
                    type="color"
                    value={color}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-8 h-8 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                />
                <input
                    type="text"
                    value={color}
                    onChange={(e) => onChange(e.target.value)}
                    className="flex-1 bg-black/30 border border-white/10 rounded-lg px-2 text-xs text-white"
                />
            </div>
        </div>
    );
}

function PlaceholderPopover({
    placeholders,
    isAr,
    onPick,
    onClose,
}: {
    placeholders: EmbedPlaceholder[];
    isAr: boolean;
    onPick: (val: string) => void;
    onClose: () => void;
}) {
    return (
        <div className="absolute z-30 top-9 right-0 w-64 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-1.5 shadow-2xl">
            {placeholders.length === 0 && (
                <div className="px-3 py-2 text-xs text-white/40">{isAr ? "لا يوجد متغيرات" : "No placeholders"}</div>
            )}
            {placeholders.map((p) => (
                <button
                    key={p.value}
                    onClick={() => {
                        onPick(p.value);
                        onClose();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-white/5 text-left"
                >
                    <code className="text-xs" style={{ color: ORANGE }}>
                        {p.value}
                    </code>
                    <span className="text-[11px] text-white/50">{isAr ? p.descAr : p.descEn}</span>
                </button>
            ))}
        </div>
    );
}

/* -------------------------------------------------------------------------
 * EmbedEditor - الكومبوننت الرئيسي
 * ---------------------------------------------------------------------- */

export function EmbedEditor({
    value,
    onChange,
    config,
}: {
    value: EmbedData;
    onChange: (v: EmbedData) => void;
    config: EmbedEditorConfig;
}) {
    const { isAr } = config;
    const limits: EmbedEditorLimits = { ...DEFAULT_LIMITS, ...config.limits };
    const maxFields = config.maxFields ?? 25;

    const [colorOpen, setColorOpen] = useState(false);
    const [placeholderOpen, setPlaceholderOpen] = useState(false);

    // آخر إلمنت متعمله focus + الـ setter الخاص بيه، عشان نعرف نحقن المتغير فيه
    const activeTarget = useRef<{ el: HTMLTextAreaElement | HTMLInputElement; set: (v: string) => void } | null>(null);
    const registerFocus = useCallback(
        (el: HTMLTextAreaElement | HTMLInputElement, set: (v: string) => void) => {
            activeTarget.current = { el, set };
        },
        []
    );

    const set = (patch: Partial<EmbedData>) => onChange({ ...value, ...patch });

    const handlePickPlaceholder = (val: string) => {
        const t = activeTarget.current;
        if (t) {
            insertAtCursor(t.el, t.el.value, t.set, val);
        } else {
            set({ description: (value.description || "") + val });
        }
    };

    const addField = () => {
        if (value.fields.length >= maxFields) return;
        set({ fields: [...value.fields, { id: uid(), name: "", value: "", inline: false }] });
    };
    const updateField = (id: string, patch: Partial<EmbedFieldData>) => {
        set({ fields: value.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
    };
    const removeField = (id: string) => {
        set({ fields: value.fields.filter((f) => f.id !== id) });
    };

    const isV2 = value.isComponentsV2 !== false;

    return (
        <div className="space-y-4 font-sans text-left">
            {/* Top Toolbar: Format Selector + Tools */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-white/5 bg-white/[0.02]">
                {/* Format Selector */}
                <div className="flex bg-black/40 p-1 rounded-xl border border-white/5 gap-1 select-none w-fit">
                    <button
                        onClick={() => set({ isComponentsV2: false })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            !isV2
                                ? "bg-[#E8380D] text-white shadow-lg shadow-orange-500/10"
                                : "text-white/40 hover:text-white/60"
                        }`}
                    >
                        {isAr ? "إيمبيد تقليدي (Embed)" : "Standard Embed"}
                    </button>
                    <button
                        onClick={() => set({ isComponentsV2: true })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                            isV2
                                ? "bg-[#E8380D] text-white shadow-lg shadow-orange-500/10"
                                : "text-white/40 hover:text-white/60"
                        }`}
                    >
                        <span>{isAr ? "تنسيق حديث (V2)" : "Components V2"}</span>
                        <span className="bg-white/20 text-[9px] px-1 py-0.5 rounded font-bold uppercase tracking-wider">NEW</span>
                    </button>
                </div>

                {/* Editor Tools */}
                <div className="flex items-center gap-2">
                    {/* Color Picker */}
                    <div className="relative">
                        <button
                            onClick={() => setColorOpen((s) => !s)}
                            className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center bg-black/20 hover:bg-white/5 transition-all"
                            title={isAr ? "لون الإيمبيد" : "Embed color"}
                        >
                            <Palette className="w-4 h-4" style={{ color: value.color }} />
                        </button>
                        {colorOpen && (
                            <ColorPopover color={value.color} onChange={(c) => set({ color: c })} onClose={() => setColorOpen(false)} />
                        )}
                    </div>

                    {/* Placeholders */}
                    {!!config.placeholders?.length && (
                        <div className="relative">
                            <button
                                onClick={() => setPlaceholderOpen((s) => !s)}
                                className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center bg-black/20 hover:bg-white/5 transition-all text-white/60"
                                title={isAr ? "إدراج متغير" : "Insert placeholder"}
                            >
                                <Braces className="w-4 h-4" />
                            </button>
                            {placeholderOpen && (
                                <PlaceholderPopover
                                    placeholders={config.placeholders}
                                    isAr={isAr}
                                    onPick={handlePickPlaceholder}
                                    onClose={() => setPlaceholderOpen(false)}
                                />
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Custom Message Content field (Outside Embed) */}
            {config.showContent && (
                <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5">
                    <AutoTextarea
                        value={value.content || ""}
                        onChange={(v) => set({ content: v })}
                        onFocusTarget={registerFocus}
                        placeholder={isAr ? "محتوى الرسالة (اختياري)..." : "Content (optional)..."}
                        className="text-sm text-white"
                    />
                    <div className="flex justify-end mt-1">
                        <CharCounter value={value.content || ""} max={limits.content} />
                    </div>
                </div>
            )}

            {/* Discord Mock Message Box */}
            <div className="rounded-xl border border-white/5 bg-[#313338] p-4 font-sans select-text">
                {/* Bot Profile Header */}
                <div className="flex items-center gap-2.5 mb-2.5">
                    <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0"
                        style={{ background: ORANGE }}
                    >
                        {(config.botName || "BOT").slice(0, 4).toUpperCase()}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#F2F3F5]">{config.botName || "Bot"}</span>
                        <span className="bg-[#5865F2] text-[9px] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">BOT</span>
                        <span className="text-[10px] text-[#949BA4] font-medium ml-1">Today at 12:00 PM</span>
                    </div>
                </div>

                {/* Left Offset Alignment for Embed Container */}
                <div className="pl-12">
                    {/* The Visual Card */}
                    <div
                        className="relative rounded-r-md bg-[#2B2D31] pl-4 pr-3 py-3 space-y-3 transition-all border-l-4"
                        style={{ borderColor: value.color }}
                    >
                        {isV2 ? (
                            /* ================= COMPONENTS V2 VIEW ================= */
                            <div className="space-y-3">
                                {/* Flex Row: Text Display and Thumbnail Accessory */}
                                <div className="flex gap-4 items-start justify-between">
                                    <div className="flex-1 space-y-2.5">
                                        {/* Author (Standard header) */}
                                        {config.showAuthor && (
                                            <div className="flex items-center gap-2 group">
                                                <div className="w-5 h-5 rounded-full bg-white/10 flex-shrink-0" />
                                                <input
                                                    type="text"
                                                    value={value.authorName || ""}
                                                    onChange={(e) => set({ authorName: e.target.value })}
                                                    onFocus={(e) => registerFocus(e.target, (v) => set({ authorName: v }))}
                                                    placeholder={config.emptyLabels?.author || (isAr ? "اسم المؤلف" : "Author name")}
                                                    className="flex-1 bg-transparent outline-none text-xs font-semibold text-[#F2F3F5] placeholder:text-white/20"
                                                />
                                                <span className="opacity-0 group-focus-within:opacity-100 transition-opacity">
                                                    <CharCounter value={value.authorName || ""} max={limits.authorName} />
                                                </span>
                                            </div>
                                        )}

                                        {/* Title (TextDisplay - rendered as Markdown H2) */}
                                        <div className="group">
                                            <div className="flex items-center gap-1.5 text-xs text-[#949BA4] font-semibold mb-1 select-none">
                                                <span className="bg-white/10 px-1 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider">TextDisplay</span>
                                                <span>Markdown H2 (##)</span>
                                            </div>
                                            <input
                                                type="text"
                                                value={value.title || ""}
                                                onChange={(e) => set({ title: e.target.value })}
                                                onFocus={(e) => registerFocus(e.target, (v) => set({ title: v }))}
                                                placeholder={config.emptyLabels?.title || (isAr ? "العنوان" : "Title")}
                                                className="w-full bg-transparent outline-none text-lg font-bold text-[#F2F3F5] placeholder:text-white/20"
                                            />
                                            <div className="flex justify-end opacity-0 group-focus-within:opacity-100 transition-opacity">
                                                <CharCounter value={value.title || ""} max={limits.title} />
                                            </div>
                                        </div>

                                        {/* Description (TextDisplay - Markdown text) */}
                                        <div className="group">
                                            <AutoTextarea
                                                value={value.description || ""}
                                                onChange={(v) => set({ description: v })}
                                                onFocusTarget={registerFocus}
                                                placeholder={config.emptyLabels?.description || (isAr ? "الوصف..." : "Description...")}
                                                className="text-[13px] leading-relaxed text-[#DBDEE1]"
                                            />
                                            <div className="flex justify-end opacity-0 group-focus-within:opacity-100 transition-opacity">
                                                <CharCounter value={value.description || ""} max={limits.description} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Thumbnail Accessory (Sits inline next to text in V2 Section) */}
                                    {config.showThumbnail && (
                                        <label className="w-20 h-20 rounded-lg border border-dashed border-white/15 bg-black/20 flex items-center justify-center cursor-pointer overflow-hidden group flex-shrink-0 relative">
                                            {value.thumbnailUrl ? (
                                                <img src={value.thumbnailUrl} className="w-full h-full object-cover" alt="thumbnail" />
                                            ) : (
                                                <div className="flex flex-col items-center justify-center text-white/20 group-hover:text-white/40">
                                                    <ImageIcon className="w-5 h-5" />
                                                    <span className="text-[9px] mt-1">Thumbnail</span>
                                                </div>
                                            )}
                                            <input
                                                type="text"
                                                defaultValue={value.thumbnailUrl}
                                                placeholder="URL"
                                                onBlur={(e) => set({ thumbnailUrl: e.target.value })}
                                                className="absolute inset-0 opacity-0 group-hover:opacity-100 focus:opacity-100 bg-black/80 text-[8px] text-white text-center px-1 transition-opacity outline-none"
                                                title={isAr ? "رابط صورة الثمبنيل" : "Thumbnail URL"}
                                            />
                                        </label>
                                    )}
                                </div>

                                {/* Fields */}
                                {config.showFields && value.fields.length > 0 && (
                                    <div className="space-y-2 pt-1">
                                        <div className="text-[10px] text-[#949BA4] font-bold uppercase tracking-wider select-none mb-1">
                                            {isAr ? "الحقول (Sections / TextDisplays)" : "Fields (Sections / TextDisplays)"}
                                        </div>
                                        {value.fields.map((f) => (
                                            <div key={f.id} className="rounded-lg border border-white/5 bg-black/15 p-2.5 space-y-1.5 group/field relative">
                                                <div className="flex items-start gap-1.5">
                                                    <GripVertical className="w-3.5 h-3.5 text-white/10 mt-1 flex-shrink-0" />
                                                    <div className="flex-1 space-y-1">
                                                        <input
                                                            type="text"
                                                            value={f.name}
                                                            onChange={(e) => updateField(f.id, { name: e.target.value })}
                                                            onFocus={(e) => registerFocus(e.target, (v) => updateField(f.id, { name: v }))}
                                                            placeholder={config.emptyLabels?.fieldName || (isAr ? "اسم الحقل" : "Field name")}
                                                            className="w-full bg-transparent outline-none text-xs font-bold text-[#F2F3F5] placeholder:text-white/20"
                                                        />
                                                        <AutoTextarea
                                                            value={f.value}
                                                            onChange={(v) => updateField(f.id, { value: v })}
                                                            onFocusTarget={registerFocus}
                                                            placeholder={config.emptyLabels?.fieldValue || (isAr ? "قيمة الحقل" : "Field value")}
                                                            className="text-xs text-[#DBDEE1]"
                                                        />
                                                    </div>
                                                    <button
                                                        onClick={() => removeField(f.id)}
                                                        className="opacity-0 group-hover/field:opacity-100 transition-opacity p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400 flex-shrink-0"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {config.showFields && (
                                    <div className="pt-1">
                                        <button
                                            onClick={addField}
                                            disabled={value.fields.length >= maxFields}
                                            className="flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white disabled:opacity-30 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-all"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                            {isAr ? "إضافة حقل" : "Add Field"}
                                        </button>
                                    </div>
                                )}

                                {/* Media Gallery Large Image */}
                                {config.showImage && (
                                    <div className="space-y-1 mt-2">
                                        <div className="text-[10px] text-[#949BA4] font-bold uppercase tracking-wider select-none">
                                            {isAr ? "معرض الصور (Media Gallery)" : "Media Gallery"}
                                        </div>
                                        <label className="block rounded-lg border border-dashed border-white/15 bg-black/15 h-36 flex items-center justify-center cursor-pointer overflow-hidden relative group">
                                            {value.imageUrl ? (
                                                <img src={value.imageUrl} className="w-full h-full object-cover" alt="embed" />
                                            ) : (
                                                <div className="flex flex-col items-center gap-1 text-white/20 group-hover:text-white/40">
                                                    <ImageIcon className="w-5 h-5" />
                                                    <span className="text-[9px]">{isAr ? "إضافة صورة للمعرض" : "Add Gallery Image"}</span>
                                                </div>
                                            )}
                                            <input
                                                type="text"
                                                defaultValue={value.imageUrl}
                                                placeholder="https://..."
                                                onBlur={(e) => set({ imageUrl: e.target.value })}
                                                className="absolute inset-x-2 bottom-2 bg-black/80 text-[10px] text-white rounded px-2 py-1.5 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity outline-none"
                                            />
                                        </label>
                                    </div>
                                )}

                                {/* V2 Separator and Footer (Simple subtext text block) */}
                                {config.showFooter && (value.footerText || value.showTimestamp) && (
                                    <div className="space-y-1.5 border-t border-white/5 pt-2 mt-2">
                                        <div className="flex items-center gap-1.5 text-[9px] text-[#949BA4] font-bold uppercase select-none">
                                            <span className="bg-white/10 px-1 py-0.5 rounded">Separator</span>
                                            <span>TextDisplay (Subtext -#)</span>
                                        </div>
                                        <div className="flex items-center gap-2 group">
                                            <input
                                                type="text"
                                                value={value.footerText || ""}
                                                onChange={(e) => set({ footerText: e.target.value })}
                                                onFocus={(e) => registerFocus(e.target, (v) => set({ footerText: v }))}
                                                placeholder={config.emptyLabels?.footer || (isAr ? "نص الفوتر (صغير)" : "Footer subtext")}
                                                className="flex-1 bg-transparent outline-none text-[11px] text-[#949BA4] placeholder:text-white/20 font-medium"
                                            />
                                            {config.showTimestampToggle && (
                                                <button
                                                    onClick={() => set({ showTimestamp: !value.showTimestamp })}
                                                    className="text-white/30 hover:text-white/60 flex-shrink-0"
                                                    title={isAr ? "إظهار/إخفاء التوقيت" : "Toggle timestamp"}
                                                >
                                                    {value.showTimestamp ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                                </button>
                                            )}
                                            <span className="opacity-0 group-focus-within:opacity-100 transition-opacity flex-shrink-0">
                                                <CharCounter value={value.footerText || ""} max={limits.footerText} />
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            /* ================= LEGACY STANDARD EMBED VIEW ================= */
                            <div className="space-y-3">
                                {/* Thumbnail floating top-right */}
                                {config.showThumbnail && (
                                    <label className="absolute top-3 right-3 w-16 h-16 rounded-md border border-dashed border-white/15 bg-black/20 flex items-center justify-center cursor-pointer overflow-hidden group">
                                        {value.thumbnailUrl ? (
                                            <img src={value.thumbnailUrl} className="w-full h-full object-cover" alt="thumbnail" />
                                        ) : (
                                            <ImageIcon className="w-5 h-5 text-white/25 group-hover:text-white/50" />
                                        )}
                                        <input
                                            type="text"
                                            defaultValue={value.thumbnailUrl}
                                            placeholder="URL"
                                            onBlur={(e) => set({ thumbnailUrl: e.target.value })}
                                            className="absolute inset-0 opacity-0 group-hover:opacity-100 focus:opacity-100 bg-black/80 text-[8px] text-white text-center px-1 transition-opacity outline-none"
                                            title={isAr ? "رابط صورة الثمبنيل" : "Thumbnail URL"}
                                        />
                                    </label>
                                )}

                                <div className={config.showThumbnail ? "pr-20 space-y-2.5" : "space-y-2.5"}>
                                    {/* Author */}
                                    {config.showAuthor && (
                                        <div className="flex items-center gap-2 group">
                                            <div className="w-5 h-5 rounded-full bg-white/10 flex-shrink-0" />
                                            <input
                                                type="text"
                                                value={value.authorName || ""}
                                                onChange={(e) => set({ authorName: e.target.value })}
                                                onFocus={(e) => registerFocus(e.target, (v) => set({ authorName: v }))}
                                                placeholder={config.emptyLabels?.author || (isAr ? "اسم المؤلف" : "Author name")}
                                                className="flex-1 bg-transparent outline-none text-xs font-semibold text-[#F2F3F5] placeholder:text-white/20"
                                            />
                                            <span className="opacity-0 group-focus-within:opacity-100 transition-opacity">
                                                <CharCounter value={value.authorName || ""} max={limits.authorName} />
                                            </span>
                                        </div>
                                    )}

                                    {/* Title */}
                                    <div className="group">
                                        <input
                                            type="text"
                                            value={value.title || ""}
                                            onChange={(e) => set({ title: e.target.value })}
                                            onFocus={(e) => registerFocus(e.target, (v) => set({ title: v }))}
                                            placeholder={config.emptyLabels?.title || (isAr ? "العنوان" : "Title")}
                                            className="w-full bg-transparent outline-none text-base font-bold text-white placeholder:text-white/25"
                                        />
                                        <div className="flex justify-end opacity-0 group-focus-within:opacity-100 transition-opacity">
                                            <CharCounter value={value.title || ""} max={limits.title} />
                                        </div>
                                    </div>

                                    {/* Description */}
                                    <div className="group">
                                        <AutoTextarea
                                            value={value.description || ""}
                                            onChange={(v) => set({ description: v })}
                                            onFocusTarget={registerFocus}
                                            placeholder={config.emptyLabels?.description || (isAr ? "الوصف..." : "Description...")}
                                            className="text-[13px] leading-relaxed text-[#DBDEE1]"
                                        />
                                        <div className="flex justify-end opacity-0 group-focus-within:opacity-100 transition-opacity">
                                            <CharCounter value={value.description || ""} max={limits.description} />
                                        </div>
                                    </div>

                                    {/* Fields */}
                                    {config.showFields && (
                                        <div className="space-y-2 pt-1">
                                            {value.fields.map((f) => (
                                                <div key={f.id} className="rounded-lg border border-white/5 bg-black/15 p-2 space-y-1 group/field relative">
                                                    <div className="flex items-start gap-1.5">
                                                        <GripVertical className="w-3.5 h-3.5 text-white/10 mt-1 flex-shrink-0" />
                                                        <div className="flex-1 space-y-1">
                                                            <input
                                                                type="text"
                                                                value={f.name}
                                                                onChange={(e) => updateField(f.id, { name: e.target.value })}
                                                                onFocus={(e) => registerFocus(e.target, (v) => updateField(f.id, { name: v }))}
                                                                placeholder={config.emptyLabels?.fieldName || (isAr ? "اسم الحقل" : "Field name")}
                                                                className="w-full bg-transparent outline-none text-xs font-bold text-[#F2F3F5] placeholder:text-white/20"
                                                            />
                                                            <AutoTextarea
                                                                value={f.value}
                                                                onChange={(v) => updateField(f.id, { value: v })}
                                                                onFocusTarget={registerFocus}
                                                                placeholder={config.emptyLabels?.fieldValue || (isAr ? "قيمة الحقل" : "Field value")}
                                                                className="text-xs text-[#DBDEE1]"
                                                            />
                                                        </div>
                                                        <button
                                                            onClick={() => removeField(f.id)}
                                                            className="opacity-0 group-hover/field:opacity-100 transition-opacity p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400 flex-shrink-0"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <label className="flex items-center gap-1.5 pl-5 text-[10px] text-white/40 cursor-pointer select-none">
                                                        <input
                                                            type="checkbox"
                                                            checked={f.inline}
                                                            onChange={(e) => updateField(f.id, { inline: e.target.checked })}
                                                            className="accent-current"
                                                            style={{ accentColor: ORANGE }}
                                                        />
                                                        {isAr ? "بجانب بعض (Inline)" : "Inline"}
                                                    </label>
                                                </div>
                                            ))}

                                            <div className="flex items-center justify-between pt-0.5">
                                                <button
                                                    onClick={addField}
                                                    disabled={value.fields.length >= maxFields}
                                                    className="flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white disabled:opacity-30 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-all"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    {isAr ? "إضافة حقل" : "Add Field"}
                                                </button>
                                                <span className="text-[10px] text-white/25">
                                                    {value.fields.length}/{maxFields}
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Image */}
                                    {config.showImage && (
                                        <label className="block mt-2 rounded-lg border border-dashed border-white/15 bg-black/15 h-28 flex items-center justify-center cursor-pointer overflow-hidden relative group">
                                            {value.imageUrl ? (
                                                <img src={value.imageUrl} className="w-full h-full object-cover" alt="embed" />
                                            ) : (
                                                <div className="flex flex-col items-center gap-1 text-white/25 group-hover:text-white/50">
                                                    <ImageIcon className="w-5 h-5" />
                                                    <span className="text-[10px]">{isAr ? "رابط صورة كبيرة" : "Large image URL"}</span>
                                                </div>
                                            )}
                                            <input
                                                type="text"
                                                defaultValue={value.imageUrl}
                                                placeholder="https://..."
                                                onBlur={(e) => set({ imageUrl: e.target.value })}
                                                className="absolute inset-x-2 bottom-2 bg-black/80 text-[10px] text-white rounded px-2 py-1 opacity-0 group-hover:opacity-100 focus:opacity-100 outline-none"
                                            />
                                        </label>
                                    )}

                                    {/* Footer with Icon */}
                                    {config.showFooter && (
                                        <div className="flex items-center gap-2 pt-2 border-t border-white/5 mt-2 group">
                                            <div className="w-4 h-4 rounded-full bg-white/10 flex-shrink-0" />
                                            <input
                                                type="text"
                                                value={value.footerText || ""}
                                                onChange={(e) => set({ footerText: e.target.value })}
                                                onFocus={(e) => registerFocus(e.target, (v) => set({ footerText: v }))}
                                                placeholder={config.emptyLabels?.footer || (isAr ? "نص الفوتر" : "Footer text")}
                                                className="flex-1 bg-transparent outline-none text-[11px] text-white/50 placeholder:text-white/20"
                                            />
                                            {config.showTimestampToggle && (
                                                <button
                                                    onClick={() => set({ showTimestamp: !value.showTimestamp })}
                                                    className="text-white/30 hover:text-white/60 flex-shrink-0"
                                                    title={isAr ? "إظهار/إخفاء التوقيت" : "Toggle timestamp"}
                                                >
                                                    {value.showTimestamp ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                                </button>
                                            )}
                                            <span className="opacity-0 group-focus-within:opacity-100 transition-opacity flex-shrink-0">
                                                <CharCounter value={value.footerText || ""} max={limits.footerText} />
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

/* -------------------------------------------------------------------------
 * أمثلة Adapters (اختياري) - لو الـ section في الـ config القديم شكله
 * { embedColor, embedTitle, embedDescription, ... } تقدر تحول منه وإليه
 * بسرعة بدل ما تغير شكل الداتا كله دفعة واحدة.
 * ---------------------------------------------------------------------- */

export function sectionToEmbed(section: any): EmbedData {
    return {
        content: section.content || "",
        authorName: section.authorName || "",
        authorIconUrl: section.authorIconUrl || "",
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
    };
}

export function applyEmbedToSection<T extends Record<string, any>>(section: T, embed: EmbedData): T {
    return {
        ...section,
        content: embed.content,
        authorName: embed.authorName,
        authorIconUrl: embed.authorIconUrl,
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
    };
}