#!/usr/bin/env node
// Fast line-of-code counter. Usage: node scripts/loc.js [rootDir]
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(process.argv[2] || ".");

const IGNORE_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "coverage", ".next",
  ".cache", "uploads", "archive", "backups", ".VSCodeCounter",
  ".husky", "public",
]);

const CODE_EXT = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".json", ".css", ".scss", ".html", ".md", ".sh",
  ".yml", ".yaml", ".sql", ".env",
]);

const stats = new Map(); // ext -> { files, lines }
let totalFiles = 0;
let totalLines = 0;

function countLines(file) {
  let lines = 0;
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(1 << 16);
  let bytes, lastByte = 10;
  try {
    while ((bytes = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      for (let i = 0; i < bytes; i++) if (buf[i] === 10) lines++;
      lastByte = buf[bytes - 1];
    }
  } finally {
    fs.closeSync(fd);
  }
  if (lastByte !== 10) lines++; // count last line without trailing newline
  return lines;
}

function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (IGNORE_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name));
    } else if (e.isFile()) {
      const ext = path.extname(e.name).toLowerCase();
      if (!CODE_EXT.has(ext)) continue;
      const full = path.join(dir, e.name);
      let lines;
      try {
        lines = countLines(full);
      } catch {
        continue;
      }
      const s = stats.get(ext) || { files: 0, lines: 0 };
      s.files++;
      s.lines += lines;
      stats.set(ext, s);
      totalFiles++;
      totalLines += lines;
    }
  }
}

const t0 = Date.now();
walk(ROOT);
const ms = Date.now() - t0;

const rows = [...stats.entries()].sort((a, b) => b[1].lines - a[1].lines);
const pad = (s, n) => String(s).padEnd(n);
const padN = (s, n) => String(s).padStart(n);

console.log(`\nLines of Code — ${ROOT}\n`);
console.log(`${pad("EXT", 8)}${padN("FILES", 8)}${padN("LINES", 12)}`);
console.log("-".repeat(28));
for (const [ext, s] of rows) {
  console.log(`${pad(ext, 8)}${padN(s.files, 8)}${padN(s.lines.toLocaleString(), 12)}`);
}
console.log("-".repeat(28));
console.log(`${pad("TOTAL", 8)}${padN(totalFiles, 8)}${padN(totalLines.toLocaleString(), 12)}`);
console.log(`\nScanned in ${ms}ms\n`);
