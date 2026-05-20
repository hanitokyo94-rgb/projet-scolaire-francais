/**
 * Object Storage Wrapper — Phase 8, Cloud DB Migration
 * S3-compatible (AWS S3 or MinIO) via @aws-sdk/client-s3.
 *
 * Usage:
 *   const store = getObjectStorage();
 *   await store.put("transcripts/123.html", htmlBuffer, "text/html");
 *   const url = await store.presignGet("transcripts/123.html");
 */
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();

export interface ObjectStorage {
  /** Upload a buffer/string under key. */
  put(key: string, body: Buffer | string, contentType?: string): Promise<void>;
  /** Download a key as Buffer. */
  get(key: string): Promise<Buffer>;
  /** Generate a pre-signed GET URL valid for `ttlSeconds` (default 3600). */
  presignGet(key: string, ttlSeconds?: number): Promise<string>;
  /** Delete an object. */
  delete(key: string): Promise<void>;
  /** List keys with optional prefix. */
  list(prefix?: string): Promise<string[]>;
}

let _instance: ObjectStorage | null = null;

function makeS3Storage(): ObjectStorage | null {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket   = process.env.S3_BUCKET;
  const accessKey = process.env.S3_ACCESS_KEY;
  const secretKey = process.env.S3_SECRET_KEY;

  if (!bucket || !accessKey || !secretKey) return null;

  // Dynamically import to avoid hard dep if not installed
  let S3Client: any, PutObjectCommand: any, GetObjectCommand: any,
    DeleteObjectCommand: any, ListObjectsV2Command: any, getSignedUrl: any;

  try {
    ({ S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command }
      = require("@aws-sdk/client-s3"));
    ({ getSignedUrl } = require("@aws-sdk/s3-request-presigner"));
  } catch {
    return null; // SDK not installed yet
  }

  const client = new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
  });

  return {
    async put(key, body, contentType = "application/octet-stream") {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: key,
        Body: typeof body === "string" ? Buffer.from(body, "utf-8") : body,
        ContentType: contentType,
      }));
      log.info({ key, contentType }, "s3_put");
    },

    async get(key) {
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const stream = res.Body as NodeJS.ReadableStream;
      return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        stream.on("data", (c: Buffer) => chunks.push(c));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });
    },

    async presignGet(key, ttlSeconds = 3600) {
      return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: ttlSeconds });
    },

    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      log.info({ key }, "s3_delete");
    },

    async list(prefix = "") {
      const res = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
      return (res.Contents ?? []).map((o: { Key?: string }) => o.Key ?? "").filter(Boolean);
    },
  };
}

/** Returns a no-op storage when S3 is not configured. */
function makeNullStorage(): ObjectStorage {
  const warn = (method: string) => log.warn({ method }, "object_storage_not_configured");
  return {
    async put(key) { warn("put"); log.debug({ key }, "noop_s3_put"); },
    async get(key) { warn("get"); throw new Error(`S3 not configured — cannot get ${key}`); },
    async presignGet(key) { warn("presignGet"); return `http://localhost/noop/${key}`; },
    async delete(key) { warn("delete"); log.debug({ key }, "noop_s3_delete"); },
    async list() { warn("list"); return []; },
  };
}

export function getObjectStorage(): ObjectStorage {
  if (!_instance) {
    _instance = makeS3Storage() ?? makeNullStorage();
  }
  return _instance;
}

/** Singleton reset (for testing). */
export function resetObjectStorage(): void {
  _instance = null;
}
