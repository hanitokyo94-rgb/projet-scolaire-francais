// Profile Customization — the user-facing store for /profile card skins.
// Backgrounds & color/gradient items are bought with Vito and equipped on the
// real /profile card (live preview renders the exact slash-command renderer).
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams } from "wouter";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorMessage } from "@/lib/api";
import { PageShell, PageHeader } from "@/components/dashboard";
import { Gem, Sparkles, Check, Plus, Trash2, Loader2, Image as ImageIcon, Palette } from "lucide-react";
import { HexColorPicker } from "react-colorful";

// Brand gradient (matches the profile card's built-in skin)
const GRAD = "linear-gradient(135deg, #8a3ffc 0%, #ff4fa3 55%, #ff7a30 100%)";

type Rarity = "common" | "epic" | "legendary" | "mythic";
interface PCItem {
  id: string; kind: "background" | "color"; name: string; rarity: Rarity;
  price: number; enabled: boolean; url?: string; colorType?: "single" | "two" | "three"; colors?: string[];
}
interface UserColor { id: string; name: string; type: "single" | "two" | "three"; colors: string[]; createdAt: string; }
interface Me {
  wallet: { balance: number };
  owned: string[];
  equipped: { backgroundId?: string | null; colorId?: string | null; userColor?: { name: string; type: string; colors: string[] } | null };
  userColors: UserColor[];
}

const RARITY_STYLE: Record<Rarity, { bg: string; text: string; border: string }> = {
  common:    { bg: "rgba(255,255,255,0.07)", text: "#c7c8cc", border: "rgba(255,255,255,0.16)" },
  epic:      { bg: "rgba(138,63,252,0.14)",  text: "#c39dff", border: "rgba(138,63,252,0.42)" },
  legendary: { bg: "rgba(255,122,48,0.14)",  text: "#ffb27a", border: "rgba(255,122,48,0.45)" },
  mythic:    { bg: "rgba(255,79,163,0.14)",  text: "#ff9cc8", border: "rgba(255,79,163,0.45)" },
};

const cssGradient = (colors?: string[]) =>
  colors && colors.length
    ? colors.length === 1
      ? colors[0]
      : `linear-gradient(135deg, ${colors.join(" 0%, ")} 100%)`
    : GRAD;

export default function ProfileCustomization() {
  const { isAr } = useTranslation();
  const { colors: theme } = useAppTheme();
  const { toast } = useToast();
  const { guildId } = useParams<{ guildId: string }>();

  const [tab, setTab] = useState<"backgrounds" | "colors">("backgrounds");
  const [items, setItems] = useState<PCItem[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // live preview — candidate combo (nothing saved)
  const [previewBg, setPreviewBg] = useState<string | null>(null);
  const [previewColor, setPreviewColor] = useState<string | null>(null); // itemId | "none"
  const [previewUserColor, setPreviewUserColor] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // color creator
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cType, setCType] = useState<"single" | "two" | "three">("two");
  const [cStops, setCStops] = useState<string[]>(["#8a3ffc", "#ff4fa3"]);
  const [savingColor, setSavingColor] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [store, meRes] = await Promise.all([api.get("/customization/store"), api.get("/customization/me")]);
      setItems(store.data?.items || []);
      setMe(meRes.data);
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل تحميل المتجر" : "Failed to load store", description: getApiErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [isAr, toast]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // start the preview from the equipped combo (once)
  const previewInit = useRef(false);
  useEffect(() => {
    if (me && !previewInit.current) {
      previewInit.current = true;
      setPreviewBg(me.equipped?.backgroundId ?? "none");
      if (me.equipped?.userColor) setPreviewUserColor("pending");
      else setPreviewColor(me.equipped?.colorId ?? "none");
    }
  }, [me]);

  // resolve "pending" equipped user color → its id
  useEffect(() => {
    if (previewUserColor === "pending" && me?.equipped?.userColor) {
      const match = me.userColors.find(
        (c) => c.name === me.equipped.userColor?.name && JSON.stringify(c.colors) === JSON.stringify(me.equipped.userColor?.colors),
      );
      setPreviewUserColor(match ? match.id : null);
    }
  }, [previewUserColor, me]);

  // debounced live preview fetch
  useEffect(() => {
    if (previewBg === null) return; // not initialised yet
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await api.post("/customization/preview", {
          guildId,
          backgroundId: previewBg && previewBg !== "none" ? previewBg : null,
          colorId: previewColor && previewColor !== "none" ? previewColor : null,
          userColorId: previewUserColor && previewUserColor !== "none" && previewUserColor !== "pending" ? previewUserColor : null,
        });
        setPreviewUrl(res.data?.dataUrl || null);
      } catch { setPreviewUrl(null); } finally { setPreviewLoading(false); }
    }, 350);
    return () => { if (previewTimer.current) clearTimeout(previewTimer.current); };
  }, [previewBg, previewColor, previewUserColor, guildId]);

  const backgrounds = useMemo(() => items.filter((i) => i.kind === "background"), [items]);
  const colorItems  = useMemo(() => items.filter((i) => i.kind === "color"), [items]);

  const isOwned = (item: PCItem) => !!me && (item.price === 0 || me.owned.includes(item.id));
  const isBgEquipped = (item: PCItem) => me?.equipped?.backgroundId === item.id;
  const isColorEquipped = (item: PCItem) => !me?.equipped?.userColor && me?.equipped?.colorId === item.id;
  const isUserColorEquipped = (uc: UserColor) =>
    !!me?.equipped?.userColor && me.equipped.userColor.name === uc.name &&
    JSON.stringify(me.equipped.userColor.colors) === JSON.stringify(uc.colors);

  const refreshMe = async () => {
    const res = await api.get("/customization/me");
    setMe(res.data);
  };

  const handleBuy = async (item: PCItem) => {
    setBusyId(item.id);
    try {
      await api.post("/customization/buy", { itemId: item.id });
      await api.post("/customization/equip", item.kind === "background" ? { backgroundId: item.id } : { colorId: item.id, userColorId: null });
      await refreshMe();
      if (item.kind === "background") setPreviewBg(item.id); else { setPreviewUserColor(null); setPreviewColor(item.id); }
      toast({ title: isAr ? "تم الشراء والتجهيز ✓" : "Purchased & equipped ✓" });
    } catch (e: any) {
      const code = e?.response?.data?.error;
      toast({
        variant: "destructive",
        title: code === "insufficient_vito" ? (isAr ? "رصيد Vito غير كافٍ" : "Not enough Vito") : (isAr ? "فشل الشراء" : "Purchase failed"),
        description: getApiErrorMessage(e),
      });
    } finally { setBusyId(null); }
  };

  const handleEquip = async (item: PCItem) => {
    setBusyId(item.id);
    try {
      await api.post("/customization/equip", item.kind === "background" ? { backgroundId: item.id } : { colorId: item.id, userColorId: null });
      await refreshMe();
      if (item.kind === "background") setPreviewBg(item.id); else { setPreviewUserColor(null); setPreviewColor(item.id); }
      toast({ title: isAr ? "تم التجهيز ✓" : "Equipped ✓" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل التجهيز" : "Equip failed", description: getApiErrorMessage(e) });
    } finally { setBusyId(null); }
  };

  const handleUnequip = async (kind: "background" | "color") => {
    try {
      const payload = kind === "background" ? { backgroundId: null } : { colorId: null, userColorId: null };
      await api.post("/customization/equip", payload);
      await refreshMe();
      if (kind === "background") setPreviewBg("none"); else { setPreviewUserColor(null); setPreviewColor("none"); }
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل الإزالة" : "Unequip failed", description: getApiErrorMessage(e) });
    }
  };

  const handleEquipUserColor = async (uc: UserColor) => {
    setBusyId(uc.id);
    try {
      await api.post("/customization/equip", { colorId: null, userColorId: uc.id });
      await refreshMe();
      setPreviewColor(null); setPreviewUserColor(uc.id);
      toast({ title: isAr ? "تم التجهيز ✓" : "Equipped ✓" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل التجهيز" : "Equip failed", description: getApiErrorMessage(e) });
    } finally { setBusyId(null); }
  };

  const handleSaveColor = async () => {
    if (!cName.trim()) { toast({ variant: "destructive", title: isAr ? "اكتب اسم اللون" : "Enter a color name" }); return; }
    setSavingColor(true);
    try {
      const res = await api.post("/customization/user-colors", {
        name: cName.trim(), type: cType, colors: cStops.slice(0, cType === "single" ? 1 : cType === "two" ? 2 : 3),
      });
      await refreshMe();
      setCreatorOpen(false); setCName("");
      if (res.data?.color) { setPreviewColor(null); setPreviewUserColor(res.data.color.id); }
      toast({ title: isAr ? "تم إنشاء اللون ✓" : "Color created ✓" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل الإنشاء" : "Create failed", description: getApiErrorMessage(e) });
    } finally { setSavingColor(false); }
  };

  const handleDeleteUserColor = async (uc: UserColor) => {
    try {
      await api.delete(`/customization/user-colors/${uc.id}`);
      await refreshMe();
      if (previewUserColor === uc.id) setPreviewUserColor(null);
      toast({ title: isAr ? "تم الحذف" : "Deleted" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل الحذف" : "Delete failed", description: getApiErrorMessage(e) });
    }
  };

  const setStopsCount = (t: "single" | "two" | "three") => {
    setCType(t);
    const n = t === "single" ? 1 : t === "two" ? 2 : 3;
    const base = ["#8a3ffc", "#ff4fa3", "#ff7a30"];
    setCStops(Array.from({ length: n }, (_, i) => cStops[i] || base[i]));
  };

  if (loading) return <PageShell loading />;

  const cardBg = "rgba(255,255,255,0.03)";
  const borderColor = theme.border;
  const gradBorderActive = { background: cardBg, border: "1.5px solid transparent", backgroundImage: `${GRAD}, ${cardBg}`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box" } as React.CSSProperties;

  const TabPill = ({ id, label, icon }: { id: "backgrounds" | "colors"; label: string; icon: React.ReactNode }) => {
    const active = tab === id;
    return (
      <button
        type="button"
        onClick={() => setTab(id)}
        className="flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all"
        style={active
          ? { color: "#fff", ...({ backgroundImage: `${GRAD}, rgba(20,20,26,0.9)`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box", border: "1.5px solid transparent" } as React.CSSProperties) }
          : { color: theme.sub, background: "rgba(255,255,255,0.03)", border: "1.5px solid rgba(255,255,255,0.08)" }}
      >
        {icon}{label}
      </button>
    );
  };

  const ActionButton = ({ item }: { item: PCItem }) => {
    const owned = isOwned(item);
    const equipped = item.kind === "background" ? isBgEquipped(item) : isColorEquipped(item);
    const busy = busyId === item.id;
    if (equipped) {
      return (
        <div className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold"
          style={{ color: "#fff", backgroundImage: `${GRAD}, rgba(20,20,26,0.85)`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box", border: "1.5px solid transparent" } as React.CSSProperties}>
          <Check className="h-4 w-4" />{isAr ? "مُجهّز" : "Equipped"}
        </div>
      );
    }
    if (owned) {
      return (
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); handleEquip(item); }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold transition-all hover:bg-white/10 disabled:opacity-50"
          style={{ color: theme.text, background: "rgba(255,255,255,0.05)", border: `1px solid ${borderColor}` }}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {isAr ? "تجهيز" : "Equip"}
        </button>
      );
    }
    return (
      <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); handleBuy(item); }}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold transition-all hover:opacity-90 disabled:opacity-50"
        style={{ color: "#fff", background: "rgba(138,63,252,0.16)", border: "1px solid rgba(138,63,252,0.5)" }}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gem className="h-4 w-4" />}
        {item.price === 0 ? (isAr ? "مجاني — تجهيز" : "Free — Equip") : (isAr ? `شراء بـ ${item.price} Vito` : `Buy for ${item.price} Vito`)}
      </button>
    );
  };

  const RarityChip = ({ rarity }: { rarity: Rarity }) => {
    const s = RARITY_STYLE[rarity] || RARITY_STYLE.common;
    return (
      <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-black tracking-wider"
        style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}` }}>
        {rarity.toUpperCase()}
      </span>
    );
  };

  const previewActive = (previewBg && previewBg !== "none") || (previewColor && previewColor !== "none") || !!previewUserColor;

  return (
    <PageShell>
      <PageHeader
        title={isAr ? "تخصيص البروفايل" : "Profile Customization"}
        description={isAr ? "خلفيات وألوان بطاقة البروفايل — تُشترى بعملة Vito وتظهر فوراً في أمر /profile" : "Backgrounds & colors for your /profile card — buy with Vito, shown instantly in the slash command"}
      />

      {/* Vito balance */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-full px-4 py-2"
          style={{ background: "rgba(255,215,0,0.08)", border: "1px solid rgba(255,215,0,0.3)" }}>
          <Gem className="h-4 w-4" style={{ color: "#ffd700" }} />
          <span className="text-sm font-black" style={{ color: "#ffd700" }}>
            {(me?.wallet.balance ?? 0).toLocaleString("en-US")}
          </span>
          <span className="text-xs font-bold" style={{ color: theme.sub }}>Vito</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* ── store column ── */}
        <div dir={isAr ? "rtl" : "ltr"}>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <TabPill id="backgrounds" label={isAr ? "الخلفيات" : "Backgrounds"} icon={<ImageIcon className="h-4 w-4" />} />
            <TabPill id="colors" label={isAr ? "الألوان" : "Colors"} icon={<Palette className="h-4 w-4" />} />
          </div>

          {tab === "backgrounds" && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {backgrounds.length === 0 && (
                <div className="col-span-full rounded-2xl p-8 text-center text-sm" style={{ color: theme.sub, background: cardBg, border: `1px solid ${borderColor}` }}>
                  {isAr ? "لا توجد خلفيات بعد — يضيفها الأدمن من لوحة التحكم" : "No backgrounds yet — admins add them from the admin panel"}
                </div>
              )}
              {backgrounds.map((item) => (
                <div key={item.id} role="button" tabIndex={0} onClick={() => setPreviewBg(item.id)}
                  onKeyDown={(e) => e.key === "Enter" && setPreviewBg(item.id)}
                  className="cursor-pointer overflow-hidden rounded-2xl transition-all hover:shadow-lg"
                  style={previewBg === item.id ? gradBorderActive : { background: cardBg, border: `1px solid ${borderColor}` }}>
                  <div className="relative h-28 w-full overflow-hidden" style={{ background: "#0a0a0e" }}>
                    {item.url ? <img src={item.url} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                      : <div className="flex h-full items-center justify-center"><ImageIcon className="h-6 w-6" style={{ color: theme.sub }} /></div>}
                    <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.25)" }} />
                  </div>
                  <div className="p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-black" style={{ color: theme.text }}>{item.name}</span>
                      <RarityChip rarity={item.rarity} />
                    </div>
                    <div className="mb-3 flex items-center gap-1.5 text-xs font-bold" style={{ color: item.price === 0 ? "#2ee66b" : "#ffd700" }}>
                      <Gem className="h-3.5 w-3.5" />
                      {item.price === 0 ? (isAr ? "مجاني" : "Free") : `${item.price.toLocaleString("en-US")} Vito`}
                    </div>
                    <ActionButton item={item} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "colors" && (
            <div className="space-y-6">
              {/* Create your own color */}
              <div className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${borderColor}` }}>
                <button type="button" onClick={() => setCreatorOpen((v) => !v)} className="flex w-full items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-black" style={{ color: theme.text }}>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: "rgba(138,63,252,0.15)", border: "1px solid rgba(138,63,252,0.4)" }}>
                      <Plus className="h-4 w-4" style={{ color: "#c39dff" }} />
                    </span>
                    {isAr ? "أنشئ لونك الخاص" : "Create Your Own Color"}
                  </span>
                  <span className="text-xs font-bold" style={{ color: theme.sub }}>{creatorOpen ? "▲" : "▼"}</span>
                </button>

                {creatorOpen && (
                  <div className="mt-4 space-y-4" style={{ borderTop: `1px solid ${borderColor}`, paddingTop: "1rem" }}>
                    <div className="flex flex-wrap gap-2">
                      {(["single", "two", "three"] as const).map((t) => (
                        <button key={t} type="button" onClick={() => setStopsCount(t)}
                          className="rounded-full px-4 py-1.5 text-xs font-bold transition-all"
                          style={cType === t
                            ? { color: "#fff", background: "rgba(138,63,252,0.14)", border: "1px solid rgba(138,63,252,0.5)" }
                            : { color: theme.sub, background: "rgba(255,255,255,0.04)", border: `1px solid ${borderColor}` }}>
                          {t === "single" ? (isAr ? "لون واحد" : "Single Color") : t === "two" ? (isAr ? "تدرج لونين" : "Two-Color Gradient") : (isAr ? "تدرج ثلاثة ألوان" : "Three-Color Gradient")}
                        </button>
                      ))}
                    </div>
                    <input value={cName} onChange={(e) => setCName(e.target.value)} maxLength={32}
                      placeholder={isAr ? "اسم اللون (مثال: Aurora)" : "Color name (e.g. Aurora)"}
                      className="w-full rounded-xl px-4 py-2.5 text-sm outline-none"
                      style={{ background: "rgba(0,0,0,0.35)", border: `1px solid ${borderColor}`, color: theme.text }} />
                    <div className="flex flex-wrap gap-5">
                      {cStops.map((stop, idx) => (
                        <div key={idx} className="w-[148px]">
                          <HexColorPicker color={stop} onChange={(v) => setCStops((s) => s.map((x, i) => (i === idx ? v : x)))} />
                        </div>
                      ))}
                    </div>
                    <div className="h-8 rounded-xl" style={{ background: cssGradient(cStops), border: "1px solid rgba(255,255,255,0.12)" }} />
                    <button type="button" disabled={savingColor} onClick={handleSaveColor}
                      className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-black text-white transition-all hover:opacity-90 disabled:opacity-50"
                      style={{ background: "rgba(138,63,252,0.2)", border: "1px solid rgba(138,63,252,0.55)" }}>
                      {savingColor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {isAr ? "حفظ اللون" : "Save Color"}
                    </button>
                  </div>
                )}
              </div>

              {/* official colors */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {colorItems.map((item) => (
                  <div key={item.id} role="button" tabIndex={0}
                    onClick={() => { setPreviewUserColor(null); setPreviewColor(item.id); }}
                    onKeyDown={(e) => e.key === "Enter" && setPreviewColor(item.id)}
                    className="cursor-pointer overflow-hidden rounded-2xl transition-all hover:shadow-lg"
                    style={previewColor === item.id ? gradBorderActive : { background: cardBg, border: `1px solid ${borderColor}` }}>
                    <div className="h-20 w-full" style={{ background: cssGradient(item.colors) }} />
                    <div className="p-4">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black" style={{ color: theme.text }}>{item.name}</span>
                        <RarityChip rarity={item.rarity} />
                      </div>
                      <div className="mb-3 flex items-center gap-1.5 text-xs font-bold" style={{ color: item.price === 0 ? "#2ee66b" : "#ffd700" }}>
                        <Gem className="h-3.5 w-3.5" />
                        {item.price === 0 ? (isAr ? "مجاني" : "Free") : `${item.price.toLocaleString("en-US")} Vito`}
                      </div>
                      <ActionButton item={item} />
                    </div>
                  </div>
                ))}
              </div>

              {/* my colors */}
              {(me?.userColors.length ?? 0) > 0 && (
                <div>
                  <h3 className="mb-3 text-[11px] font-black uppercase tracking-wider" style={{ color: theme.sub }}>
                    {isAr ? "ألواني" : "My Colors"}
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {me!.userColors.map((uc) => (
                      <div key={uc.id} className="overflow-hidden rounded-2xl"
                        style={previewUserColor === uc.id || isUserColorEquipped(uc) ? gradBorderActive : { background: cardBg, border: `1px solid ${borderColor}` }}>
                        <div className="h-14 w-full" style={{ background: cssGradient(uc.colors) }} />
                        <div className="p-4">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-black" style={{ color: theme.text }}>{uc.name}</span>
                            <button type="button" onClick={() => handleDeleteUserColor(uc)}
                              className="rounded-lg p-1.5 transition-all hover:bg-red-500/15" title={isAr ? "حذف" : "Delete"}>
                              <Trash2 className="h-4 w-4 text-red-400" />
                            </button>
                          </div>
                          <button type="button" disabled={busyId === uc.id} onClick={() => handleEquipUserColor(uc)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold transition-all hover:bg-white/10 disabled:opacity-50"
                            style={{ color: theme.text, background: "rgba(255,255,255,0.05)", border: `1px solid ${borderColor}` }}>
                            {busyId === uc.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                            {isUserColorEquipped(uc) ? (isAr ? "مُجهّز ✓" : "Equipped ✓") : isAr ? "تجهيز" : "Equip"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── live preview column ── */}
        <div className="self-start" style={{ position: "sticky", top: "1.5rem" }}>
          <div className="rounded-3xl p-4" style={{ background: cardBg, border: `1px solid ${borderColor}` }}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: theme.sub }}>
                {isAr ? "معاينة حيّة — بطاقة /profile" : "Live preview — /profile card"}
              </span>
              {previewLoading && <Loader2 className="h-4 w-4 animate-spin" style={{ color: theme.sub }} />}
            </div>
            <div className="relative overflow-hidden rounded-2xl" style={{ border: "1px solid rgba(255,255,255,0.08)", minHeight: 180 }}>
              {previewUrl ? (
                <img src={previewUrl} alt="profile card preview" className="block w-full" />
              ) : (
                <div className="flex h-64 items-center justify-center text-xs" style={{ color: theme.sub }}>
                  {isAr ? "جارٍ التحميل…" : "Loading…"}
                </div>
              )}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed" style={{ color: theme.sub }}>
              {isAr
                ? "اضغط على أي عنصر لمعاينته فوراً — المعاينة تُرسم بمحرك أمر /profile نفسه، والتحفظ يتم فقط عند التجهيز."
                : "Click any item to preview instantly — rendered by the actual /profile engine; nothing is saved until you equip."}
            </p>
            {previewActive ? (
              <button type="button"
                onClick={() => { setPreviewBg("none"); setPreviewColor("none"); setPreviewUserColor(null); }}
                className="mt-2 w-full rounded-xl px-4 py-2 text-[12px] font-bold transition-all hover:bg-white/10"
                style={{ color: theme.sub, background: "rgba(255,255,255,0.04)", border: `1px solid ${borderColor}` }}>
                {isAr ? "معاينة الشكل الافتراضي" : "Preview default look"}
              </button>
            ) : null}
            {/* unequip shortcuts */}
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => handleUnequip("background")}
                className="flex-1 rounded-xl px-3 py-2 text-[11px] font-bold transition-all hover:bg-white/10"
                style={{ color: theme.sub, border: `1px solid ${borderColor}` }}>
                {isAr ? "إزالة الخلفية" : "Unequip background"}
              </button>
              <button type="button" onClick={() => handleUnequip("color")}
                className="flex-1 rounded-xl px-3 py-2 text-[11px] font-bold transition-all hover:bg-white/10"
                style={{ color: theme.sub, border: `1px solid ${borderColor}` }}>
                {isAr ? "إزالة اللون" : "Unequip color"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
