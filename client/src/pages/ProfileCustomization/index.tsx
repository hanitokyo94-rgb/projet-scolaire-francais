// Profile Customization — the personal page for /profile card skins.
// Item cards use a dark glassmorphism design (Fortnite item-shop style):
// near-black card, big radius, rarity pill, glass info panel with backdrop
// blur over the art, ghost Preview + primary action buttons.
// Previewing happens in the iOS bottom-sheet modal (per item) — there is no
// separate live-preview pane on the page anymore.
import { useLayoutEffect, useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { api, getApiErrorMessage } from "@/lib/api";
import { PageShell, PageHeader } from "@/components/dashboard";
import { Sparkles, Check, Plus, Trash2, Loader2, Image as ImageIcon, Palette, Vote, Eye, X, ExternalLink, RefreshCw, BadgeCheck } from "lucide-react";
import { HexColorPicker } from "react-colorful";

// Brand gradient (matches the profile card's built-in skin)
const GRAD = "linear-gradient(135deg, #8a3ffc 0%, #ff4fa3 55%, #ff7a30 100%)";
const FALLBACK_VOTE_URL = "https://www.findmeabot.space/en/bots/1386652339179622504";

type Rarity = "common" | "rare" | "epic" | "legendary" | "mythic";
interface PCItem {
  id: string; kind: "background" | "color" | "badge"; name: string; rarity: Rarity;
  price: number; acquisition?: "free" | "price" | "vote"; enabled: boolean; url?: string; colorType?: "single" | "two" | "three"; colors?: string[];
}
interface UserColor { id: string; name: string; type: "single" | "two" | "three"; colors: string[]; createdAt: string; }
interface Me {
  owned: string[];
  equipped: { backgroundId?: string | null; colorId?: string | null; badgeId?: string | null; userColor?: { name: string; type: string; colors: string[] } | null };
  userColors: UserColor[];
}

// Rarity pills — dark gray / blue / purple / gold / pink (UPPERCASE, pill)
const RARITY_STYLE: Record<Rarity, { bg: string; text: string; border: string }> = {
  common:    { bg: "rgba(255,255,255,0.10)", text: "#c7c8cc", border: "rgba(255,255,255,0.20)" },
  rare:      { bg: "rgba(0,140,255,0.16)",   text: "#7cc4ff", border: "rgba(0,140,255,0.45)" },
  epic:      { bg: "rgba(138,63,252,0.16)",  text: "#c39dff", border: "rgba(138,63,252,0.48)" },
  legendary: { bg: "rgba(255,170,40,0.15)",  text: "#ffcf7a", border: "rgba(255,170,40,0.48)" },
  mythic:    { bg: "rgba(255,79,163,0.14)",  text: "#ff9cc8", border: "rgba(255,79,163,0.48)" },
};

const cssGradient = (colors?: string[]) =>
  colors && colors.length
    ? colors.length === 1
      ? colors[0]
      : `linear-gradient(135deg, ${colors.join(" 0%, ")} 100%)`
    : GRAD;

const CARD_BG_GRAD = "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)";

export default function ProfileCustomization() {
  const { isAr } = useTranslation();
  const { colors: theme } = useAppTheme();
  const { toast } = useToast();

  const [tab, setTab] = useState<"backgrounds" | "colors" | "badges">("backgrounds");
  const [items, setItems] = useState<PCItem[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // sliding nav indicator — the gradient chip that glides (slowly) to the
  // active tab inside the segmented nav bar
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = pillRefs.current[tab];
      const bar = tabBarRef.current;
      if (!el || !bar) return;
      const er = el.getBoundingClientRect();
      const br = bar.getBoundingClientRect();
      setInd({ left: er.left - br.left, width: er.width });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [tab, isAr]);

  // color creator
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cType, setCType] = useState<"single" | "two" | "three">("two");
  const [cStops, setCStops] = useState<string[]>(["#8a3ffc", "#ff4fa3"]);
  const [savingColor, setSavingColor] = useState(false);

  // iOS bottom-sheet modal — per-item preview & the vote flow
  type SheetData =
    | { mode: "preview"; kind: "item"; item: PCItem }
    | { mode: "preview"; kind: "userColor"; uc: UserColor }
    | { mode: "vote"; item: PCItem; note: "unavailable" | null };
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const [sheetClosing, setSheetClosing] = useState(false);
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string | null>(null);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [voteUrl, setVoteUrl] = useState<string | null>(null);
  const sheetCache = useRef(new Map<string, string>());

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

  // ── bottom sheet (iOS style): open/close + per-item real-card render ──
  const openSheet = (data: SheetData) => { setSheetClosing(false); setSheet(data); };
  const closeSheet = () => {
    setSheetClosing(true);
    setTimeout(() => { setSheet(null); setSheetClosing(false); setSheetPreviewUrl(null); setSheetLoading(false); }, 290);
  };

  useEffect(() => {
    if (!sheet || sheet.mode !== "preview") { setSheetPreviewUrl(null); setSheetLoading(false); return; }
    const key = sheet.kind === "item" ? `item:${sheet.item.id}` : `uc:${sheet.uc.id}`;
    const cached = sheetCache.current.get(key);
    if (cached) { setSheetPreviewUrl(cached); setSheetLoading(false); return; }
    let alive = true;
    setSheetPreviewUrl(null);
    setSheetLoading(true);
    const payload = sheet.kind === "item"
      ? (sheet.item.kind === "background" ? { backgroundId: sheet.item.id }
        : sheet.item.kind === "badge" ? { badgeId: sheet.item.id }
        : { colorId: sheet.item.id, userColorId: null })
      : { colorId: null, userColorId: sheet.uc.id };
    api.post("/customization/preview", payload)
      .then((res: any) => {
        const url: string | null = res.data?.dataUrl || null;
        if (url) sheetCache.current.set(key, url);
        if (alive) setSheetPreviewUrl(url);
      })
      .catch(() => { if (alive) setSheetPreviewUrl(null); })
      .finally(() => { if (alive) setSheetLoading(false); });
    return () => { alive = false; };
  }, [sheet]);

  // body scroll lock + Escape while the sheet is open
  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeSheet(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet ? `${sheet.mode}:${(sheet as any).kind}:${(sheet as any).item?.id || (sheet as any).uc?.id}` : "none"]);

  const backgrounds = useMemo(() => items.filter((i) => i.kind === "background"), [items]);
  const colorItems  = useMemo(() => items.filter((i) => i.kind === "color"), [items]);
  const badgeItems  = useMemo(() => items.filter((i) => i.kind === "badge"), [items]);

  const isBgEquipped = (item: PCItem) => me?.equipped?.backgroundId === item.id;
  const isColorEquipped = (item: PCItem) => !me?.equipped?.userColor && me?.equipped?.colorId === item.id;
  const isBadgeEquipped = (item: PCItem) => me?.equipped?.badgeId === item.id;
  const isUserColorEquipped = (uc: UserColor) =>
    !!me?.equipped?.userColor && me.equipped.userColor.name === uc.name &&
    JSON.stringify(me.equipped.userColor.colors) === JSON.stringify(uc.colors);

  // Vote-gated items must be claimed (verified via findmeabot.space) first;
  // free & price items are equippable by everyone.
  const needsVoteClaim = (item: PCItem) =>
    item.acquisition === "vote" && !(me?.owned ?? []).includes(item.id);

  const refreshMe = async () => {
    const res = await api.get("/customization/me");
    setMe(res.data);
  };

  const handleClaimVote = async (item: PCItem) => {
    setBusyId(item.id);
    try {
      const res = await api.post("/customization/claim-vote", { itemId: item.id });
      if (res.data?.voteUrl) setVoteUrl(res.data.voteUrl);
      if (res.data?.success) {
        // unlocked → equip it right away so the user sees it applied
        try {
          const payload = item.kind === "background" ? { backgroundId: item.id } : item.kind === "badge" ? { badgeId: item.id } : { colorId: item.id, userColorId: null };
          await api.post("/customization/equip", payload);
        } catch { /* manual equip is still available */ }
        await refreshMe();
        setSheet(null);
        toast({ title: isAr ? "تم الفتح بالتصويت ✓" : "Unlocked with your vote ✓" });
      } else {
        // not voted (or checked seconds ago) → guide to the vote page in the sheet
        setSheet({ mode: "vote", item, note: null });
      }
    } catch (e: any) {
      const data = e?.response?.data;
      if (data?.voteUrl) setVoteUrl(data.voteUrl);
      // vote service busy/down → STILL guide the user to vote, with a note;
      // never leave them with a dead-end error
      setSheet({ mode: "vote", item, note: e?.response?.status === 503 ? "unavailable" : null });
    } finally { setBusyId(null); }
  };

  // Equip — the server MERGES: equipping one slot never clears the others
  // (background + color + badge equip together).
  const handleEquip = async (item: PCItem) => {
    setBusyId(item.id);
    try {
      const payload = item.kind === "background" ? { backgroundId: item.id } : item.kind === "badge" ? { badgeId: item.id } : { colorId: item.id, userColorId: null };
      await api.post("/customization/equip", payload);
      await refreshMe();
      toast({ title: isAr ? "تم التجهيز ✓" : "Equipped ✓" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل التجهيز" : "Equip failed", description: getApiErrorMessage(e) });
    } finally { setBusyId(null); }
  };

  const handleUnequip = async (kind: "background" | "color" | "badge") => {
    try {
      const payload = kind === "background" ? { backgroundId: null } : kind === "badge" ? { badgeId: null } : { colorId: null, userColorId: null };
      await api.post("/customization/equip", payload);
      await refreshMe();
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل الإزالة" : "Unequip failed", description: getApiErrorMessage(e) });
    }
  };

  const handleEquipUserColor = async (uc: UserColor) => {
    setBusyId(uc.id);
    try {
      await api.post("/customization/equip", { colorId: null, userColorId: uc.id });
      await refreshMe();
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
      toast({ title: isAr ? "تم إنشاء اللون ✓" : "Color created ✓" });
    } catch (e) {
      toast({ variant: "destructive", title: isAr ? "فشل الإنشاء" : "Create failed", description: getApiErrorMessage(e) });
    } finally { setSavingColor(false); }
  };

  const handleDeleteUserColor = async (uc: UserColor) => {
    try {
      await api.delete(`/customization/user-colors/${uc.id}`);
      await refreshMe();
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

  const borderColor = theme.border;
  // active card: gradient border over the same dark glass body
  const gradBorderActive = {
    border: "1.5px solid transparent",
    backgroundImage: `${GRAD}, ${CARD_BG_GRAD}`,
    backgroundOrigin: "border-box",
    backgroundClip: "padding-box, border-box",
  } as React.CSSProperties;

  // Tab pills sit side-by-side INSIDE one segmented nav bar; a gradient
  // indicator glides slowly to the active tab; the content slides in from the
  // left towards the right (slow) on every switch.
  const TabPill = ({ id, label, icon }: { id: "backgrounds" | "colors" | "badges"; label: string; icon: React.ReactNode }) => {
    const active = tab === id;
    return (
      <button
        type="button"
        ref={(el) => { pillRefs.current[id] = el; }}
        onClick={() => setTab(id)}
        aria-pressed={active}
        className="pc-tab-pill relative z-[1] flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold"
        style={active ? { color: "#fff" } : { color: theme.sub }}
      >
        {icon}{label}
      </button>
    );
  };

  // === Glassmorphism item card (Fortnite item-shop style) ===
  // Tapping the card opens the iOS preview sheet (the real /profile card with
  // this item applied) — the Preview button does the same, explicitly.
  const StoreCard = ({ item, idx }: { item: PCItem; idx: number }) => {
    const rs = RARITY_STYLE[item.rarity] || RARITY_STYLE.common;
    const openPreview = () => openSheet({ mode: "preview", kind: "item", item });
    return (
      <div key={item.id} role="button" tabIndex={0} onClick={openPreview}
        onKeyDown={(e) => e.key === "Enter" && openPreview()}
        className="pc-card-in pc-gcard"
        style={{ animationDelay: `${Math.min(idx, 11) * 45}ms` }}>
        {/* preview area — fills the whole card, the glass panel floats over it */}
        <div className="pc-gcard-art">
          {item.kind === "background" && (
            item.url
              ? <img src={item.url} alt={item.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              : <div className="flex h-full items-center justify-center"><ImageIcon className="h-8 w-8" style={{ color: theme.sub }} /></div>
          )}
          {item.kind === "color" && (
            <div className="absolute inset-0" style={{ background: cssGradient(item.colors) }} />
          )}
          {item.kind === "badge" && (
            <div className="absolute inset-0 flex items-center justify-center" style={{ background: "radial-gradient(circle at 50% 42%, rgba(138,63,252,0.16), rgba(10,10,14,0.9) 68%)" }}>
              {item.url
                ? <img src={item.url} alt={item.name} loading="lazy" className="pc-badge-art" />
                : <BadgeCheck className="h-12 w-12" style={{ color: theme.sub }} />}
            </div>
          )}
          {/* rarity badge — pill, uppercase, top-right (RTL-aware) */}
          <span className="pc-rarity-pill" style={{ background: rs.bg, color: rs.text, border: `1px solid ${rs.border}` }}>
            {item.rarity.toUpperCase()}
          </span>
        </div>

        {/* glass info panel — blur shows the art behind it */}
        <div className="pc-glass-panel">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-black text-white">{item.name}</span>
            {needsVoteClaim(item)
              ? <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black tracking-wider" style={{ background: "rgba(138,63,252,0.16)", color: "#c39dff", border: "1px solid rgba(138,63,252,0.48)" }}><Vote className="h-2.5 w-2.5" />{isAr ? "تصويت" : "VOTE"}</span>
              : <span className="shrink-0 text-[11px] font-black" style={{ color: "#2ee66b" }}>{isAr ? "مجاناً" : "Free"}</span>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={(e) => { e.stopPropagation(); openSheet({ mode: "preview", kind: "item", item }); }}
              className="pc-btn-ghost flex-1">
              <Eye className="h-4 w-4" />{isAr ? "عرض" : "Preview"}
            </button>
            <div className="flex-1"><ActionButton item={item} /></div>
          </div>
        </div>
      </div>
    );
  };

  // === Color card art — the color is presented as a sleek gradient BAR inside
  // the framed card (with a slow animated sheen, like a loading strip) + the
  // individual stops as dots — instead of a flat color filling the whole card.
  const GRAD_STOPS = ["#8a3ffc", "#ff4fa3", "#ff7a30"];
  const ColorArt = ({ colors }: { colors?: string[] }) => (
    <div className="pc-gcard-art" style={{ background: "radial-gradient(circle at 50% 40%, rgba(138,63,252,0.14), rgba(10,10,14,0.95) 70%)" }}>
      <div className="flex h-full w-full flex-col items-center justify-center gap-3.5 px-6">
        <div className="pc-color-bar" style={{ background: cssGradient(colors) }} />
        <div className="flex items-center gap-2">
          {((colors && colors.length ? colors : GRAD_STOPS) as string[]).map((c, i) => (
            <span key={i} className="h-4 w-4 rounded-full"
              style={{ background: c, border: "1.5px solid rgba(255,255,255,0.35)", boxShadow: "0 2px 8px rgba(0,0,0,0.45)" }} />
          ))}
        </div>
      </div>
    </div>
  );

  // Official catalog color → same glass frame, color-bar art, full actions.
  const ColorCard = ({ item, idx }: { item: PCItem; idx: number }) => {
    const rs = RARITY_STYLE[item.rarity] || RARITY_STYLE.common;
    const openPreview = () => openSheet({ mode: "preview", kind: "item", item });
    return (
      <div key={item.id} role="button" tabIndex={0} onClick={openPreview}
        onKeyDown={(e) => e.key === "Enter" && openPreview()}
        className="pc-card-in pc-gcard"
        style={{ animationDelay: `${Math.min(idx, 11) * 45}ms` }}>
        <ColorArt colors={item.colors} />
        <span className="pc-rarity-pill" style={{ background: rs.bg, color: rs.text, border: `1px solid ${rs.border}` }}>
          {item.rarity.toUpperCase()}
        </span>
        <div className="pc-glass-panel">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-black text-white">{item.name}</span>
            {needsVoteClaim(item)
              ? <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black tracking-wider" style={{ background: "rgba(138,63,252,0.16)", color: "#c39dff", border: "1px solid rgba(138,63,252,0.48)" }}><Vote className="h-2.5 w-2.5" />{isAr ? "تصويت" : "VOTE"}</span>
              : <span className="shrink-0 text-[11px] font-black" style={{ color: "#2ee66b" }}>{isAr ? "مجاناً" : "Free"}</span>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={(e) => { e.stopPropagation(); openSheet({ mode: "preview", kind: "item", item }); }}
              className="pc-btn-ghost flex-1">
              <Eye className="h-4 w-4" />{isAr ? "عرض" : "Preview"}
            </button>
            <div className="flex-1"><ActionButton item={item} /></div>
          </div>
        </div>
      </div>
    );
  };

  // My colors (user-made) → the same framed color-bar card, plus delete and
  // an equip ⇄ unequip toggle ("الغاء Equipped").
  const UserColorCard = ({ uc, idx }: { uc: UserColor; idx: number }) => {
    const equippedUC = isUserColorEquipped(uc);
    const busy = busyId === uc.id;
    const openPreview = () => openSheet({ mode: "preview", kind: "userColor", uc });
    return (
      <div key={uc.id} role="button" tabIndex={0} onClick={openPreview}
        onKeyDown={(e) => e.key === "Enter" && openPreview()}
        className="pc-card-in pc-gcard"
        style={{ animationDelay: `${Math.min(idx, 11) * 45}ms`, ...(equippedUC ? gradBorderActive : {}) }}>
        <ColorArt colors={uc.colors} />
        <div className="pc-glass-panel">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-black text-white">{uc.name}</span>
            <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteUserColor(uc); }}
              className="rounded-lg p-1.5 transition-all hover:bg-red-500/15" title={isAr ? "حذف" : "Delete"}>
              <Trash2 className="h-4 w-4 text-red-400" />
            </button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={(e) => { e.stopPropagation(); openPreview(); }} className="pc-btn-ghost flex-1">
              <Eye className="h-4 w-4" />{isAr ? "عرض" : "Preview"}
            </button>
            <button type="button" disabled={busy}
              onClick={(e) => { e.stopPropagation(); equippedUC ? handleUnequip("color") : handleEquipUserColor(uc); }}
              className={(equippedUC ? "pc-btn-equipped" : "pc-btn-soft") + " flex-1"}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" />
                : equippedUC ? <><Check className="h-4 w-4" /><span>{isAr ? "مُجهّز" : "Equipped"}</span><X className="h-3.5 w-3.5 opacity-80" /></>
                : <Sparkles className="h-4 w-4" />}
              {!equippedUC && <span>{isAr ? "تجهيز" : "Equip"}</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const ActionButton = ({ item }: { item: PCItem }) => {
    const equipped = item.kind === "background" ? isBgEquipped(item) : item.kind === "badge" ? isBadgeEquipped(item) : isColorEquipped(item);
    const busy = busyId === item.id;
    // vote-gated & not claimed yet → "Get by voting" CTA
    if (needsVoteClaim(item)) {
      return (
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); handleClaimVote(item); }}
          className="pc-btn-primary w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Vote className="h-4 w-4" />}
          {isAr ? "احصلها بالتصويت" : "Get by voting"}
        </button>
      );
    }
    // Equipped — clicking it CANCELS (unequips) — “الغاء Equipped”
    if (equipped) {
      return (
        <button type="button" title={isAr ? "اضغط لإلغاء التجهيز" : "Click to unequip"}
          onClick={(e) => { e.stopPropagation(); handleUnequip(item.kind); }}
          className="pc-btn-equipped w-full">
          <Check className="h-4 w-4" />
          <span>{isAr ? "مُجهّز" : "Equipped"}</span>
          <X className="h-3.5 w-3.5 opacity-80" />
        </button>
      );
    }
    return (
      <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); handleEquip(item); }}
        className="pc-btn-soft w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {isAr ? "تجهيز" : "Equip"}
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

  // Currently equipped combo — chips with one-tap unequip (replaces the old
  // live-preview pane's unequip shortcuts)
  const equippedBg = items.find((i) => i.kind === "background" && i.id === me?.equipped?.backgroundId);
  const equippedColor = me?.equipped?.userColor ? null : items.find((i) => i.kind === "color" && i.id === me?.equipped?.colorId);
  const equippedBadge = items.find((i) => i.kind === "badge" && i.id === me?.equipped?.badgeId);
  const anyEquipped = !!(equippedBg || equippedColor || me?.equipped?.userColor || equippedBadge);

  const EquippedChip = ({ icon, label, onRemove }: { icon: React.ReactNode; label: string; onRemove: () => void }) => (
    <span className="flex max-w-full items-center gap-1.5 rounded-full py-1 pe-1.5 ps-3 text-[11px] font-bold"
      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: theme.text }}>
      {icon}
      <span className="max-w-[120px] truncate" title={label}>{label}</span>
      <button type="button" onClick={onRemove} title={isAr ? "إزالة" : "Remove"}
        className="rounded-full p-1 transition-all hover:bg-red-500/20">
        <X className="h-3 w-3 text-red-400" />
      </button>
    </span>
  );

  return (
    <PageShell>
      {/* animations — slow slide-to-right tab transition, card stagger, preview crossfade, iOS sheet */}
      <style>{`
        @keyframes pcSlideRight { from { opacity: 0; transform: translateX(-64px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes pcCardIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        @keyframes pcPreviewIn { from { opacity: 0; transform: scale(1.015); } to { opacity: 1; transform: none; } }
        /* tab content: SLOW slide to the right — the incoming section glides in
           from the left and settles (0.8s, soft ease-out) */
        .pc-tab-content { animation: pcSlideRight .8s cubic-bezier(.22,1,.36,1) backwards; }
        /* cards: fade + gentle rise ONLY — no scale keyframes and fill-mode
           "backwards" (not "both") so the entrance never locks the transform
           or fights the hover transition → the old shaking/jitter is gone */
        .pc-card-in { animation: pcCardIn .55s cubic-bezier(.22,1,.36,1) backwards; }
        .pc-preview-in { animation: pcPreviewIn .45s ease backwards; }
        .pc-tab-pill { transition: opacity .25s ease, color .25s ease; }
        .pc-tab-pill:active { opacity: .72; }

        /* sliding gradient indicator inside the segmented nav bar */
        .pc-tab-indicator {
          position: absolute; top: 6px; bottom: 6px; z-index: 0; border-radius: 999px;
          box-shadow: 0 4px 20px rgba(255,122,48,0.28);
          transition: left .6s cubic-bezier(.22,1,.36,1), width .6s cubic-bezier(.22,1,.36,1);
        }

        /* ── glassmorphism item card (dark, 24px radius, hover glow — NO scale,
              transform-hover on grid cards was the "shaking frames" glitch) ── */
        .pc-gcard {
          position: relative;
          border-radius: 24px;
          background: ${CARD_BG_GRAD};
          border: 1px solid rgba(255,255,255,0.08);
          box-shadow: 0 10px 30px rgba(0,0,0,0.35);
          overflow: hidden;
          cursor: pointer;
          transition: border-color .3s ease, box-shadow .3s ease;
        }
        .pc-gcard:hover {
          border-color: rgba(255,255,255,0.18);
          box-shadow: 0 14px 44px rgba(0,0,0,0.5), 0 0 26px rgba(138,63,252,0.2);
        }
        .pc-gcard-active { border-color: transparent; }
        .pc-gcard-art { position: relative; width: 100%; aspect-ratio: 1 / 1; background: #0a0a0e; overflow: hidden; }
        .pc-badge-art { width: 58%; height: 58%; object-fit: contain; filter: drop-shadow(0 6px 18px rgba(138,63,252,0.35)); }
        .pc-rarity-pill {
          position: absolute; top: 10px; inset-inline-end: 10px; z-index: 2;
          padding: 3px 9px; border-radius: 999px;
          font-size: 9px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase;
          backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        }
        .pc-glass-panel {
          position: absolute; bottom: 0; left: 0; right: 0; z-index: 3;
          padding: 12px;
          background: rgba(255,255,255,0.05);
          backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
          border-top: 1px solid rgba(255,255,255,0.08);
          border-radius: 20px 20px 0 0;
        }
        .pc-btn-primary, .pc-btn-ghost, .pc-btn-soft, .pc-btn-equipped {
          display: flex; align-items: center; justify-content: center; gap: 6px;
          border-radius: 12px; padding: 8px 12px; font-size: 13px; font-weight: 700;
          transition: all .2s ease; width: 100%;
        }
        .pc-btn-primary, .pc-btn-equipped { color: #fff; background-image: ${GRAD}, rgba(20,20,26,0.85); background-origin: border-box; background-clip: padding-box, border-box; border: 1.5px solid transparent; }
        .pc-btn-primary:hover { opacity: .92; }
        /* Equipped state doubles as the cancel button — it glows on hover to
           show it is pressable (tap = remove) */
        .pc-btn-equipped:hover { filter: brightness(1.1) saturate(1.06); box-shadow: 0 0 20px rgba(255,122,48,0.38); }
        .pc-btn-equipped:active { opacity: .8; }
        .pc-btn-ghost { color: #fff; background: transparent; border: 1px solid rgba(255,255,255,0.22); }
        .pc-btn-ghost:hover { background: rgba(255,255,255,0.08); }
        .pc-btn-soft { color: ${theme.text}; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.10); }
        .pc-btn-soft:hover { background: rgba(255,255,255,0.10); }
        .pc-btn-primary:disabled, .pc-btn-ghost:disabled, .pc-btn-soft:disabled { opacity: .5; }

        /* color items: gradient shown as a sleek rounded BAR with a slow
           sheen sweep (the "loading strip" look) instead of a flat fill */
        .pc-color-bar {
          position: relative; overflow: hidden; height: 58px; width: 82%;
          border-radius: 999px; border: 1px solid rgba(255,255,255,0.16);
          box-shadow: inset 0 2px 12px rgba(255,255,255,0.16), inset 0 -6px 14px rgba(0,0,0,0.25), 0 8px 22px rgba(0,0,0,0.45);
        }
        .pc-color-bar::after {
          content: ""; position: absolute; inset: 0;
          background: linear-gradient(100deg, transparent 25%, rgba(255,255,255,0.38) 50%, transparent 75%);
          transform: translateX(-130%);
          animation: pcSheen 3s ease-in-out infinite;
        }
        @keyframes pcSheen { 0% { transform: translateX(-130%); } 60%, 100% { transform: translateX(130%); } }

        /* iOS bottom sheet — rises from the bottom edge up to mid-screen */
        @keyframes pcFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pcFadeOut { from { opacity: 1; } to { opacity: 0; } }
        @keyframes pcSheetUp { from { transform: translateY(103%); } to { transform: translateY(0); } }
        @keyframes pcSheetDown { from { transform: translateY(0); } to { transform: translateY(104%); } }
        .pc-backdrop { position: absolute; inset: 0; background: rgba(0,0,0,0.62); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
        .pc-fade-in { animation: pcFadeIn .26s ease both; }
        .pc-fade-out { animation: pcFadeOut .26s ease both; }
        .pc-sheet { max-height: 86dvh; overflow-y: auto; overscroll-behavior: contain; border-radius: 26px 26px 0 0; background: #101016; box-shadow: 0 -16px 56px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06); }
        .pc-sheet-up { animation: pcSheetUp .46s cubic-bezier(.32,.72,0,1) both; }
        .pc-sheet-down { animation: pcSheetDown .3s cubic-bezier(.5,0,.75,0) both; }
        .pc-grabber { width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,0.22); margin: 10px auto 4px; flex-shrink: 0; }
        @media (prefers-reduced-motion: reduce) { .pc-tab-content, .pc-card-in, .pc-preview-in, .pc-tab-indicator, .pc-backdrop, .pc-sheet, .pc-gcard, .pc-color-bar::after { animation: none !important; transition: none !important; } }
      `}</style>
      <PageHeader
        title={isAr ? "تخصيص البروفايل" : "Profile Customization"}
        description={isAr ? "خلفيات وألوان وشارات بطاقة البروفايل — جهّز ما يعجبك ويظهر فوراً في أمر /profile بكل السيرفرات" : "Backgrounds, colors & badges for your /profile card — equip what you like, shown instantly in the slash command across every server"}
      />

      {/* ── currently equipped strip — one-tap unequip per slot ── */}
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3"
        style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${borderColor}` }}>
        <span className="me-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider" style={{ color: theme.sub }}>
          <Sparkles className="h-3.5 w-3.5" />
          {isAr ? "المجهّز حالياً" : "Equipped now"}
        </span>
        {anyEquipped ? (
          <>
            {equippedBg && (
              <EquippedChip icon={<ImageIcon className="h-3.5 w-3.5" style={{ color: "#c39dff" }} />}
                label={equippedBg.name} onRemove={() => handleUnequip("background")} />
            )}
            {(equippedColor || me?.equipped?.userColor) && (
              <EquippedChip icon={<Palette className="h-3.5 w-3.5" style={{ color: "#ff9cc8" }} />}
                label={equippedColor ? equippedColor.name : me!.equipped!.userColor!.name}
                onRemove={() => handleUnequip("color")} />
            )}
            {equippedBadge && (
              <EquippedChip icon={<BadgeCheck className="h-3.5 w-3.5" style={{ color: "#ffcf7a" }} />}
                label={equippedBadge.name} onRemove={() => handleUnequip("badge")} />
            )}
          </>
        ) : (
          <span className="text-[11px] font-bold" style={{ color: theme.sub }}>
            {isAr ? "لا شيء بعد — اختر من المتجر بالأسفل" : "Nothing yet — pick something from the store below"}
          </span>
        )}
      </div>

      <div dir={isAr ? "rtl" : "ltr"}>
          {/* segmented nav bar — Backgrounds · Colors · Badges side by side,
              with the slow sliding gradient indicator */}
          <div className="mb-5 flex justify-center">
            <div ref={tabBarRef} className="relative inline-flex w-full max-w-xl items-center rounded-full p-1.5"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", boxShadow: "inset 0 2px 8px rgba(0,0,0,0.35)" }}>
              {ind && (
                <span className="pc-tab-indicator"
                  style={{ left: ind.left, width: ind.width, backgroundImage: GRAD }} />
              )}
              <TabPill id="backgrounds" label={isAr ? "الخلفيات" : "Backgrounds"} icon={<ImageIcon className="h-4 w-4" />} />
              <TabPill id="colors" label={isAr ? "الألوان" : "Colors"} icon={<Palette className="h-4 w-4" />} />
              <TabPill id="badges" label={isAr ? "الشارات" : "Badges"} icon={<BadgeCheck className="h-4 w-4" />} />
            </div>
          </div>

          {tab === "backgrounds" && (
            <div key="tab-backgrounds" className="pc-tab-content grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {backgrounds.length === 0 && (
                <div className="col-span-full rounded-2xl p-8 text-center text-sm" style={{ color: theme.sub, border: `1px solid ${borderColor}` }}>
                  {isAr ? "لا توجد خلفيات بعد — يضيفها الأدمن من لوحة التحكم" : "No backgrounds yet — admins add them from the admin panel"}
                </div>
              )}
              {backgrounds.map((item, idx) => <StoreCard key={item.id} item={item} idx={idx} />)}
            </div>
          )}

          {tab === "badges" && (
            <div key="tab-badges" className="pc-tab-content grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {badgeItems.length === 0 && (
                <div className="col-span-full rounded-2xl p-8 text-center text-sm" style={{ color: theme.sub, border: `1px solid ${borderColor}` }}>
                  {isAr ? "لا توجد شارات بعد — تضيفها الإدارة من لوحة التحكم وتظهر في خانة الشارات بالبطاقة" : "No badges yet — admins add them from the admin panel; they fill the card's BADGES slot"}
                </div>
              )}
              {badgeItems.map((item, idx) => <StoreCard key={item.id} item={item} idx={idx} />)}
            </div>
          )}

          {tab === "colors" && (
            <div key="tab-colors" className="pc-tab-content space-y-6">
              {/* Create your own color */}
              <div className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${borderColor}` }}>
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

              {/* official colors — framed cards with the gradient-bar art */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {colorItems.map((item, idx) => <ColorCard key={item.id} item={item} idx={idx} />)}
              </div>

              {/* my colors — same framed color-bar card + delete + equip toggle */}
              {(me?.userColors.length ?? 0) > 0 && (
                <div>
                  <h3 className="mb-3 text-[11px] font-black uppercase tracking-wider" style={{ color: theme.sub }}>
                    {isAr ? "ألواني" : "My Colors"}
                  </h3>
                  <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {me!.userColors.map((uc, idx) => <UserColorCard key={uc.id} uc={uc} idx={idx} />)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      {/* ── iOS bottom sheet — rises from the bottom edge to mid-screen ── */}
      {sheet && (() => {
        const s = sheet;
        const item = s.mode === "vote" ? s.item : s.kind === "item" ? s.item : null;
        const uc = s.mode === "preview" && s.kind === "userColor" ? s.uc : null;
        const name = item ? item.name : uc?.name || "";
        const equipped = item
          ? (item.kind === "background" ? isBgEquipped(item) : item.kind === "badge" ? isBadgeEquipped(item) : isColorEquipped(item))
          : uc ? isUserColorEquipped(uc) : false;
        const busy = (!!item && busyId === item.id) || (!!uc && busyId === uc.id);
        const doEquip = () => { closeSheet(); if (item) handleEquip(item); else if (uc) handleEquipUserColor(uc); };
        return (
          <div dir={isAr ? "rtl" : "ltr"} className="fixed inset-0 z-[100]">
            <div onClick={closeSheet} className={`pc-backdrop ${sheetClosing ? "pc-fade-out" : "pc-fade-in"}`} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
              <div role="dialog" aria-modal="true" className={`pc-sheet pointer-events-auto w-full max-w-[560px] ${sheetClosing ? "pc-sheet-down" : "pc-sheet-up"}`}>
                <div className="pc-grabber" />

                {s.mode === "vote" ? (
                  /* ── vote sheet: guide the user to the FindMeABot vote page ── */
                  <div className="px-5 text-center" style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl"
                      style={{ background: "rgba(138,63,252,0.15)", border: "1px solid rgba(138,63,252,0.4)" }}>
                      <Vote className="h-6 w-6" style={{ color: "#c39dff" }} />
                    </div>
                    <h3 className="text-base font-black" style={{ color: theme.text }}>
                      {isAr ? `صوّت لتحصل على «${s.item.name}»` : `Vote to unlock "${s.item.name}"`}
                    </h3>
                    {s.note === "unavailable" && (
                      <p className="mx-auto mt-2 max-w-[380px] text-xs" style={{ color: "#ffb27a" }}>
                        {isAr ? "تعذّر التحقق من التصويت الآن — صوّت من الزر بالأسفل ثم اضغط «تحقّق مجدداً»" : "Couldn't verify votes right now — vote with the button below, then press \"Check again\""}
                      </p>
                    )}
                    <p className="mx-auto mt-2 max-w-[420px] text-xs leading-relaxed" style={{ color: theme.sub }}>
                      {isAr
                        ? "1) اضغط الزر وانتقل إلى صفحة التصويت في FindMeABot — 2) صوّت للبوت — 3) عد هنا واضغط «تحقّق مجدداً» فيُفتح العنصر لحسابك تلقائياً."
                        : "1) Open the FindMeABot vote page — 2) vote for the bot — 3) come back and press \"Check again\": the item unlocks for your account automatically."}
                    </p>
                    <a href={voteUrl || FALLBACK_VOTE_URL} target="_blank" rel="noopener noreferrer"
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black text-white transition-all hover:opacity-90"
                      style={{ backgroundImage: `${GRAD}, rgba(20,20,26,0.85)`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box", border: "1.5px solid transparent" } as React.CSSProperties}>
                      <ExternalLink className="h-4 w-4" />
                      {isAr ? "صوّت الآن — فتح صفحة التصويت" : "Vote now — opens the vote page"}
                    </a>
                    <button type="button" disabled={busy} onClick={() => handleClaimVote(s.item)}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-all hover:bg-white/10 disabled:opacity-50"
                      style={{ color: theme.text, background: "rgba(255,255,255,0.05)", border: `1px solid ${borderColor}` }}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      {isAr ? "تحقّق مجدداً" : "Check again"}
                    </button>
                  </div>
                ) : (
                  /* ── preview sheet: the REAL /profile card with this item applied ── */
                  <div className="px-5" style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-base font-black" style={{ color: theme.text }}>{name}</span>
                        {item && <RarityChip rarity={item.rarity} />}
                        {item && needsVoteClaim(item) && (
                          <span className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black tracking-wider" style={{ background: "rgba(138,63,252,0.16)", color: "#c39dff", border: "1px solid rgba(138,63,252,0.48)" }}>
                            <Vote className="h-2.5 w-2.5" />{isAr ? "تصويت" : "VOTE"}
                          </span>
                        )}
                      </span>
                      <button type="button" onClick={closeSheet}
                        className="shrink-0 rounded-full p-2 transition-all hover:bg-white/10" title={isAr ? "إغلاق" : "Close"}>
                        <X className="h-4 w-4" style={{ color: theme.sub }} />
                      </button>
                    </div>
                    <div className="relative overflow-hidden rounded-2xl" style={{ background: "#0a0a0e", minHeight: 220 }}>
                      {sheetLoading || !sheetPreviewUrl ? (
                        <div className="flex h-72 flex-col items-center justify-center gap-2" style={{ color: theme.sub }}>
                          <Loader2 className="h-6 w-6 animate-spin" />
                          <span className="text-xs">{isAr ? "جارٍ رسم البطاقة…" : "Rendering the card…"}</span>
                        </div>
                      ) : (
                        <img key={sheetPreviewUrl} src={sheetPreviewUrl} alt="profile card preview" className="pc-preview-in block w-full" />
                      )}
                    </div>
                    <div className="mt-4 flex gap-2">
                      {item && needsVoteClaim(item) ? (
                        <button type="button" disabled={busy} onClick={() => handleClaimVote(item)} className="pc-btn-primary flex-1">
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Vote className="h-4 w-4" />}
                          {isAr ? "احصلها بالتصويت" : "Get by voting"}
                        </button>
                      ) : equipped ? (
                        <button type="button" title={isAr ? "اضغط لإلغاء التجهيز" : "Click to unequip"}
                          onClick={() => { closeSheet(); handleUnequip(item ? item.kind : "color"); }}
                          className="pc-btn-equipped flex-1">
                          <Check className="h-4 w-4" />{isAr ? "مُجهّز" : "Equipped"}<X className="h-3.5 w-3.5 opacity-80" />
                        </button>
                      ) : (
                        <button type="button" disabled={busy} onClick={doEquip} className="pc-btn-soft flex-1">
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                          {isAr ? "تجهيز" : "Equip"}
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-center text-[11px]" style={{ color: theme.sub }}>
                      {isAr
                        ? "معاينة حقيقية بمحرك أمر /profile — لا يتم الحفظ إلا عند التجهيز."
                        : "A real render by the /profile engine — nothing is saved until you equip."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </PageShell>
  );
}
