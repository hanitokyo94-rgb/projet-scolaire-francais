import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = Router();

const CATEGORY_MAP: Record<string, string> = {
  welcome: "uploads/welcome",
  tickets: "uploads/tickets",
  gallery: "uploads/gallery",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const category = (req.body.category as string) || "";
    const subDir = CATEGORY_MAP[category] || "uploads";
    const fullPath = path.join(process.cwd(), subDir);
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
    }
    cb(null, fullPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

router.post("/api/upload", upload.single("file"), (req, res) => {
  const r = req as any;
  if (!r.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }
  const relativePath = path.relative(process.cwd(), r.file.path);
  res.json({ url: "/" + relativePath, path: r.file.path });
});

export default router;
