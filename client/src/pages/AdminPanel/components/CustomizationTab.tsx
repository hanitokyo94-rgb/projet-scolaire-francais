// Admin — Backgrounds & Colors Manager (/admin?tab=customization)
// Publish official background images & color/gradient skins to the user store,
// manage prices/visibility, and preview everything on the REAL /profile card.
import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api";
import { Gem, Plus, Trash2, Loader2, Pencil, Check, X, Eye, Upload, Palette, Image as ImageIcon, Vote, BadgeCheck } from "lucide-react";
import { HexColorPicker } from "react-colorful";

const GRAD = "linear-gradient(135deg, #8a3ffc 0%, #ff4fa3 55%, #ff7a30 100%)";

type Rarity = "common" | "rare" | "epic" | "legendary" | "mythic";
type Acquisition = "free" | "price" | "vote";
interface PCItem {
  id: string; kind: "background" | "color" | "badge"; name: string; rarity: Rarity;
  price: number; acquisition?: Acquisition; enabled: boolean; url?: string; colorType?: "single" | "two" | "three"; colors?: string[];
  createdAt?: string;
}

const RARITY_LABEL: Record<Rarity, string> = {
  common: "COMMON", rare: "RARE", epic: "EPIC", legendary: "LEGENDARY", mythic: "MYTHIC",
};

const inputStyle = {
  background: "rgba(0,0,0,0.25)",
  border: "1px solid var(--ap-border)",
  color: "var(--ap-text)",
  borderRadius: "0.75rem",
  padding: "0.55rem 0.85rem",
  fontSize: "0.85rem",
  outline: "none",
  width: "100%",
} as React.CSSProperties;

const cardStyle = {
  background: "var(--ap-card)",
  border: "1px solid var(--ap-border)",
  borderRadius: "1.25rem",
} as React.CSSProperties;

function cssGradient(colors?: string[]) {
  if (!colors || !colors.length) return GRAD;
  return colors.length === 1 ? colors[0] : `linear-gradient(135deg, ${colors.join(" 0%, ")} 100%)`;
}

export function CustomizationTab() {
  const [items, setItems] = useState<PCItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // shared live preview (sample card from the real /profile renderer)
  const [preview, setPreview] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewReq, setPreviewReq] = useState<{ backgroundUrl?: string | null; color?: { type: string; colors: string[] } | null; badgeUrl?: string | null; name?: string | null }>({});
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // add-background form
  const [bgName, setBgName] = useState("");
  const [bgRarity, setBgRarity] = useState<Rarity>("common");
  const [bgPrice, setBgPrice] = useState("400");
  const [bgAcq, setBgAcq] = useState<Acquisition>("free");
  const [bgUrl, setBgUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // add-badge form (equipped badge fills the card's first BADGES hexagon)
  const [bdName, setBdName] = useState("");
  const [bdRarity, setBdRarity] = useState<Rarity>("rare");
  const [bdPrice, setBdPrice] = useState("300");
  const [bdAcq, setBdAcq] = useState<Acquisition>("free");
  const [bdUrl, setBdUrl] = useState("");
  const [uploadingBadge, setUploadingBadge] = useState(false);
  const badgeFileRef = useRef<HTMLInputElement | null>(null);

  // add-color form
  const [colName, setColName] = useState("");
  const [colType, setColType] = useState<"single" | "two" | "three">("two");
  const [colStops, setColStops] = useState<string[]>(["#8a3ffc", "#ff4fa3"]);
  const [colPrice, setColPrice] = useState("400");
  const [colAcq, setColAcq] = useState<Acquisition>("free");

  // inline price edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/customization/items");
      setItems(res.data?.items || []);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // debounced preview — candidate combo, nothing saved
  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await api.post("/admin/customization/preview", previewReq);
        setPreview(res.data?.dataUrl || null);
      } catch { setPreview(null); } finally { setPreviewLoading(false); }
    }, 350);
    return () => { if (previewTimer.current) clearTimeout(previewTimer.current); };
  }, [previewReq]);

  // ── actions ────────────────────────────────────────────────────────────────
  const onUpload = async (file: File | undefined | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", "customization");
      const res = await api.post("/upload", fd);
      if (res.data?.url) {
        setBgUrl(res.data.url);
        setPreviewReq((p) => ({ ...p, backgroundUrl: res.data.url }));
      }
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const publishBackground = async () => {
    if (!bgName.trim() || !bgUrl) { setError("Name and image are required"); return; }
    setBusy(true);
    try {
      await api.post("/admin/customization/items", {
        kind: "background", name: bgName.trim(), rarity: bgRarity,
        acquisition: bgAcq, price: bgAcq === "free" ? 0 : Number(bgPrice) || 0, url: bgUrl,
      });
      setBgName(""); setBgUrl(""); setBgAcq("free");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const publishBadge = async () => {
    if (!bdName.trim() || !bdUrl) { setError("Name and image are required"); return; }
    setBusy(true);
    try {
      await api.post("/admin/customization/items", {
        kind: "badge", name: bdName.trim(), rarity: bdRarity,
        acquisition: bdAcq, price: bdAcq === "free" ? 0 : Number(bdPrice) || 0, url: bdUrl,
      });
      setBdName(""); setBdUrl(""); setBdAcq("free");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const publishColor = async () => {
    if (!colName.trim()) { setError("Name is required"); return; }
    setBusy(true);
    try {
      const colors = colStops.slice(0, colType === "single" ? 1 : colType === "two" ? 2 : 3);
      await api.post("/admin/customization/items", {
        kind: "color", name: colName.trim(), rarity: "common",
        acquisition: colAcq, price: colAcq === "free" ? 0 : Number(colPrice) || 0,
        colorType: colType, colors,
      });
      setColName(""); setColAcq("free");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const itemAcq = (item: PCItem): Acquisition => item.acquisition || (item.price > 0 ? "price" : "free");

  const changeAcquisition = async (item: PCItem, acq: Acquisition) => {
    try {
      const res = await api.patch(`/admin/customization/items/${item.id}`, { acquisition: acq, price: acq === "free" ? 0 : item.price });
      if (res.data?.items) setItems(res.data.items);
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const toggleEnabled = async (item: PCItem) => {
    try {
      const res = await api.patch(`/admin/customization/items/${item.id}`, { enabled: !item.enabled });
      if (res.data?.items) setItems(res.data.items);
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const savePrice = async (item: PCItem) => {
    try {
      const res = await api.patch(`/admin/customization/items/${item.id}`, { price: Number(editPrice) || 0 });
      if (res.data?.items) setItems(res.data.items);
      setEditingId(null);
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const remove = async (item: PCItem) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      const res = await api.delete(`/admin/customization/items/${item.id}`);
      if (res.data?.items) setItems(res.data.items);
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const previewItem = (item: PCItem) => {
    if (item.kind === "background") setPreviewReq({ backgroundUrl: item.url, color: null, badgeUrl: null });
    else if (item.kind === "badge") setPreviewReq({ backgroundUrl: null, color: null, badgeUrl: item.url });
    else setPreviewReq({ backgroundUrl: null, color: { type: item.colorType || "two", colors: item.colors || [] }, badgeUrl: null });
  };

  const setType = (t: "single" | "two" | "three") => {
    setColType(t);
    const n = t === "single" ? 1 : t === "two" ? 2 : 3;
    const base = ["#8a3ffc", "#ff4fa3", "#ff7a30"];
    setColStops(Array.from({ length: n }, (_, i) => colStops[i] || base[i]));
  };

  // ── UI ─────────────────────────────────────────────────────────────────────
  if (loading) {
    return <div style={{ color: "var(--ap-muted)", padding: "2rem" }}>Loading…</div>;
  }

  return (
    <div>
      <div style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ fontSize: "1.3rem", fontWeight: 900, color: "var(--ap-text)", margin: 0 }}>
          Backgrounds & Colors Manager
        </h2>
        <p style={{ fontSize: "0.8rem", color: "var(--ap-muted)", marginTop: "0.3rem" }}>
          نشر خلفيات وألوان رسمية لمتجر /profile-customization — والمعاينة تُرسم بأمر /profile الفعلي ·
          Publish official items to the user store; the preview is rendered by the real /profile engine.
        </p>
      </div>

      {error && (
        <div style={{ ...cardStyle, borderColor: "rgba(255,80,80,0.5)", padding: "0.75rem 1rem", marginBottom: "1rem", color: "#ff7a7a", fontSize: "0.85rem" }}>
          {error}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 360px", gap: "1.25rem", alignItems: "start" }} className="pc-admin-grid">
        {/* ── left column: forms + table ── */}
        <div style={{ display: "grid", gap: "1.25rem", minWidth: 0 }}>

          {/* add background */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.95rem", fontWeight: 800, color: "var(--ap-text)", margin: "0 0 0.9rem" }}>
              <ImageIcon className="h-4 w-4" /> Add Background · خلفية جديدة
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <input style={inputStyle} placeholder="Name · الاسم" value={bgName} onChange={(e) => setBgName(e.target.value)} maxLength={48} />
              <select style={inputStyle} value={bgRarity} onChange={(e) => setBgRarity(e.target.value as Rarity)}>
                <option value="common">Common</option>
                <option value="rare">Rare</option>
                <option value="epic">Epic</option>
                <option value="legendary">Legendary</option>
                <option value="mythic">Mythic</option>
              </select>
              <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                <select style={{ ...inputStyle, width: "auto" }} value={bgAcq} onChange={(e) => setBgAcq(e.target.value as Acquisition)} title="How users get it">
                  <option value="free">Free · مجانية</option>
                  <option value="price">Vito Price · سعر</option>
                  <option value="vote">Vote · تصويت</option>
                </select>
                <input style={{ ...inputStyle, opacity: bgAcq === "price" ? 1 : 0.45 }} type="number" min={0} placeholder="Price (Vito)" value={bgAcq === "free" ? "0" : bgPrice} disabled={bgAcq === "free"} onChange={(e) => setBgPrice(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: "0.6rem" }}>
                <input style={inputStyle} placeholder="Image URL or upload →" value={bgUrl} onChange={(e) => setBgUrl(e.target.value)} />
                <button type="button" onClick={() => fileRef.current?.click()}
                  style={{ ...inputStyle, width: "auto", display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", whiteSpace: "nowrap" }}>
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onUpload(e.target.files?.[0]); e.currentTarget.value = ""; }} />
              </div>
            </div>
            {bgUrl && (
              <div style={{ marginTop: "0.75rem", height: 90, borderRadius: "0.75rem", overflow: "hidden", border: "1px solid var(--ap-border)" }}>
                <img src={bgUrl} alt="background preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            )}
            <button type="button" disabled={busy} onClick={publishBackground}
              style={{ marginTop: "0.9rem", display: "flex", alignItems: "center", gap: "0.5rem", borderRadius: "0.75rem", padding: "0.6rem 1.2rem", fontWeight: 800, fontSize: "0.85rem", color: "#fff", background: "rgba(138,63,252,0.18)", border: "1px solid rgba(138,63,252,0.55)", cursor: "pointer" }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Publish · نشر
            </button>
          </div>

          {/* add color */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.95rem", fontWeight: 800, color: "var(--ap-text)", margin: "0 0 0.9rem" }}>
              <Palette className="h-4 w-4" /> Add Color / Gradient · لون أو تدرج جديد
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <input style={inputStyle} placeholder="Name (Aurora, Vaporwave…)" value={colName} onChange={(e) => setColName(e.target.value)} maxLength={48} />
              <div style={{ display: "flex", gap: "0.5rem" }}>
                {(["single", "two", "three"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setType(t)}
                    style={{ flex: 1, borderRadius: "0.75rem", padding: "0.55rem 0", fontSize: "0.78rem", fontWeight: 700, cursor: "pointer",
                      color: colType === t ? "#fff" : "var(--ap-muted)",
                      background: colType === t ? "rgba(138,63,252,0.16)" : "var(--ap-surface-hover)",
                      border: colType === t ? "1px solid rgba(138,63,252,0.55)" : "1px solid var(--ap-border)" }}>
                    {t === "single" ? "Single" : t === "two" ? "Two-Color" : "Three-Color"}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                <select style={{ ...inputStyle, width: "auto" }} value={colAcq} onChange={(e) => setColAcq(e.target.value as Acquisition)} title="How users get it">
                  <option value="free">Free · مجانية</option>
                  <option value="price">Vito Price · سعر</option>
                  <option value="vote">Vote · تصويت</option>
                </select>
                <input style={{ ...inputStyle, opacity: colAcq === "price" ? 1 : 0.45 }} type="number" min={0} placeholder="Price (Vito)" value={colAcq === "free" ? "0" : colPrice} disabled={colAcq === "free"} onChange={(e) => setColPrice(e.target.value)} />
              </div>
              <div />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", marginTop: "0.9rem" }}>
              {colStops.map((stop, idx) => (
                <div key={idx} style={{ width: 132 }}>
                  <HexColorPicker color={stop} onChange={(v) => setColStops((s) => s.map((x, i) => (i === idx ? v : x)))} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: "0.9rem", height: 30, borderRadius: "0.6rem", border: "1px solid var(--ap-border)", background: cssGradient(colStops) }} />
            <button type="button" disabled={busy} onClick={publishColor}
              style={{ marginTop: "0.9rem", display: "flex", alignItems: "center", gap: "0.5rem", borderRadius: "0.75rem", padding: "0.6rem 1.2rem", fontWeight: 800, fontSize: "0.85rem", color: "#fff", background: "rgba(138,63,252,0.18)", border: "1px solid rgba(138,63,252,0.55)", cursor: "pointer" }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Publish · نشر
            </button>
          </div>

          {/* add badge */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.95rem", fontWeight: 800, color: "var(--ap-text)", margin: "0 0 0.9rem" }}>
              <BadgeCheck className="h-4 w-4" /> Add Badge · شارة جديدة
            </h3>
            <p style={{ fontSize: "0.72rem", color: "var(--ap-muted)", margin: "0 0 0.8rem" }}>
              تظهر الشارة المُجهّزة داخل خانة الشارات السداسية في بطاقة /profile — نفس المكان ونفس الشكل.
              The equipped badge fills the card's first BADGES hexagon — same place, same shape.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <input style={inputStyle} placeholder="Name · الاسم" value={bdName} onChange={(e) => setBdName(e.target.value)} maxLength={48} />
              <select style={inputStyle} value={bdRarity} onChange={(e) => setBdRarity(e.target.value as Rarity)}>
                <option value="common">Common</option>
                <option value="rare">Rare</option>
                <option value="epic">Epic</option>
                <option value="legendary">Legendary</option>
                <option value="mythic">Mythic</option>
              </select>
              <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                <select style={{ ...inputStyle, width: "auto" }} value={bdAcq} onChange={(e) => setBdAcq(e.target.value as Acquisition)} title="How users get it">
                  <option value="free">Free · مجانية</option>
                  <option value="price">Vito Price · سعر</option>
                  <option value="vote">Vote · تصويت</option>
                </select>
                <input style={{ ...inputStyle, opacity: bdAcq === "price" ? 1 : 0.45 }} type="number" min={0} placeholder="Price (Vito)" value={bdAcq === "free" ? "0" : bdPrice} disabled={bdAcq === "free"} onChange={(e) => setBdPrice(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: "0.6rem" }}>
                <input style={inputStyle} placeholder="Badge image URL or upload →" value={bdUrl} onChange={(e) => setBdUrl(e.target.value)} />
                <button type="button" onClick={() => badgeFileRef.current?.click()}
                  style={{ ...inputStyle, width: "auto", display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", whiteSpace: "nowrap" }}>
                  {uploadingBadge ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
                </button>
                <input ref={badgeFileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0]; e.currentTarget.value = "";
                  if (!file) return;
                  setUploadingBadge(true);
                  try {
                    const fd = new FormData(); fd.append("file", file); fd.append("category", "customization");
                    const res = await api.post("/upload", fd);
                    if (res.data?.url) setBdUrl(res.data.url);
                  } catch (err) { setError(getApiErrorMessage(err)); } finally { setUploadingBadge(false); }
                }} />
              </div>
            </div>
            {bdUrl && (
              <div style={{ marginTop: "0.75rem", height: 90, borderRadius: "0.75rem", overflow: "hidden", border: "1px solid var(--ap-border)", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0e" }}>
                <img src={bdUrl} alt="badge preview" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              </div>
            )}
            <button type="button" disabled={busy} onClick={publishBadge}
              style={{ marginTop: "0.9rem", display: "flex", alignItems: "center", gap: "0.5rem", borderRadius: "0.75rem", padding: "0.6rem 1.2rem", fontWeight: 800, fontSize: "0.85rem", color: "#fff", background: "rgba(138,63,252,0.18)", border: "1px solid rgba(138,63,252,0.55)", cursor: "pointer" }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Publish · نشر
            </button>
          </div>

          {/* items table */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 800, color: "var(--ap-text)", margin: "0 0 0.9rem" }}>
              Store Items · عناصر المتجر ({items.length})
            </h3>
            <div style={{ maxHeight: 420, overflowY: "auto", display: "grid", gap: "0.6rem", paddingRight: "0.25rem" }}>
              {items.map((item) => (
                <div key={item.id} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.6rem 0.75rem", borderRadius: "0.9rem", border: "1px solid var(--ap-border)", background: "var(--ap-surface)", opacity: item.enabled ? 1 : 0.55 }}>
                  {/* thumb */}
                  <div style={{ width: 44, height: 44, borderRadius: "0.6rem", overflow: "hidden", flexShrink: 0, border: "1px solid var(--ap-border)", background: item.kind === "color" ? cssGradient(item.colors) : "#0a0a0e", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {(item.kind === "background" || item.kind === "badge") && item.url && (
                      <img src={item.url} alt="" style={{ width: "100%", height: "100%", objectFit: item.kind === "badge" ? "contain" : "cover" }} />
                    )}
                  </div>
                  {/* name + meta */}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.88rem", fontWeight: 800, color: "var(--ap-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</span>
                      <span style={{ fontSize: "0.6rem", fontWeight: 900, letterSpacing: "0.06em", color: "var(--ap-muted)", border: "1px solid var(--ap-border)", borderRadius: 6, padding: "1px 5px" }}>
                        {item.kind === "background" ? "BG" : item.kind === "badge" ? "BADGE" : "COLOR"} · {RARITY_LABEL[item.rarity]}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--ap-muted)", display: "flex", alignItems: "center", gap: "0.4rem", marginTop: 2, flexWrap: "wrap" }}>
                      {editingId === item.id ? (
                        <>
                          <Gem className="h-3 w-3" style={{ color: "#ffd700" }} />
                          <input style={{ ...inputStyle, width: 90, padding: "0.2rem 0.5rem" }} type="number" min={0} value={editPrice} onChange={(e) => setEditPrice(e.target.value)} autoFocus />
                          <button type="button" onClick={() => savePrice(item)} style={{ background: "none", border: "none", cursor: "pointer", color: "#2ee66b" }}><Check className="h-4 w-4" /></button>
                          <button type="button" onClick={() => setEditingId(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)" }}><X className="h-4 w-4" /></button>
                        </>
                      ) : (
                        <>
                          {itemAcq(item) === "vote" ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#c39dff", fontWeight: 800 }}>
                              <Vote className="h-3 w-3" /> Vote-only
                            </span>
                          ) : (
                            <>
                              <Gem className="h-3 w-3" style={{ color: "#ffd700" }} />
                              {item.price === 0 ? "Free" : `${item.price.toLocaleString("en-US")} Vito`}
                              <button type="button" title="Edit price" onClick={() => { setEditingId(item.id); setEditPrice(String(item.price)); }}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)", display: "inline-flex" }}>
                                <Pencil className="h-3 w-3" />
                              </button>
                            </>
                          )}
                          <select value={itemAcq(item)} onChange={(e) => changeAcquisition(item, e.target.value as Acquisition)} title="How users get it"
                            style={{ marginLeft: "auto", fontSize: "0.68rem", fontWeight: 700, background: "rgba(0,0,0,0.3)", color: "var(--ap-text)", border: "1px solid var(--ap-border)", borderRadius: 6, padding: "2px 4px", cursor: "pointer", outline: "none" }}>
                            <option value="free">Free</option>
                            <option value="price">Vito</option>
                            <option value="vote">Vote</option>
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                  {/* actions */}
                  <button type="button" onClick={() => previewItem(item)} title="Preview on the real card"
                    style={{ background: "var(--ap-surface-hover)", border: "1px solid var(--ap-border)", borderRadius: "0.6rem", padding: "0.45rem", cursor: "pointer", color: "var(--ap-text)", display: "flex" }}>
                    <Eye className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => toggleEnabled(item)} title={item.enabled ? "Disable" : "Enable"}
                    style={{ fontSize: "0.72rem", fontWeight: 800, borderRadius: "0.6rem", padding: "0.45rem 0.7rem", cursor: "pointer",
                      color: item.enabled ? "#2ee66b" : "var(--ap-muted)",
                      border: `1px solid ${item.enabled ? "rgba(46,230,107,0.4)" : "var(--ap-border)"}`, background: "var(--ap-surface-hover)" }}>
                    {item.enabled ? "ON" : "OFF"}
                  </button>
                  <button type="button" onClick={() => remove(item)} title="Delete"
                    style={{ background: "rgba(255,80,80,0.08)", border: "1px solid rgba(255,80,80,0.3)", borderRadius: "0.6rem", padding: "0.45rem", cursor: "pointer", color: "#ff7a7a", display: "flex" }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {items.length === 0 && (
                <div style={{ color: "var(--ap-muted)", fontSize: "0.85rem", padding: "1rem 0" }}>No items yet.</div>
              )}
            </div>
          </div>
        </div>

        {/* ── right column: live preview on the real /profile card ── */}
        <div style={{ position: "sticky", top: "1rem" }}>
          <div style={{ ...cardStyle, padding: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.7rem" }}>
              <span style={{ fontSize: "0.7rem", fontWeight: 900, letterSpacing: "0.05em", color: "var(--ap-muted)" }}>
                LIVE PREVIEW · بطاقة /profile
              </span>
              {previewLoading && <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--ap-muted)" }} />}
            </div>
            <div style={{ borderRadius: "1rem", overflow: "hidden", border: "1px solid var(--ap-border)", minHeight: 160, background: "#000" }}>
              {preview ? <img src={preview} alt="profile card preview" style={{ width: "100%", display: "block" }} />
                : <div style={{ height: 220, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ap-muted)", fontSize: "0.75rem" }}>Loading…</div>}
            </div>
            <p style={{ fontSize: "0.7rem", color: "var(--ap-muted)", marginTop: "0.6rem", lineHeight: 1.6 }}>
              معاينة تفاعلية بأمر /profile الفعلي — عدّل أي عنصر وشاهد التغيير فوراً بدون حفظ.
              Interactive: edits appear instantly, nothing is saved until you publish.
            </p>
            {/* quick preview pickers */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.7rem" }}>
              <button type="button" onClick={() => setPreviewReq({ backgroundUrl: null, color: null })}
                style={{ fontSize: "0.7rem", fontWeight: 700, borderRadius: "0.6rem", padding: "0.35rem 0.7rem", cursor: "pointer", color: "var(--ap-text)", border: "1px solid var(--ap-border)", background: "var(--ap-surface-hover)" }}>
                Default
              </button>
              {items.filter((i) => i.kind === "color").slice(0, 8).map((i) => (
                <button key={i.id} type="button" title={i.name} onClick={() => setPreviewReq({ backgroundUrl: null, color: { type: i.colorType || "two", colors: i.colors || [] } })}
                  style={{ width: 30, height: 22, borderRadius: "0.45rem", cursor: "pointer", border: "1px solid var(--ap-border)", background: cssGradient(i.colors) }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
