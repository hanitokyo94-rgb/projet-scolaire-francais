/**
 * Stored image URL resolver — fixes dead Cloudflare R2 presigned links.
 *
 * Problem: banner/news artwork used to be saved as R2 *presigned* URLs
 * (X-Amz-Expires ≤ 7 days). Once the signature expires the link dies even
 * though the object still exists in the bucket.
 *
 * Fix (per spec):
 *  · DB stores a DURABLE canonical form (public URL when S3_PUBLIC_URL is
 *    configured, otherwise the unsigned canonical R2 REST path).
 *  · At READ time (every feed/list fetch) any R2 URL is re-signed fresh via
 *    @aws-sdk/s3-request-presigner, so viewers always get a live link.
 *
 * Non-R2 URLs (external CDNs, local /api/... paths) are returned untouched.
 */
import { getObjectStorage } from "./object-storage.js";
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();

const R2_HOST_SUFFIX = "r2.cloudflarestorage.com";

/** Extract the object key from any R2 URL form (presigned, canonical, path-style). */
export function extractR2Key(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (!u.hostname.endsWith(R2_HOST_SUFFIX)) return null;
    // pathname: "/<bucket>/<key...>" (path-style) — bucket may equal S3_BUCKET.
    const bucket = process.env.S3_BUCKET || "";
    let key = decodeURIComponent(u.pathname.replace(/^\/+/, ""));
    if (bucket && key.startsWith(`${bucket}/`)) {
      key = key.slice(bucket.length + 1);
    }
    return key || null;
  } catch {
    return null;
  }
}

/**
 * Durable, signature-free canonical URL for an object key.
 * Prefers S3_PUBLIC_URL (custom domain / public bucket) when configured;
 * otherwise returns the unsigned canonical R2 REST path — safe to persist.
 */
export function canonicalObjectUrl(key: string): string {
  const pub = process.env.S3_PUBLIC_URL;
  if (pub) return `${pub.replace(/\/$/, "")}/${key}`;
  const endpoint = (process.env.S3_ENDPOINT || "").replace(/\/$/, "");
  const bucket = process.env.S3_BUCKET || "";
  const base = endpoint.endsWith(`/${bucket}`)
    ? endpoint
    : `${endpoint}/${bucket}`;
  return `${base}/${key}`;
}

/**
 * Resolve a stored imageUrl for DISPLAY:
 *  · empty        → undefined
 *  · R2 URL       → same-origin proxy route /api/media/news-image?key=...
 *                   (server streams the object — no CORS, no expiring
 *                   signatures in the client, works behind any firewall;
 *                   the object key is validated + re-signed server-side)
 *  · anything else→ untouched
 */
export function resolveStoredImageUrlSync(
  rawUrl?: string | null
): string | undefined {
  const value = (rawUrl || "").trim();
  if (!value) return undefined;

  // Local app-served assets and external CDNs pass through untouched.
  if (value.startsWith("/")) return value;
  if (!value.includes(R2_HOST_SUFFIX)) return value;

  const key = extractR2Key(value);
  if (!key) return value;

  return `/api/media/news-image?key=${encodeURIComponent(key)}`;
}

/** Async alias kept for API compatibility. */
export async function resolveStoredImageUrl(
  rawUrl?: string | null
): Promise<string | undefined> {
  return resolveStoredImageUrlSync(rawUrl);
}

/** Fire-and-forget variant for mapping lists. */
export async function resolveStoredImageUrls<T extends { imageUrl?: string }>(
  items: T[]
): Promise<T[]> {
  return Promise.all(
    items.map(async (item) => ({
      ...item,
      imageUrl: await resolveStoredImageUrl(item.imageUrl),
    }))
  );
}
