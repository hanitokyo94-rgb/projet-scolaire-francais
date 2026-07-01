import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { getObjectStorage } from "./object-storage.js";
import { requireAuth } from "../routes/helpers.js";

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

router.post("/api/upload", requireAuth, upload.single("file"), async (req, res) => {
  try {
    const r = req as any;
    if (!r.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const category = (req.body.category as string) || "";
    const subDir = CATEGORY_MAP[category] || "uploads";
    
    // Generate unique filename
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const filename = uniqueSuffix + path.extname(r.file.originalname);
    const key = `${subDir}/${filename}`;

    const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);

    if (isS3Configured) {
      const storage = getObjectStorage();
      await storage.put(key, r.file.buffer, r.file.mimetype);

      // Construct S3 public URL
      let url = "";
      if (process.env.S3_PUBLIC_URL) {
        url = `${process.env.S3_PUBLIC_URL}/${key}`;
      } else {
        url = `/${key}`;
      }

      return res.json({
        url,
        path: key,
        success: true
      });
    } else {
      // Local fallback
      const fullPath = path.join(process.cwd(), subDir);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
      }
      const filePath = path.join(fullPath, filename);
      fs.writeFileSync(filePath, r.file.buffer);

      const relativePath = path.relative(process.cwd(), filePath);
      const url = "/" + relativePath.replace(/\\/g, "/");

      return res.json({
        url,
        path: filePath,
        success: true
      });
    }
  } catch (error: any) {
    console.error("Upload error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
