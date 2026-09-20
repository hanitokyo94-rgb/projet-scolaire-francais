import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { getObjectStorage } from "./object-storage.js";
import { requireAuth, requireGuildAccess } from "../routes/helpers.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";

const router = Router();

const CATEGORY_MAP: Record<string, string> = {
  welcome: "uploads/welcome",
  tickets: "uploads/tickets",
  gallery: "uploads/gallery",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Multer runs before the route handler, so its errors must be converted to JSON
// explicitly; otherwise the browser receives an HTML error page and the shared
// uploader only reports a generic failure.
const uploadSingle = (req: any, res: any, next: any) => {
  upload.single("file")(req, res, (error: any) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Maximum image size is 10MB" });
    }
    return res.status(400).json({ error: error.message || "Invalid image upload" });
  });
};

// Guild access check that runs AFTER multer has parsed the multipart body.
// `requireGuildAccess` reads `req.body.guildId`, which stays undefined until
// multer processes the form-data — checking before it made every device
// upload fail with "Missing guildId". When no guildId is supplied at all
// (uploads from non-guild surfaces) the upload is still allowed; it simply
// won't be recorded in any guild's image library.
const guildAccessAfterBody = (req: any, res: any, next: any) => {
  const guildId = req.params.guildId || req.body?.guildId || (req.query?.guildId as string);
  if (!guildId) return next();
  return requireGuildAccess(req, res, next);
};

// Order matters: auth → multer (parses form-data incl. guildId) → guild check.
router.post("/api/upload", requireAuth, uploadSingle, guildAccessAfterBody, async (req, res) => {
  try {
    const r = req as any;
    if (!r.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const category = (req.body.category as string) || "";
    const guildId = (req.body.guildId as string) || "";
    const subDir = CATEGORY_MAP[category] || "uploads";
    
    // SECURITY: strictly validate image MIME types and extensions
    const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
    const ALLOWED_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
    const ext = path.extname(r.file.originalname).toLowerCase();

    if (!ALLOWED_MIMES.has(r.file.mimetype) || !ALLOWED_EXTS.has(ext)) {
      return res.status(400).json({ error: "Only valid image files (PNG, JPEG, WebP, GIF) are allowed" });
    }

    // Generate unique filename
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const filename = uniqueSuffix + ext;
    const key = `${subDir}/${filename}`;

    const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
    let url = "";
    let finalPath = "";

    if (isS3Configured) {
      const storage = getObjectStorage();
      await storage.put(key, r.file.buffer, r.file.mimetype);

      // Prefer a configured public URL; otherwise return a signed URL that the
      // browser can actually open even when the bucket is private.
      if (process.env.S3_PUBLIC_URL) {
        url = `${process.env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
      } else {
        url = await storage.presignGet(key, 60 * 60 * 24);
      }
      finalPath = key;
    } else {
      // Local fallback
      const fullPath = path.join(process.cwd(), subDir);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
      }
      const filePath = path.join(fullPath, filename);
      fs.writeFileSync(filePath, r.file.buffer);

      const relativePath = path.relative(process.cwd(), filePath);
      url = "/" + relativePath.replace(/\\/g, "/");
      finalPath = filePath;
    }

    // Save image metadata if guildId is provided
    if (guildId) {
      try {
        const doc = await pgJsonDocuments.getOrDefault("guild_images", guildId, { images: [] }) as { images: any[] };
        doc.images.push({
          url,
          name: r.file.originalname || filename,
          category: category || "general",
          uploadedAt: new Date().toISOString(),
        });
        await pgJsonDocuments.save("guild_images", guildId, doc);
      } catch (err) {
        console.error("Failed to save image metadata:", err);
      }
    }

    return res.json({
      url,
      path: finalPath,
      success: true
    });
  } catch (error: any) {
    console.error("Upload error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/api/upload/guild/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
  try {
    const { guildId } = req.params;
    const doc = await pgJsonDocuments.getOrDefault("guild_images", guildId, { images: [] }) as { images: any[] };
    res.json(doc);
  } catch (error) {
    console.error("Failed to fetch guild images:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/api/upload/guild/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
  try {
    const { guildId } = req.params;
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: "url is required" });
    }
    const doc = await pgJsonDocuments.getOrDefault("guild_images", guildId, { images: [] }) as { images: any[] };
    doc.images = doc.images.filter((img: any) => img.url !== url);
    await pgJsonDocuments.save("guild_images", guildId, doc);
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to delete guild image:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
