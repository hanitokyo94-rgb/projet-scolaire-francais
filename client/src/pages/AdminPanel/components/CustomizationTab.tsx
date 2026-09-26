// Admin — Backgrounds, Colors & Badges Manager (/admin?tab=customization)
// Publish official items to the user store, manage prices/visibility/acquisition,
// configure the FindmeABot vote webhook, and preview everything on the REAL
// /profile card.
import { useState, useEffect, useRef, useCallback } from "react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Gem, Plus, Trash2, Loader2, Pencil, Check, X, Eye, Upload, Palette, Image as ImageIcon, Vote, BadgeCheck, Copy, Link2, KeyRound, ShieldCheck, Layers } from "lucide-react";
import { HexColorPicker } from "react-colorful";

const GRAD = "linear-gradient(135deg, #8a3ffc 0%, #ff4fa3 55%, #ff7a30 100%)";

type Rarity = "common" | "rare" | "epic" | "legendary" | "mythic";
type Acquisition = "free" | "price" | "vote";
interface PCItem {
  id: string; kind: "background" | "color" | "badge"; name: string; rarity: Rarity;
  price: number; acquisition?: Acquisition; enabled: boolean; url?: string; colorType?: "single" | "two" | "three"; colors?: string[];
  createdAt?: string;
}

interface WebhookInfo {
  webhookUrl: string;
  secret: string;
  voteUrl: string;
  botId: string;
  total: number;
  recent: Array<{ userId: string; at: string }>;
}

const RARITY_LABEL: Record<Rarity, string> = {
  common: "COMMON", rare: "RARE", epic: "EPIC", legendary: "LEGENDARY", mythic: "MYTHIC",
};

const RARITY_STYLE: Record<Rarity, { bg: string; text: string; border: string }> = {
  common:    { bg: "rgba(148,163,184,0.14)", text: "#cbd5e1", border: "rgba(148,163,184,0.35)" },
  rare:      { bg: "rgba(0,140,255,0.14)",   text: "#7cc4ff", border: "rgba(0,140,255,0.45)" },
  epic:      { bg: "rgba(138,63,252,0.14)",  text: "#c39dff", border: "rgba(138,63,252,0.48)" },
  legendary: { bg: "rgba(255,170,40,0.13)",  text: "#ffcf7a", border: "rgba(255,170,40,0.48)" },
  mythic:    { bg: "rgba(255,79,163,0.12)",  text: "#ff9cc8", border: "rgba(255,79,163,0.48)" },
};

const inputStyle = {
  background: "var(--ap-surface-hover)",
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
  borderRadius: "1.1rem",
} as React.CSSProperties;

function cssGradient(colors?: string[]) {
  if (!colors || !colors.length) return GRAD;
  return colors.length === 1 ? colors[0] : `linear-gradient(135deg, ${colors.join(" 0%, ")} 100%)`;
}

// labeled form field — a small caption above the control (bilingual)
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label style={{ display: "grid", gap: "0.3rem", minWidth: 0, alignItems: "start" }}>
    <span style={{ fontSize: "0.64rem", fontWeight: 900, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ap-muted)" }}>
      {label}
    </span>
    {children}
  </label>
);

const CardTitle = ({ icon, title, sub }: { icon: React.ReactNode; title: string; sub?: string }) => (
  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", margin: "0 0 0.95rem" }}>
    <span style={{ width: 34, height: 34, borderRadius: "0.7rem", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: "rgba(138,63,252,0.14)", border: "1px solid rgba(138,63,252,0.35)", color: "#c39dff" }}>
      {icon}
    </span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: "block", fontSize: "0.92rem", fontWeight: 900, color: "var(--ap-text)", lineHeight: 1.2 }}>{title}</span>
      {sub && <span style={{ display: "block", fontSize: "0.68rem", color: "var(--ap-muted)", marginTop: 1 }}>{sub}</span>}
    </span>
  </div>
);

const publishBtnStyle = {
  marginTop: "0.9rem",
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
  borderRadius: "0.75rem",
  padding: "0.6rem 1.3rem",
  fontWeight: 800,
  fontSize: "0.85rem",
  color: "#fff",
  background: GRAD,
  border: "none",
  cursor: "pointer",
  boxShadow: "0 6px 18px rgba(138,63,252,0.25)",
} as React.CSSProperties;

const copyBtnStyle = {
  ...inputStyle,
  width: "auto",
  display: "flex",
  alignItems: "center",
  gap: "0.35rem",
  cursor: "pointer",
  whiteSpace: "nowrap" as const,
  flexShrink: 0,
};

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

  // items table filter + inline price edit
  const [filter, setFilter] = useState<"all" | "background" | "color" | "badge">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");

  // FindmeABot vote webhook
  const [hookInfo, setHookInfo] = useState<WebhookInfo | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [verifyId, setVerifyId] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [itemsRes, hookRes] = await Promise.all([
        api.get("/admin/customization/items"),
        api.get("/admin/customization/vote-webhook").catch(() => null),
      ]);
      setItems(itemsRes.data?.items || []);
      if (hookRes?.data) setHookInfo(hookRes.data);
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
  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch { /* ignore */ }
      document.body.removeChild(ta);
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
  };

  const verifyUserVote = async () => {
    const id = verifyId.trim();
    if (!/^\d{15,21}$/.test(id)) {
      setVerifyMsg({ ok: false, text: "معرّف ديسكورد غير صالح · Invalid Discord ID" });
      return;
    }
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const res = await api.post("/admin/customization/vote-webhook/verify", { userId: id });
      const pts = res.data?.votePoints;
      setVerifyMsg({ ok: true, text: `تم تسجيل تصويت ${id} — رصيده الآن: ${pts ?? "?"} نقطة · Vote recorded, balance: ${pts ?? "?"} Points` });
      setVerifyId("");
      await load();
    } catch (e) {
      setVerifyMsg({ ok: false, text: getApiErrorMessage(e) });
    } finally {
      setVerifying(false);
    }
  };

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
      const priceNum = bgAcq === "free" ? 0 : Math.max(0, Number(bgPrice) || (bgAcq === "vote" ? 1 : 0));
      await api.post("/admin/customization/items", {
        kind: "background", name: bgName.trim(), rarity: bgRarity,
        acquisition: bgAcq, price: priceNum, url: bgUrl,
      });
      setBgName(""); setBgUrl(""); setBgAcq("free"); setBgPrice("");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const publishBadge = async () => {
    if (!bdName.trim() || !bdUrl) { setError("Name and image are required"); return; }
    setBusy(true);
    try {
      const priceNum = bdAcq === "free" ? 0 : Math.max(0, Number(bdPrice) || (bdAcq === "vote" ? 1 : 0));
      await api.post("/admin/customization/items", {
        kind: "badge", name: bdName.trim(), rarity: bdRarity,
        acquisition: bdAcq, price: priceNum, url: bdUrl,
      });
      setBdName(""); setBdUrl(""); setBdAcq("free"); setBdPrice("");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const publishColor = async () => {
    if (!colName.trim()) { setError("Name is required"); return; }
    setBusy(true);
    try {
      const colors = colStops.slice(0, colType === "single" ? 1 : colType === "two" ? 2 : 3);
      const priceNum = colAcq === "free" ? 0 : Math.max(0, Number(colPrice) || (colAcq === "vote" ? 1 : 0));
      await api.post("/admin/customization/items", {
        kind: "color", name: colName.trim(), rarity: "common",
        acquisition: colAcq, price: priceNum,
        colorType: colType, colors,
      });
      setColName(""); setColAcq("free"); setColPrice("");
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); } finally { setBusy(false); }
  };

  const itemAcq = (item: PCItem): Acquisition => item.acquisition || (item.price > 0 ? "price" : "free");

  const changeAcquisition = async (item: PCItem, acq: Acquisition) => {
    try {
      const price = acq === "free" ? 0 : (item.price > 0 ? item.price : (acq === "vote" ? 1 : 0));
      const res = await api.patch(`/admin/customization/items/${item.id}`, { acquisition: acq, price });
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

  const raritySelect = (value: Rarity, onChange: (r: Rarity) => void) => (
    <select style={inputStyle} value={value} onChange={(e) => onChange(e.target.value as Rarity)}>
      {(["common", "rare", "epic", "legendary", "mythic"] as Rarity[]).map((r) => (
        <option key={r} value={r}>{RARITY_LABEL[r]}</option>
      ))}
    </select>
  );

  const acqSelect = (value: Acquisition, onChange: (a: Acquisition) => void) => (
    <select style={{ ...inputStyle, width: "auto" }} value={value} onChange={(e) => onChange(e.target.value as Acquisition)}>
      <option value="free">مجانية · Free</option>
      <option value="vote">تصويتات FindMeABot · Vote Points</option>
      <option value="price">نقاط عامة · Points</option>
    </select>
  );

  // ── UI ─────────────────────────────────────────────────────────────────────
  if (loading) {
    return <div style={{ color: "var(--ap-muted)", padding: "2rem" }}>Loading…</div>;
  }

  const countBg = items.filter((i) => i.kind === "background").length;
  const countColor = items.filter((i) => i.kind === "color").length;
  const countBadge = items.filter((i) => i.kind === "badge").length;
  const countVote = items.filter((i) => itemAcq(i) === "vote").length;
  const visibleItems = filter === "all" ? items : items.filter((i) => i.kind === filter);

  const stats: Array<{ label: string; value: number | string; color: string }> = [
    { label: "خلفيات · BG", value: countBg, color: "#7cc4ff" },
    { label: "ألوان · Colors", value: countColor, color: "#ff9cc8" },
    { label: "شارات · Badges", value: countBadge, color: "#ffcf7a" },
    { label: "بالتصويت · Vote", value: countVote, color: "#c39dff" },
    { label: "الكل · Total", value: items.length, color: "var(--ap-text)" },
  ];

  return (
    <div className="pcm-root">
      <style>{`
        .pcm-root input:focus, .pcm-root select:focus {
          border-color: rgba(138,63,252,0.6) !important;
          box-shadow: 0 0 0 3px rgba(138,63,252,0.14);
        }
        .pcm-stat { display:flex; align-items:center; gap:0.45rem; padding:0.4rem 0.8rem; border-radius:999px;
          border:1px solid var(--ap-border); background:var(--ap-surface); font-size:0.72rem; font-weight:800; }
        .pcm-filter { border-radius:999px; padding:0.35rem 0.9rem; font-size:0.75rem; font-weight:800; cursor:pointer;
          border:1px solid var(--ap-border); background:var(--ap-surface); color:var(--ap-muted); transition:all .18s ease; }
        .pcm-filter:hover { color:var(--ap-text); }
        .pcm-filter-on { color:#fff !important; background:${GRAD}; border-color:transparent !important; }
        .pcm-icon-btn { display:flex; align-items:center; justify-content:center; border-radius:0.6rem; padding:0.45rem;
          cursor:pointer; border:1px solid var(--ap-border); background:var(--ap-surface-hover); color:var(--ap-text); }
        .pcm-icon-btn:hover { background:var(--ap-surface); }
      `}</style>

      <div style={{ marginBottom: "1.1rem" }}>
        <h2 style={{ fontSize: "1.3rem", fontWeight: 900, color: "var(--ap-text)", margin: 0 }}>
          Backgrounds &amp; Colors Manager
        </h2>
        <p style={{ fontSize: "0.78rem", color: "var(--ap-muted)", marginTop: "0.3rem", lineHeight: 1.6 }}>
          نشر خلفيات وألوان وشارات رسمية لمتجر /profile-customization · Publish official items to the store —
          المعاينة تُرسم بأمر /profile الفعلي · the preview is rendered by the real /profile engine.
        </p>
      </div>

      {/* stats chips */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.1rem" }}>
        {stats.map((s) => (
          <span key={s.label} className="pcm-stat">
            <Layers className="h-3.5 w-3.5" style={{ color: s.color }} />
            <span style={{ color: "var(--ap-muted)" }}>{s.label}</span>
            <span style={{ color: s.color, fontSize: "0.8rem" }}>{s.value}</span>
          </span>
        ))}
      </div>

      {error && (
        <div style={{ ...cardStyle, borderColor: "rgba(255,80,80,0.5)", padding: "0.75rem 1rem", marginBottom: "1rem", color: "#ff7a7a", fontSize: "0.85rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)", display: "flex" }}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 360px", gap: "1.25rem", alignItems: "start" }} className="pc-admin-grid">
        {/* ── left column: forms + table ── */}
        <div style={{ display: "grid", gap: "1.1rem", minWidth: 0 }}>

          {/* add background */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <CardTitle icon={<ImageIcon className="h-4 w-4" />} title="إضافة خلفية · Add Background" sub="تظهر في تبويب الخلفيات بمتجر المستخدمين" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <Field label="الاسم · Name">
                <input style={inputStyle} placeholder="مثال: Neon City" value={bgName} onChange={(e) => setBgName(e.target.value)} maxLength={48} />
              </Field>
              <Field label="الندرة · Rarity">
                {raritySelect(bgRarity, setBgRarity)}
              </Field>
              <Field label="طريقة الحصول · Acquisition">
                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                  {acqSelect(bgAcq, setBgAcq)}
                  <input style={{ ...inputStyle, opacity: bgAcq === "free" ? 0.45 : 1 }} type="number" min={0} placeholder={bgAcq === "vote" ? "عدد نقاط التصويت (مثال: 4)" : "السعر بالنقاط"} value={bgAcq === "free" ? "0" : bgPrice} disabled={bgAcq === "free"} onChange={(e) => setBgPrice(e.target.value)} />
                </div>
              </Field>
              <Field label="الصورة · Image">
                <div style={{ display: "flex", gap: "0.6rem" }}>
                  <input style={inputStyle} placeholder="الرابط أو ارفع صورة · URL / upload" value={bgUrl} onChange={(e) => setBgUrl(e.target.value)} />
                  <button type="button" onClick={() => fileRef.current?.click()} style={copyBtnStyle}>
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} رفع
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onUpload(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                </div>
              </Field>
            </div>
            {bgUrl && (
              <div style={{ marginTop: "0.75rem", height: 90, borderRadius: "0.75rem", overflow: "hidden", border: "1px solid var(--ap-border)" }}>
                <img src={bgUrl} alt="background preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            )}
            <button type="button" disabled={busy} onClick={publishBackground} style={publishBtnStyle}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} نشر الخلفية · Publish
            </button>
          </div>

          {/* add color */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <CardTitle icon={<Palette className="h-4 w-4" />} title="إضافة لون / تدرج · Add Color" sub="لون واحد أو تدرج لونين/ثلاثة لأسماء البطاقة" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <Field label="الاسم · Name">
                <input style={inputStyle} placeholder="مثال: Aurora" value={colName} onChange={(e) => setColName(e.target.value)} maxLength={48} />
              </Field>
              <Field label="النوع · Type">
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  {(["single", "two", "three"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setType(t)}
                      style={{ flex: 1, borderRadius: "0.75rem", padding: "0.55rem 0", fontSize: "0.75rem", fontWeight: 800, cursor: "pointer",
                        color: colType === t ? "#fff" : "var(--ap-muted)",
                        background: colType === t ? "rgba(138,63,252,0.18)" : "var(--ap-surface-hover)",
                        border: colType === t ? "1px solid rgba(138,63,252,0.55)" : "1px solid var(--ap-border)" }}>
                      {t === "single" ? "لون واحد" : t === "two" ? "لونان" : "ثلاثة"}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="طريقة الحصول · Acquisition">
                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                  {acqSelect(colAcq, setColAcq)}
                  <input style={{ ...inputStyle, opacity: colAcq === "free" ? 0.45 : 1 }} type="number" min={0} placeholder={colAcq === "vote" ? "عدد نقاط التصويت (مثال: 4)" : "السعر بالنقاط"} value={colAcq === "free" ? "0" : colPrice} disabled={colAcq === "free"} onChange={(e) => setColPrice(e.target.value)} />
                </div>
              </Field>
              <div />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1.1rem", marginTop: "0.9rem" }}>
              {colStops.map((stop, idx) => (
                <div key={idx} style={{ width: 128 }}>
                  <HexColorPicker color={stop} onChange={(v) => setColStops((s) => s.map((x, i) => (i === idx ? v : x)))} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: "0.9rem", height: 30, borderRadius: "0.6rem", border: "1px solid var(--ap-border)", background: cssGradient(colStops) }} />
            <button type="button" disabled={busy} onClick={publishColor} style={publishBtnStyle}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} نشر اللون · Publish
            </button>
          </div>

          {/* add badge */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <CardTitle icon={<BadgeCheck className="h-4 w-4" />} title="إضافة شارة · Add Badge" sub="تملأ خانة الشارات السداسية في بطاقة /profile — نفس المكان ونفس الشكل" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }} className="pc-form-2col">
              <Field label="الاسم · Name">
                <input style={inputStyle} placeholder="مثال: Hani" value={bdName} onChange={(e) => setBdName(e.target.value)} maxLength={48} />
              </Field>
              <Field label="الندرة · Rarity">
                {raritySelect(bdRarity, setBdRarity)}
              </Field>
              <Field label="طريقة الحصول · Acquisition">
                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                  {acqSelect(bdAcq, setBdAcq)}
                  <input style={{ ...inputStyle, opacity: bdAcq === "free" ? 0.45 : 1 }} type="number" min={0} placeholder={bdAcq === "vote" ? "عدد نقاط التصويت (مثال: 4)" : "السعر بالنقاط"} value={bdAcq === "free" ? "0" : bdPrice} disabled={bdAcq === "free"} onChange={(e) => setBdPrice(e.target.value)} />
                </div>
              </Field>
              <Field label="صورة الشارة · Badge image">
                <div style={{ display: "flex", gap: "0.6rem" }}>
                  <input style={inputStyle} placeholder="الرابط أو ارفع صورة · URL / upload" value={bdUrl} onChange={(e) => setBdUrl(e.target.value)} />
                  <button type="button" onClick={() => badgeFileRef.current?.click()} style={copyBtnStyle}>
                    {uploadingBadge ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} رفع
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
              </Field>
            </div>
            {bdUrl && (
              <div style={{ marginTop: "0.75rem", height: 90, borderRadius: "0.75rem", overflow: "hidden", border: "1px solid var(--ap-border)", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0e" }}>
                <img src={bdUrl} alt="badge preview" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              </div>
            )}
            <button type="button" disabled={busy} onClick={publishBadge} style={publishBtnStyle}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} نشر الشارة · Publish
            </button>
          </div>

          {/* items table */}
          <div style={{ ...cardStyle, padding: "1.15rem" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", margin: "0 0 0.9rem" }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 900, color: "var(--ap-text)", margin: 0 }}>
                عناصر المتجر · Store Items ({items.length})
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                {([
                  ["all", `الكل (${items.length})`],
                  ["background", `خلفيات (${countBg})`],
                  ["color", `ألوان (${countColor})`],
                  ["badge", `شارات (${countBadge})`],
                ] as const).map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setFilter(id)}
                    className={`pcm-filter ${filter === id ? "pcm-filter-on" : ""}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ maxHeight: 440, overflowY: "auto", display: "grid", gap: "0.55rem", paddingRight: "0.25rem" }}>
              {visibleItems.map((item) => {
                const rs = RARITY_STYLE[item.rarity] || RARITY_STYLE.common;
                return (
                  <div key={item.id} style={{ display: "flex", alignItems: "center", gap: "0.7rem", padding: "0.6rem 0.7rem", borderRadius: "0.9rem", border: "1px solid var(--ap-border)", background: "var(--ap-surface)", opacity: item.enabled ? 1 : 0.55 }}>
                    {/* thumb */}
                    <div style={{ width: 44, height: 44, borderRadius: "0.6rem", overflow: "hidden", flexShrink: 0, border: "1px solid var(--ap-border)", background: item.kind === "color" ? cssGradient(item.colors) : "#0a0a0e", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {(item.kind === "background" || item.kind === "badge") && item.url && (
                        <img src={item.url} alt="" style={{ width: "100%", height: "100%", objectFit: item.kind === "badge" ? "contain" : "cover" }} />
                      )}
                    </div>
                    {/* name + meta */}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.86rem", fontWeight: 800, color: "var(--ap-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>{item.name}</span>
                        <span style={{ fontSize: "0.58rem", fontWeight: 900, letterSpacing: "0.05em", color: "var(--ap-muted)", border: "1px solid var(--ap-border)", borderRadius: 6, padding: "1px 5px" }}>
                          {item.kind === "background" ? "BG" : item.kind === "badge" ? "BADGE" : "COLOR"}
                        </span>
                        <span style={{ fontSize: "0.58rem", fontWeight: 900, letterSpacing: "0.05em", borderRadius: 6, padding: "1px 6px", background: rs.bg, color: rs.text, border: `1px solid ${rs.border}` }}>
                          {RARITY_LABEL[item.rarity]}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.72rem", color: "var(--ap-muted)", display: "flex", alignItems: "center", gap: "0.4rem", marginTop: 3, flexWrap: "wrap" }}>
                        {editingId === item.id ? (
                          <>
                            {itemAcq(item) === "vote" ? (
                              <Vote className="h-3 w-3" style={{ color: "#c39dff" }} />
                            ) : (
                              <Gem className="h-3 w-3" style={{ color: "#ffd700" }} />
                            )}
                            <input style={{ ...inputStyle, width: 90, padding: "0.2rem 0.5rem" }} type="number" min={0} value={editPrice} onChange={(e) => setEditPrice(e.target.value)} autoFocus />
                            <button type="button" onClick={() => savePrice(item)} style={{ background: "none", border: "none", cursor: "pointer", color: "#2ee66b" }}><Check className="h-4 w-4" /></button>
                            <button type="button" onClick={() => setEditingId(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)" }}><X className="h-4 w-4" /></button>
                          </>
                        ) : (
                          <>
                            {itemAcq(item) === "vote" ? (
                              <>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#c39dff", fontWeight: 800 }}>
                                  <Vote className="h-3 w-3" /> {item.price > 0 ? `${item.price} Vote Pts` : "1 Vote Pt"}
                                </span>
                                <button type="button" title="تعديل نقاط التصويت · Edit vote points" onClick={() => { setEditingId(item.id); setEditPrice(String(item.price || 1)); }}
                                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)", display: "inline-flex" }}>
                                  <Pencil className="h-3 w-3" />
                                </button>
                              </>
                            ) : (
                              <>
                                <Gem className="h-3 w-3" style={{ color: "#ffd700" }} />
                                {item.price === 0 ? "Free" : `${item.price.toLocaleString("en-US")} Points`}
                                <button type="button" title="Edit price" onClick={() => { setEditingId(item.id); setEditPrice(String(item.price)); }}
                                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ap-muted)", display: "inline-flex" }}>
                                  <Pencil className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            <select value={itemAcq(item)} onChange={(e) => changeAcquisition(item, e.target.value as Acquisition)} title="طريقة الحصول"
                              style={{ marginLeft: "auto", fontSize: "0.68rem", fontWeight: 700, background: "var(--ap-surface-hover)", color: "var(--ap-text)", border: "1px solid var(--ap-border)", borderRadius: 6, padding: "2px 5px", cursor: "pointer", outline: "none" }}>
                              <option value="free">Free</option>
                              <option value="vote">Vote</option>
                              <option value="price">Points</option>
                            </select>
                          </>
                        )}
                      </div>
                    </div>
                    {/* actions */}
                    <button type="button" className="pcm-icon-btn" onClick={() => previewItem(item)} title="معاينة على البطاقة الحقيقية">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button type="button" className="pcm-icon-btn" onClick={() => toggleEnabled(item)} title={item.enabled ? "تعطيل" : "تفعيل"}
                      style={{ fontSize: "0.7rem", fontWeight: 900, padding: "0.45rem 0.65rem", width: "auto",
                        color: item.enabled ? "#2ee66b" : "var(--ap-muted)",
                        borderColor: item.enabled ? "rgba(46,230,107,0.4)" : "var(--ap-border)" }}>
                      {item.enabled ? "ON" : "OFF"}
                    </button>
                    <button type="button" className="pcm-icon-btn" onClick={() => remove(item)} title="حذف"
                      style={{ background: "rgba(255,80,80,0.08)", borderColor: "rgba(255,80,80,0.3)", color: "#ff7a7a" }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
              {visibleItems.length === 0 && (
                <div style={{ color: "var(--ap-muted)", fontSize: "0.85rem", padding: "1rem 0" }}>
                  {filter === "all" ? "لا توجد عناصر بعد · No items yet." : "لا توجد عناصر في هذا التصنيف · Nothing in this category."}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── right column: vote webhook + live preview ── */}
        <div style={{ position: "sticky", top: "1rem", display: "grid", gap: "1.1rem" }}>
          {/* FindmeABot vote verification */}
          <div style={{ ...cardStyle, padding: "1.1rem" }}>
            <CardTitle icon={<Vote className="h-4 w-4" />} title="التحقق من التصويت · FindmeABot" sub="فتح عناصر «تصويت» تلقائياً بعد تصويت المستخدم" />

            {/* status */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.55rem 0.75rem", borderRadius: "0.7rem", marginBottom: "0.85rem", background: (hookInfo?.total || 0) > 0 ? "rgba(46,230,107,0.08)" : "var(--ap-surface-hover)", border: `1px solid ${(hookInfo?.total || 0) > 0 ? "rgba(46,230,107,0.35)" : "var(--ap-border)"}` }}>
              <ShieldCheck className="h-4 w-4" style={{ color: (hookInfo?.total || 0) > 0 ? "#2ee66b" : "var(--ap-muted)", flexShrink: 0 }} />
              <span style={{ fontSize: "0.72rem", color: "var(--ap-muted)", lineHeight: 1.5 }}>
                أصوات مُستلمة · Votes received: <b style={{ color: "var(--ap-text)" }}>{hookInfo?.total || 0}</b>
                {hookInfo?.recent?.[0] && (
                  <> — الأخير: <b style={{ color: "var(--ap-text)" }}>{hookInfo.recent[0].userId}</b> ({new Date(hookInfo.recent[0].at).toLocaleString()})</>
                )}
              </span>
            </div>

            {/* webhook URL */}
            <Field label="رابط الويب هوك · Webhook URL">
              <div style={{ display: "flex", gap: "0.45rem" }}>
                <input readOnly style={{ ...inputStyle, fontSize: "0.7rem" }} value={hookInfo?.webhookUrl || ""} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" style={copyBtnStyle} onClick={() => hookInfo && copyText(hookInfo.webhookUrl, "url")}>
                  {copied === "url" ? <Check className="h-4 w-4" style={{ color: "#2ee66b" }} /> : <Copy className="h-4 w-4" />}
                  {copied === "url" ? "تم" : "نسخ"}
                </button>
              </div>
            </Field>

            {/* secret */}
            <div style={{ marginTop: "0.7rem" }}>
              <Field label="مفتاح التحقق · Authorization Secret">
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <input readOnly type={showSecret ? "text" : "password"} style={{ ...inputStyle, fontSize: "0.7rem" }} value={hookInfo?.secret || ""} onFocus={(e) => e.currentTarget.select()} />
                  <button type="button" style={copyBtnStyle} onClick={() => setShowSecret((v) => !v)}>
                    <KeyRound className="h-4 w-4" />
                  </button>
                  <button type="button" style={copyBtnStyle} onClick={() => hookInfo && copyText(hookInfo.secret, "secret")}>
                    {copied === "secret" ? <Check className="h-4 w-4" style={{ color: "#2ee66b" }} /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
            </div>

            {/* setup steps */}
            <div style={{ marginTop: "0.85rem", padding: "0.7rem 0.8rem", borderRadius: "0.7rem", background: "var(--ap-surface-hover)", border: "1px solid var(--ap-border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.7rem", fontWeight: 900, color: "var(--ap-text)", marginBottom: "0.4rem" }}>
                <Link2 className="h-3.5 w-3.5" /> خطوات الربط · Setup (مرة واحدة)
              </div>
              <ol style={{ margin: 0, paddingRight: "1.1rem", paddingLeft: "1.1rem", fontSize: "0.7rem", color: "var(--ap-muted)", lineHeight: 1.8 }}>
                <li>افتح findmeabot.space وسجّل دخولك ثم صفحة بوتك (DROX TOP) → <b>Edit Bot</b> → تبويب <b>Webhook</b></li>
                <li>الصق <b>رابط الويب هوك</b> في حقل Webhook URL</li>
                <li>الصق <b>المفتاح</b> في حقل Authorization</li>
                <li>احفظ ثم اضغط <b>Send Test</b> للتأكد — سيزيد عداد الأصوات هنا</li>
              </ol>
              <div style={{ fontSize: "0.68rem", color: "var(--ap-muted)", marginTop: "0.5rem" }}>
                رابط التصويت للمستخدمين · Vote page:{" "}
                <a href={hookInfo?.voteUrl || "https://www.findmeabot.space/en/bots/1386652339179622504"} target="_blank" rel="noopener noreferrer" style={{ color: "#c39dff", fontWeight: 800, wordBreak: "break-all" }}>
                  {hookInfo?.voteUrl || "https://www.findmeabot.space/en/bots/1386652339179622504"}
                </a>
              </div>
            </div>

            {/* manual verify */}
            <div style={{ marginTop: "0.85rem" }}>
              <Field label="تسجيل تصويت يدوي · Verify a user manually">
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <input style={inputStyle} placeholder="Discord ID (مثال: 1170686818224705607)" value={verifyId} onChange={(e) => setVerifyId(e.target.value)} />
                  <button type="button" disabled={verifying} onClick={verifyUserVote} style={{ ...copyBtnStyle, background: "rgba(138,63,252,0.16)", borderColor: "rgba(138,63,252,0.5)", color: "#c39dff", fontWeight: 800 }}>
                    {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} تأكيد
                  </button>
                </div>
              </Field>
              {verifyMsg && (
                <div style={{ marginTop: "0.5rem", fontSize: "0.72rem", fontWeight: 700, color: verifyMsg.ok ? "#2ee66b" : "#ff7a7a", lineHeight: 1.5 }}>
                  {verifyMsg.text}
                </div>
              )}
            </div>
          </div>

          {/* live preview on the real /profile card */}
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
            </p>
            {/* quick preview pickers */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.7rem" }}>
              <button type="button" onClick={() => setPreviewReq({ backgroundUrl: null, color: null })}
                className="pcm-filter">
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
