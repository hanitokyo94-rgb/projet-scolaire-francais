// canva.service.ts — the DROX agent's real Canva Connect integration.
//
// The user agent (/agent) can design ANYTHING the user asks through Canva:
//   connect (OAuth) → create/autofill designs → export files → hand the
//   user the edit link + downloadable file.
//
// Flow (per the product spec):
//   المستخدم يطلب من DROX تصميم
//     → DROX Agent → Canva Connect API (OAuth first time)
//     → Canva ينشئ/يملأ التصميم (Autofill / Design API)
//     → DROX يستقبل رابط أو يصدّر الملف (Export API)
//     → يرجع للمستخدم
//
// Credentials come from CANVA_CLIENT_ID / CANVA_CLIENT_SECRET (.env, the
// Canva Developer Portal app). Until they exist the service reports
// configured=false and the Connectors sheet explains what's missing.
// Tokens are stored per Discord user in Mongo (canva_tokens), encrypted at
// rest with AES-256-GCM via admin-crypto.

import mongoose from "mongoose";
import { CanvaTokenSchema } from "../db/mongo/schemas/canva-token.schema.js";
import { encrypt, decrypt } from "../lib/admin-crypto.js";

const CANVA_API = "https://api.canva.com/rest/v1";
const CANVA_AUTHORIZE = "https://www.canva.com/api/oauth/authorize";
const CANVA_TOKEN_URL = "https://api.canva.com/rest/v1/oauth2/token";

/** The scopes the agent needs for its full design pipeline. */
export const CANVA_SCOPES = [
  "design:content:read",
  "design:content:write",
  "asset:read",
  "asset:write",
  "brandtemplate:content:read",
];

function clientId(): string {
  return (process.env.CANVA_CLIENT_ID ?? "").trim();
}
function clientSecret(): string {
  return (process.env.CANVA_CLIENT_SECRET ?? "").trim();
}
export function isCanvaConfigured(): boolean {
  return clientId().length > 0 && clientSecret().length > 0;
}

/* ── Mongo model (lazy — mongoose may not be connected at import time) ── */
type CanvaTokenDoc = mongoose.Document & {
  discordId: string;
  accessTokenEnc: string;
  refreshTokenEnc: string;
  expiresAt: number;
  scope: string;
  canvaUserId: string;
};

function tokenModel(): mongoose.Model<CanvaTokenDoc> {
  return (
    (mongoose.models.CanvaToken as mongoose.Model<CanvaTokenDoc>) ??
    mongoose.model<CanvaTokenDoc>("CanvaToken", CanvaTokenSchema)
  );
}

/* ── Public URL resolution (works behind the preview gateway) ────────────
   The authorize request and the callback must present the SAME redirect_uri
   to Canva's token endpoint, so both derive it from request headers. */
export function publicBaseUrl(req: any): string {
  const proto = String(req.headers?.["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim();
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "")
    .split(",")[0]
    .trim();
  return `${proto}://${host}`;
}

/* ── OAuth state (signed, 15-min TTL) so the callback knows WHO connected ── */
import crypto from "node:crypto";

function stateKey(): string {
  return process.env.JWT_SIGNING_KEY || process.env.ENCRYPTION_KEY || "drox-canva-state";
}

export function signCanvaState(discordId: string): string {
  const payload = `${discordId}|${Date.now()}`;
  const sig = crypto.createHmac("sha256", stateKey()).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyCanvaState(state: string): { discordId: string } | null {
  try {
    const [p64, sig] = String(state).split(".");
    if (!p64 || !sig) return null;
    const payload = Buffer.from(p64, "base64url").toString();
    const expect = crypto.createHmac("sha256", stateKey()).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expect);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const [discordId, ts] = payload.split("|");
    if (Date.now() - Number(ts) > 15 * 60_000) return null;
    return { discordId: String(discordId) };
  } catch {
    return null;
  }
}

/* ── Token plumbing ─────────────────────────────────────────────────────── */

async function tokenForm(form: Record<string, string>): Promise<any> {
  const res = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId()}:${clientSecret()}`).toString("base64")}`,
    },
    body: new URLSearchParams(form).toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Canva OAuth فشل (HTTP ${res.status}): ${json?.error ?? json?.message ?? "غير معروف"}`);
  }
  return json;
}

async function saveTokens(discordId: string, tok: any): Promise<void> {
  const expiresAt = Date.now() + Math.max(60, Number(tok.expires_in ?? 3600) - 120) * 1000;
  await tokenModel().updateOne(
    { discordId },
    {
      $set: {
        accessTokenEnc: encrypt(String(tok.access_token)),
        refreshTokenEnc: encrypt(String(tok.refresh_token ?? "")),
        expiresAt,
        scope: String(tok.scope ?? ""),
      },
    },
    { upsert: true },
  );
}

async function getAccessToken(discordId: string): Promise<string> {
  const doc = await tokenModel().findOne({ discordId }).lean<CanvaTokenDoc | null>();
  if (!doc) {
    throw new Error("اربط حساب Canva أولاً من + ← Connectors ثم أعد المحاولة");
  }
  if (Date.now() < doc.expiresAt - 5_000) {
    return decrypt(doc.accessTokenEnc);
  }
  // Refresh
  const refreshToken = decrypt(doc.refreshTokenEnc);
  const tok = await tokenForm({ grant_type: "refresh_token", refresh_token: refreshToken });
  await saveTokens(discordId, tok);
  return String(tok.access_token);
}

/** Connection status for the Connectors sheet (no secrets in the payload). */
export async function getCanvaStatus(discordId: string): Promise<{
  configured: boolean;
  connected: boolean;
  scope?: string;
}> {
  if (!isCanvaConfigured()) return { configured: false, connected: false };
  const doc = await tokenModel().findOne({ discordId }).lean<CanvaTokenDoc | null>();
  if (!doc) return { configured: true, connected: false };
  return { configured: true, connected: true, scope: doc.scope || undefined };
}

export async function disconnectCanva(discordId: string): Promise<void> {
  await tokenModel().deleteOne({ discordId });
}

export function buildAuthorizeRedirect(req: any, discordId: string): string {
  const redirectUri = `${publicBaseUrl(req)}/api/canva/oauth/callback`;
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: CANVA_SCOPES.join(" "),
    state: signCanvaState(discordId),
  });
  return `${CANVA_AUTHORIZE}?${params.toString()}`;
}

export async function completeCanvaConnect(discordId: string, code: string, req: any): Promise<void> {
  const redirectUri = `${publicBaseUrl(req)}/api/canva/oauth/callback`;
  const tok = await tokenForm({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });
  await saveTokens(discordId, tok);
  // Best-effort: record the Canva user id for diagnostics.
  try {
    const res = await fetch(`${CANVA_API}/users/me`, {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    });
    if (res.ok) {
      const me = await res.json().catch(() => null) as any;
      const canvaUserId = String(me?.user?.id ?? me?.id ?? "");
      if (canvaUserId) {
        await tokenModel().updateOne({ discordId }, { $set: { canvaUserId } });
      }
    }
  } catch { /* diagnostics only */ }
}

/* ── REST helpers ───────────────────────────────────────────────────────── */

async function canvaFetch(
  discordId: string,
  path: string,
  init: RequestInit = {},
): Promise<any> {
  const token = await getAccessToken(discordId);
  const res = await fetch(`${CANVA_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text.slice(0, 400) };
  }
  if (!res.ok) {
    const details = json?.error?.message ?? json?.message ?? json?.raw ?? "";
    throw new Error(`Canva API (HTTP ${res.status}): ${String(details).slice(0, 300) || "فشل غير معروف"}`);
  }
  return json;
}

async function pollJob(
  discordId: string,
  path: string,
  field: string,
  timeoutMs = 60_000,
): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1_200));
    const wrap = await canvaFetch(discordId, path);
    const job = wrap?.job ?? wrap;
    if (job?.status === "success") return job;
    if (job?.status === "failed") {
      const err = job?.error?.message ?? "فشل التجهيز في Canva";
      throw new Error(String(err));
    }
  }
  throw new Error("انتهت مهلة انتظار Canva — جرّب مرة أخرى");
}

function editUrlOf(design: any): string {
  return String(design?.urls?.edit_url ?? design?.urls?.view_url ?? "");
}

/* ── Agent-facing operations ────────────────────────────────────────────── */

export async function canvaCreateDesign(
  discordId: string,
  args: { title?: string; designType?: string; width?: number; height?: number },
): Promise<any> {
  const body: any = {};
  if (args.title) body.title = String(args.title).slice(0, 120);
  if (args.width && args.height) {
    body.design_type = { width: Math.round(args.width), height: Math.round(args.height) };
  } else if (args.designType) {
    body.design_type = { type: String(args.designType) };
  }
  const wrap = await canvaFetch(discordId, "/designs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const design = wrap?.design ?? wrap;
  return {
    created: true,
    designId: design?.id,
    title: design?.title ?? args.title ?? "تصميم",
    editUrl: editUrlOf(design),
    viewUrl: design?.urls?.view_url,
    message: "تم إنشاء التصميم — افتح رابط التعديل لتخصيصه أو اطلب تصديره.",
  };
}

export async function canvaGetDesign(discordId: string, designId: string): Promise<any> {
  const wrap = await canvaFetch(discordId, `/designs/${encodeURIComponent(designId)}`);
  const design = wrap?.design ?? wrap;
  return { designId: design?.id, title: design?.title, editUrl: editUrlOf(design), design };
}

export async function canvaListDesigns(
  discordId: string,
  args: { query?: string; continuation?: string },
): Promise<any> {
  const qs = new URLSearchParams();
  if (args.query) qs.set("query", args.query);
  if (args.continuation) qs.set("continuation", args.continuation);
  const wrap = await canvaFetch(discordId, `/designs${qs.size ? `?${qs}` : ""}`);
  const designs = Array.isArray(wrap?.designs) ? wrap.designs : [];
  return {
    count: designs.length,
    continuation: wrap?.continuation ?? undefined,
    designs: designs.slice(0, 12).map((d: any) => ({
      id: d.id,
      title: d.title,
      editUrl: editUrlOf(d),
      updatedAt: d.updated_at,
    })),
  };
}

export async function canvaListBrandTemplates(
  discordId: string,
  args: { query?: string; continuation?: string },
): Promise<any> {
  const qs = new URLSearchParams();
  if (args.query) qs.set("query", args.query);
  if (args.continuation) qs.set("continuation", args.continuation);
  const wrap = await canvaFetch(discordId, `/brand-templates${qs.size ? `?${qs}` : ""}`);
  const items = Array.isArray(wrap?.items) ? wrap.items : Array.isArray(wrap?.brand_templates) ? wrap.brand_templates : [];
  return {
    count: items.length,
    continuation: wrap?.continuation ?? undefined,
    templates: items.slice(0, 12).map((t: any) => ({ id: t.id, title: t.title, updatedAt: t.updated_at })),
  };
}

export async function canvaGetBrandTemplateDataset(
  discordId: string,
  brandTemplateId: string,
): Promise<any> {
  const wrap = await canvaFetch(
    discordId,
    `/brand-templates/${encodeURIComponent(brandTemplateId)}/dataset`,
  );
  const dataset = wrap?.dataset ?? wrap;
  return { brandTemplateId, dataset };
}

/** Autofill a brand template. `data` values may be plain strings (text),
 *  { text } , { assetId } or Canva-shaped { type, text|asset_id }. */
export async function canvaAutofill(
  discordId: string,
  args: { brandTemplateId: string; data: Record<string, any>; title?: string },
): Promise<any> {
  const norm: Record<string, any> = {};
  for (const [k, v] of Object.entries(args.data ?? {})) {
    if (v == null) continue;
    if (typeof v === "string") {
      norm[k] = { type: "text", text: v };
    } else if (typeof v === "object") {
      const anyV = v as any;
      if (anyV.assetId || anyV.asset_id) {
        norm[k] = { type: "image", asset_id: anyV.assetId ?? anyV.asset_id };
      } else {
        norm[k] = { type: "text", text: String(anyV.text ?? "") };
      }
    }
  }
  const body: any = {
    brand_template_id: args.brandTemplateId,
    data: norm,
  };
  if (args.title) body.title = String(args.title).slice(0, 120);
  await canvaFetch(discordId, "/autofill", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const job = await pollJob(discordId, "/autofill/jobs", "job");
  const designId = job?.results?.design_id ?? job?.result?.design_id;
  if (!designId) {
    return { filled: true, message: "تمت التعبئة لكن بدون معرف تصميم — اعرض التصاميم بـ canva_list_designs" };
  }
  const designInfo = await canvaGetDesign(discordId, designId).catch(() => null);
  return {
    filled: true,
    designId,
    title: designInfo?.title ?? args.title ?? "تصميم معبأ",
    editUrl: designInfo?.editUrl,
    message: "تم تعبئة القالب وإنشاء تصميم جديد — الرابط جاهز.",
  };
}

export async function canvaUploadAssetFromUrl(
  discordId: string,
  args: { url: string; name?: string },
): Promise<any> {
  const imgRes = await fetch(args.url);
  if (!imgRes.ok) {
    throw new Error(`تعذر تحميل الصورة من الرابط (HTTP ${imgRes.status})`);
  }
  const buf = Buffer.from(await imgRes.arrayBuffer());
  if (buf.length > 20 * 1024 * 1024) {
    throw new Error("حجم الصورة يتجاوز حد Canva (20MB)");
  }
  const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/png";
  const name = (args.name ?? "asset").replace(/[^a-zA-Z0-9._ -]+/g, "").slice(0, 60) || "asset";
  const wrap = await canvaFetch(discordId, "/assets", {
    method: "POST",
    headers: {
      "Content-Type": mime,
      "Asset-Name": encodeURIComponent(name),
    },
    body: new Uint8Array(buf),
  });
  const jobId = wrap?.job?.id ?? wrap?.id;
  const assetId0 = wrap?.job?.asset_id ?? wrap?.asset_id;
  let assetId = assetId0;
  if (!assetId && jobId) {
    const job = await pollJob(discordId, `/assets/${encodeURIComponent(jobId)}`, "job");
    assetId = job?.asset_id ?? assetId0;
  }
  if (!assetId) throw new Error("تعذر استخراج معرف الأصل من Canva");
  return {
    uploaded: true,
    assetId,
    name,
    message: "تم رفع الصورة إلى Canva — استخدم assetId في حقول الصور عند التعبئة.",
  };
}

const EXPORT_FORMATS = new Set([
  "png", "jpg", "jpeg", "pdf", "pdf_standard", "pdf_document",
  "gif", "mp4", "webp", "svg", "pptx",
]);

export async function canvaExportDesign(
  discordId: string,
  args: { designId: string; format?: string; width?: number; height?: number; pages?: number[] },
): Promise<any> {
  const fmtRaw = String(args.format ?? "png").toLowerCase();
  if (!EXPORT_FORMATS.has(fmtRaw)) {
    throw new Error(`صيغة التصدير غير مدعومة (${fmtRaw}) — المتاح: png, jpg, pdf, gif, mp4, webp, svg, pptx`);
  }
  const type = fmtRaw === "jpeg" ? "jpg" : fmtRaw;
  const format: any = { type };
  if (args.width) format.width = Math.round(args.width);
  if (args.height) format.height = Math.round(args.height);
  if (args.pages?.length) format.pages = args.pages.slice(0, 10);
  const wrap = await canvaFetch(discordId, "/exports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ design_id: args.designId, format }),
  });
  const jobId = wrap?.job?.id ?? wrap?.id;
  if (!jobId) throw new Error("لم يبدأ التصدير في Canva — تحقق من معرف التصميم");
  const job = await pollJob(discordId, `/exports/${encodeURIComponent(jobId)}`, "job");
  const urls: string[] = Array.isArray(job?.urls) ? job.urls : [];
  if (!urls.length) throw new Error("انتهى التصدير بدون روابط — حاول مرة أخرى");
  return {
    exported: true,
    designId: args.designId,
    format: type,
    urls,
    message: type === "mp4" || type === "gif"
      ? "جاهز — روابط تحميل الفيديو/المتحرك أدناه."
      : "جاهز — رابط تحميل الملف أدناه (صالح لفترة محدودة من Canva).",
  };
}
