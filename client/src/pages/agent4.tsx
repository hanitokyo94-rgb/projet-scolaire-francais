import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import {
  ArrowUp, Plus, MessageSquare, Trash2, Menu, X, Copy, Check,
  ChevronRight, ChevronLeft, ImagePlus, ChevronDown, FolderOpen, Play, Square,
  FileCode, Eye, RefreshCw, Terminal, KeyRound, Folder, AlertTriangle,
  Wrench, Database, Mic, RotateCcw, Settings, User, Trash, MoveRight,
  PackagePlus, RotateCw, MonitorPlay, Sparkles, ListChecks, Layers, Volume2, Loader2,
  Smartphone, Tablet, Monitor, Maximize2, Paintbrush, ClipboardCopy, Code2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getSession } from "@/lib/auth";
import droxLogo from "./drox.png";

// ── Types ──────────────────────────────────────────────────────────────────────
interface AttachedImage { base64: string; mimeType: string; preview: string; }
interface ChatMessage { id: string; role: "user" | "assistant"; content: string; images?: AttachedImage[]; ts: number; }
interface Conversation { id: string; title: string; messages: ChatMessage[]; createdAt: number; updatedAt: number; fileCount?: number; }
interface ProjectFile {
  name: string; relativePath: string; size: number; lines: number;
  ext: string; modified: number; isDir: boolean;
}

// ── Crash-recovery key (transient, not conversations) ──────────────────────────
const PENDING_KEY = "agent4_pending";
function genId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
function titleFromMsg(m: string) { return m.slice(0, 44) + (m.length > 44 ? "…" : ""); }

// ── Server sync ────────────────────────────────────────────────────────────────
async function saveChatToServer(conv: Conversation, userId: string) {
  try {
    await fetch("/api/agent4/save-chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId: conv.id, title: conv.title, messages: conv.messages }),
    });
  } catch {}
}

async function saveFilesToServer(
  chatId: string,
  files: { filename: string; code: string; lang: string }[],
  userId: string
): Promise<{ saved: string[]; skipped: { filename: string; reason: string }[] }> {
  if (!files.length) return { saved: [], skipped: [] };
  try {
    const res = await fetch("/api/agent4/save-files", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId, files }),
    });
    const data = await res.json();
    if (data.skipped?.length) {
      console.warn("[Agent4] Skipped partial overwrites:", data.skipped);
    }
    return { saved: data.saved || [], skipped: data.skipped || [] };
  } catch {
    return { saved: [], skipped: [] };
  }
}

// ── Lang helpers ───────────────────────────────────────────────────────────────
const LANG_FILE: Record<string, string> = {
  js: "index.js", javascript: "index.js", ts: "index.ts", typescript: "index.ts",
  tsx: "App.tsx", jsx: "App.jsx", css: "styles.css", scss: "styles.scss",
  html: "index.html", python: "main.py", py: "main.py", json: "config.json",
  bash: "script.sh", sh: "run.sh", sql: "query.sql", rust: "main.rs",
  go: "main.go", java: "Main.java", cpp: "main.cpp", c: "main.c",
  yaml: "config.yaml", yml: "config.yml", md: "README.md", vue: "App.vue",
};
const LANG_COLOR: Record<string, string> = {
  js: "#f7df1e", javascript: "#f7df1e", ts: "#3178c6", typescript: "#3178c6",
  tsx: "#3178c6", jsx: "#61dafb", css: "#264de4", html: "#e34f26",
  python: "#3776ab", py: "#3776ab", json: "#f97316", bash: "#89e051",
  sh: "#89e051", sql: "#e48e00", rust: "#f74c00", go: "#00add8",
};
const getColor = (l: string) => LANG_COLOR[(l || "").toLowerCase()] || "#6b7280";
const getFile = (l: string, i: number) => LANG_FILE[(l || "").toLowerCase()] || (l ? `file${i + 1}.${l}` : `file${i + 1}.txt`);

function fileNameWithoutExt(filename: string): string {
  const base = filename.split("/").pop() || filename;
  const parts = base.split(".");
  if (parts.length > 1) return parts.slice(0, -1).join(".");
  return base;
}

function fileTypeLabel(lang: string): string {
  const e = (lang || "").toLowerCase();
  const codeExts = ['js','ts','jsx','tsx','py','rb','go','java','cpp','c','cs','rs','swift','kt','php','mjs','cjs','sh','bash','javascript','typescript','python','rust'];
  if (codeExts.includes(e)) return `Code · ${e === 'javascript' ? 'JS' : e === 'typescript' ? 'TS' : e === 'python' ? 'PY' : e.toUpperCase()}`;
  if (e === 'md' || e === 'mdx' || e === 'rst') return `Document · MD`;
  if (e === 'json') return 'JSON';
  if (e === 'yaml' || e === 'yml') return 'YAML';
  if (e === 'html') return 'HTML';
  if (e === 'css') return 'Style · CSS';
  if (e === 'scss') return 'Style · SCSS';
  if (e === 'sql') return 'SQL';
  if (lang) return lang.toUpperCase();
  return 'Text';
}

function detectDiff(code: string): boolean {
  const lines = code.split("\n").filter(l => l.trim());
  const diffLines = lines.filter(l => l.startsWith("+") || l.startsWith("-"));
  return diffLines.length >= 2 && diffLines.length >= lines.length * 0.15;
}

function parseDiffStats(code: string): { added: number; removed: number } {
  const lines = code.split("\n");
  const added = lines.filter(l => l.startsWith("+") && !l.startsWith("+++")).length;
  const removed = lines.filter(l => l.startsWith("-") && !l.startsWith("---")).length;
  return { added, removed };
}

function isDiscordBotProject(content: string): boolean {
  const low = content.toLowerCase();
  return (low.includes("discord")) && (
    low.includes("discord.js") || low.includes("discord.py") ||
    low.includes("client.login") || low.includes("bot.run") ||
    low.includes("intents") || low.includes("on_ready") ||
    low.includes("commands.bot") || low.includes("discordclient") ||
    low.includes("discord token") || low.includes("discord_token") ||
    low.includes("client = discord") || low.includes("new client(")
  );
}

function extractFilename(code: string, defaultName: string): string {
  const firstLine = code.split("\n")[0].trim();
  const match = firstLine.match(/\/\/\s*filename:\s*(\S+)/i)
    || firstLine.match(/^#\s*filename:\s*(\S+)/i)
    || firstLine.match(/<!--\s*filename:\s*(\S+)\s*-->/i);
  if (match) return match[1];
  return defaultName;
}

// ── Agent Action types ──────────────────────────────────────────────────────────
interface AgentAction {
  type: "delete" | "rename" | "move" | "install" | "run" | "readConsole" | "replaceInFile";
  paths?: string[];
  oldPath?: string;
  newPath?: string;
  sourcePath?: string;
  destPath?: string;
  packages?: string[];
  manager?: string;
  // replaceInFile fields
  filename?: string;
  oldCode?: string;
  newCode?: string;
}

function extractAgentActions(content: string): AgentAction[] {
  const actions: AgentAction[] = [];
  const re = /```agent-action\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    try { const p = JSON.parse(m[1].trim()); if (p.type) actions.push(p); } catch {}
  }
  return actions;
}

// ── Segment types ──────────────────────────────────────────────────────────────
interface TextSeg { type: "text"; content: string; }
interface CodeSeg { type: "code"; lang: string; code: string; filename: string; }
interface PlanSeg { type: "plan"; items: string[]; }
interface AgentActionSeg { type: "agent-action"; action: AgentAction; raw: string; }
interface PreviewSeg { type: "preview"; port: number; }
type Segment = TextSeg | CodeSeg | PlanSeg | AgentActionSeg | PreviewSeg;

function parsePlan(text: string): { items: string[]; startIdx: number; endIdx: number } | null {
  const lines = text.split("\n");
  const items: string[] = [];
  let startLineIdx = -1, endLineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\d+)[.)]\s+(.+)/);
    if (m) { if (startLineIdx === -1) startLineIdx = i; items.push(m[2].trim()); endLineIdx = i; }
    else if (items.length > 0 && lines[i].trim() !== "") break;
  }
  if (items.length < 2) return null;
  let charPos = 0;
  for (let i = 0; i < startLineIdx; i++) charPos += lines[i].length + 1;
  const startChar = charPos; charPos = 0;
  for (let i = 0; i <= endLineIdx; i++) charPos += lines[i].length + 1;
  return { items, startIdx: startChar, endIdx: charPos - 1 };
}

function parseSegments(text: string, codeIdx = { v: 0 }): Segment[] {
  const segs: Segment[] = [];
  const codeRe = /```([\w+-]*)\r?\n([\s\S]*?)```/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = codeRe.exec(text)) !== null) {
    if (m.index > last) {
      const before = text.slice(last, m.index);
      if (segs.length === 0 && codeIdx.v === 0) {
        const pr = parsePlan(before);
        if (pr) {
          if (pr.startIdx > 0) segs.push({ type: "text", content: before.slice(0, pr.startIdx) });
          segs.push({ type: "plan", items: pr.items });
          const ap = before.slice(pr.endIdx); if (ap.trim()) segs.push({ type: "text", content: ap });
        } else segs.push({ type: "text", content: before });
      } else segs.push({ type: "text", content: before });
    }
    const lang = m[1].trim().toLowerCase() || "text";
    if (lang === "agent-action") {
      try {
        const action = JSON.parse(m[2].trim()) as AgentAction;
        segs.push({ type: "agent-action", action, raw: m[2].trim() });
      } catch { segs.push({ type: "text", content: "" }); }
    } else {
      const realName = extractFilename(m[2], getFile(lang, codeIdx.v));
      segs.push({ type: "code", lang, code: m[2], filename: realName });
      codeIdx.v++;
    }
    last = codeRe.lastIndex;
  }
  if (last < text.length) {
    const rest = text.slice(last);
    if (segs.length === 0 && codeIdx.v === 0) {
      const pr = parsePlan(rest);
      if (pr) {
        if (pr.startIdx > 0) segs.push({ type: "text", content: rest.slice(0, pr.startIdx) });
        segs.push({ type: "plan", items: pr.items });
        const ap = rest.slice(pr.endIdx); if (ap.trim()) segs.push({ type: "text", content: ap });
      } else segs.push({ type: "text", content: rest });
    } else segs.push({ type: "text", content: rest });
  }
  return segs;
}

function extractCodeFiles(content: string): { filename: string; code: string; lang: string }[] {
  const map = new Map<string, { filename: string; code: string; lang: string }>();
  const codeRe = /```([\w+-]*)\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null; let idx = 0;
  while ((m = codeRe.exec(content)) !== null) {
    const lang = m[1].trim().toLowerCase() || "text";
    const code = m[2];
    const filename = extractFilename(code, getFile(lang, idx));
    // Deduplicate: same filename → keep the last version (most up-to-date)
    if (lang !== "text" && lang !== "md" && lang !== "markdown") {
      map.set(filename.toLowerCase(), { filename, code, lang });
    }
    idx++;
  }
  return Array.from(map.values());
}

// ── Detect error keywords in console output ────────────────────────────────────
function isErrorLine(line: string): boolean {
  const low = line.toLowerCase();
  return low.includes("error") || low.includes("exception") || low.includes("traceback") ||
    low.includes("cannot find module") || low.includes("syntaxerror") || low.includes("referenceerror") ||
    low.includes("typeerror") || low.includes("uncaught") || low.includes("failed to") ||
    low.includes("enoent") || low.includes("❌");
}

function isTokenError(line: string): boolean {
  const low = line.toLowerCase();
  // Skip generic JS/JSON syntax errors that happen to contain "token"
  if (low.includes("unexpected token") || low.includes("invalid json") || low.includes("json parse")) return false;
  // Arabic patterns — config / token related
  if (
    line.includes("التوكن مفقود") || line.includes("توكن مفقود") ||
    line.includes("النص الافتراضي") || line.includes("لا يزال النص") ||
    line.includes("توكن غير صحيح") || line.includes("توكن غير صالح") ||
    line.includes("أضف التوكن") || line.includes("أدخل التوكن") ||
    (line.includes("توكن") && (line.includes("config") || line.includes("Config") || line.includes("مفقود") || line.includes("خطأ"))) ||
    (line.includes("config.json") && (line.includes("توكن") || line.includes("token") || line.includes("مفقود") || line.includes("افتراضي")))
  ) return true;
  // English patterns
  return (
    (low.includes("invalid token") && !low.includes("unexpected") && !low.includes("syntax")) ||
    low.includes("missing token") ||
    low.includes("token is required") ||
    low.includes("invalid api key") ||
    low.includes("authentication failed") ||
    low.includes("token not provided") ||
    low.includes("token missing") ||
    (low.includes("discord") && low.includes("token")) ||
    (low.includes("unauthorized") && (low.includes("token") || low.includes("api key"))) ||
    (low.includes("401") && (low.includes("auth") || low.includes("token") || low.includes("key"))) ||
    (low.includes("403") && (low.includes("auth") || low.includes("token") || low.includes("key")))
  );
}

// ── Claude-Style Color Palette ──────────────────────────────────────────────────
const C = {
  bg: "#f5f4ef",           // warm cream
  bgSidebar: "#eeede7",    // sidebar slightly deeper
  bgCard: "#ffffff",        // white cards
  bgUser: "#e8e6e0",        // user bubble warm gray
  bgInput: "#ffffff",       // input box white
  text: "#1a1918",          // near-black warm
  textSec: "#706c67",       // secondary warm gray
  textMuted: "#b0aba4",     // muted warm
  border: "rgba(0,0,0,0.07)",
  borderStrong: "rgba(0,0,0,0.11)",
  accent: "#cc785c",        // Claude coral accent
  accentLight: "#fdf2ee",   // coral tint
  accentHover: "#c06a4e",   // coral hover
} as const;

// ── Animations ─────────────────────────────────────────────────────────────────
const ANIM_CSS = `
  @keyframes a4spin      { to { transform: rotate(360deg) } }
  @keyframes a4dot       { 0%,80%,100%{transform:scale(.65);opacity:.25} 40%{transform:scale(1);opacity:.8} }
  @keyframes a4cur       { 0%,100%{opacity:1} 50%{opacity:0} }
  @keyframes a4pulse     { 0%,100%{opacity:.4} 50%{opacity:1} }
  @keyframes a4bar       { 0%{background-position:0%} 100%{background-position:200%} }
  @keyframes a4fade      { from{opacity:0} to{opacity:1} }
  @keyframes a4msg       { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
  @keyframes a4slideup   { from{opacity:0;transform:translateY(32px)} to{opacity:1;transform:translateY(0)} }
  @keyframes a4scale     { from{opacity:0;transform:scale(.97)} to{opacity:1;transform:scale(1)} }
  @keyframes a4shimmer   { 0%{background-position:-200%} 100%{background-position:200%} }
  @keyframes a4micpulse  { 0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(204,120,92,0.5)} 50%{transform:scale(1.08);box-shadow:0 0 0 8px rgba(204,120,92,0)} }
  @keyframes a4star      { 0%{transform:rotate(0deg)} 100%{transform:rotate(360deg)} }
  @keyframes a4starb     { 0%,100%{opacity:0.6;transform:scale(0.85)} 50%{opacity:1;transform:scale(1)} }
  @keyframes a4ripple    { 0%{transform:scale(1);opacity:.6} 100%{transform:scale(2.2);opacity:0} }
  @keyframes a4floatin   { from{opacity:0;transform:translateY(16px) scale(0.98)} to{opacity:1;transform:translateY(0) scale(1)} }
  @keyframes a4sheetup   { from{transform:translateY(100%)} to{transform:translateY(0)} }
  @keyframes a4sheetfade { from{opacity:0} to{opacity:1} }
  @keyframes a4modelpop  { from{opacity:0;transform:scale(.94) translateY(8px)} to{opacity:1;transform:scale(1) translateY(0)} }
  @keyframes a4voiceblob { 0%,100%{opacity:0.45;transform:scale(0.92)} 50%{opacity:0.75;transform:scale(1.08)} }
  @keyframes a4voiceblob2 { 0%,100%{opacity:0.3;transform:scale(1.1) rotate(0deg)} 50%{opacity:0.55;transform:scale(0.95) rotate(15deg)} }
  * { -webkit-tap-highlight-color: transparent; }
  ::-webkit-scrollbar { width: 0; }
  ::placeholder { color: rgba(112,108,103,0.55); }
  textarea::placeholder { color: rgba(112,108,103,0.55); }
`;

function Spin({ size = 14, color = "#1a1a1a" }: { size?: number; color?: string }) {
  return (
    <>
      <style>{ANIM_CSS}</style>
      <svg width={size} height={size} viewBox="0 0 14 14" fill="none" style={{ animation: "a4spin .9s linear infinite", flexShrink: 0 }}>
        <circle cx="7" cy="7" r="5.5" stroke={color} strokeOpacity=".15" strokeWidth="2" />
        <path d="M7 1.5A5.5 5.5 0 0 1 12.5 7" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    </>
  );
}

function Dots3({ color = "#8a8a8a" }: { color?: string }) {
  return (
    <span className="inline-flex items-center gap-[3px] ml-0.5">
      {[0, 1, 2].map(i => (
        <span key={i} style={{ width: 4, height: 4, borderRadius: "50%", background: color, display: "inline-block", animation: `a4dot 1.3s ease ${i * 0.2}s infinite` }} />
      ))}
    </span>
  );
}

// ── iOS Sheet (base modal — slides up from bottom) ─────────────────────────────
function IOSSheet({ open, onClose, children, title, maxHeight = "82vh", noPadTitle = false }: {
  open: boolean; onClose: () => void; children: React.ReactNode;
  title?: string; maxHeight?: string; noPadTitle?: boolean;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end">
          {/* Blurred backdrop */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
            onClick={onClose}
          />
          {/* Sheet panel */}
          <motion.div
            className="relative w-full flex flex-col"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 38, mass: 0.9 }}
            style={{
              background: C.bg,
              maxHeight,
              borderRadius: "28px 28px 0 0",
              boxShadow: "0 -16px 80px rgba(0,0,0,0.35)",
              overflow: "hidden",
            }}
          >
            {/* Pill handle */}
            <div className="flex justify-center pt-3 pb-2 flex-shrink-0">
              <div className="w-10 h-[4px] rounded-full" style={{ background: "rgba(0,0,0,0.16)" }} />
            </div>
            {/* Title bar */}
            {title && !noPadTitle && (
              <div className="flex items-center justify-between px-5 pt-1 pb-4 flex-shrink-0">
                <span className="text-[18px] font-semibold tracking-tight" style={{ color: C.text }}>{title}</span>
                <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90" style={{ background: "rgba(0,0,0,0.07)" }}>
                  <X className="w-[15px] h-[15px]" style={{ color: C.textSec }} />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ── iOS Code Modal ─────────────────────────────────────────────────────────────
function IOSCodeModal({ open, onClose, code, lang, filename }: {
  open: boolean; onClose: () => void; code: string; lang: string; filename: string;
}) {
  const [copied, setCopied] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const lines = code.trimEnd().split("\n");
  const iconUrl = getLangIconUrl(lang);
  const ext = (filename.split(".").pop() || lang).toUpperCase();
  const isDiff = detectDiff(code);
  const diffStats = isDiff ? parseDiffStats(code) : null;

  const copy = () => {
    navigator.clipboard.writeText(code.trimEnd()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <IOSSheet open={open} onClose={onClose} maxHeight="90vh" noPadTitle>
      {/* Header bar — dark */}
      <div className="flex-shrink-0 flex items-center gap-3 px-4 py-3.5" style={{ background: "#111010", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        {/* Lang icon */}
        <div className="w-9 h-9 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.07)" }}>
          {iconUrl && !iconFailed
            ? <img src={iconUrl} alt={lang} onError={() => setIconFailed(true)} style={{ width: 20, height: 20, objectFit: "contain", filter: "brightness(1.1)" }} />
            : <svg viewBox="0 0 24 24" fill="none" style={{ width: 18, height: 18 }}><path d="M8 6L4 12l4 6" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 6l4 6-4 6" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          }
        </div>
        {/* File info */}
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-semibold truncate" style={{ color: "#f0ede8" }}>{filename}</div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[11px]" style={{ color: "#888" }}>{lines.length} سطر · {ext}</span>
            {isDiff && diffStats && (
              <>
                {diffStats.added > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(34,197,94,0.15)", color: "#4ade80" }}>+{diffStats.added}</span>}
                {diffStats.removed > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(239,68,68,0.12)", color: "#f87171" }}>-{diffStats.removed}</span>}
              </>
            )}
          </div>
        </div>
        {/* Actions */}
        <button onClick={copy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-full text-[12px] font-medium transition-all active:scale-95"
          style={{ background: copied ? "rgba(204,120,92,0.2)" : "rgba(255,255,255,0.1)", color: copied ? "#cc785c" : "#aaa" }}>
          {copied ? <><Check className="w-3.5 h-3.5" /><span>نُسخ</span></> : <><Copy className="w-3.5 h-3.5" /><span>نسخ</span></>}
        </button>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.08)" }}>
          <X className="w-4 h-4" style={{ color: "#888" }} />
        </button>
      </div>
      {/* Code area */}
      <div className="flex-1 overflow-auto" style={{ background: "#0d0c10" }}>
        <pre style={{ margin: 0, padding: "20px 16px", fontFamily: "'JetBrains Mono','Fira Code','Menlo',monospace", fontSize: 13, lineHeight: 1.7, direction: "ltr", textAlign: "left", minHeight: "100%" }}>
          {lines.map((line, i) => {
            const isAdded = isDiff && line.startsWith("+") && !line.startsWith("+++");
            const isRemoved = isDiff && line.startsWith("-") && !line.startsWith("---");
            return (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", background: isAdded ? "rgba(34,197,94,0.1)" : isRemoved ? "rgba(239,68,68,0.1)" : "transparent", borderRadius: 3, marginBottom: 1 }}>
                <span style={{ color: "#3a3a4a", width: 36, flexShrink: 0, userSelect: "none", paddingRight: 12, textAlign: "right", fontSize: 11, paddingTop: 1 }}>{i + 1}</span>
                <span style={{ color: isAdded ? "#4ade80" : isRemoved ? "#f87171" : "#e2e0dc", whiteSpace: "pre-wrap", wordBreak: "break-all", flex: 1 }}>{line}</span>
              </div>
            );
          })}
        </pre>
      </div>
    </IOSSheet>
  );
}

// ── iOS Model Picker ───────────────────────────────────────────────────────────
const MODEL_META = [
  {
    id: "claude",
    label: "Claude Sonnet",
    sub: "4.6 · إبداعي",
    badge: "Anthropic",
    badgeColor: "#d97706",
    desc: "نموذج Anthropic المتطور — ممتاز للكود والتحليل العميق.",
    features: ["🧠 تفكير عميق", "💻 كتابة كود متقدم", "📖 سياق طويل"],
    dot: "#d97706",
  },
  {
    id: "gpt5-codex",
    label: "GPT-5.3 Codex",
    sub: "الأقوى للكود",
    badge: "شائع",
    badgeColor: "#10b981",
    desc: "متخصص في الكود — ينشئ مشاريع كاملة بجودة استثنائية.",
    features: ["⚡ سرعة فائقة", "🚀 مشاريع كاملة", "🎯 دقة عالية"],
    dot: "#10b981",
  },
  {
    id: "kimi-k2",
    label: "Kimi K2.5",
    sub: "متوازن",
    badge: "Moonshot",
    badgeColor: "#6366f1",
    desc: "نموذج متوازن بين السرعة والذكاء — مثالي للمهام اليومية.",
    features: ["🔄 متعدد الأغراض", "💡 ذكي وسريع", "🌐 متعدد اللغات"],
    dot: "#6366f1",
  },
  {
    id: "grok-4",
    label: "Grok 4.1 Fast",
    sub: "xAI · سريع",
    badge: "xAI",
    badgeColor: "#f43f5e",
    desc: "من xAI — استجابة فورية مع إمكانيات متطورة.",
    features: ["⚡ أسرع استجابة", "🎭 إبداعي", "🔥 تحليل فوري"],
    dot: "#f43f5e",
  },
] as const;

function IOSModelPicker({ open, onClose, selected, onChange }: {
  open: boolean; onClose: () => void;
  selected: DroxModelId; onChange: (id: DroxModelId) => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end">
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
            onClick={onClose}
          />
          <motion.div
            className="relative w-full"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 38, mass: 0.9 }}
            style={{ background: "#f2f2f7", borderRadius: "22px 22px 0 0", boxShadow: "0 -12px 60px rgba(0,0,0,0.2)", overflow: "hidden", paddingBottom: "max(env(safe-area-inset-bottom,0px),16px)" }}
          >
            {/* Pill */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full" style={{ background: "rgba(0,0,0,0.18)" }} />
            </div>
            {/* Title */}
            <div className="px-5 pt-2 pb-4">
              <h2 className="text-[18px] font-bold" style={{ color: "#1c1c1e" }}>Drox</h2>
            </div>
            {/* Model list */}
            <div className="rounded-2xl mx-4 overflow-hidden mb-4" style={{ background: "#fff" }}>
              {MODEL_META.map((m, i) => {
                const isSelected = m.id === selected;
                return (
                  <div key={m.id}>
                    {i > 0 && <div className="h-px ml-4" style={{ background: "rgba(0,0,0,0.06)" }} />}
                    <button
                      onClick={() => { onChange(m.id as DroxModelId); onClose(); }}
                      data-testid={`model-card-${m.id}`}
                      className="w-full flex items-center gap-4 px-4 py-3.5 text-right transition-all active:bg-gray-50"
                    >
                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-[16px] font-semibold" style={{ color: "#1c1c1e" }}>{m.label}</div>
                        <div className="text-[14px] mt-0.5" style={{ color: "#8e8e93" }}>{m.sub}</div>
                      </div>
                      {isSelected && (
                        <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#007aff" }}>
                          <Check className="w-4 h-4" style={{ color: "#fff" }} />
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            {/* Upgrade row */}
            <div className="rounded-2xl mx-4 overflow-hidden" style={{ background: "#fff" }}>
              <div className="flex items-center gap-4 px-4 py-3.5">
                <div className="flex-1 min-w-0 text-right">
                  <div className="text-[15px] font-semibold" style={{ color: "#1c1c1e" }}>الترقية إلى Drox Pro</div>
                  <div className="text-[13px] mt-0.5" style={{ color: "#8e8e93" }}>احصل على النماذج المتقدمة</div>
                </div>
                <button className="text-[15px] font-semibold flex-shrink-0" style={{ color: "#007aff" }}>ترقية</button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ── Step type detection ────────────────────────────────────────────────────────
type StepType = "file" | "run" | "think" | "install" | "edit" | "search";

function getStepType(text: string): StepType {
  const t = text.toLowerCase();
  if (t.includes("تشغيل") || t.includes("run") || t.includes("start") || t.includes("تنفيذ")) return "run";
  if (t.includes("تثبيت") || t.includes("install") || t.includes("npm") || t.includes("تحميل") || t.includes("package")) return "install";
  if (t.includes("تحليل") || t.includes("تفكير") || t.includes("فهم") || t.includes("تخطيط") || t.includes("خطة") || t.includes("بناء هيكل")) return "think";
  if (t.includes("تعديل") || t.includes("تحديث") || t.includes("إصلاح") || t.includes("تغيير") || t.includes("تصحيح")) return "edit";
  if (t.includes("بحث") || t.includes("فحص") || t.includes("كونسول") || t.includes("اختبار") || t.includes("check")) return "search";
  return "file";
}

function StepTypeIcon({ type, size = 16, color }: { type: StepType; size?: number; color?: string }) {
  const c = color || C.textSec;
  if (type === "run") return <Play style={{ width: size, height: size, color: c }} />;
  if (type === "install") return <PackagePlus style={{ width: size, height: size, color: c }} />;
  if (type === "think") return <Sparkles style={{ width: size, height: size, color: c }} />;
  if (type === "edit") return <Wrench style={{ width: size, height: size, color: c }} />;
  if (type === "search") return <Terminal style={{ width: size, height: size, color: c }} />;
  // file (default)
  return (
    <svg viewBox="0 0 16 16" fill="none" width={size} height={size}>
      <rect x="2" y="1" width="9" height="13" rx="1.5" stroke={c} strokeWidth="1.3"/>
      <line x1="5" y1="5" x2="8" y2="5" stroke={c} strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="5" y1="7.5" x2="9" y2="7.5" stroke={c} strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="5" y1="10" x2="7" y2="10" stroke={c} strokeWidth="1.2" strokeLinecap="round"/>
      <path d="M9 1v3h3" stroke={c} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function PlanStepList({ items, doneCount, activeIdx, activeFile, isStreaming, codeSegs }: {
  items: string[]; doneCount: number; activeIdx: number; activeFile?: string; isStreaming?: boolean;
  codeSegs?: CodeSeg[];
}) {
  const [openCode, setOpenCode] = useState<{ lang: string; code: string; filename: string } | null>(null);

  function findCode(itemText: string): CodeSeg | null {
    if (!codeSegs?.length) return null;
    for (const seg of codeSegs) {
      const fname = (seg.filename.split("/").pop() || seg.filename).toLowerCase();
      const lower = itemText.toLowerCase();
      if (lower.includes(fname) || lower.includes(seg.filename.toLowerCase())) return seg;
    }
    return null;
  }

  return (
    <>
      <div className="flex flex-col overflow-y-auto" style={{ flex: 1, direction: "rtl" }}>
        {items.map((item, i) => {
          const done = i < doneCount;
          const active = i === activeIdx && !!isStreaming;
          const isLast = i === items.length - 1;
          const stepType = getStepType(item);
          const matchedCode = findCode(item);
          const isClickable = !!matchedCode && done;

          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05, duration: 0.28 }}
              className="relative flex items-start gap-4 px-5 py-3.5"
              style={{ cursor: isClickable ? "pointer" : "default" }}
              onClick={() => isClickable && matchedCode && setOpenCode(matchedCode)}
            >
              {/* Vertical timeline line — from icon center down */}
              {!isLast && (
                <div className="absolute" style={{
                  right: 37, top: 46, bottom: 0, width: 1,
                  background: C.border, zIndex: 0
                }} />
              )}

              {/* Icon container */}
              <div className="flex-shrink-0 w-9 h-9 rounded-2xl flex items-center justify-center relative z-10"
                style={{
                  background: C.bgCard,
                  border: `1.5px solid ${done ? C.borderStrong : C.border}`,
                  boxShadow: done ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
                }}>
                {active
                  ? <Spin size={14} color={C.accent} />
                  : <StepTypeIcon type={stepType} size={15} color={done ? C.text : C.textMuted} />
                }
              </div>

              {/* Text */}
              <div className="flex-1 min-w-0 flex flex-col justify-center" style={{ minHeight: 36 }}>
                <span className="text-[15px] leading-snug"
                  style={{ color: done ? C.text : active ? C.text : C.textMuted, fontWeight: done ? 600 : 500 }}>
                  {item}
                </span>
                {active && activeFile && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <Dots3 color={C.accent} />
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg" style={{ background: C.bgUser, color: C.text }}>{activeFile}</span>
                  </div>
                )}
              </div>

              {/* Chevron for clickable done items */}
              {isClickable && (
                <ChevronLeft className="w-4 h-4 flex-shrink-0 self-center" style={{ color: C.textMuted }} />
              )}
            </motion.div>
          );
        })}
        <div className="h-6" />
      </div>

      {/* Code viewer modal */}
      {openCode && (
        <IOSCodeModal
          open={!!openCode}
          onClose={() => setOpenCode(null)}
          code={openCode.code}
          lang={openCode.lang}
          filename={openCode.filename}
        />
      )}
    </>
  );
}

// ── Plan Card (compact inline pill → opens full summary modal) ─────────────────
function PlanCard({ items, doneCount, activeIdx, activeFile, isStreaming, codeSegs }: {
  items: string[]; doneCount: number; activeIdx: number; activeFile?: string;
  isStreaming?: boolean; codeSegs?: CodeSeg[];
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const total = items.length;
  const allDone = !isStreaming && doneCount >= total;
  const isBuilding = isStreaming && !allDone;

  // Unique step types to show as inline icons (max 3, no duplicates)
  const stepTypes = [...new Set(items.map(getStepType))].slice(0, 3);
  const iconColor = isBuilding ? "#ca8a04" : C.textMuted;

  return (
    <>
      {/* ── Compact inline pill — no background, just icons + label ── */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="my-2"
        style={{ direction: "rtl" }}
      >
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 py-1 transition-all active:scale-[0.96]"
        >
          {/* Step type icons — bare, no background box */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {stepTypes.map((type, i) => (
              <StepTypeIcon key={i} type={type} size={14} color={iconColor} />
            ))}
          </div>

          {/* Label */}
          <span className="text-[13px] font-medium" style={{ color: isBuilding ? "#92400e" : C.textSec }}>
            {isBuilding ? `${doneCount} / ${total} خطوات` : `${total} خطوات`}
          </span>

          {/* Spinning indicator while building */}
          {isBuilding && <Spin size={12} color="#ca8a04" />}

          <ChevronLeft className="w-3 h-3 flex-shrink-0" style={{ color: isBuilding ? "#ca8a04" : C.textMuted }} />
        </button>

        {/* Active file indicator */}
        {isBuilding && activeFile && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="flex items-center gap-1.5 mt-1 px-1"
          >
            <div className="w-1 h-1 rounded-full" style={{ background: C.accent, animation: "a4dot 1.2s ease 0s infinite" }} />
            <span className="text-[11px] font-mono" style={{ color: C.textSec }}>{activeFile}</span>
          </motion.div>
        )}
      </motion.div>

      {/* ── Summary modal (iOS style) ── */}
      <IOSSheet open={modalOpen} onClose={() => setModalOpen(false)} maxHeight="80vh">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-1 pb-4 flex-shrink-0"
          style={{ borderBottom: `1px solid ${C.border}`, direction: "rtl" }}>
          <span className="text-[22px] font-bold tracking-tight"
            style={{ color: C.text, fontFamily: "Georgia,'Times New Roman',serif" }}>
            {allDone ? "الملخص" : "خطة التنفيذ"}
          </span>
          <button onClick={() => setModalOpen(false)}
            className="w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90"
            style={{ background: "rgba(0,0,0,0.07)" }}>
            <X className="w-[15px] h-[15px]" style={{ color: C.textSec }} />
          </button>
        </div>

        {/* Steps list */}
        <PlanStepList
          items={items}
          doneCount={doneCount}
          activeIdx={activeIdx}
          activeFile={activeFile}
          isStreaming={isStreaming}
          codeSegs={codeSegs}
        />
      </IOSSheet>
    </>
  );
}

// ── Options Choice Card (clarifying questions with numbered picks) ─────────────
function OptionsChoiceCard({ items, onSelect, question }: { items: string[]; onSelect: (text: string) => void; question?: string }) {
  const [customText, setCustomText] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (text: string) => {
    if (!text.trim()) return;
    onSelect(text.trim());
  };

  if (dismissed) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.96 }}
      transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
      className="my-4 rounded-3xl overflow-hidden"
      style={{
        background: "#ffffff",
        border: "1.5px solid rgba(0,0,0,0.10)",
        boxShadow: "0 8px 32px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.06)",
        maxWidth: 360,
        direction: "rtl",
      }}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "rgba(0,0,0,0.06)", color: C.textSec }}>
          اختر واحداً
        </span>
        <button
          onClick={() => setDismissed(true)}
          className="w-6 h-6 flex items-center justify-center rounded-full transition-all active:scale-90"
          style={{ background: "rgba(0,0,0,0.07)", color: C.textSec }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Question title */}
      {question && (
        <div className="px-4 pb-3">
          <p className="text-[15px] font-semibold leading-snug" style={{ color: C.text }}>{question}</p>
        </div>
      )}

      {/* Options list */}
      <div style={{ borderTop: "1px solid rgba(0,0,0,0.07)" }}>
        {items.map((item, i) => (
          <button
            key={i}
            onClick={() => submit(item)}
            className="w-full flex items-center gap-3 px-4 py-3.5 text-right transition-all active:bg-gray-50"
            style={{
              borderBottom: i < items.length - 1 ? "1px solid rgba(0,0,0,0.07)" : undefined,
              background: "transparent",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(0,0,0,0.03)")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
          >
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold flex-shrink-0"
              style={{ background: "rgba(0,0,0,0.06)", color: C.text }}
            >
              {i + 1}
            </span>
            <span className="text-[15px] flex-1 text-right leading-snug font-medium" style={{ color: C.text }}>{item}</span>
          </button>
        ))}
      </div>

      {/* Custom answer row */}
      <div
        className="flex items-center gap-2 px-4 py-3"
        style={{ borderTop: "1px solid rgba(0,0,0,0.07)" }}
      >
        <input
          ref={inputRef}
          value={customText}
          onChange={e => setCustomText(e.target.value)}
          onKeyDown={e => e.key === "Enter" && submit(customText)}
          placeholder="اكتب إجابتك الخاصة..."
          className="flex-1 bg-transparent outline-none text-[14px]"
          style={{ color: C.text, direction: "rtl", fontFamily: "inherit" }}
        />
        <AnimatePresence>
          {customText.trim() && (
            <motion.button
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.15 }}
              onClick={() => submit(customText)}
              className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 transition-all active:scale-90"
              style={{ background: C.text, color: "#fff" }}
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ── Devicon URL helper ──────────────────────────────────────────────────────────
function getLangIconUrl(lang: string): string | null {
  const e = (lang || "").toLowerCase();
  const map: Record<string, string> = {
    js: "javascript/javascript-original.svg",
    javascript: "javascript/javascript-original.svg",
    ts: "typescript/typescript-original.svg",
    typescript: "typescript/typescript-original.svg",
    jsx: "react/react-original.svg",
    tsx: "react/react-original.svg",
    py: "python/python-original.svg",
    python: "python/python-original.svg",
    go: "go/go-original.svg",
    java: "java/java-original.svg",
    cpp: "cplusplus/cplusplus-original.svg",
    c: "c/c-original.svg",
    cs: "csharp/csharp-original.svg",
    rs: "rust/rust-plain.svg",
    rust: "rust/rust-plain.svg",
    swift: "swift/swift-original.svg",
    kt: "kotlin/kotlin-original.svg",
    php: "php/php-original.svg",
    html: "html5/html5-original.svg",
    css: "css3/css3-original.svg",
    scss: "sass/sass-original.svg",
    vue: "vuejs/vuejs-original.svg",
    rb: "ruby/ruby-original.svg",
    ruby: "ruby/ruby-original.svg",
    bash: "bash/bash-original.svg",
    sh: "bash/bash-original.svg",
    md: "markdown/markdown-original.svg",
    yaml: "yaml/yaml-original.svg",
    yml: "yaml/yaml-original.svg",
    sql: "mysql/mysql-original.svg",
    json: "nodejs/nodejs-original.svg",
  };
  const p = map[e];
  return p ? `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${p}` : null;
}

// ── File Thumbnail (tilted card stack effect) ───────────────────────────────────
function FileThumbnail({ lang, writing }: { lang: string; writing?: boolean }) {
  const iconUrl = getLangIconUrl(lang);
  const [failed, setFailed] = useState(false);
  const e = (lang || "").toLowerCase();
  const isDoc = ['md','mdx','rst','txt'].includes(e);
  const isCode = !isDoc;

  const FallbackIcon = () => isCode ? (
    <svg viewBox="0 0 24 24" fill="none" style={{ width: 22, height: 22 }}>
      <path d="M8 6L4 12l4 6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 6l4 6-4 6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" style={{ width: 22, height: 22 }}>
      <rect x="4" y="3" width="16" height="18" rx="2" stroke="#ffffff" strokeWidth="1.8"/>
      <path d="M8 8h8M8 12h8M8 16h5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );

  return (
    <div style={{ position: "relative", width: 56, height: 68, flexShrink: 0 }}>
      <div style={{
        position: "absolute", inset: 4, borderRadius: 11,
        background: "#2a2a2a",
        border: "1px solid rgba(255,255,255,0.07)",
        transform: "rotate(-7deg)",
      }} />
      <div style={{
        position: "absolute", inset: 4, borderRadius: 11,
        background: "#1a1a1a",
        border: "1px solid rgba(255,255,255,0.12)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {writing ? (
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#f97316", animation: "a4pulse .9s ease infinite" }} />
        ) : iconUrl && !failed ? (
          <img src={iconUrl} alt={lang} width={24} height={24} onError={() => setFailed(true)} style={{ objectFit: "contain", filter: "brightness(1.1)" }} />
        ) : (
          <FallbackIcon />
        )}
      </div>
    </div>
  );
}

// ── File Card ──────────────────────────────────────────────────────────────────
function FileCard({ lang, code, filename, writing = false }: { lang: string; code: string; filename: string; writing?: boolean }) {
  const [codeOpen, setCodeOpen] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const lines = code.trimEnd().split("\n");
  const displayName = fileNameWithoutExt(filename);
  const ext = (filename.split(".").pop() || lang).toUpperCase();
  const typeLabel = fileTypeLabel(lang);
  const isDiff = !writing && detectDiff(code);
  const diffStats = isDiff ? parseDiffStats(code) : null;
  const iconUrl = getLangIconUrl(lang);
  const accentColor = getColor(lang);

  return (
    <>
      <button
        onClick={() => !writing && setCodeOpen(true)}
        disabled={writing}
        className="w-full text-right my-2.5 transition-all active:scale-[0.98]"
        style={{ animation: "a4msg .35s ease" }}
      >
        <div className="flex items-center gap-3 px-3.5 py-3 rounded-2xl"
          style={{
            background: writing ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.82)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: writing ? `1px solid ${C.border}` : `1px solid rgba(0,0,0,0.09)`,
            boxShadow: writing ? "none" : "0 2px 14px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04)",
            cursor: writing ? "default" : "pointer",
          }}>
          {/* Icon block */}
          <div className="flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: writing ? C.bg : `${accentColor}14` }}>
            {writing ? (
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: C.accent, animation: "a4pulse 1s ease infinite" }} />
            ) : iconUrl && !iconFailed ? (
              <img src={iconUrl} alt={lang} onError={() => setIconFailed(true)} style={{ width: 22, height: 22, objectFit: "contain" }} />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" style={{ width: 18, height: 18 }}>
                <path d="M8 6L4 12l4 6" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M16 6l4 6-4 6" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0" style={{ direction: "rtl" }}>
            <div className="font-semibold truncate text-[14px] leading-snug" style={{ color: C.text, letterSpacing: "-0.1px" }}>
              {writing ? filename : displayName}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              {writing ? (
                <span className="text-[11px] flex items-center gap-1" style={{ color: C.accent }}>
                  <span style={{ animation: "a4pulse .9s ease infinite" }}>●</span> جاري الكتابة...
                </span>
              ) : isDiff ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px]" style={{ color: C.textSec }}>تعديل</span>
                  {diffStats && diffStats.added > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(34,197,94,0.1)", color: "#16a34a" }}>+{diffStats.added}</span>}
                  {diffStats && diffStats.removed > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "rgba(239,68,68,0.08)", color: "#dc2626" }}>-{diffStats.removed}</span>}
                </div>
              ) : (
                <span className="text-[11px]" style={{ color: C.textSec }}>{typeLabel}</span>
              )}
              {!writing && <span className="text-[10px]" style={{ color: C.textMuted }}>· {lines.length} سطر</span>}
            </div>
          </div>

          {/* Right: ext badge + chevron */}
          {!writing && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: `${accentColor}18`, color: accentColor }}>{ext}</span>
              <ChevronRight className="w-4 h-4" style={{ color: C.textMuted }} />
            </div>
          )}
        </div>
      </button>

      {/* iOS Code Modal */}
      <IOSCodeModal open={codeOpen} onClose={() => setCodeOpen(false)} code={code} lang={lang} filename={filename} />
    </>
  );
}

// ── Inline text ────────────────────────────────────────────────────────────────
function IText({ text }: { text: string }) {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i} className="px-1.5 py-0.5 rounded-md text-[12px] mx-0.5" style={{ background: C.bgUser, color: C.text, fontFamily: "'JetBrains Mono',monospace" }}>{p.slice(1, -1)}</code>;
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} style={{ fontWeight: 600, color: C.text }}>{p.slice(2, -2)}</strong>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

// ── Agent Action Card ───────────────────────────────────────────────────────────
function AgentActionCard({ action }: { action: AgentAction }) {
  const [modalOpen, setModalOpen] = useState(false);

  const iconMap: Record<string, React.ReactNode> = {
    delete: <Trash className="w-4 h-4" style={{ color: "#ef4444" }} />,
    rename: <FileCode className="w-4 h-4" style={{ color: "#3b82f6" }} />,
    move: <MoveRight className="w-4 h-4" style={{ color: "#8b5cf6" }} />,
    install: <PackagePlus className="w-4 h-4" style={{ color: "#f97316" }} />,
    run: <MonitorPlay className="w-4 h-4" style={{ color: "#22c55e" }} />,
    readConsole: <Terminal className="w-4 h-4" style={{ color: "#6b7280" }} />,
  };
  const labelMap: Record<string, string> = {
    delete: "حذف ملفات",
    rename: "إعادة تسمية",
    move: "نقل ملف",
    install: "تثبيت حزم",
    run: "تشغيل المشروع",
    readConsole: "قراءة الكونسول",
  };
  let detail = "";
  if (action.type === "delete" && action.paths) detail = action.paths.join(", ");
  else if (action.type === "rename") detail = `${action.oldPath} → ${action.newPath}`;
  else if (action.type === "move") detail = `${action.sourcePath} → ${action.destPath}`;
  else if (action.type === "install") detail = (action.packages || []).join(", ") + (action.manager ? ` (${action.manager})` : "");

  const label = labelMap[action.type] || action.type;

  return (
    <>
      {/* Claude-style yellow action pill — click to see details */}
      <div className="my-2" style={{ direction: "rtl" }}>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all active:scale-95"
          style={{
            background: "rgba(234,179,8,0.09)",
            border: "1.5px solid rgba(234,179,8,0.45)",
            animation: "a4msg .3s ease",
          }}
        >
          {/* Spinning indicator */}
          <svg viewBox="0 0 14 14" width="13" height="13" style={{ animation: "a4spin 1s linear infinite", flexShrink: 0 }}>
            {[0,1,2,3,4,5,6,7].map(seg => (
              <line key={seg} x1="7" y1="2" x2="7" y2="4.5"
                stroke="#ca8a04" strokeWidth="1.6" strokeLinecap="round"
                strokeOpacity={0.2 + seg * 0.1}
                transform={`rotate(${seg * 45} 7 7)`} />
            ))}
          </svg>
          <span className="text-[13px] font-medium" style={{ color: "#92400e" }}>{label}</span>
          <ChevronLeft className="w-3 h-3 flex-shrink-0" style={{ color: "#ca8a04" }} />
        </button>
      </div>

      {/* Details modal */}
      <IOSSheet open={modalOpen} onClose={() => setModalOpen(false)} maxHeight="50vh">
        <div className="flex items-center justify-between px-5 pt-2 pb-4 flex-shrink-0" style={{ borderBottom: `1px solid ${C.border}` }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(234,179,8,0.1)" }}>
              {iconMap[action.type]}
            </div>
            <div className="text-[15px] font-semibold" style={{ color: C.text }}>{label}</div>
          </div>
          <button onClick={() => setModalOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-full"
            style={{ background: "rgba(0,0,0,0.07)" }}>
            <X className="w-[15px] h-[15px]" style={{ color: C.textSec }} />
          </button>
        </div>
        <div className="px-5 py-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.2)" }}>
            <svg viewBox="0 0 14 14" width="13" height="13" style={{ animation: "a4spin 1.1s linear infinite", flexShrink: 0 }}>
              {[0,1,2,3,4,5,6,7].map(seg => (
                <line key={seg} x1="7" y1="1.8" x2="7" y2="4.2"
                  stroke="#ca8a04" strokeWidth="1.8" strokeLinecap="round"
                  strokeOpacity={0.15 + seg * 0.11}
                  transform={`rotate(${seg * 45} 7 7)`} />
              ))}
            </svg>
            <span className="text-[13px]" style={{ color: "#92400e" }}>جاري التنفيذ...</span>
          </div>
          {detail && (
            <div className="px-3 py-3 rounded-xl" style={{ background: "rgba(0,0,0,0.04)", border: `1px solid ${C.border}` }}>
              <div className="text-[11px] mb-1" style={{ color: C.textMuted }}>التفاصيل</div>
              <div className="text-[13px] font-mono break-all" style={{ color: C.text }}>{detail}</div>
            </div>
          )}
        </div>
      </IOSSheet>
    </>
  );
}

// ── Screenshot Image Card ───────────────────────────────────────────────────────
function ScreenshotCard({ base64 }: { base64: string }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const dataUrl = `data:image/png;base64,${base64}`;

  const download = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloading(true);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `screenshot-${Date.now()}.png`;
    a.click();
    setTimeout(() => setDownloading(false), 1000);
  };

  return (
    <>
      {/* Compact preview card — tap to open full modal */}
      <button onClick={() => setModalOpen(true)}
        className="w-full my-3 rounded-2xl overflow-hidden text-left transition-all active:scale-[0.98]"
        style={{ border: `1px solid ${C.borderStrong}`, background: "#1a1a1a", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", animation: "a4msg .4s ease" }}>
        {/* macOS chrome */}
        <div className="flex items-center gap-1.5 px-3 py-2.5">
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ffbd2e" }} />
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
          <span className="text-[11px] flex-1 text-center" style={{ color: "#555" }}>لقطة شاشة · Desktop</span>
          <Eye className="w-3.5 h-3.5" style={{ color: "#555" }} />
        </div>
        <img src={dataUrl} alt="لقطة شاشة" style={{ width: "100%", height: "auto", display: "block", maxHeight: 200, objectFit: "cover" }} />
      </button>

      {/* Full-screen iOS Modal */}
      <IOSSheet open={modalOpen} onClose={() => setModalOpen(false)} maxHeight="92vh" noPadTitle>
        <div className="flex-shrink-0 flex items-center justify-between px-4 py-3.5" style={{ background: "#1a1a1a", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ffbd2e" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
          </div>
          <span className="text-[13px]" style={{ color: "#666" }}>لقطة شاشة · Desktop 1280×800</span>
          <div className="flex items-center gap-2">
            <button onClick={download}
              className="flex items-center gap-1.5 text-[12px] px-3 py-1.5 rounded-full font-medium transition-all active:scale-95"
              style={{ background: "rgba(255,255,255,0.08)", color: "#aaa" }}>
              {downloading ? "✓ تم" : "↓ حفظ"}
            </button>
            <button onClick={() => setModalOpen(false)} className="w-7 h-7 flex items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
              <X className="w-3.5 h-3.5" style={{ color: "#888" }} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto" style={{ background: "#0a0a0a" }}>
          <img src={dataUrl} alt="لقطة شاشة كاملة" style={{ width: "100%", height: "auto", display: "block" }} />
        </div>
      </IOSSheet>
    </>
  );
}

// ── Desktop Preview Card ────────────────────────────────────────────────────────
function DesktopPreviewCard({ port }: { port: number }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const url = `http://localhost:${port}`;

  return (
    <>
      {/* Compact preview chip — tap to open in iOS modal */}
      <button onClick={() => setModalOpen(true)}
        className="w-full my-3 rounded-2xl overflow-hidden text-left transition-all active:scale-[0.98]"
        style={{ border: `1px solid ${C.borderStrong}`, background: "#1e1e1e", boxShadow: "0 4px 16px rgba(0,0,0,0.15)", animation: "a4msg .4s ease" }}>
        <div className="flex items-center gap-2 px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ffbd2e" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
          </div>
          <div className="flex-1 mx-2 px-3 py-1 rounded-lg text-[11px] font-mono truncate" style={{ background: "rgba(255,255,255,0.07)", color: "#888" }}>
            localhost:{port}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.07)", color: "#888" }}>
            <MonitorPlay className="w-3 h-3" />
            <span>معاينة</span>
          </div>
        </div>
      </button>

      {/* iOS Sheet with iframe */}
      <IOSSheet open={modalOpen} onClose={() => setModalOpen(false)} maxHeight="92vh" noPadTitle>
        <div className="flex-shrink-0 flex items-center gap-2 px-4 py-3" style={{ background: "#1e1e1e", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ffbd2e" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
          </div>
          <div className="flex-1 mx-2 px-3 py-1.5 rounded-lg text-[12px] font-mono truncate" style={{ background: "rgba(255,255,255,0.08)", color: "#aaa" }}>
            localhost:{port}
          </div>
          <a href={url} target="_blank" rel="noopener noreferrer"
            className="w-7 h-7 flex items-center justify-center rounded-full transition-all"
            style={{ background: "rgba(255,255,255,0.08)", color: "#888" }}>
            <MoveRight className="w-3.5 h-3.5" />
          </a>
          <button onClick={() => setModalOpen(false)} className="w-7 h-7 flex items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
            <X className="w-3.5 h-3.5" style={{ color: "#888" }} />
          </button>
        </div>
        <div className="flex-1 relative" style={{ background: "#f8f8f8" }}>
          {!thumbLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" style={{ background: C.bg }}>
              <Spin color={C.text} size={20} />
              <span className="text-[13px]" style={{ color: C.textSec }}>جاري تحميل الموقع...</span>
            </div>
          )}
          <iframe
            src={url}
            title="معاينة الموقع"
            onLoad={() => setThumbLoaded(true)}
            style={{ width: "100%", height: "100%", border: "none", opacity: thumbLoaded ? 1 : 0, transition: "opacity .35s ease", display: "block" }}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>
      </IOSSheet>
    </>
  );
}

function RichMessage({ content, isStreaming, onOptionSelect }: { content: string; isStreaming?: boolean; onOptionSelect?: (text: string) => void }) {
  // Fast path: screenshot message
  if (content.startsWith("[SCREENSHOT:") && content.endsWith("]")) {
    const base64 = content.slice(12, -1);
    return <ScreenshotCard base64={base64} />;
  }

  const backtickCount = (content.match(/```/g) || []).length;
  const hasUnclosed = isStreaming && backtickCount % 2 !== 0;
  const closedPart = hasUnclosed ? content.slice(0, content.lastIndexOf("```")) : content;
  const writingPart = hasUnclosed ? content.slice(content.lastIndexOf("```") + 3) : null;
  const codeIdx = { v: 0 };
  const segs = parseSegments(closedPart, codeIdx);
  let writingLang = "text", writingFile = "file.txt", writingCode = "";
  if (writingPart !== null) {
    const nl = writingPart.indexOf("\n");
    writingLang = (nl >= 0 ? writingPart.slice(0, nl) : writingPart).trim().toLowerCase() || "text";
    writingFile = getFile(writingLang, codeIdx.v);
    writingCode = nl >= 0 ? writingPart.slice(nl + 1) : "";
  }
  const completedCodeCount = segs.filter(s => s.type === "code").length;
  const codeSegs = segs.filter(s => s.type === "code") as CodeSeg[];
  const planSeg = segs.find(s => s.type === "plan") as PlanSeg | undefined;
  const planItems = planSeg?.items || [];
  const doneCount = !isStreaming ? planItems.length : Math.min(completedCodeCount, planItems.length);
  const activeIdx = isStreaming && hasUnclosed ? Math.min(doneCount, planItems.length - 1) : -1;
  // Detect options context: numbered list with no code files = clarifying question
  const hasCodeSegments = codeSegs.length > 0 || hasUnclosed;
  const showAsOptions = !isStreaming && !hasCodeSegments && planItems.length >= 2 && !!onOptionSelect;

  // Extract question: last line ending with ? or ؟ from text before the plan
  let extractedQuestion = "";
  if (showAsOptions) {
    const planIdx = segs.findIndex(s => s.type === "plan");
    if (planIdx > 0) {
      const prevSeg = segs[planIdx - 1];
      if (prevSeg.type === "text") {
        const lines = (prevSeg as TextSeg).content.split("\n").map(l => l.trim()).filter(Boolean);
        for (let li = lines.length - 1; li >= 0; li--) {
          const l = lines[li].replace(/^#+\s*/, "").replace(/\*\*/g, "");
          if ((l.endsWith("?") || l.endsWith("؟")) && l.length < 120) { extractedQuestion = l; break; }
        }
      }
    }
  }

  return (
    <div className="text-[14px] leading-[1.6]" style={{ color: C.text }}>
      <style>{ANIM_CSS}</style>
      {segs.map((seg, i) => {
        if (seg.type === "plan") {
          if (showAsOptions) return <OptionsChoiceCard key={i} items={planItems} onSelect={onOptionSelect!} question={extractedQuestion || undefined} />;
          return <PlanCard key={i} items={planItems} doneCount={doneCount} activeIdx={activeIdx} activeFile={activeIdx >= 0 ? writingFile : undefined} isStreaming={isStreaming} codeSegs={codeSegs} />;
        }
        if (seg.type === "code") {
          if (planItems.length > 0) return null;
          return <FileCard key={i} lang={seg.lang} code={seg.code} filename={seg.filename} />;
        }
        if (seg.type === "agent-action") return <AgentActionCard key={i} action={(seg as AgentActionSeg).action} />;
        const lines = (seg as TextSeg).content.split("\n");
        return (
          <div key={i}>
            {lines.map((line, j) => {
              const previewMatch = line.match(/\[PREVIEW:(\d+)\]/);
              if (previewMatch) return <DesktopPreviewCard key={j} port={parseInt(previewMatch[1])} />;
              const imgGenMatch = line.match(/\[IMG_GEN:\s*"([^"]+)"\]/);
              if (imgGenMatch) return <ImageGenerationCard key={j} prompt={imgGenMatch[1]} />;
              if (planItems.length > 0 && /^\d+[.)]\s+/.test(line)) return null;
              if (line.trim() === "") return <div key={j} className="h-1" />;
              if (/^\*\*[^*]+\*\*$/.test(line.trim()) || /^#{1,3}\s/.test(line)) return <div key={j} className="font-semibold mt-3 mb-1 text-[15px]" style={{ color: C.text }}><IText text={line.replace(/^#+\s/, "")} /></div>;
              return <div key={j}><IText text={line} /></div>;
            })}
          </div>
        );
      })}
      {hasUnclosed && <FileCard lang={writingLang} code={writingCode || " "} filename={writingFile} writing />}
      {isStreaming && !hasUnclosed && <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle rounded-sm" style={{ background: C.textSec, animation: "a4cur .9s step-end infinite" }} />}
    </div>
  );
}

// ── Bubble ─────────────────────────────────────────────────────────────────────
function Bubble({ msg, isStreaming, onOptionSelect }: { msg: ChatMessage; isStreaming?: boolean; onOptionSelect?: (text: string) => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(msg.content).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  if (msg.role === "user") {
    return (
      <motion.div
        className="flex justify-end mb-5"
        initial={{ opacity: 0, y: 10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
      >
        <div className="flex flex-col items-end gap-2" style={{ maxWidth: "78%" }}>
          {msg.images?.map((img, i) => (
            <img key={i} src={img.preview} alt="مرفق" className="rounded-2xl max-w-[180px] max-h-[160px] object-cover" style={{ border: `1px solid ${C.border}` }} />
          ))}
          {msg.content && (
            <div className="px-4 py-3 text-[15px] leading-relaxed"
              style={{
                background: C.bgUser,
                color: C.text,
                fontWeight: 400,
                borderRadius: "20px 20px 6px 20px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.07)",
                direction: "rtl",
              }}>
              {msg.content}
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="mb-6 group"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
    >
      <div className="flex items-start gap-3">
        {/* Drox avatar */}
        <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 mt-1"
          style={{ border: `1px solid ${C.accent}22`, boxShadow: `0 2px 8px ${C.accent}1a` }}>
          <img src={droxLogo} alt="Drox" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        <div className="flex-1 min-w-0">
          <RichMessage content={msg.content} isStreaming={isStreaming} onOptionSelect={onOptionSelect} />
          {!isStreaming && msg.content && (
            <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <button onClick={copy}
                className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors"
                style={{ color: C.textMuted }}
                onMouseEnter={e => (e.currentTarget.style.background = C.bgUser)}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                {copied ? <><Check className="w-3 h-3" /><span>نُسخ</span></> : <><Copy className="w-3 h-3" /><span>نسخ</span></>}
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function DroxAsterisk({ size = 18, animated = false }: { size?: number; animated?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      style={animated ? { animation: "a4starb 1.6s ease infinite" } : {}}>
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"
        stroke={C.accent} strokeWidth="2.2" strokeLinecap="round"/>
    </svg>
  );
}

const THINKING_LABELS = [
  "جاري التفكير والتحليل...",
  "أقرأ طلبك بعناية...",
  "أضع الخطة...",
  "أستعد للرد...",
];

function ThinkingDots() {
  const [labelIdx, setLabelIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLabelIdx(i => (i + 1) % THINKING_LABELS.length), 2200);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div
      className="mb-5"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.25 }}
    >
      {/* Thinking row — Claude style */}
      <motion.div
        className="flex items-center gap-2.5 py-2.5 px-0"
        style={{ direction: "rtl" }}
      >
        {/* Drox logo loader */}
        <div className="relative w-6 h-6 flex-shrink-0 flex items-center justify-center">
          <img src={droxLogo} alt="Drox" style={{ width: 22, height: 22, objectFit: "contain", borderRadius: 6, animation: "a4starb 1.8s ease infinite" }} />
        </div>
        {/* Thinking label */}
        <AnimatePresence mode="wait">
          <motion.span
            key={labelIdx}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className="text-[14px]"
            style={{ color: C.textSec }}
          >
            {THINKING_LABELS[labelIdx]}
          </motion.span>
        </AnimatePresence>
        {/* Right chevron */}
        <ChevronLeft className="w-3.5 h-3.5 flex-shrink-0 mr-auto" style={{ color: C.textMuted }} />
      </motion.div>
    </motion.div>
  );
}

// ── Models ─────────────────────────────────────────────────────────────────────
const DROX_MODELS = [
  { id: "claude",     label: "Claude Sonnet", desc: "Anthropic · إبداعي" },
  { id: "gpt5-codex", label: "GPT-5.3 Codex", desc: "الأقوى للكود" },
  { id: "kimi-k2",   label: "Kimi K2.5",      desc: "Moonshot · متوازن" },
  { id: "grok-4",    label: "Grok 4.1 Fast",  desc: "xAI · سريع" },
] as const;
type DroxModelId = typeof DROX_MODELS[number]["id"];

function ModelSelector({ selected, onChange }: { selected: DroxModelId; onChange: (id: DroxModelId) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const meta = MODEL_META.find(m => m.id === selected) || MODEL_META[0];

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(v => !v)}
        data-testid="button-model-selector"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium transition-all active:scale-[0.97]"
        style={{
          background: open ? "rgba(232,56,13,0.12)" : "rgba(128,128,128,0.08)",
          border: `1px solid ${open ? "rgba(232,56,13,0.3)" : "rgba(128,128,128,0.15)"}`,
          color: open ? "#E8380D" : C.textSec,
        }}>
        <span
          style={{
            width: 7, height: 7, borderRadius: "50%",
            background: meta.dot, flexShrink: 0, display: "inline-block",
          }}
        />
        <span>{meta.label}</span>
        <ChevronDown className="w-3 h-3 opacity-60" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            style={{
              position: "absolute",
              bottom: "calc(100% + 8px)",
              left: 0,
              width: 240,
              borderRadius: 12,
              background: C.surface,
              border: `1px solid ${C.border}`,
              boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
              overflow: "hidden",
              zIndex: 99,
            }}
          >
            {MODEL_META.map((m) => (
              <button
                key={m.id}
                onClick={() => { onChange(m.id as DroxModelId); setOpen(false); }}
                data-testid={`model-option-${m.id}`}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all"
                style={{
                  background: selected === m.id ? "rgba(232,56,13,0.08)" : "transparent",
                  borderBottom: `1px solid ${C.border}`,
                }}
              >
                <span
                  style={{
                    width: 8, height: 8, borderRadius: "50%",
                    background: m.dot, flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold" style={{ color: C.text }}>{m.label}</span>
                    {selected === m.id && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: "rgba(232,56,13,0.12)", color: "#E8380D" }}>نشط</span>
                    )}
                  </div>
                  <span className="text-[11px]" style={{ color: C.textMuted }}>{m.sub}</span>
                </div>
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                  style={{ background: `${m.badgeColor}18`, color: m.badgeColor }}
                >{m.badge}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

// ── Suggestions ────────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  { label: "اشرح مفهوماً برمجياً", sub: "شروحات مبسّطة", icon: "📚" },
  { label: "ابنِ لي مشروعاً كاملاً", sub: "كود + ملفات", icon: "🚀" },
  { label: "اكتب لي كوداً", sub: "بأي لغة تريد", icon: "💻" },
  { label: "حلّل لي صورة", sub: "ارفق صورة وابدأ", icon: "🔍" },
];

function EmptyState({ onSuggest, username }: { onSuggest: (t: string) => void; username?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-full px-5 relative overflow-hidden" style={{ paddingBottom: 70 }}>

      {/* ambient glow orbs */}
      <div style={{ position: "absolute", top: "15%", left: "50%", transform: "translateX(-50%)", width: 520, height: 320, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(232,56,13,0.055) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "10%", right: "10%", width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle, rgba(139,92,246,0.04) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Logo */}
      <motion.div
        className="relative mb-7"
        initial={{ opacity: 0, scale: 0.75, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.34, 1.56, 0.64, 1] }}
      >
        {/* outer glow ring */}
        <div style={{ position: "absolute", inset: -20, borderRadius: "50%", background: "radial-gradient(circle, rgba(232,56,13,0.1) 0%, transparent 70%)", animation: "a4pulse 3s ease infinite" }} />
        {/* rotating dashed ring */}
        <svg style={{ position: "absolute", inset: -12, width: "calc(100% + 24px)", height: "calc(100% + 24px)", animation: "a4starb 12s linear infinite" }} viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(232,56,13,0.18)" strokeWidth="1" strokeDasharray="4 6" />
        </svg>
        <img src={droxLogo} alt="Drox" style={{ width: 76, height: 76, objectFit: "contain", borderRadius: 22, boxShadow: "0 10px 40px rgba(232,56,13,0.22), 0 2px 10px rgba(0,0,0,0.12)", position: "relative", zIndex: 1, display: "block" }} />
      </motion.div>

      {/* Heading */}
      <motion.div
        className="text-center mb-9"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.1 }}
      >
        {username && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full mb-3" style={{ background: "rgba(232,56,13,0.07)", border: "1px solid rgba(232,56,13,0.12)" }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#E8380D" }} />
            <span className="text-[12px] font-medium" style={{ color: "#E8380D" }}>مرحباً، {username}</span>
          </div>
        )}
        <h1 style={{ color: C.text, fontWeight: 800, fontSize: "clamp(24px,5.5vw,40px)", letterSpacing: "-1px", lineHeight: 1.15, marginBottom: 8 }}>
          ماذا تريد أن تبني؟
        </h1>
        <p style={{ color: C.textMuted, fontSize: 14, lineHeight: 1.5 }}>Agent4 يبني مشاريع كاملة بالكود والملفات</p>
      </motion.div>

      {/* Suggestions 2×2 grid */}
      <div className="grid grid-cols-2 gap-2.5 w-full max-w-[430px]">
        {SUGGESTIONS.map((s, i) => (
          <motion.button
            key={i}
            onClick={() => onSuggest(s.label)}
            data-testid={`suggestion-${i}`}
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, delay: 0.18 + i * 0.07, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col items-start gap-2.5 p-4 rounded-2xl text-right transition-all active:scale-[0.96]"
            style={{
              background: C.bgCard,
              border: `1px solid ${C.border}`,
              boxShadow: "0 2px 12px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)",
              cursor: "pointer",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(232,56,13,0.3)"; e.currentTarget.style.boxShadow = "0 4px 20px rgba(232,56,13,0.08), 0 1px 3px rgba(0,0,0,0.04)"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)"; }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(232,56,13,0.07)", border: "1px solid rgba(232,56,13,0.1)" }}>
              <span className="text-[20px]">{s.icon}</span>
            </div>
            <div className="w-full">
              <span className="text-[13px] font-bold block leading-tight" style={{ color: C.text }}>{s.label}</span>
              <span className="text-[11px] mt-1 block" style={{ color: C.textMuted }}>{s.sub}</span>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Powered by */}
      <motion.div
        className="mt-8 flex items-center gap-1.5"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
      >
        <span className="text-[11px]" style={{ color: C.textMuted }}>مدعوم بـ</span>
        <span className="text-[11px] font-semibold" style={{ color: "rgba(232,56,13,0.6)" }}>Claude · GPT-5 · Kimi · Grok</span>
      </motion.div>
    </div>
  );
}

// ── iOS-style File Icon ─────────────────────────────────────────────────────────
function IosFileIcon({ ext }: { ext: string }) {
  const color = getColor(ext);
  return (
    <div className="w-10 h-12 rounded-lg flex flex-col items-center justify-center flex-shrink-0 relative" style={{ background: color + "14" }}>
      <div className="absolute top-0 right-0 w-3 h-3" style={{ borderTop: `10px solid ${color}`, borderLeft: "10px solid transparent", borderTopRightRadius: 4 }} />
      <span className="text-[8px] font-black uppercase mt-1" style={{ color }}>{ext.slice(0, 3)}</span>
    </div>
  );
}

function IosFolderIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M2 7.5C2 6.4 2.9 5.5 4 5.5H9.5L11.5 7.5H20C21.1 7.5 22 8.4 22 9.5V17.5C22 18.6 21.1 19.5 20 19.5H4C2.9 19.5 2 18.6 2 17.5V7.5Z" fill="#a78bfa" stroke="none"/>
      <path d="M2 6C2 4.9 2.9 4 4 4H9L11 6H2Z" fill="#c4b5fd"/>
    </svg>
  );
}

// ── Files Modal ────────────────────────────────────────────────────────────────
type FileAction = "rename" | "move" | "copy" | "newfile" | "newfolder" | null;

function FilesModal({ userId, chatId, onClose }: { userId: string; chatId: string; onClose: () => void }) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [originalContent, setOriginalContent] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [action, setAction] = useState<FileAction>(null);
  const [actionTarget, setActionTarget] = useState<ProjectFile | null>(null);
  const [actionInput, setActionInput] = useState("");
  const [actionWorking, setActionWorking] = useState(false);
  const [actionError, setActionError] = useState("");
  const [stats, setStats] = useState<{ fileCount: number; totalLines: number; totalSize: number } | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const loadFiles = async () => {
    setLoading(true);
    try {
      const [fr, sr] = await Promise.all([
        fetch(`/api/agent4/files/${userId}/${chatId}`),
        fetch(`/api/agent4/stats/${userId}/${chatId}`),
      ]);
      const fd = await fr.json(); setFiles(fd.files || []);
      if (sr.ok) { const sd = await sr.json(); setStats(sd); }
    } catch {}
    setLoading(false);
  };

  useEffect(() => { loadFiles(); }, []);

  const computeDiff = (original: string, edited: string) => {
    const orig = original.split("\n");
    const edit = edited.split("\n");
    const result: { type: "same" | "added" | "removed"; line: string; lineNum: number }[] = [];
    const max = Math.max(orig.length, edit.length);
    let lineNum = 1;
    for (let i = 0; i < max; i++) {
      if (i < orig.length && i < edit.length) {
        if (orig[i] === edit[i]) { result.push({ type: "same", line: edit[i], lineNum }); lineNum++; }
        else {
          result.push({ type: "removed", line: orig[i], lineNum });
          result.push({ type: "added", line: edit[i], lineNum }); lineNum++;
        }
      } else if (i < edit.length) { result.push({ type: "added", line: edit[i], lineNum }); lineNum++; }
      else { result.push({ type: "removed", line: orig[i], lineNum }); }
    }
    return result;
  };

  const openFile = async (file: ProjectFile) => {
    if (file.isDir) return;
    setSelectedFile(file); setEditing(false); setFileContent(""); setShowDiff(false);
    try {
      const r = await fetch(`/api/agent4/file-content?userId=${userId}&chatId=${chatId}&filename=${encodeURIComponent(file.relativePath)}`);
      const d = await r.json();
      setFileContent(d.content || ""); setEditContent(d.content || ""); setOriginalContent(d.content || "");
    } catch { setFileContent("خطأ في تحميل الملف"); }
  };

  const saveEdit = async () => {
    if (!selectedFile) return;
    setSaving(true);
    try {
      await fetch("/api/agent4/file-content", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId, filename: selectedFile.relativePath, content: editContent }),
      });
      setFileContent(editContent); setEditing(false); setShowDiff(true); loadFiles();
    } catch {}
    setSaving(false);
  };

  const deleteFile = async (f: ProjectFile) => {
    if (!confirm(`حذف ${f.relativePath}؟`)) return;
    await fetch("/api/agent4/file", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId, filename: f.relativePath }),
    });
    if (selectedFile?.relativePath === f.relativePath) setSelectedFile(null);
    loadFiles();
  };

  const openAction = (a: FileAction, target?: ProjectFile) => {
    setAction(a); setActionTarget(target || null); setActionInput(""); setActionError("");
  };

  const runAction = async () => {
    if (!actionInput.trim()) return;
    setActionWorking(true); setActionError("");
    try {
      let r: Response;
      if (action === "rename" && actionTarget) {
        const dir = actionTarget.relativePath.includes("/") ? actionTarget.relativePath.split("/").slice(0, -1).join("/") + "/" : "";
        r = await fetch("/api/agent4/rename", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, oldPath: actionTarget.relativePath, newPath: dir + actionInput.trim() }) });
      } else if (action === "move" && actionTarget) {
        r = await fetch("/api/agent4/move", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, sourcePath: actionTarget.relativePath, destPath: actionInput.trim() }) });
      } else if (action === "copy" && actionTarget) {
        r = await fetch("/api/agent4/copy", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, sourcePath: actionTarget.relativePath, destPath: actionInput.trim() }) });
      } else if (action === "newfile") {
        r = await fetch("/api/agent4/create-file", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, filePath: actionInput.trim(), content: "" }) });
      } else if (action === "newfolder") {
        r = await fetch("/api/agent4/create-folder", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, folderPath: actionInput.trim() }) });
      } else { setActionWorking(false); return; }
      const d = await r!.json();
      if (!r!.ok) { setActionError(d.error || "حدث خطأ"); setActionWorking(false); return; }
      setAction(null); setActionTarget(null); loadFiles();
    } catch { setActionError("خطأ في الاتصال"); }
    setActionWorking(false);
  };

  const downloadZip = async (clean: boolean) => {
    setShowDownloadMenu(false);
    setDownloading(true);
    try {
      const url = `/api/agent4/download-zip/${userId}/${chatId}?clean=${clean}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("فشل التحميل");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = clean ? `project-clean-${chatId.slice(0, 8)}.zip` : `project-full-${chatId.slice(0, 8)}.zip`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {}
    setDownloading(false);
  };

  const toggleDir = (dir: string) => {
    setExpandedDirs(prev => {
      const n = new Set(prev); if (n.has(dir)) n.delete(dir); else n.add(dir); return n;
    });
  };

  interface TreeNode { name: string; path: string; files: ProjectFile[]; subdirs: Record<string, TreeNode>; }
  const buildTree = (allFiles: ProjectFile[]): TreeNode => {
    const root: TreeNode = { name: "", path: "", files: [], subdirs: {} };
    for (const f of allFiles) {
      if (f.isDir) continue;
      const parts = f.relativePath.split("/");
      if (parts.length === 1) { root.files.push(f); continue; }
      let node = root;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        const nodePath = parts.slice(0, i + 1).join("/");
        if (!node.subdirs[part]) node.subdirs[part] = { name: part, path: nodePath, files: [], subdirs: {} };
        node = node.subdirs[part];
      }
      node.files.push(f);
    }
    return root;
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  const tree = buildTree(files);
  const fileCount = files.filter(f => !f.isDir).length;
  const countFiles = (node: TreeNode): number => {
    let n = node.files.length;
    for (const sub of Object.values(node.subdirs)) n += countFiles(sub);
    return n;
  };

  // ── Dark card helpers ──
  const fileDisplayName = (name: string, ext: string): string => {
    if (!ext) return name;
    const suffix = `.${ext}`;
    return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
  };
  const fileSubtitle = (ext: string, name: string): string => {
    const code = ['js', 'ts', 'jsx', 'tsx', 'py', 'rb', 'go', 'java', 'cpp', 'c', 'cs', 'rs', 'swift', 'kt', 'php', 'mjs', 'cjs', 'sh', 'bash'];
    const doc = ['md', 'mdx', 'rst'];
    const e = ext.toLowerCase();
    if (code.includes(e)) return `Code · ${ext.toUpperCase()}`;
    if (doc.includes(e)) return `Document · ${ext.toUpperCase()}`;
    if (e === 'json') return 'JSON';
    if (e === 'yaml' || e === 'yml') return 'YAML';
    if (ext) return ext.toUpperCase();
    return (name.startsWith('.') ? name.slice(1) : name).toUpperCase();
  };

  const ModalFileIcon = ({ ext }: { ext: string }) => {
    const codeExts = ['js', 'ts', 'jsx', 'tsx', 'py', 'rb', 'go', 'java', 'cpp', 'c', 'cs', 'rs', 'swift', 'kt', 'php', 'mjs', 'cjs', 'sh'];
    const docExts = ['md', 'mdx', 'rst', 'txt'];
    const e = (ext || "").toLowerCase();
    const base: React.CSSProperties = { width: 48, height: 52, background: C.bgUser, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.border}`, flexShrink: 0 };
    if (codeExts.includes(e)) return (
      <div style={base}>
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }}>
          <path d="M8 6L4 12l4 6" stroke={C.textSec} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M16 6l4 6-4 6" stroke={C.textSec} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
    );
    if (docExts.includes(e)) return (
      <div style={base}>
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }}>
          <rect x="4" y="3" width="16" height="18" rx="2" stroke={C.textSec} strokeWidth="1.5"/>
          <path d="M8 8h8M8 12h8M8 16h5" stroke={C.textSec} strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </div>
    );
    return (
      <div style={base}>
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }}>
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke={C.textSec} strokeWidth="1.5" strokeLinejoin="round"/>
          <path d="M14 2v6h6" stroke={C.textSec} strokeWidth="1.5" strokeLinejoin="round"/>
        </svg>
      </div>
    );
  };

  const FileCardActions = ({ file }: { file: ProjectFile }) => (
    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
      <button title="تسمية جديدة" onClick={() => openAction("rename", file)}
        className="w-7 h-7 flex items-center justify-center rounded-xl transition-colors" style={{ color: C.textSec, background: C.bgUser }}>
        <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><path d="M2 12l1-1 8-8 1 1-8 8-2 0 0-1z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/><path d="M10 3l1 1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
      </button>
      <button title="نسخ" onClick={() => openAction("copy", file)}
        className="w-7 h-7 flex items-center justify-center rounded-xl transition-colors" style={{ color: C.textSec, background: C.bgUser }}>
        <Copy className="w-3 h-3" />
      </button>
      <button title="حذف" onClick={() => deleteFile(file)}
        className="w-7 h-7 flex items-center justify-center rounded-xl transition-colors" style={{ color: "#ef4444", background: "#fff0f0" }}>
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );

  const renderTree = (node: TreeNode, depth = 0): JSX.Element => (
    <>
      {node.files.map((file) => {
        const dname = fileDisplayName(file.name, file.ext);
        const sub = fileSubtitle(file.ext, file.name);
        return (
          <div key={file.relativePath} className="group" style={{ marginBottom: 8, paddingLeft: depth * 16 }}>
            <div onClick={() => openFile(file)} className="flex items-center gap-3 cursor-pointer transition-all active:scale-[0.98]"
              style={{ background: C.bgCard, borderRadius: 18, padding: "10px 12px 10px 10px", border: `1px solid ${C.border}` }}>
              <ModalFileIcon ext={file.ext} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ color: C.text, fontSize: 15 }}>{dname}</div>
                <div style={{ color: C.textSec, fontSize: 12, marginTop: 2 }}>{sub}</div>
              </div>
              <FileCardActions file={file} />
            </div>
          </div>
        );
      })}
      {Object.entries(node.subdirs).map(([name, subNode]) => {
        const isExpanded = expandedDirs.has(subNode.path);
        const count = countFiles(subNode);
        return (
          <div key={subNode.path} className="group" style={{ marginBottom: 8, paddingLeft: depth * 16 }}>
            <div onClick={() => toggleDir(subNode.path)} className="flex items-center gap-3 cursor-pointer transition-all"
              style={{ background: C.bgCard, borderRadius: 18, padding: "10px 12px 10px 10px", border: `1px solid ${C.border}` }}>
              <div style={{ width: 48, height: 52, background: C.bgUser, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.border}`, flexShrink: 0 }}>
                <IosFolderIcon size={26} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ color: C.text, fontSize: 15 }}>{name}</div>
                <div style={{ color: C.textSec, fontSize: 12, marginTop: 2 }}>{count} عنصر</div>
              </div>
              <button onClick={e => { e.stopPropagation(); deleteFile({ ...subNode, name, relativePath: subNode.path, size: 0, lines: 0, ext: "", modified: 0, isDir: true }); }}
                className="w-7 h-7 flex items-center justify-center rounded-xl opacity-0 group-hover:opacity-100 transition-all" style={{ color: "#ef4444", background: "#fff0f0" }}>
                <Trash2 className="w-3 h-3" />
              </button>
              <ChevronDown className="w-4 h-4 flex-shrink-0 transition-transform duration-200"
                style={{ color: C.textMuted, transform: isExpanded ? "rotate(0deg)" : "rotate(-90deg)" }} />
            </div>
            {isExpanded && <div style={{ paddingTop: 8 }}>{renderTree(subNode, depth + 1)}</div>}
          </div>
        );
      })}
    </>
  );

  const copyCode = () => {
    navigator.clipboard.writeText(fileContent).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const actionLabels: Record<string, string> = {
    rename: "تسمية جديدة", move: "نقل إلى", copy: "نسخ إلى", newfile: "اسم الملف الجديد", newfolder: "اسم الفولدر",
  };
  const actionPlaceholders: Record<string, string> = {
    rename: "الاسم الجديد", move: "المسار الجديد (مثال: commands/ping.js)", copy: "المسار المستهدف",
    newfile: "ملف.js أو folder/ملف.py", newfolder: "اسم الفولدر",
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ background: "rgba(0,0,0,0.3)", animation: "a4fade .2s ease", backdropFilter: "blur(6px)" }}
      onClick={e => { if (e.target === e.currentTarget && !selectedFile && !action) onClose(); }}>
      <style>{ANIM_CSS}</style>
      <div className="flex flex-col overflow-hidden" style={{ background: "#ffffff", borderRadius: "28px 28px 0 0", maxHeight: "92vh", animation: "a4slideup .28s cubic-bezier(0.32,0.72,0,1)" }}>

        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ background: C.borderStrong }} />
        </div>

        {/* Header */}
        {!selectedFile ? (
          <div className="flex items-center px-4 pb-3 pt-2 gap-1 flex-shrink-0">
            <span className="font-semibold text-[17px] flex-1" style={{ color: "#000" }}>
              الملفات
              {stats && <span className="text-[12px] font-normal ml-2" style={{ color: "#6b7280" }}>{stats.fileCount} ملف · {stats.totalLines.toLocaleString()} سطر</span>}
            </span>
            <button title="ملف جديد" onClick={() => openAction("newfile")}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
            </button>
            <button title="فولدر جديد" onClick={() => openAction("newfolder")}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <Folder className="w-3.5 h-3.5" />
            </button>
            <button title="تحميل ZIP" onClick={downloadZip}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><path d="M8 2v8M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            </button>
            <button onClick={loadFiles} className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center px-4 pb-3 pt-2 gap-2 flex-shrink-0">
            <button onClick={() => { setSelectedFile(null); setEditing(false); }}
              className="flex items-center gap-1 py-1.5 px-2 rounded-xl transition-colors" style={{ color: "#6b7280" }}>
              <ChevronRight className="w-4 h-4" style={{ transform: "rotate(180deg)" }} />
              <span className="text-sm font-medium">الملفات</span>
            </button>
            <span className="font-mono text-sm flex-1 truncate" style={{ color: "#000" }}>{selectedFile.name}</span>
            <button onClick={() => openAction("rename", selectedFile)}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ color: "#6b7280", background: "rgba(0,0,0,0.06)" }}>
              <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><path d="M2 12l1-1 8-8 1 1-8 8-2 0 0-1z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/><path d="M10 3l1 1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
            </button>
            <button onClick={() => { if (editing) { setEditing(false); setEditContent(fileContent); } else { setEditing(true); setShowDiff(false); setEditContent(fileContent); setOriginalContent(fileContent); } }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
              style={{ background: editing ? "#fef2f2" : "rgba(0,0,0,0.06)", color: editing ? "#ef4444" : "#6b7280" }}>
              {editing ? "إلغاء" : "تعديل"}
            </button>
            {editing ? (
              <button onClick={saveEdit} disabled={saving}
                className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: "#000", color: "#fff" }}>
                {saving ? "..." : "حفظ"}
              </button>
            ) : showDiff ? (
              <button onClick={() => setShowDiff(false)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ background: "rgba(0,0,0,0.06)", color: "#6b7280" }}>التغييرات ✓</button>
            ) : (
              <button onClick={copyCode}
                className="w-8 h-8 flex items-center justify-center rounded-full transition-colors"
                style={{ color: copied ? "#16a34a" : "#6b7280", background: "rgba(0,0,0,0.06)" }}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}

        {/* Action dialog */}
        {action && (
          <div className="flex-shrink-0 mx-4 mb-2 p-3 rounded-2xl" style={{ background: "#f5f5f5", border: "1px solid rgba(0,0,0,0.1)", animation: "a4slideup .2s ease" }}>
            <div className="text-xs font-semibold mb-2" style={{ color: "#000" }}>
              {actionLabels[action]} {actionTarget ? <span className="font-mono px-1 rounded" style={{ background: "rgba(0,0,0,0.08)" }}>{actionTarget.name}</span> : ""}
            </div>
            <div className="flex gap-2">
              <input value={actionInput} onChange={e => setActionInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && runAction()}
                placeholder={actionPlaceholders[action]}
                autoFocus
                className="flex-1 px-3 py-2 rounded-xl text-sm font-mono outline-none"
                style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.1)", color: "#000" }} />
              <button onClick={runAction} disabled={actionWorking || !actionInput.trim()}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95"
                style={{ background: actionWorking ? "rgba(0,0,0,0.06)" : "#000", color: actionWorking ? "#6b7280" : "#fff" }}>
                {actionWorking ? "..." : "تنفيذ"}
              </button>
              <button onClick={() => setAction(null)} className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ color: "#6b7280" }}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {actionError && <div className="text-xs mt-1.5 font-medium" style={{ color: "#ef4444" }}>{actionError}</div>}
          </div>
        )}

        <div className="h-px flex-shrink-0" style={{ background: "rgba(0,0,0,0.08)" }} />

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {!selectedFile ? (
            loading ? (
              <div className="flex items-center justify-center h-40 gap-2" style={{ color: "#6b7280" }}>
                <Spin color="#000" /><span className="text-sm">تحميل...</span>
              </div>
            ) : fileCount === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ background: "#fff" }}>
                <FolderOpen className="w-10 h-10" style={{ color: "#c7c7cc" }} />
                <p className="text-sm" style={{ color: "#6b7280" }}>لا توجد ملفات بعد</p>
                <button onClick={() => openAction("newfile")}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all active:scale-95"
                  style={{ background: "#000", color: "#fff" }}>
                  <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
                  أنشئ ملفاً
                </button>
              </div>
            ) : (
              <div className="p-3" style={{ background: "#fff", minHeight: "100%" }}>{renderTree(tree)}</div>
            )
          ) : (
            !fileContent ? (
              <div className="flex items-center justify-center h-40 gap-2" style={{ color: "#6b7280" }}>
                <Spin color="#000" /><span className="text-sm">تحميل...</span>
              </div>
            ) : editing ? (
              <div style={{ background: "#fff", height: "100%" }}>
                <textarea value={editContent} onChange={e => setEditContent(e.target.value)}
                  className="w-full p-4 resize-none outline-none text-sm font-mono"
                  style={{ background: "#fff", color: "#000", lineHeight: 1.8, border: "none", minHeight: "400px", height: "calc(100% - 52px)" }}
                  spellCheck={false} />
                <div className="px-4 py-2.5 border-t flex items-center gap-2" style={{ borderColor: "rgba(0,0,0,0.1)" }}>
                  {(() => {
                    const diff = computeDiff(originalContent, editContent);
                    const added = diff.filter(d => d.type === "added").length;
                    const removed = diff.filter(d => d.type === "removed").length;
                    return (
                      <>
                        {added > 0 && <span className="text-xs font-mono px-2 py-0.5 rounded-lg" style={{ background: "rgba(0,0,0,0.06)", color: "#000" }}>+{added} سطر</span>}
                        {removed > 0 && <span className="text-xs font-mono px-2 py-0.5 rounded-lg" style={{ background: "rgba(0,0,0,0.06)", color: "#6b7280" }}>-{removed} سطر</span>}
                        {added === 0 && removed === 0 && <span className="text-xs" style={{ color: "#c7c7cc" }}>لا تغييرات</span>}
                      </>
                    );
                  })()}
                </div>
              </div>
            ) : showDiff ? (
              <div style={{ background: "#111110" }}>
                <div className="flex items-center gap-2 px-4 py-2 border-b" style={{ borderColor: "#222" }}>
                  <div className="w-2 h-2 rounded-full" style={{ background: "#555" }} />
                  <span className="text-xs font-semibold" style={{ color: "#bbb" }}>التغييرات التي تمت</span>
                  <span className="text-xs ml-auto" style={{ color: "#555" }}>{selectedFile.relativePath}</span>
                </div>
                <table style={{ width: "100%", borderSpacing: 0, fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                  <tbody>
                    {computeDiff(originalContent, fileContent).map((entry, i) => {
                      if (entry.type === "same") return null;
                      const isAdded = entry.type === "added";
                      return (
                        <tr key={i} style={{ background: isAdded ? "rgba(22,163,74,0.13)" : "rgba(220,38,38,0.13)" }}>
                          <td className="select-none text-right border-r px-3 py-px" style={{ color: isAdded ? "#16a34a" : "#dc2626", borderColor: isAdded ? "rgba(22,163,74,0.25)" : "rgba(220,38,38,0.25)", minWidth: 44, lineHeight: "1.8", verticalAlign: "top", opacity: 0.7 }}>{entry.lineNum}</td>
                          <td className="px-1 py-px font-bold" style={{ color: isAdded ? "#16a34a" : "#dc2626", lineHeight: "1.8", width: 16 }}>{isAdded ? "+" : "−"}</td>
                          <td className="pl-2 pr-4 py-px whitespace-pre" style={{ color: isAdded ? "#86efac" : "#fca5a5", lineHeight: "1.8" }}>{entry.line || " "}</td>
                        </tr>
                      );
                    }).filter(Boolean)}
                  </tbody>
                </table>
                {computeDiff(originalContent, fileContent).filter(d => d.type !== "same").length === 0 && (
                  <div className="flex items-center justify-center h-24 text-sm" style={{ color: "#555" }}>لا تغييرات</div>
                )}
                <div className="h-10" />
              </div>
            ) : (
              <div style={{ background: "#111110" }}>
                <div className="flex items-center gap-2 px-4 py-2 border-b" style={{ borderColor: "#222" }}>
                  <IosFileIcon ext={selectedFile.ext} />
                  <div>
                    <div className="text-xs font-mono font-semibold" style={{ color: "#ccc" }}>{selectedFile.relativePath}</div>
                    <div className="text-[11px]" style={{ color: "#555" }}>{selectedFile.lines} سطر · {formatSize(selectedFile.size)}</div>
                  </div>
                </div>
                <table style={{ width: "100%", borderSpacing: 0, fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                  <tbody>
                    {fileContent.split("\n").map((line, i) => (
                      <tr key={i}>
                        <td className="select-none text-right border-r px-3 py-px" style={{ color: "#444", borderColor: "#222", minWidth: 44, lineHeight: "1.8", verticalAlign: "top" }}>{i + 1}</td>
                        <td className="pl-4 pr-4 py-px whitespace-pre" style={{ color: "#c9c9c9", lineHeight: "1.8" }}>{line || " "}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="h-10" />
              </div>
            )
          )}
        </div>

        <div style={{ height: "env(safe-area-inset-bottom, 0px)", background: C.bg }} />
      </div>
    </div>
  );
}

// ── Auto Image Generation Card ─────────────────────────────────────────────────
function ImageGenerationCard({ prompt, userId }: { prompt: string; userId?: string }) {
  const [status, setStatus] = useState<"generating" | "done" | "error">("generating");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/agent4/generate-image", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, userId }),
    })
      .then(r => r.json())
      .then(d => {
        if (cancelled) return;
        if (d.url) { setImageUrl(d.url); setStatus("done"); }
        else setStatus("error");
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, [prompt, userId]);

  if (status === "generating") {
    return (
      <div className="my-3 rounded-2xl overflow-hidden" style={{ border: `1px solid rgba(204,120,92,0.25)`, animation: "a4msg .35s ease" }}>
        <div className="flex items-center gap-3 px-4 py-3.5" style={{ background: "linear-gradient(135deg, rgba(204,120,92,0.08), rgba(139,92,246,0.05))" }}>
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(204,120,92,0.12)", border: "1px solid rgba(204,120,92,0.2)" }}>
            <ImagePlus className="w-5 h-5" style={{ color: C.accent, animation: "a4starb 2s ease infinite" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold" style={{ color: C.text }}>جاري توليد الصورة...</div>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: C.textSec, fontStyle: "italic" }}>{prompt.slice(0, 60)}{prompt.length > 60 ? "..." : ""}</div>
          </div>
          <Dots3 color={C.accent} />
        </div>
        <div className="mx-4 mb-3 mt-1 h-1 rounded-full overflow-hidden" style={{ background: "rgba(204,120,92,0.1)" }}>
          <div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${C.accent}, #8b5cf6, ${C.accent})`, backgroundSize: "200%", animation: "a4bar 1.8s linear infinite", width: "55%" }} />
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="my-3 flex items-center gap-3 px-4 py-3 rounded-2xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
        <AlertTriangle className="w-4 h-4 flex-shrink-0" style={{ color: "#ef4444" }} />
        <div className="flex-1 min-w-0">
          <div className="text-[12px] font-semibold" style={{ color: "#ef4444" }}>فشل توليد الصورة</div>
          <div className="text-[11px] mt-0.5 truncate" style={{ color: C.textSec }}>{prompt.slice(0, 50)}</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="my-3 rounded-2xl overflow-hidden cursor-pointer transition-all active:scale-[0.98]"
        onClick={() => setEnlarged(true)}
        style={{ border: `1px solid ${C.borderStrong}`, boxShadow: "0 6px 24px rgba(0,0,0,0.12)", animation: "a4msg .4s ease" }}>
        <div className="flex items-center gap-3 px-4 py-2.5" style={{ background: `rgba(204,120,92,0.06)`, borderBottom: `1px solid ${C.border}` }}>
          <ImagePlus className="w-4 h-4 flex-shrink-0" style={{ color: C.accent }} />
          <span className="text-[12px] font-semibold flex-1 truncate" style={{ color: C.textSec, fontStyle: "italic" }}>{prompt.slice(0, 55)}{prompt.length > 55 ? "..." : ""}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a" }}>✓ تم التوليد</span>
        </div>
        {imageUrl && <img src={imageUrl} alt={prompt} style={{ width: "100%", display: "block", maxHeight: 240, objectFit: "cover" }} />}
      </div>

      {/* Full-screen view */}
      <AnimatePresence>
        {enlarged && imageUrl && (
          <motion.div className="fixed inset-0 z-[80] flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ background: "rgba(0,0,0,0.9)", backdropFilter: "blur(20px)" }} onClick={() => setEnlarged(false)}>
            <div className="flex items-center justify-between px-4 py-4 flex-shrink-0">
              <span className="text-[13px] font-medium" style={{ color: "rgba(255,255,255,0.6)", fontStyle: "italic" }}>{prompt.slice(0, 80)}</span>
              <button className="w-9 h-9 flex items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.1)" }} onClick={() => setEnlarged(false)}>
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
            <div className="flex-1 flex items-center justify-center p-4">
              <img src={imageUrl} alt={prompt} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 16 }} onClick={e => e.stopPropagation()} />
            </div>
            <a href={imageUrl} download={`drox-${Date.now()}.png`} onClick={e => e.stopPropagation()}
              className="mx-auto mb-8 flex items-center gap-2 px-5 py-3 rounded-full text-[13px] font-semibold"
              style={{ background: C.accent, color: "#fff" }}>
              <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4"><path d="M8 2v8M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
              حفظ الصورة
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Run Modal ──────────────────────────────────────────────────────────────────
function RunModal({
  userId, chatId, onClose, onAutoFix, autoStart = false,
}: {
  userId: string; chatId: string; onClose: () => void;
  onAutoFix: (errorText: string) => void;
  autoStart?: boolean;
}) {
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [output, setOutput] = useState<string[]>(["[Agent4] جاهز للتشغيل — اضغط ▶ لبدء المشروع"]);
  const [port, setPort] = useState<number | null>(null);
  const [htmlFile, setHtmlFile] = useState<string | null>(null);
  const [phase, setPhase] = useState<string>("idle");
  const [tab, setTab] = useState<"console" | "preview" | "config" | "terminal" | "packages" | "droxdb">("console");
  const [customDomain, setCustomDomain] = useState<string>("");
  const [previewDevice, setPreviewDevice] = useState<"fullscreen" | "desktop" | "tablet" | "mobile">("fullscreen");
  const [canvasMode, setCanvasMode] = useState(false);
  const [canvasExport, setCanvasExport] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/agent4/domain-config").then(r => r.json()).then(d => {
      if (d.customDomain) setCustomDomain(d.customDomain);
    }).catch(() => {});
  }, []);

  // DroxDB state
  const [droxStats, setDroxStats] = useState<any>(null);
  const [droxData, setDroxData] = useState<Record<string, any>>({});
  const [droxEntries, setDroxEntries] = useState<any[]>([]);
  const [droxSearch, setDroxSearch] = useState("");
  const [droxLoading, setDroxLoading] = useState(false);
  const [droxSelectedKey, setDroxSelectedKey] = useState<string | null>(null);
  const [droxDeleting, setDroxDeleting] = useState<string | null>(null);
  const [droxClearing, setDroxClearing] = useState(false);
  const [droxView, setDroxView] = useState<"overview" | "data">("overview");

  const loadDroxDb = async () => {
    setDroxLoading(true);
    try {
      const r = await fetch(`/api/agent4/droxdb/${userId}/${chatId}`);
      const d = await r.json();
      setDroxData(d.data || {});
      setDroxStats(d.stats || null);
      setDroxEntries(d.stats?.entries || []);
    } catch {}
    setDroxLoading(false);
  };

  const handleDroxDelete = async (key: string) => {
    setDroxDeleting(key);
    try {
      await fetch(`/api/agent4/droxdb/${userId}/${chatId}/del`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      await loadDroxDb();
    } catch {}
    setDroxDeleting(null);
  };

  const handleDroxClear = async () => {
    if (!confirm("مسح كل بيانات DroxDB لهذا المشروع؟")) return;
    setDroxClearing(true);
    try {
      await fetch(`/api/agent4/droxdb/${userId}/${chatId}/clear`, { method: "DELETE" });
      await loadDroxDb();
    } catch {}
    setDroxClearing(false);
  };

  // Listen for canvas messages (export CSS from iframe)
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data) return;
      if (e.data.type === "drox_canvas_export" && e.data.css) {
        setCanvasExport(e.data.css);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);
  const [termCmd, setTermCmd] = useState("");
  const [termRunning, setTermRunning] = useState(false);
  const [pkgInput, setPkgInput] = useState("");
  const [pkgManager, setPkgManager] = useState("npm");
  const [pkgRunning, setPkgRunning] = useState(false);
  const [errorLines, setErrorLines] = useState<string[]>([]);
  const [hasTokenError, setHasTokenError] = useState(false);
  const [autoFixSent, setAutoFixSent] = useState(false);

  const [existingConfig, setExistingConfig] = useState<Record<string, string>>({});
  const [detectedKeys, setDetectedKeys] = useState<{ key: string; label: string; type: string }[]>([]);
  const [detectedValues, setDetectedValues] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [configKey, setConfigKey] = useState("");
  const [configValue, setConfigValue] = useState("");
  const [configSaving, setConfigSaving] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

  const loadConfig = async () => {
    try {
      const [cfgRes, keysRes] = await Promise.all([
        fetch(`/api/agent4/get-config/${userId}/${chatId}`),
        fetch(`/api/agent4/detect-config-keys/${userId}/${chatId}`),
      ]);
      if (cfgRes.ok) { const d = await cfgRes.json(); setExistingConfig(d.config || {}); }
      if (keysRes.ok) { const d = await keysRes.json(); setDetectedKeys(d.keys || []); }
    } catch {}
  };

  useEffect(() => { loadConfig(); }, []);

  // Auto-start if triggered by Discord bot build
  useEffect(() => {
    if (autoStart) {
      const t = setTimeout(() => startRun(), 800);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // Auto-switch to Config tab when stopped with token/config error
  useEffect(() => {
    if (stopped && !running && hasTokenError) {
      const t = setTimeout(() => setTab("config"), 600);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped, running, hasTokenError]);

  // Auto-trigger fix when errors detected after stop (only for non-token errors)
  useEffect(() => {
    if (stopped && !running && errorLines.length > 0 && !hasTokenError && !autoFixSent) {
      const t = setTimeout(() => {
        const errorText = errorLines.slice(0, 15).join("\n");
        setAutoFixSent(true);
        onAutoFix(errorText);
        onClose();
      }, 800);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped, running, errorLines.length, hasTokenError, autoFixSent]);

  const saveDetectedKey = async (key: string) => {
    const value = detectedValues[key]?.trim();
    if (!value) return;
    setSavingKey(key);
    try {
      await fetch("/api/agent4/save-config", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId, key, value }),
      });
      setExistingConfig(prev => ({ ...prev, [key]: value }));
      setSavedKeys(prev => new Set([...prev, key]));
      setTimeout(() => setSavedKeys(prev => { const n = new Set(prev); n.delete(key); return n; }), 2000);
    } catch {}
    setSavingKey(null);
  };

  const saveConfig = async () => {
    if (!configKey.trim() || !configValue.trim()) return;
    setConfigSaving(true);
    try {
      await fetch("/api/agent4/save-config", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId, key: configKey.trim(), value: configValue.trim() }),
      });
      setExistingConfig(prev => ({ ...prev, [configKey.trim()]: configValue.trim() }));
      setConfigKey(""); setConfigValue(""); setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 2000);
    } catch {}
    setConfigSaving(false);
  };

  const consoleRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastOutputLen = useRef(0);

  const stopPolling = () => { if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  useEffect(() => {
    if (consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
  }, [output]);

  const pollLogs = async () => {
    try {
      const r = await fetch(`/api/agent4/run-logs/${userId}/${chatId}`);
      const d = await r.json();
      if (d.output && d.output.length !== lastOutputLen.current) {
        lastOutputLen.current = d.output.length;
        setOutput([...d.output]);
        const errors = d.output.filter((l: string) => isErrorLine(l));
        setErrorLines(errors);
        const tokenErr = d.output.some((l: string) => isTokenError(l));
        setHasTokenError(tokenErr);
        if (d.port) setPort(d.port);
        if (d.htmlFile) setHtmlFile(d.htmlFile);
      }
      setPhase(d.phase || "idle");
      if (d.stopped) {
        setStopped(true); setRunning(false); stopPolling();
      }
    } catch {}
  };

  const startRun = async () => {
    setRunning(true); setStopped(false); setPort(null); setHtmlFile(null);
    setErrorLines([]); setHasTokenError(false); setAutoFixSent(false); lastOutputLen.current = 0;
    setOutput(["[Agent4] جاري بدء التشغيل..."]); setPhase("preparing"); setTab("console");
    try {
      const r = await fetch("/api/agent4/run", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId }),
      });
      const d = await r.json();
      if (!r.ok) { setOutput([`خطأ: ${d.error || "فشل التشغيل"}`]); setRunning(false); return; }
      pollRef.current = setInterval(pollLogs, 400);
    } catch { setOutput(["خطأ في الاتصال بالسيرفر"]); setRunning(false); }
  };

  const stopRun = async () => {
    stopPolling();
    await fetch("/api/agent4/run-stop", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId }),
    });
    setStopped(true); setRunning(false); await pollLogs();
  };

  const handleAutoFix = () => {
    const errorText = errorLines.slice(0, 10).join("\n");
    onAutoFix(errorText); onClose();
  };

  const runTerminalCmd = async () => {
    if (!termCmd.trim()) return;
    setTermRunning(true); setTab("console");
    setOutput([]); setPort(null); setHtmlFile(null); setStopped(false); setRunning(true);
    lastOutputLen.current = 0; setPhase("running");
    try {
      await fetch("/api/agent4/exec", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId, command: termCmd.trim() }),
      });
      setTermCmd("");
      pollRef.current = setInterval(pollLogs, 400);
    } catch { setOutput(["خطأ في الاتصال"]); setRunning(false); }
    setTermRunning(false);
  };

  const installPackages = async () => {
    if (!pkgInput.trim()) return;
    setPkgRunning(true); setTab("console");
    setOutput([]); setPort(null); setHtmlFile(null); setStopped(false); setRunning(true);
    lastOutputLen.current = 0; setPhase("installing");
    const pkgs = pkgInput.trim().split(/[\s,]+/).filter(Boolean);
    try {
      await fetch("/api/agent4/install", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chatId, packages: pkgs, manager: pkgManager }),
      });
      setPkgInput("");
      pollRef.current = setInterval(pollLogs, 400);
    } catch { setOutput(["خطأ في الاتصال"]); setRunning(false); }
    setPkgRunning(false);
  };

  const handleAutoFixToken = () => {
    const tokenLines = output.filter(l => isTokenError(l) || isErrorLine(l)).slice(0, 10).join("\n");
    setAutoFixSent(true);
    onAutoFix(tokenLines || "خطأ: مفتاح API أو توكن غير صحيح أو مفقود. أصلح الملفات ليقرأ التوكن بشكل صحيح.");
    setTimeout(() => onClose(), 800);
  };

  const canPreview = !!port || !!htmlFile;
  const previewUrl = htmlFile
    ? `/api/agent4/preview-html?userId=${userId}&chatId=${chatId}&filename=${encodeURIComponent(htmlFile)}`
    : port ? `/api/agent4/proxy/${userId}/${chatId}/` : null;

  // For canvas mode: append ?canvas=1 to the proxy URL
  const activePreviewUrl = canvasMode && previewUrl && port
    ? `/api/agent4/proxy/${userId}/${chatId}/?canvas=1`
    : previewUrl;

  const domainUrl = customDomain && port
    ? `https://${chatId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 63)}.${customDomain}`
    : null;
  const displayUrl = domainUrl || (port ? `localhost:${port}` : htmlFile ? "معاينة HTML" : "");

  const phaseLabel: Record<string, string> = {
    idle: "جاهز", preparing: "يحدد ملف الدخول...", installing: "يثبت الحزم...",
    running: "يعمل", done: "انتهى", error: "خطأ",
  };
  const phaseColor: Record<string, string> = {
    idle: "#9ca3af", preparing: "#f59e0b", installing: "#3b82f6",
    running: "#f97316", done: "#9ca3af", error: "#ef4444",
  };

  // ── Dark palette for RunModal ──
  const DRK = {
    bg:        "#0c0c0f",
    surface:   "#13131a",
    card:      "#1a1a24",
    cardHover: "#1e1e2c",
    border:    "rgba(255,255,255,0.06)",
    borderMed: "rgba(255,255,255,0.1)",
    text:      "rgba(255,255,255,0.92)",
    textSec:   "rgba(255,255,255,0.48)",
    textMuted: "rgba(255,255,255,0.22)",
    accent:    "#cc785c",
    accentGlow:"rgba(204,120,92,0.18)",
    green:     "#22c55e",
    greenGlow: "rgba(34,197,94,0.15)",
    red:       "#ef4444",
    redGlow:   "rgba(239,68,68,0.15)",
    yellow:    "#f59e0b",
    blue:      "#60a5fa",
    input:     "#0a0a0e",
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end"
      style={{ background: "rgba(0,0,0,0.72)", animation: "a4fade .22s ease", backdropFilter: "blur(12px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{ANIM_CSS}</style>

      {/* ── Modal sheet ── */}
      <div className="flex flex-col overflow-hidden"
        style={{
          background: DRK.bg,
          borderRadius: "22px 22px 0 0",
          maxHeight: "93vh",
          animation: "a4slideup .3s cubic-bezier(.25,1.1,.5,1)",
          border: `1px solid ${DRK.borderMed}`,
          borderBottom: "none",
          boxShadow: "0 -20px 80px rgba(0,0,0,0.6), 0 -1px 0 rgba(255,255,255,0.04)",
        }}>

        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-0.5 flex-shrink-0">
          <div className="w-9 h-[4px] rounded-full" style={{ background: "rgba(255,255,255,0.14)" }} />
        </div>

        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-4 pt-3 pb-3 flex-shrink-0">
          {/* Logo + title */}
          <div className="w-9 h-9 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
            style={{ background: DRK.accentGlow, border: `1px solid ${DRK.accent}30` }}>
            <img src={droxLogo} alt="Drox" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[17px] tracking-tight" style={{ color: DRK.text }}>تشغيل المشروع</span>
              {/* Live status chip */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full flex-shrink-0"
                style={{
                  background: phase === "running" ? DRK.greenGlow : phase === "error" ? DRK.redGlow : phase === "installing" || phase === "preparing" ? "rgba(245,158,11,0.12)" : "rgba(255,255,255,0.06)",
                  border: `1px solid ${phase === "running" ? "rgba(34,197,94,0.25)" : phase === "error" ? "rgba(239,68,68,0.25)" : phase === "installing" || phase === "preparing" ? "rgba(245,158,11,0.25)" : "rgba(255,255,255,0.08)"}`,
                }}>
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{
                    background: phase === "running" ? DRK.green : phase === "error" ? DRK.red : phase === "installing" || phase === "preparing" ? DRK.yellow : DRK.textMuted,
                    animation: running ? "a4pulse .8s ease infinite" : "none",
                    boxShadow: running && phase === "running" ? `0 0 6px ${DRK.green}` : "none",
                  }} />
                <span className="text-[10px] font-semibold"
                  style={{ color: phase === "running" ? DRK.green : phase === "error" ? DRK.red : phase === "installing" || phase === "preparing" ? DRK.yellow : DRK.textMuted }}>
                  {phaseLabel[phase] || "جاهز"}{port ? ` :${port}` : ""}
                </span>
              </div>
            </div>
          </div>

          {/* Run / Stop */}
          {running ? (
            <button onClick={stopRun}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all active:scale-95"
              style={{ background: "rgba(239,68,68,0.18)", color: DRK.red, border: `1px solid rgba(239,68,68,0.3)` }}>
              <Square className="w-3.5 h-3.5" fill="currentColor" />إيقاف
            </button>
          ) : (
            <button onClick={startRun}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all active:scale-95"
              style={{ background: `linear-gradient(135deg, ${DRK.accent}, #b8604a)`, color: "#fff", boxShadow: `0 4px 14px ${DRK.accentGlow}` }}>
              <Play className="w-3.5 h-3.5" fill="currentColor" />تشغيل
            </button>
          )}

          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90"
            style={{ background: "rgba(255,255,255,0.07)", color: DRK.textSec }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Alert banners ── */}
        {hasTokenError && (
          <div className="flex-shrink-0 mx-4 mb-2 rounded-2xl overflow-hidden cursor-pointer"
            style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.22)", animation: "a4slideup .3s ease" }}
            onClick={() => setTab("config")}>
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(245,158,11,0.14)" }}>
                <KeyRound className="w-4 h-4" style={{ color: DRK.yellow }} />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold" style={{ color: DRK.yellow }}>توكن مفقود أو غير صحيح</div>
                <div className="text-xs mt-0.5" style={{ color: DRK.textSec }}>اضغط لإضافة القيم في تبويب Config</div>
              </div>
              <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: DRK.yellow }} />
            </div>
          </div>
        )}

        {errorLines.length > 0 && stopped && !hasTokenError && (
          <div className="flex-shrink-0 mx-4 mb-2 rounded-2xl overflow-hidden cursor-pointer"
            style={{ background: DRK.redGlow, border: "1px solid rgba(239,68,68,0.25)", animation: "a4slideup .3s ease" }}
            onClick={handleAutoFix}>
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(239,68,68,0.12)" }}>
                <AlertTriangle className="w-4 h-4" style={{ color: DRK.red }} />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold" style={{ color: DRK.red }}>تم اكتشاف {errorLines.length} خطأ</div>
                <div className="text-xs mt-0.5" style={{ color: DRK.textSec }}>اضغط للإصلاح التلقائي بالذكاء الاصطناعي</div>
              </div>
              <div className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold" style={{ background: DRK.red, color: "#fff" }}>
                <Wrench className="w-3 h-3" />إصلاح
              </div>
            </div>
          </div>
        )}

        {/* ── Tab Bar ── */}
        <div className="flex-shrink-0 px-4 pb-3">
          <div className="flex gap-0.5 p-1 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${DRK.border}` }}>
            {[
              { id: "console", icon: <Terminal className="w-3.5 h-3.5" />, label: "Console" },
              { id: "preview", icon: <Eye className="w-3.5 h-3.5" />, label: "معاينة", disabled: !canPreview },
              { id: "config", icon: <KeyRound className="w-3.5 h-3.5" />, label: "Config", badge: Object.keys(existingConfig).length || 0 },
              { id: "terminal", icon: <Terminal className="w-3.5 h-3.5" />, label: "Shell" },
              { id: "packages", icon: <Folder className="w-3.5 h-3.5" />, label: "حزم" },
              { id: "droxdb", icon: <Database className="w-3.5 h-3.5" />, label: "DB", badge2: droxStats?.entryCount || 0 },
            ].map(t => {
              const isActive = tab === t.id;
              return (
                <button key={t.id}
                  onClick={() => { if (!(t as any).disabled) { setTab(t.id as any); if (t.id === "droxdb") { setDroxView("overview"); loadDroxDb(); } } }}
                  disabled={(t as any).disabled}
                  className="relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-[10px] font-semibold transition-all active:scale-95"
                  style={{
                    background: isActive ? DRK.accent : "transparent",
                    color: (t as any).disabled ? DRK.textMuted : isActive ? "#fff" : DRK.textSec,
                    boxShadow: isActive ? `0 2px 12px ${DRK.accentGlow}, 0 0 0 1px ${DRK.accent}40` : "none",
                  }}>
                  <span>{(t as any).icon}</span>
                  <span className="leading-none">{t.label}</span>
                  {(t as any).badge > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ background: DRK.blue, color: "#fff" }}>{(t as any).badge}</span>
                  )}
                  {(t as any).badge2 > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ background: DRK.accent, color: "#fff" }}>{(t as any).badge2 > 99 ? "99+" : (t as any).badge2}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Content area ── */}
        <div className="flex-1 overflow-hidden">

          {/* ── Console Tab ── */}
          {tab === "console" && (
            <div ref={consoleRef} className="h-full overflow-y-auto" style={{ background: DRK.surface }}>
              {/* Toolbar */}
              <div className="sticky top-0 flex items-center gap-2 px-4 py-2.5 border-b z-10"
                style={{ background: DRK.surface, borderColor: DRK.border, backdropFilter: "blur(8px)" }}>
                <div className="flex gap-1.5">
                  {["#ff5f57","#febc2e","#28c840"].map((c,i)=><div key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}
                </div>
                <span className="text-[11px] font-medium flex-1 text-center" style={{ color: DRK.textMuted }}>drox — console</span>
                {running && <Spin size={11} color={DRK.accent} />}
              </div>
              <div className="p-4" style={{ fontFamily: "'JetBrains Mono','Fira Code','Cascadia Code',monospace", fontSize: 12 }}>
                {output.map((line, i) => {
                  const err = isErrorLine(line);
                  const warn = line.includes("⚠️");
                  const ok = line.includes("✅") || line.includes("جارٍ") || line.includes("تم");
                  const sep = line.includes("━") || line.includes("══") || line.includes("╔") || line.includes("╚") || line.includes("║");
                  const info = line.includes("[Agent4]") || line.includes("🔵");
                  return (
                    <div key={i} className="flex gap-3" style={{ lineHeight: 1.8 }}>
                      <span style={{ color: "rgba(255,255,255,0.1)", flexShrink: 0, userSelect: "none", minWidth: 28, textAlign: "right", fontSize: 10, paddingTop: 1 }}>{i + 1}</span>
                      <span className="break-all whitespace-pre-wrap"
                        style={{ color: err ? "#ff6b6b" : ok ? "#4ade80" : warn ? "#fcd34d" : sep ? "rgba(255,255,255,0.15)" : info ? DRK.blue : "rgba(255,255,255,0.72)" }}>
                        {line || " "}
                      </span>
                    </div>
                  );
                })}
                {running && (
                  <div className="flex items-center gap-2 pt-3 mt-1 border-t" style={{ borderColor: DRK.border }}>
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: DRK.accent, animation: "a4pulse .6s ease infinite", boxShadow: `0 0 6px ${DRK.accent}` }} />
                    <span style={{ fontSize: 11, color: DRK.textSec }}>{phaseLabel[phase] || "يعمل..."}</span>
                  </div>
                )}
                <div className="h-6" />
              </div>
            </div>
          )}

          {/* ── Preview Tab ── */}
          {tab === "preview" && (
            <div className="h-full flex flex-col" style={{ background: DRK.surface }}>
              {activePreviewUrl ? (
                <>
                  {/* ── Browser Chrome Bar ── */}
                  <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 border-b"
                    style={{ background: DRK.card, borderColor: DRK.border }}>
                    {/* Traffic lights */}
                    <div className="flex gap-1 flex-shrink-0">
                      {["#ff5f57","#febc2e","#28c840"].map((c,i)=><div key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}
                    </div>
                    {/* URL bar */}
                    <div className="flex-1 mx-1 px-2 py-1 rounded-lg text-[10px] font-mono text-center truncate"
                      style={{ background: DRK.bg, color: domainUrl ? "#4ade80" : DRK.textSec, border: `1px solid ${domainUrl ? "rgba(74,222,128,0.25)" : DRK.border}` }}
                      title={displayUrl}>
                      {displayUrl}
                    </div>
                    {/* Device selector */}
                    <div className="flex gap-0.5 flex-shrink-0">
                      {([
                        { id: "mobile",     icon: <Smartphone className="w-3 h-3" />,  title: "موبايل (390px)"   },
                        { id: "tablet",     icon: <Tablet     className="w-3 h-3" />,  title: "تابلت (768px)"   },
                        { id: "desktop",    icon: <Monitor    className="w-3 h-3" />,  title: "ديسكتوب (1280px)" },
                        { id: "fullscreen", icon: <Maximize2  className="w-3 h-3" />,  title: "ملء الشاشة"       },
                      ] as const).map(d => (
                        <button key={d.id} title={d.title}
                          onClick={() => setPreviewDevice(d.id)}
                          className="w-6 h-6 rounded flex items-center justify-center transition-all active:scale-90"
                          style={{ background: previewDevice === d.id ? DRK.accent : "rgba(255,255,255,0.06)", color: previewDevice === d.id ? "#fff" : DRK.textSec }}>
                          {d.icon}
                        </button>
                      ))}
                    </div>
                    {/* Canvas toggle */}
                    <button title="Canvas Mode — تعديل بصري مباشر"
                      onClick={() => { setCanvasMode(!canvasMode); setCanvasExport(null); }}
                      className="flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all active:scale-90"
                      style={{ background: canvasMode ? "rgba(204,120,92,0.25)" : "rgba(255,255,255,0.06)", color: canvasMode ? DRK.accent : DRK.textSec, border: `1px solid ${canvasMode ? `${DRK.accent}50` : "transparent"}` }}>
                      <Paintbrush className="w-3 h-3" />Canvas
                    </button>
                    {/* External open */}
                    <button onClick={() => window.open(domainUrl || previewUrl || "", "_blank")}
                      className="flex-shrink-0 w-6 h-6 rounded flex items-center justify-center active:scale-90 transition-all"
                      style={{ background: "rgba(255,255,255,0.06)", color: DRK.textSec }}>
                      <Eye className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Canvas export notification */}
                  {canvasExport && (
                    <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 border-b"
                      style={{ background: "rgba(204,120,92,0.08)", borderColor: `${DRK.accent}30` }}>
                      <Code2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: DRK.accent }} />
                      <span className="text-[10px] flex-1 truncate font-mono" style={{ color: DRK.textSec }}>{canvasExport.slice(0, 80)}…</span>
                      <button onClick={() => { navigator.clipboard.writeText(canvasExport); }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all active:scale-90"
                        style={{ background: DRK.accent, color: "#fff" }}>
                        <ClipboardCopy className="w-3 h-3" />نسخ CSS
                      </button>
                      <button onClick={() => setCanvasExport(null)}
                        className="w-5 h-5 rounded flex items-center justify-center"
                        style={{ background: "rgba(255,255,255,0.07)", color: DRK.textSec }}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* ── Device Frame Container ── */}
                  <div className="flex-1 overflow-auto flex items-start justify-center"
                    style={{ background: previewDevice === "fullscreen" ? DRK.surface : "#0d0d14", padding: previewDevice === "fullscreen" ? 0 : "16px 8px" }}>
                    {previewDevice === "fullscreen" ? (
                      <iframe src={activePreviewUrl} className="w-full h-full border-0" title="Preview"
                        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" />
                    ) : previewDevice === "mobile" ? (
                      /* ── Phone Frame ── */
                      <div className="relative flex-shrink-0" style={{
                        width: 390, height: 844,
                        background: "#1a1a1f", borderRadius: 50,
                        border: "10px solid #2a2a35",
                        boxShadow: "0 30px 80px rgba(0,0,0,0.8), inset 0 0 0 2px rgba(255,255,255,0.05)"
                      }}>
                        {/* Notch */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-10"
                          style={{ width: 126, height: 36, background: "#1a1a1f", borderBottomLeftRadius: 20, borderBottomRightRadius: 20 }} />
                        {/* Side buttons */}
                        <div className="absolute -right-3 top-24 w-1.5 rounded-full" style={{ height: 70, background: "#2a2a35" }} />
                        <div className="absolute -left-3 top-20 w-1.5 rounded-full" style={{ height: 45, background: "#2a2a35" }} />
                        <div className="absolute -left-3 top-32 w-1.5 rounded-full" style={{ height: 45, background: "#2a2a35" }} />
                        {/* Screen */}
                        <div className="overflow-hidden rounded-[42px] w-full h-full">
                          <iframe src={activePreviewUrl} style={{ width: "100%", height: "100%", border: "none", display: "block" }} title="Preview Mobile"
                            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" />
                        </div>
                        {/* Home indicator */}
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full"
                          style={{ width: 120, height: 5, background: "rgba(255,255,255,0.25)" }} />
                      </div>
                    ) : previewDevice === "tablet" ? (
                      /* ── Tablet Frame ── */
                      <div className="relative flex-shrink-0" style={{
                        width: 768, height: 1024,
                        background: "#1a1a1f", borderRadius: 30,
                        border: "12px solid #2a2a35",
                        boxShadow: "0 30px 80px rgba(0,0,0,0.8), inset 0 0 0 2px rgba(255,255,255,0.05)"
                      }}>
                        {/* Camera */}
                        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full"
                          style={{ background: "#111" }} />
                        {/* Screen */}
                        <div className="overflow-hidden rounded-[20px] w-full h-full">
                          <iframe src={activePreviewUrl} style={{ width: "100%", height: "100%", border: "none", display: "block" }} title="Preview Tablet"
                            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" />
                        </div>
                        {/* Home button */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full"
                          style={{ width: 40, height: 40, border: "2px solid rgba(255,255,255,0.1)" }} />
                      </div>
                    ) : (
                      /* ── Desktop Frame ── */
                      <div className="flex-shrink-0" style={{
                        width: "min(100%, 1280px)",
                        background: "#1a1a1f", borderRadius: 16,
                        border: "8px solid #2a2a35",
                        boxShadow: "0 30px 80px rgba(0,0,0,0.7)",
                        overflow: "hidden"
                      }}>
                        {/* Menu bar */}
                        <div className="flex items-center gap-2 px-4 py-2.5" style={{ background: "#212128", borderBottom: "1px solid #2a2a35" }}>
                          <div className="flex gap-1.5">
                            {["#ff5f57","#febc2e","#28c840"].map((c,i)=><div key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}
                          </div>
                          <div className="flex-1 mx-4 px-3 py-1 rounded-md text-[11px] font-mono text-center truncate"
                            style={{ background: "#18181f", color: "#888", border: "1px solid #2a2a35", maxWidth: 600, margin: "0 auto" }}>
                            {displayUrl}
                          </div>
                        </div>
                        {/* Screen */}
                        <div style={{ height: 700 }}>
                          <iframe src={activePreviewUrl} style={{ width: "100%", height: "100%", border: "none", display: "block" }} title="Preview Desktop"
                            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" />
                        </div>
                        {/* Taskbar */}
                        <div className="h-8" style={{ background: "#1a1a1f", borderTop: "1px solid #2a2a35" }} />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full gap-4">
                  <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
                    style={{ background: `rgba(204,120,92,0.1)`, border: `1px solid ${DRK.accent}30` }}>
                    <Eye className="w-9 h-9" style={{ color: DRK.accent }} />
                  </div>
                  <div className="text-center">
                    <div className="font-semibold text-base" style={{ color: DRK.text }}>لا توجد معاينة بعد</div>
                    <div className="text-sm mt-1" style={{ color: DRK.textSec }}>شغّل المشروع لتظهر المعاينة هنا</div>
                  </div>
                  <button onClick={startRun}
                    className="flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold mt-1 transition-all active:scale-95"
                    style={{ background: `linear-gradient(135deg, ${DRK.accent}, #b8604a)`, color: "#fff", boxShadow: `0 4px 14px ${DRK.accentGlow}` }}>
                    <Play className="w-4 h-4" fill="currentColor" />ابدأ التشغيل
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Config Tab ── */}
          {tab === "config" && (
            <div className="overflow-y-auto h-full" style={{ background: DRK.surface }}>
              <div className="px-4 pt-2 pb-8 max-w-lg mx-auto">

                {detectedKeys.length > 0 ? (
                  <>
                    <div className="px-1 mb-3 mt-4 flex items-center gap-2">
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>المتغيرات المطلوبة</span>
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                    </div>

                    <div className="rounded-2xl overflow-hidden mb-4" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                      {detectedKeys.map((dk, idx) => {
                        const alreadySaved = !!existingConfig[dk.key];
                        const isSaving = savingKey === dk.key;
                        const isSaved = savedKeys.has(dk.key);
                        return (
                          <div key={dk.key}>
                            {idx > 0 && <div className="h-px" style={{ background: DRK.border }} />}
                            <div className="px-4 py-3.5">
                              <div className="flex items-center gap-2 mb-2.5">
                                <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                                  style={{ background: alreadySaved ? DRK.greenGlow : "rgba(245,158,11,0.12)", border: `1px solid ${alreadySaved ? "rgba(34,197,94,0.25)" : "rgba(245,158,11,0.25)"}` }}>
                                  {alreadySaved
                                    ? <Check className="w-3.5 h-3.5" style={{ color: DRK.green }} />
                                    : <KeyRound className="w-3 h-3" style={{ color: DRK.yellow }} />}
                                </div>
                                <span className="text-sm font-mono font-semibold flex-1" style={{ color: DRK.text }}>{dk.key}</span>
                                {alreadySaved && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: DRK.greenGlow, color: DRK.green, border: `1px solid rgba(34,197,94,0.2)` }}>محفوظ ✓</span>
                                )}
                              </div>
                              {!alreadySaved && (
                                <div className="flex gap-2">
                                  <input
                                    value={detectedValues[dk.key] || ""}
                                    onChange={e => setDetectedValues(prev => ({ ...prev, [dk.key]: e.target.value }))}
                                    type={dk.type === "password" ? "password" : "text"}
                                    placeholder={`أدخل ${dk.label}`}
                                    className="flex-1 px-3 py-2 rounded-xl text-sm font-mono outline-none"
                                    style={{ background: DRK.input, color: DRK.text, border: `1px solid ${DRK.borderMed}` }} />
                                  <button onClick={() => saveDetectedKey(dk.key)}
                                    disabled={isSaving || !detectedValues[dk.key]?.trim()}
                                    className="px-4 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 flex-shrink-0"
                                    style={{ background: isSaved ? DRK.greenGlow : detectedValues[dk.key]?.trim() ? DRK.accent : "rgba(255,255,255,0.07)", color: detectedValues[dk.key]?.trim() ? "#fff" : DRK.textMuted }}>
                                    {isSaving ? <Spin size={14} color="#fff" /> : isSaved ? "✓" : "حفظ"}
                                  </button>
                                </div>
                              )}
                              {alreadySaved && (
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: DRK.input, border: `1px solid ${DRK.border}` }}>
                                  <span className="text-xs font-mono flex-1" style={{ color: DRK.textMuted }}>{"•".repeat(10)}</span>
                                  <button onClick={() => setExistingConfig(prev => { const n = {...prev}; delete n[dk.key]; return n; })}
                                    className="text-xs font-medium" style={{ color: DRK.red }}>تغيير</button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {detectedKeys.every(dk => !!existingConfig[dk.key]) && (
                      <button onClick={() => { setTab("console"); startRun(); }}
                        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold transition-all active:scale-[0.98] mb-4"
                        style={{ background: `linear-gradient(135deg, ${DRK.accent}, #b8604a)`, color: "#fff", animation: "a4slideup .3s ease", boxShadow: `0 6px 20px ${DRK.accentGlow}` }}>
                        <Play className="w-5 h-5" fill="currentColor" />
                        تشغيل المشروع الآن
                      </button>
                    )}

                    {detectedKeys.some(dk => !existingConfig[dk.key]) && (
                      <div className="flex items-start gap-3 px-4 py-3 rounded-2xl mb-4" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.18)" }}>
                        <span className="text-base flex-shrink-0">💡</span>
                        <p className="text-xs leading-relaxed" style={{ color: "rgba(245,158,11,0.8)" }}>
                          أدخل جميع القيم المطلوبة واحفظها، ثم سيظهر زر التشغيل.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="px-1 mb-3 mt-4 flex items-center gap-2">
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>إضافة متغير يدوياً</span>
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                    </div>
                    <div className="rounded-2xl overflow-hidden mb-4" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                      <div className="px-4 py-4">
                        <input value={configKey} onChange={e => setConfigKey(e.target.value)}
                          placeholder="اسم المتغير (مثال: TOKEN)"
                          className="w-full px-3 py-2.5 rounded-xl text-sm font-mono outline-none mb-3"
                          style={{ background: DRK.input, color: DRK.text, border: `1px solid ${DRK.borderMed}` }} />
                        <input value={configValue} onChange={e => setConfigValue(e.target.value)} type="password"
                          placeholder="القيمة"
                          className="w-full px-3 py-2.5 rounded-xl text-sm font-mono outline-none mb-4"
                          style={{ background: DRK.input, color: DRK.text, border: `1px solid ${DRK.borderMed}` }} />
                        <button onClick={saveConfig} disabled={configSaving || !configKey.trim() || !configValue.trim()}
                          className="w-full py-3 rounded-xl text-sm font-semibold transition-all active:scale-95"
                          style={{ background: configSaved ? DRK.green : configKey.trim() && configValue.trim() ? DRK.accent : "rgba(255,255,255,0.07)", color: configKey.trim() && configValue.trim() ? "#fff" : DRK.textMuted }}>
                          {configSaved ? "✓ تم الحفظ" : configSaving ? "جاري الحفظ..." : "حفظ"}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {Object.keys(existingConfig).length > 0 && (
                  <>
                    <div className="px-1 mb-3 mt-2 flex items-center gap-2">
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>المحفوظة</span>
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                    </div>
                    <div className="rounded-2xl overflow-hidden" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                      {Object.entries(existingConfig).map(([k, v], idx) => (
                        <div key={k}>
                          {idx > 0 && <div className="h-px" style={{ background: DRK.border }} />}
                          <div className="flex items-center gap-3 px-4 py-3">
                            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: DRK.greenGlow, border: `1px solid rgba(34,197,94,0.2)` }}>
                              <Check className="w-4 h-4" style={{ color: DRK.green }} />
                            </div>
                            <span className="text-sm font-mono font-medium flex-1 min-w-0 truncate" style={{ color: DRK.text }}>{k}</span>
                            <span className="text-sm font-mono flex-shrink-0" style={{ color: DRK.textMuted, letterSpacing: 2 }}>{"•".repeat(Math.min(8, v.length))}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Terminal Tab ── */}
          {tab === "terminal" && (
            <div className="h-full flex flex-col" style={{ background: DRK.surface }}>
              <div className="flex items-center gap-2 px-4 py-2.5 flex-shrink-0 border-b" style={{ borderColor: DRK.border, background: DRK.card }}>
                <div className="flex gap-1.5">
                  {["#ff5f57","#febc2e","#28c840"].map((c,i)=><div key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}
                </div>
                <span className="text-xs font-medium flex-1 text-center" style={{ color: DRK.textMuted }}>Shell — {userId.slice(0,6)}</span>
              </div>
              <div className="px-4 pt-4 pb-3 flex-shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: DRK.textMuted }}>أوامر سريعة</div>
                <div className="rounded-2xl overflow-hidden" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                  {["ls -la","pwd","node --version","python3 --version","npm list --depth=0","cat package.json"].map((cmd, i) => (
                    <div key={cmd}>
                      {i > 0 && <div className="h-px" style={{ background: DRK.border }} />}
                      <button onClick={() => setTermCmd(cmd)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-all"
                        style={{ background: "transparent" }}
                        onMouseEnter={e => (e.currentTarget.style.background = DRK.cardHover)}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                        <span className="text-sm font-mono font-bold" style={{ color: DRK.accent }}>$</span>
                        <span className="text-sm font-mono" style={{ color: DRK.text }}>{cmd}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex-1" />
              <div className="flex-shrink-0 border-t p-3 flex gap-2" style={{ borderColor: DRK.border, background: DRK.card }}>
                <span className="text-sm font-mono self-center flex-shrink-0 font-bold" style={{ color: DRK.accent }}>$</span>
                <input value={termCmd} onChange={e => setTermCmd(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && runTerminalCmd()}
                  placeholder="اكتب الأمر..."
                  className="flex-1 px-3 py-2 rounded-xl text-sm font-mono outline-none"
                  style={{ background: DRK.input, color: DRK.text, border: `1px solid ${DRK.borderMed}` }} />
                <button onClick={runTerminalCmd} disabled={termRunning || !termCmd.trim()}
                  className="px-4 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95"
                  style={{ background: termCmd.trim() ? DRK.accent : "rgba(255,255,255,0.07)", color: termCmd.trim() ? "#fff" : DRK.textMuted }}>
                  {termRunning ? <Spin size={14} color="#fff" /> : "تنفيذ"}
                </button>
              </div>
              <div style={{ height: "env(safe-area-inset-bottom, 0px)", background: DRK.card }} />
            </div>
          )}

          {/* ── Packages Tab ── */}
          {tab === "packages" && (
            <div className="overflow-y-auto h-full" style={{ background: DRK.surface }}>
              <div className="px-4 pt-2 pb-8 max-w-lg mx-auto">
                <div className="px-1 mb-3 mt-4 flex items-center gap-2">
                  <div className="h-px flex-1" style={{ background: DRK.border }} />
                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>مدير الحزم</span>
                  <div className="h-px flex-1" style={{ background: DRK.border }} />
                </div>
                <div className="flex gap-1 p-1 rounded-xl mb-4" style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${DRK.border}` }}>
                  {["npm","pip3","yarn","pnpm"].map(m => (
                    <button key={m} onClick={() => setPkgManager(m)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all"
                      style={{ background: pkgManager === m ? DRK.accent : "transparent", color: pkgManager === m ? "#fff" : DRK.textSec, boxShadow: pkgManager === m ? `0 2px 8px ${DRK.accentGlow}` : "none" }}>
                      {m}
                    </button>
                  ))}
                </div>
                <div className="rounded-2xl overflow-hidden mb-4" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                  <div className="px-4 py-4">
                    <div className="text-xs mb-3" style={{ color: DRK.textSec }}>
                      {pkgManager === "pip3" ? "أسماء الحزم (مثال: requests flask)" : "أسماء الحزم (مثال: express discord.js)"}
                    </div>
                    <input value={pkgInput} onChange={e => setPkgInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && installPackages()}
                      placeholder={pkgManager === "pip3" ? "requests flask numpy..." : "express axios dotenv..."}
                      className="w-full px-3 py-2.5 rounded-xl text-sm font-mono outline-none mb-4"
                      style={{ background: DRK.input, color: DRK.text, border: `1px solid ${DRK.borderMed}` }} />
                    <button onClick={installPackages} disabled={pkgRunning || !pkgInput.trim()}
                      className="w-full py-3 rounded-xl text-sm font-semibold transition-all active:scale-95"
                      style={{ background: pkgInput.trim() ? `linear-gradient(135deg, ${DRK.accent}, #b8604a)` : "rgba(255,255,255,0.06)", color: pkgInput.trim() ? "#fff" : DRK.textMuted }}>
                      {pkgRunning ? "جاري التثبيت..." : `تثبيت باستخدام ${pkgManager}`}
                    </button>
                  </div>
                </div>
                <div className="px-1 text-xs leading-relaxed" style={{ color: DRK.textSec }}>
                  يمكنك كتابة أكثر من حزمة مفصولة بمسافة. مثال: <span className="font-mono px-1.5 py-0.5 rounded-md" style={{ background: "rgba(255,255,255,0.08)", color: DRK.text }}>discord.js axios dotenv</span>
                </div>
              </div>
            </div>
          )}

          {/* ── DroxDB Tab ── */}
          {tab === "droxdb" && (
            <div className="h-full flex flex-col overflow-hidden" style={{ background: DRK.surface }}>

              {/* ─── Overview view ─── */}
              {droxView === "overview" && (
                <div className="flex-1 overflow-y-auto">
                  <div className="flex items-center justify-between px-4 pt-5 pb-3 flex-shrink-0">
                    <span className="text-[15px] font-bold" style={{ color: DRK.text }}>قواعد البيانات</span>
                    <button onClick={() => { loadDroxDb(); }}
                      className="flex items-center gap-1.5 text-sm transition-all active:opacity-60 px-3 py-1.5 rounded-xl"
                      style={{ color: DRK.textSec, background: "rgba(255,255,255,0.06)", border: `1px solid ${DRK.border}` }}>
                      <RefreshCw className={`w-3.5 h-3.5 ${droxLoading ? "animate-spin" : ""}`} />
                      <span className="text-xs">تحديث</span>
                    </button>
                  </div>

                  <div className="h-px mx-4" style={{ background: DRK.border }} />

                  <div className="px-4 pt-4 pb-8">
                    {/* DB Card */}
                    <button
                      onClick={() => { setDroxView("data"); loadDroxDb(); }}
                      className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl text-left transition-all active:opacity-70 mb-5"
                      style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}
                      onMouseEnter={e => (e.currentTarget.style.background = DRK.cardHover)}
                      onMouseLeave={e => (e.currentTarget.style.background = DRK.card)}>
                      <div className="flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: DRK.accentGlow, border: `1px solid ${DRK.accent}30` }}>
                        <Database className="w-5 h-5" style={{ color: DRK.accent }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-semibold" style={{ color: DRK.text }}>Drox Database</div>
                        <div className="text-[13px] mt-0.5" style={{ color: DRK.textSec }}>
                          {droxStats
                            ? `${droxStats.usedMB < 0.01 && droxStats.usedMB > 0 ? "<0.01" : droxStats.usedMB.toFixed(2)} MB / 150 MB`
                            : "اضغط تحديث لعرض الحجم"}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: DRK.textMuted }} />
                    </button>

                    {/* Storage stats */}
                    <div className="px-1 mb-3 flex items-center gap-2">
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>مساحة التخزين</span>
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                    </div>
                    <div className="rounded-2xl p-4 mb-5" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                      {droxStats ? (
                        <>
                          <div className="flex items-baseline justify-between mb-3">
                            <span className="text-[13px]" style={{ color: DRK.textSec }}>مستخدم</span>
                            <span className="text-[17px] font-bold" style={{ color: DRK.text }}>
                              {droxStats.usedMB < 0.01 && droxStats.usedMB > 0 ? "<0.01" : droxStats.usedMB.toFixed(2)} <span className="text-sm font-medium" style={{ color: DRK.textSec }}>MB</span>
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full overflow-hidden mb-2" style={{ background: "rgba(255,255,255,0.07)" }}>
                            <div className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${Math.max(droxStats.percentUsed > 0 ? 2 : 0, Math.min(droxStats.percentUsed, 100))}%`,
                                background: droxStats.percentUsed > 80 ? DRK.red : droxStats.percentUsed > 60 ? DRK.yellow : DRK.accent }} />
                          </div>
                          <div className="text-[12px]" style={{ color: DRK.textMuted }}>متبقي: {(150 - droxStats.usedMB).toFixed(1)} MB من 150 MB</div>
                        </>
                      ) : (
                        <span className="text-sm" style={{ color: DRK.textSec }}>اضغط تحديث لعرض إحصائيات التخزين</span>
                      )}
                    </div>

                    <div className="px-1 mb-3 flex items-center gap-2">
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                      <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: DRK.textMuted }}>عدد المدخلات</span>
                      <div className="h-px flex-1" style={{ background: DRK.border }} />
                    </div>
                    <div className="rounded-2xl p-4" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                      <div className="text-[26px] font-bold" style={{ color: DRK.text }}>
                        {droxStats ? droxStats.entryCount : "—"}
                      </div>
                      <div className="text-[12px] mt-0.5" style={{ color: DRK.textSec }}>مدخل مخزّن في قاعدة البيانات</div>
                    </div>
                  </div>
                </div>
              )}

              {/* ─── Data view ─── */}
              {droxView === "data" && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Breadcrumb */}
                  <div className="flex items-center gap-1.5 px-4 py-2.5 flex-shrink-0 border-b" style={{ background: DRK.card, borderColor: DRK.border }}>
                    <button onClick={() => setDroxView("overview")} className="text-[13px] transition-all active:opacity-50" style={{ color: DRK.textSec }}>كل القواعد</button>
                    <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" style={{ color: DRK.textMuted }} />
                    <span className="text-[13px] font-medium" style={{ color: DRK.text }}>Drox Database</span>
                  </div>

                  {/* Toolbar */}
                  <div className="flex items-center gap-2 px-3 py-2 flex-shrink-0 border-b" style={{ background: DRK.card, borderColor: DRK.border }}>
                    <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: DRK.input, border: `1px solid ${DRK.borderMed}` }}>
                      <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 flex-shrink-0" style={{ color: DRK.textMuted }}>
                        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5"/>
                        <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                      <input value={droxSearch} onChange={e => setDroxSearch(e.target.value)}
                        placeholder="بحث..."
                        className="flex-1 text-[13px] outline-none bg-transparent"
                        style={{ color: DRK.text }} />
                      {droxSearch && <button onClick={() => setDroxSearch("")} className="text-xs" style={{ color: DRK.textMuted }}>✕</button>}
                    </div>
                    <button onClick={loadDroxDb} disabled={droxLoading}
                      className="w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90"
                      style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${DRK.border}` }}>
                      <RefreshCw className={`w-4 h-4 ${droxLoading ? "animate-spin" : ""}`} style={{ color: DRK.textSec }} />
                    </button>
                    {droxStats && droxStats.entryCount > 0 && (
                      <button onClick={handleDroxClear} disabled={droxClearing}
                        className="w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90"
                        style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
                        {droxClearing
                          ? <Spin size={12} color={DRK.red} />
                          : <Trash2 className="w-4 h-4" style={{ color: DRK.red }} />}
                      </button>
                    )}
                  </div>

                  {/* Entries */}
                  <div className="flex-1 overflow-y-auto" style={{ background: DRK.surface }}>
                    <div className="p-3">
                      {droxLoading && droxEntries.length === 0 && (
                        <div className="flex items-center justify-center h-32">
                          <Spin size={22} color={DRK.accent} />
                        </div>
                      )}

                      {!droxLoading && (!droxStats || droxStats.entryCount === 0) && (
                        <div className="rounded-2xl px-4 py-6 text-center text-[13px]"
                          style={{ background: DRK.card, border: `1px solid ${DRK.border}`, color: DRK.textSec }}>
                          لا توجد بيانات في القاعدة
                        </div>
                      )}

                      {droxEntries.length > 0 && (
                        <div className="rounded-2xl overflow-hidden" style={{ background: DRK.card, border: `1px solid ${DRK.border}` }}>
                          {droxEntries
                            .filter(e => !droxSearch || e.key.toLowerCase().includes(droxSearch.toLowerCase()) || e.preview.toLowerCase().includes(droxSearch.toLowerCase()))
                            .map((entry, idx) => {
                              const typeColors: Record<string, { bg: string; text: string }> = {
                                array:   { bg: "rgba(245,158,11,0.12)", text: "#f59e0b" },
                                object:  { bg: "rgba(96,165,250,0.12)", text: "#60a5fa" },
                                number:  { bg: "rgba(34,197,94,0.12)", text: "#22c55e" },
                                boolean: { bg: "rgba(167,139,250,0.12)", text: "#a78bfa" },
                                string:  { bg: "rgba(255,255,255,0.07)", text: DRK.textSec },
                              };
                              const tc = typeColors[entry.type] || typeColors.string;
                              return (
                                <div key={entry.key}>
                                  {idx > 0 && <div className="h-px" style={{ background: DRK.border }} />}
                                  <div className="cursor-pointer"
                                    onClick={() => setDroxSelectedKey(droxSelectedKey === entry.key ? null : entry.key)}>
                                    <div className="flex items-center gap-3 px-4 py-3"
                                      onMouseEnter={e => (e.currentTarget.parentElement!.style.background = DRK.cardHover)}
                                      onMouseLeave={e => (e.currentTarget.parentElement!.style.background = "")}>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-0.5">
                                          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold font-mono"
                                            style={{ background: tc.bg, color: tc.text }}>{entry.type}</span>
                                          <span className="text-[13px] font-semibold truncate" style={{ color: DRK.text }}>{entry.key}</span>
                                        </div>
                                        <div className="text-[12px] truncate" style={{ color: DRK.textSec }}>{entry.preview}</div>
                                      </div>
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        <button onClick={ev => { ev.stopPropagation(); handleDroxDelete(entry.key); }}
                                          disabled={droxDeleting === entry.key}
                                          className="w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-90"
                                          style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.18)" }}>
                                          {droxDeleting === entry.key
                                            ? <Spin size={10} color={DRK.red} />
                                            : <Trash2 className="w-3.5 h-3.5" style={{ color: DRK.red }} />}
                                        </button>
                                        <ChevronRight className="w-4 h-4 transition-transform"
                                          style={{ color: DRK.textMuted, transform: droxSelectedKey === entry.key ? "rotate(90deg)" : "rotate(0deg)" }} />
                                      </div>
                                    </div>
                                    {droxSelectedKey === entry.key && (
                                      <div className="px-4 pb-4 border-t" style={{ borderColor: DRK.border }}>
                                        <div className="mt-3 p-3 rounded-xl overflow-x-auto" style={{ background: DRK.bg, border: `1px solid ${DRK.border}` }}>
                                          <pre className="text-[11px] font-mono m-0" style={{ color: DRK.textSec, whiteSpace: "pre-wrap", wordBreak: "break-all", maxHeight: 140, overflow: "auto" }}>
                                            {JSON.stringify(droxData[entry.key], null, 2)}
                                          </pre>
                                        </div>
                                        <div className="flex justify-between mt-2">
                                          <span className="text-[10px]" style={{ color: DRK.textMuted }}>الحجم: {entry.size} بايت</span>
                                          <span className="text-[10px]" style={{ color: DRK.textMuted }}>#{idx + 1}</span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom safe area */}
        <div style={{ height: "env(safe-area-inset-bottom, 0px)", background: DRK.surface, flexShrink: 0 }} />
      </div>
    </div>
  );
}

// ── Conv Item ──────────────────────────────────────────────────────────────────
function formatConvDate(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 86400 && d.getDate() === now.getDate()) return "اليوم";
  if (diff < 172800) return "أمس";
  const months = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  const monthsEn = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${monthsEn[d.getMonth()]} ${d.getDate()}`;
}

function ConvItem({ conv, active, onClick, onDelete }: { conv: Conversation; active: boolean; onClick: () => void; onDelete: () => void; }) {
  return (
    <div onClick={onClick}
      className="group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition-all relative"
      style={{
        background: active ? "rgba(0,0,0,0.07)" : "transparent",
        marginBottom: 1,
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = "rgba(0,0,0,0.04)"; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = active ? "rgba(0,0,0,0.07)" : "transparent"; }}>
      <div className="flex-1 min-w-0">
        <span className="truncate text-[13px] block leading-snug" style={{ fontWeight: active ? 500 : 400, color: active ? C.text : C.textSec }}>{conv.title}</span>
      </div>
      <span className="text-[11px] flex-shrink-0 group-hover:hidden" style={{ color: C.textMuted }}>
        {formatConvDate(conv.updatedAt || conv.createdAt)}
      </span>
      <button onClick={e => { e.stopPropagation(); onDelete(); }}
        className="hidden group-hover:flex w-6 h-6 items-center justify-center rounded-lg transition-all flex-shrink-0"
        style={{ color: C.textMuted }}>
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );
}

// ── Screenshot flow + Agent Action Executor ────────────────────────────────────
async function startScreenshotFlow(
  userId: string, chatId: string,
  injectMsg: (content: string) => void
) {
  // Start the project
  try {
    await fetch("/api/agent4/run", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId }),
    });
  } catch { return; }

  // Poll for port (up to 45 seconds)
  const start = Date.now();
  let port: number | null = null;
  while (Date.now() - start < 45000) {
    await new Promise(r => setTimeout(r, 1500));
    try {
      const r = await fetch(`/api/agent4/run-logs/${userId}/${chatId}`);
      const d = await r.json();
      if (d.port) { port = d.port; break; }
      if (d.stopped) break;
    } catch {}
  }

  if (!port) {
    injectMsg("📸 لم أتمكن من تشغيل الموقع لالتقاط لقطة الشاشة. تأكد أن المشروع صحيح ثم اضغط **تشغيل** يدوياً.");
    return;
  }

  // Wait a bit more for the page to fully render
  await new Promise(r => setTimeout(r, 2000));

  // Take a real screenshot via puppeteer
  try {
    const sr = await fetch("/api/agent4/screenshot", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, chatId, port }),
    });
    const sd = await sr.json();
    if (sd.success && sd.base64) {
      injectMsg(`[SCREENSHOT:${sd.base64}]`);
      return;
    }
  } catch {}

  // Fallback: show inline preview if screenshot failed
  injectMsg(`📸 **معاينة الموقع**\n[PREVIEW:${port}]`);
}

async function executeAgentActions(
  actions: AgentAction[], userId: string, chatId: string,
  onRunProject?: () => void
) {
  for (const action of actions) {
    try {
      if (action.type === "delete" && action.paths?.length) {
        await fetch("/api/agent4/bulk-delete", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, paths: action.paths }),
        });
      } else if (action.type === "rename" && action.oldPath && action.newPath) {
        await fetch("/api/agent4/rename", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, oldPath: action.oldPath, newPath: action.newPath }),
        });
      } else if (action.type === "move" && action.sourcePath && action.destPath) {
        await fetch("/api/agent4/move", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, sourcePath: action.sourcePath, destPath: action.destPath }),
        });
      } else if (action.type === "install" && action.packages?.length) {
        await fetch("/api/agent4/install", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, chatId, packages: action.packages, manager: action.manager || "npm" }),
        });
      } else if (action.type === "run") {
        onRunProject?.();
      } else if (action.type === "replaceInFile" && action.filename) {
        await fetch("/api/agent4/replace-in-file", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId, chatId,
            filename: action.filename,
            oldCode: action.oldCode || "",
            newCode: action.newCode || "",
          }),
        });
      }
    } catch {}
  }
}

// ── Stream helpers ──────────────────────────────────────────────────────────────
async function doStream(
  apiMessages: any[], userId: string, chatId: string, hasFiles: boolean,
  ctrl: AbortController,
  onChunk: (t: string) => void, onDone: (full: string, truncated: boolean) => void, onError: (msg: string) => void,
  modelId?: string
) {
  try {
    const res = await fetch("/api/agent4/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: apiMessages, userId, chatId, includeFiles: hasFiles, modelId }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) throw new Error("failed");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = "", buf = "", wasTruncated = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      for (const line of lines) {
        const t = line.trim(); if (!t.startsWith("data:")) continue;
        const d = t.slice(5).trim(); if (d === "[DONE]") continue;
        try {
          const p = JSON.parse(d);
          if (p.content) { full += p.content; onChunk(full); }
          if (p.truncated) { wasTruncated = true; }
          if (p.error === "no_credits") { onError("no_credits"); localStorage.removeItem(PENDING_KEY); return; }
          if (p.error && !p.content) { onError("حدث خطأ: " + p.error); localStorage.removeItem(PENDING_KEY); return; }
        } catch {}
      }
    }
    // Also detect truncation by counting unclosed code blocks
    const tripleCount = (full.match(/```/g) || []).length;
    const hasUnclosedBlock = tripleCount % 2 !== 0;
    onDone(full || "...", wasTruncated || hasUnclosedBlock);
    localStorage.removeItem(PENDING_KEY);
  } catch (err: any) {
    if (err.name !== "AbortError") { onError("حدث خطأ في الاتصال."); localStorage.removeItem(PENDING_KEY); }
  }
}

// ── Ad Slider (first visit) ────────────────────────────────────────────────────
const AD_SEEN_KEY = "agent4_ad_seen";

function AdSlider({ onClose }: { onClose: () => void }) {
  const slides = [
    {
      gradient: "linear-gradient(135deg, #a8edea 0%, #fed6e3 40%, #ffd89b 70%, #19547b 100%)",
      shapes: (
        <svg viewBox="0 0 400 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <ellipse cx="80" cy="60" rx="90" ry="70" fill="rgba(255,255,255,0.18)" />
          <ellipse cx="320" cy="140" rx="70" ry="55" fill="rgba(255,200,100,0.25)" />
          <ellipse cx="200" cy="30" rx="50" ry="40" fill="rgba(100,220,200,0.2)" />
          <path d="M250 80 L310 40 L350 100 Z" fill="rgba(255,255,255,0.12)" />
          <path d="M50 130 L90 90 L130 150 Z" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" fill="none" />
          <circle cx="340" cy="50" r="30" fill="rgba(255,150,200,0.2)" />
        </svg>
      ),
      title: "Agent 4 · صانع المشاريع",
      desc: "أنشئ مشاريع كاملة بالذكاء الاصطناعي — كود، ملفات، وتشغيل فوري. كل ما تحتاجه في مكان واحد.",
      btn: "ابدأ الآن",
    },
    {
      gradient: "linear-gradient(135deg, #c3f4ff 0%, #b8f5c8 40%, #ffe9a3 80%, #ffcba4 100%)",
      shapes: (
        <svg viewBox="0 0 400 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <rect x="60" y="30" width="100" height="80" rx="20" fill="rgba(255,255,255,0.2)" />
          <rect x="240" y="80" width="120" height="90" rx="24" fill="rgba(100,200,255,0.2)" />
          <circle cx="180" cy="120" r="50" fill="rgba(255,200,100,0.18)" />
          <path d="M30 160 Q100 100 200 130 T370 90" stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none" />
        </svg>
      ),
      title: "ملفاتك دائماً محفوظة",
      desc: "كل ملف يُنشئه Agent 4 يُحفظ تلقائياً. استعرض الكود، شغّل المشروع، وعدّل في أي وقت.",
      btn: "رائع!",
    },
    {
      gradient: "linear-gradient(135deg, #f5d0fe 0%, #b8c6ff 40%, #a8f0e0 80%, #ffd6a5 100%)",
      shapes: (
        <svg viewBox="0 0 400 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <polygon points="200,20 260,80 240,160 160,160 140,80" fill="rgba(255,255,255,0.15)" />
          <ellipse cx="100" cy="100" rx="80" ry="60" fill="rgba(200,150,255,0.2)" />
          <ellipse cx="320" cy="80" rx="60" ry="50" fill="rgba(100,200,255,0.2)" />
          <path d="M50 50 L100 20 L130 70" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" fill="none" />
        </svg>
      ),
      title: "رصيد مجاني $5 للبداية",
      desc: "ابدأ مجاناً بـ $5 رصيد تجريبي. أنشئ مشاريع احترافية وقم بالترقية متى تريد.",
      btn: "ابدأ مجاناً",
    },
  ];

  const [idx, setIdx] = useState(0);
  const slide = slides[idx];

  const next = () => {
    if (idx < slides.length - 1) setIdx(i => i + 1);
    else { localStorage.setItem(AD_SEEN_KEY, "1"); onClose(); }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center" style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)", animation: "a4fade .25s ease" }}>
      <style>{ANIM_CSS}</style>
      <div className="w-full max-w-md overflow-hidden" style={{ background: "#fff", borderRadius: "24px 24px 0 0", animation: "a4slideup .3s cubic-bezier(.32,1.04,.62,1)", paddingBottom: "max(env(safe-area-inset-bottom,0px),24px)" }}>

        {/* Image area */}
        <div className="relative overflow-hidden" style={{ height: 200, background: slide.gradient }}>
          {slide.shapes}
          <button onClick={() => { localStorage.setItem(AD_SEEN_KEY, "1"); onClose(); }}
            className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full"
            style={{ background: "rgba(255,255,255,0.85)", backdropFilter: "blur(4px)" }}>
            <X className="w-4 h-4" style={{ color: "#000" }} />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 pt-5 pb-2">
          <h2 className="text-[20px] font-black mb-2.5 text-right" style={{ color: "#000" }}>{slide.title}</h2>
          <p className="text-[14px] leading-relaxed text-right mb-5" style={{ color: "#6b6b6b" }}>{slide.desc}</p>

          {/* Dots */}
          <div className="flex justify-center gap-1.5 mb-4">
            {slides.map((_, i) => (
              <div key={i} onClick={() => setIdx(i)} className="rounded-full transition-all cursor-pointer"
                style={{ width: i === idx ? 20 : 6, height: 6, background: i === idx ? "#1a1a1a" : "rgba(0,0,0,0.15)" }} />
            ))}
          </div>

          {/* Button */}
          <button onClick={next}
            className="w-full py-4 rounded-2xl text-[15px] font-bold transition-all active:scale-95"
            style={{ background: "#1a1a1a", color: "#fff" }}>
            {slide.btn}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── PC Right Panel ─────────────────────────────────────────────────────────────
function PCRightPanel({ userId, chatId, convTitle, fileCount, onRunClick }: {
  userId: string; chatId: string | null; convTitle: string; fileCount: number; onRunClick: () => void;
}) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalLines, setTotalLines] = useState(0);

  useEffect(() => {
    if (!chatId || !userId || fileCount === 0) { setFiles([]); setTotalLines(0); return; }
    setLoading(true);
    Promise.all([
      fetch(`/api/agent4/files/${userId}/${chatId}`).then(r => r.json()),
      fetch(`/api/agent4/stats/${userId}/${chatId}`).then(r => r.json()).catch(() => ({})),
    ]).then(([fd, sd]) => {
      setFiles((fd.files || []).filter((f: ProjectFile) => !f.isDir));
      setTotalLines(sd?.totalLines || 0);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [chatId, userId, fileCount]);

  const fileColor = (ext: string) => {
    const m: Record<string, string> = {
      js: "#f7df1e", ts: "#3178c6", jsx: "#61dafb", tsx: "#61dafb",
      py: "#3776ab", json: "#ff9500", md: "#9ca3af", css: "#8b5cf6",
      html: "#e34c26", sh: "#22c55e", env: "#34d399", yml: "#f97316",
      yaml: "#f97316", txt: "#9ca3af", rs: "#ce422b", go: "#00acd7",
    };
    return m[ext?.toLowerCase()] || "#9ca3af";
  };

  const fmtSize = (b: number) => b < 1024 ? `${b}B` : b < 1048576 ? `${(b / 1024).toFixed(1)}KB` : `${(b / 1048576).toFixed(1)}MB`;

  if (!chatId || fileCount === 0) {
    return (
      <div className="flex flex-col h-full items-center justify-center gap-5 px-6" style={{ background: C.bgCard }}>
        <div className="w-16 h-16 rounded-3xl flex items-center justify-center" style={{ background: C.accentLight }}>
          <img src={droxLogo} alt="" className="w-10 h-10 object-contain opacity-40" />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold mb-1" style={{ color: C.textSec }}>لا يوجد مشروع</p>
          <p className="text-xs leading-relaxed" style={{ color: C.textMuted }}>ابدأ محادثة وسيظهر مشروعك هنا</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ background: C.bgCard }}>
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex-shrink-0" style={{ borderBottom: `1px solid ${C.border}` }}>
        <div className="flex items-center gap-1.5 mb-1.5">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#22c55e" }} />
          <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: C.textMuted }}>المشروع</span>
        </div>
        <h3 className="text-[13px] font-semibold truncate" style={{ color: C.text }}>{convTitle || "مشروع جديد"}</h3>
        <div className="flex items-center gap-3 mt-1.5">
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg" style={{ background: C.accentLight, color: C.textSec }}>
            {fileCount} ملف
          </span>
          {totalLines > 0 && (
            <span className="text-[11px]" style={{ color: C.textMuted }}>{totalLines.toLocaleString()} سطر</span>
          )}
        </div>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto py-2 px-2">
        {loading ? (
          <div className="flex items-center justify-center pt-8"><Spin size={16} color={C.textMuted} /></div>
        ) : (
          files.map((f, i) => (
            <div key={i}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-all cursor-default group"
              style={{ marginBottom: 1 }}
              onMouseEnter={e => (e.currentTarget.style.background = C.bgUser)}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
              <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                style={{ background: fileColor(f.ext) + "22" }}>
                <div className="w-1.5 h-1.5 rounded-sm" style={{ background: fileColor(f.ext) }} />
              </div>
              <span className="text-[12px] flex-1 truncate" style={{ color: C.text, fontFamily: "'JetBrains Mono',monospace" }}>{f.name}</span>
              <span className="text-[10px] opacity-0 group-hover:opacity-100 transition-all flex-shrink-0" style={{ color: C.textMuted }}>
                {fmtSize(f.size)}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Run button */}
      <div className="px-3 py-3 flex-shrink-0" style={{ borderTop: `1px solid ${C.border}` }}>
        <button onClick={onRunClick} data-testid="button-pc-run"
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[13px] font-bold transition-all active:scale-95"
          style={{ background: "linear-gradient(135deg,#1a1a1a 0%,#2d2d2d 100%)", color: "#fff", boxShadow: "0 4px 16px rgba(0,0,0,0.2)" }}>
          <Play className="w-3.5 h-3.5" fill="currentColor" />
          تشغيل المشروع
        </button>
      </div>
    </div>
  );
}

// ── Caught Screen ─────────────────────────────────────────────────────────────
function CaughtScreen({ userId }: { userId: string }) {
  return (
    <div className="flex h-screen items-center justify-center" style={{ background: "#0f0f1a", fontFamily: "system-ui,sans-serif" }}>
      <style>{ANIM_CSS}</style>
      <div className="flex flex-col items-center gap-6 px-8 text-center" style={{ animation: "a4slideup .4s ease" }}>
        <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: "#ef444420", border: "2px solid #ef4444" }}>
          <svg viewBox="0 0 40 40" fill="none" className="w-10 h-10">
            <circle cx="20" cy="16" r="8" stroke="#ef4444" strokeWidth="2"/>
            <circle cx="16" cy="14" r="1.5" fill="#ef4444"/>
            <circle cx="24" cy="14" r="1.5" fill="#ef4444"/>
            <path d="M15 19s1.5-2 5-2 5 2 5 2" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round"/>
            <path d="M8 35c0-6.627 5.373-12 12-12h0c6.627 0 12 5.373 12 12" stroke="#ef4444" strokeWidth="2" strokeLinecap="round"/>
            <path d="M30 6l4 4M34 6l-4 4" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-black mb-2" style={{ color: "#ef4444" }}>
            كشفتك! 🚨
          </h1>
          <p className="text-sm leading-relaxed mb-1" style={{ color: "#94a3b8" }}>
            أنت تحاول تصفح مشاريع مستخدم آخر.
          </p>
          <p className="text-sm font-semibold" style={{ color: "#fca5a5" }}>
            هذا غير مسموح ومحاولتك سُجِّلت. 🔍
          </p>
        </div>
        <div className="px-5 py-3 rounded-2xl" style={{ background: "#1a1a2e", border: "1px solid #ef444430" }}>
          <p className="text-xs font-mono" style={{ color: "#64748b" }}>
            Access denied · Unauthorized user ID
          </p>
        </div>
        <button
          onClick={() => { window.location.href = `/${userId}/agent4`; }}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95"
          style={{ background: "#f97316", color: "#fff" }}>
          ارجع لمشاريعك
        </button>
      </div>
    </div>
  );
}

// ── Voice Mode Overlay ─────────────────────────────────────────────────────────
function VoiceModeOverlay({
  isListening, isSpeaking, amplitude, agentAmplitude,
  statusText, onStop, onPressMic,
}: {
  isListening: boolean; isSpeaking: boolean;
  amplitude: number; agentAmplitude: number;
  statusText: string; onStop: () => void; onPressMic: () => void;
}) {
  // Clamp amplitude to a nice scale factor
  const scale = 1 + amplitude * 1.8;
  const opacity = 0.25 + amplitude * 0.55;
  const agentScale = 1 + agentAmplitude * 1.6;
  const agentOpacity = 0.25 + agentAmplitude * 0.5;

  const isActive = isListening || isSpeaking;

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ background: C.bg }}
    >
      <style>{ANIM_CSS}</style>

        {/* Top area: status */}
        <div className="flex flex-col items-center pt-16 gap-3">
          <img src={droxLogo} alt="Drox" style={{ width: 52, height: 52, objectFit: "contain", borderRadius: 14 }} />
          <motion.span
            key={statusText}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-[16px] font-medium"
            style={{ color: C.textSec }}
          >
            {statusText}
          </motion.span>
        </div>

        {/* Center: pulsing glow blob */}
        <div className="relative flex items-center justify-center" style={{ width: 280, height: 280 }}>
          {/* Outer ring - user speaking */}
          {isListening && (
            <motion.div
              className="absolute rounded-full"
              style={{
                width: 260, height: 260,
                background: `radial-gradient(circle, rgba(249,115,22,${opacity * 0.5}) 0%, rgba(249,115,22,0) 70%)`,
                transform: `scale(${scale})`,
                transition: "transform 0.08s ease, background 0.08s ease",
              }}
            />
          )}
          {/* Outer ring - agent speaking */}
          {isSpeaking && (
            <motion.div
              className="absolute rounded-full"
              style={{
                width: 260, height: 260,
                background: `radial-gradient(circle, rgba(204,120,92,${agentOpacity * 0.5}) 0%, rgba(204,120,92,0) 70%)`,
                transform: `scale(${agentScale})`,
                transition: "transform 0.1s ease",
              }}
            />
          )}
          {/* Inner glow */}
          <motion.div
            className="absolute rounded-full"
            animate={{
              scale: isActive ? [1, 1.06, 1] : [0.95, 1, 0.95],
              opacity: isActive ? [0.55, 0.8, 0.55] : [0.3, 0.45, 0.3],
            }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            style={{
              width: 180, height: 180,
              background: isListening
                ? "radial-gradient(circle, rgba(249,115,22,0.55) 0%, rgba(251,146,60,0.3) 45%, rgba(249,115,22,0) 75%)"
                : isSpeaking
                  ? "radial-gradient(circle, rgba(204,120,92,0.55) 0%, rgba(204,120,92,0.28) 45%, rgba(204,120,92,0) 75%)"
                  : "radial-gradient(circle, rgba(176,171,164,0.35) 0%, rgba(176,171,164,0.12) 60%, transparent 80%)",
            }}
          />
          {/* Core dot — tappable to speak */}
          <motion.button
            className="relative z-10 rounded-full flex items-center justify-center cursor-pointer"
            onClick={!isSpeaking ? onPressMic : undefined}
            animate={{
              scale: isActive ? [1, 1.1, 1] : 1,
            }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            style={{
              width: 72, height: 72,
              background: isListening ? "#f97316" : isSpeaking ? C.accent : C.bgUser,
              boxShadow: isListening
                ? "0 0 40px rgba(249,115,22,0.55)"
                : isSpeaking
                  ? `0 0 40px ${C.accent}88`
                  : "0 0 0 3px rgba(0,0,0,0.08)",
              border: "none",
            }}
          >
            {isListening ? (
              <Mic className="w-7 h-7" style={{ color: "#fff" }} />
            ) : isSpeaking ? (
              <img src={droxLogo} alt="Drox" style={{ width: 36, height: 36, objectFit: "contain", borderRadius: 8 }} />
            ) : (
              <Mic className="w-7 h-7" style={{ color: C.textSec }} />
            )}
          </motion.button>

          {/* Amplitude rings */}
          {isListening && amplitude > 0.15 && (
            <>
              <div className="absolute rounded-full" style={{
                width: 100 + amplitude * 120, height: 100 + amplitude * 120,
                border: `1.5px solid rgba(249,115,22,${Math.min(amplitude * 1.2, 0.6)})`,
                transition: "width 0.06s ease, height 0.06s ease, opacity 0.06s ease",
              }} />
              {amplitude > 0.35 && (
                <div className="absolute rounded-full" style={{
                  width: 140 + amplitude * 100, height: 140 + amplitude * 100,
                  border: `1px solid rgba(249,115,22,${Math.min(amplitude * 0.7, 0.35)})`,
                  transition: "width 0.06s ease, height 0.06s ease",
                }} />
              )}
            </>
          )}
          {isSpeaking && agentAmplitude > 0.1 && (
            <div className="absolute rounded-full" style={{
              width: 100 + agentAmplitude * 110, height: 100 + agentAmplitude * 110,
              border: `1.5px solid rgba(204,120,92,${Math.min(agentAmplitude * 1.1, 0.55)})`,
              transition: "width 0.08s ease, height 0.08s ease",
            }} />
          )}
        </div>

        {/* Bottom controls */}
        <div className="w-full px-5 pb-12 flex flex-col items-center gap-4">
          {/* Label */}
          <span className="text-[13px] font-medium" style={{ color: C.textMuted }}>
            {isListening ? "يستمع... تكلّم الآن" : isSpeaking ? "يتكلم Drox..." : "اضغط على الدائرة للكلام"}
          </span>
          {/* Stop button */}
          <button
            onClick={onStop}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-full text-[15px] font-semibold transition-all active:scale-95"
            style={{ background: C.text, color: "#fff", boxShadow: "0 4px 18px rgba(0,0,0,0.2)" }}
          >
            <X className="w-4 h-4" />
            إغلاق الوضع الصوتي
          </button>
        </div>
    </motion.div>
  );
}

// ── Settings Modal ─────────────────────────────────────────────────────────────
function SettingsModal({
  open, onClose, session, selectedModel, onModelChange, credits,
}: {
  open: boolean; onClose: () => void;
  session: any; selectedModel: DroxModelId; onModelChange: (id: DroxModelId) => void;
  credits: number | "&%" | null;
}) {
  if (!open) return null;
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[200]"
            style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(6px)" }}
            onClick={onClose}
          />
          {/* Sheet */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
            className="fixed z-[201] bottom-0 left-0 right-0 mx-auto rounded-t-3xl overflow-hidden"
            style={{
              maxWidth: 480,
              background: "#fff",
              boxShadow: "0 -8px 40px rgba(0,0,0,0.18)",
              direction: "rtl",
              maxHeight: "85dvh",
              overflowY: "auto",
            }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full" style={{ background: "rgba(0,0,0,0.15)" }} />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-2 pb-4">
              <h2 className="text-[18px] font-bold" style={{ color: "#1a1a1a" }}>الإعدادات</h2>
              <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90"
                style={{ background: "rgba(0,0,0,0.07)", color: "#555" }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User profile card */}
            <div className="mx-4 mb-4 rounded-2xl px-4 py-3.5 flex items-center gap-3"
              style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.07)" }}>
              {session?.user?.avatar ? (
                <img src={`https://cdn.discordapp.com/avatars/${session.user.discordId}/${session.user.avatar}.png?size=64`}
                  alt="" className="w-11 h-11 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="w-11 h-11 rounded-full flex items-center justify-center text-[16px] font-bold text-white flex-shrink-0"
                  style={{ background: `linear-gradient(135deg,${C.accent},${C.accentHover})` }}>
                  {(session?.user?.username || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold truncate" style={{ color: "#1a1a1a" }}>
                  {session?.user?.username || "مستخدم"}
                </div>
                <div className="text-[12px]" style={{ color: "#888" }}>
                  {credits === "&%" ? "رصيد لا نهائي ✦" :
                    credits === null ? "جاري التحميل..." :
                    typeof credits === "number" ? `${credits.toFixed(2)}$ متبقي` : "—"}
                </div>
              </div>
            </div>

            {/* Model section */}
            <div className="px-4 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider mb-2 px-1" style={{ color: "#aaa" }}>النموذج</p>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(0,0,0,0.09)" }}>
                {DROX_MODELS.map((m, i) => (
                  <button key={m.id} onClick={() => onModelChange(m.id as DroxModelId)}
                    className="w-full flex items-center justify-between px-4 py-3.5 transition-all text-right"
                    style={{
                      borderBottom: i < DROX_MODELS.length - 1 ? "1px solid rgba(0,0,0,0.07)" : undefined,
                      background: selectedModel === m.id ? `${C.accent}10` : "transparent",
                    }}
                    onMouseEnter={e => { if (selectedModel !== m.id) e.currentTarget.style.background = "rgba(0,0,0,0.03)"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = selectedModel === m.id ? `${C.accent}10` : "transparent"; }}
                  >
                    <div>
                      <div className="text-[14px] font-semibold" style={{ color: "#1a1a1a" }}>{m.label}</div>
                      <div className="text-[12px]" style={{ color: "#888" }}>{m.desc}</div>
                    </div>
                    {selectedModel === m.id && (
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: C.accent }}>
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* App info */}
            <div className="px-4 mb-2 mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider mb-2 px-1" style={{ color: "#aaa" }}>التطبيق</p>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(0,0,0,0.09)" }}>
                <div className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
                  <span className="text-[14px] font-medium" style={{ color: "#1a1a1a" }}>الإصدار</span>
                  <span className="text-[13px]" style={{ color: "#aaa" }}>Drox 1.0</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] font-medium" style={{ color: "#1a1a1a" }}>اللغة</span>
                  <span className="text-[13px]" style={{ color: "#aaa" }}>العربية</span>
                </div>
              </div>
            </div>

            {/* Safe area padding */}
            <div style={{ height: "max(env(safe-area-inset-bottom,0px),24px)" }} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function Agent4Page() {
  const [, setLocation] = useLocation();
  const params = useParams<{ userId: string }>();

  const session = getSession();
  const sessionUserId = session?.user?.discordId || "";
  const urlUserId = params?.userId || "";
  // Use the ID from the URL as the primary identifier for AGENT4DATA folder access
  const userId = urlUserId || sessionUserId;
  const isUnauthorized = !!(urlUserId && sessionUserId && urlUserId !== sessionUserId);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [thinking, setThinking] = useState(false);
  const [streamContent, setStreamContent] = useState("");
  const [streamId, setStreamId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [runAutoStart, setRunAutoStart] = useState(false);
  const [fileCount, setFileCount] = useState(0);
  const [showRunBanner, setShowRunBanner] = useState(false);
  const [truncatedMsgId, setTruncatedMsgId] = useState<string | null>(null);
  // ── Credits ──
  const [credits, setCredits] = useState<number | "&%" | null>(null);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  // ── Settings modal ──
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  // ── Ad Slider ──
  const [showAdSlider, setShowAdSlider] = useState(() => !localStorage.getItem(AD_SEEN_KEY));
  // ── Model selector ──
  const [selectedModel, setSelectedModel] = useState<DroxModelId>("claude");
  // ── Image generation ──
  const [imageGenerating, setImageGenerating] = useState(false);
  const handleGenerateImage = async () => {
    const prompt = input.trim();
    if (!prompt || imageGenerating || isStreaming) return;
    setImageGenerating(true);
    setInput("");
    const convId = activeId || (() => { const id = genId(); setActiveId(id); return id; })();
    const userMsg: ChatMessage = { id: genId(), role: "user", content: `🎨 توليد صورة: ${prompt}`, ts: Date.now() };
    setConversations(p => {
      const ex = p.find(c => c.id === convId);
      if (ex) return p.map(c => c.id === convId ? { ...c, messages: [...c.messages, userMsg], updatedAt: Date.now() } : c);
      return [{ id: convId, title: `صورة: ${prompt.slice(0, 30)}`, messages: [userMsg], createdAt: Date.now(), updatedAt: Date.now() }, ...p];
    });
    try {
      const r = await fetch("/api/agent4/generate-image", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, userId }),
      });
      const data = await r.json();
      if (data.url) {
        const imgMsg: ChatMessage = { id: genId(), role: "assistant", content: `![صورة مولّدة](${data.url})\n\n*${data.revised_prompt || prompt}*`, ts: Date.now() };
        setConversations(p => p.map(c => c.id !== convId ? c : { ...c, messages: [...c.messages, imgMsg], updatedAt: Date.now() }));
      } else {
        const errMsg: ChatMessage = { id: genId(), role: "assistant", content: `⚠️ فشل توليد الصورة: ${data.error || "خطأ غير معروف"}`, ts: Date.now() };
        setConversations(p => p.map(c => c.id !== convId ? c : { ...c, messages: [...c.messages, errMsg], updatedAt: Date.now() }));
      }
    } catch {
      const errMsg: ChatMessage = { id: genId(), role: "assistant", content: "⚠️ فشل توليد الصورة. تحقق من اتصالك.", ts: Date.now() };
      setConversations(p => p.map(c => c.id !== convId ? c : { ...c, messages: [...c.messages, errMsg], updatedAt: Date.now() }));
    }
    setImageGenerating(false);
  };
  // ── Voice ──
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [voiceAmplitude, setVoiceAmplitude] = useState(0);
  const [agentAmplitude, setAgentAmplitude] = useState(0);
  const [voiceStatusText, setVoiceStatusText] = useState("اضغط للكلام");
  const recognitionRef = useRef<any>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnimRef = useRef<number | null>(null);
  const agentAnimRef = useRef<number | null>(null);
  const voiceModeRef = useRef(false);
  const sendMessageRef = useRef<((textOverride?: string) => void) | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoRunAfterFix = useRef(false);
  const continueMsgId = useRef<string | null>(null);

  const activeConv = conversations.find(c => c.id === activeId) || null;
  const messages = activeConv?.messages || [];
  const isStreaming = thinking || !!streamId;

  // ── Load chats from AGENT4DATA (server is sole source of truth) ──────────────
  useEffect(() => {
    if (!userId) { setConvLoading(false); return; }
    setConvLoading(true);
    fetch(`/api/agent4/load-chats/${userId}`)
      .then(r => r.json())
      .then(d => {
        const chats: Conversation[] = (d.chats || []).filter((c: any) => c && c.id && c.title);
        setConversations(chats);
        if (chats.length > 0) setActiveId(curr => curr ?? chats[0].id);
      })
      .catch(() => {})
      .finally(() => setConvLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, streamContent, thinking]);

  const refreshFileCount = async (chatId: string) => {
    try {
      const r = await fetch(`/api/agent4/files/${userId}/${chatId}`);
      const d = await r.json();
      setFileCount((d.files || []).filter((f: ProjectFile) => !f.isDir).length);
    } catch {}
  };

  const fetchCredits = useCallback(async () => {
    if (!userId) return;
    try {
      const r = await fetch(`/api/agent4/credits/${userId}`);
      const d = await r.json();
      setCredits(d.unlimited ? "&%" : (typeof d.balance === "number" ? d.balance : parseFloat(d.balance) || 0));
    } catch {}
  }, [userId]);

  const callDeductCredits = useCallback(async (fileCount: number) => {
    if (!userId) return;
    try {
      const r = await fetch("/api/agent4/credits/deduct", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, fileCount }),
      });
      const d = await r.json();
      setCredits(d.unlimited ? "&%" : (typeof d.balance === "number" ? d.balance : parseFloat(d.balance) || 0));
    } catch {}
  }, [userId]);

  useEffect(() => { fetchCredits(); }, [fetchCredits]);

  useEffect(() => {
    if (!activeId) { setFileCount(0); return; }
    refreshFileCount(activeId);
  }, [activeId]);

  // Resume after page crash — wait for server to load conversations first
  useEffect(() => {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return;
    try {
      const { convId, apiMessages, hasFiles } = JSON.parse(raw);
      localStorage.removeItem(PENDING_KEY);
      // Delay to let server-load finish, then resume streaming
      const t = setTimeout(() => {
        setActiveId(curr => curr ?? convId);
        const aid = genId(); const ctrl = new AbortController(); abortRef.current = ctrl;
        setStreamId(aid);
        doStream(apiMessages, userId, convId, hasFiles || false, ctrl,
          t2 => setStreamContent(t2),
          (full, truncated) => {
            const fm: ChatMessage = { id: aid, role: "assistant", content: full, ts: Date.now() };
            setConversations(p => p.map(c => c.id !== convId ? c : { ...c, messages: [...c.messages, fm], updatedAt: Date.now() }));
            setStreamContent(""); setStreamId(null); abortRef.current = null;
            setTruncatedMsgId(truncated ? aid : null);
            const cf = extractCodeFiles(full);
            if (cf.length > 0) saveFilesToServer(convId, cf, userId).then(() => refreshFileCount(convId));
            const acts = extractAgentActions(full);
            if (acts.length > 0) executeAgentActions(acts, userId, convId, undefined).then(() => refreshFileCount(convId));
          },
          msg => {
            const em: ChatMessage = { id: aid, role: "assistant", content: msg, ts: Date.now() };
            setConversations(p => p.map(c => c.id !== convId ? c : { ...c, messages: [...c.messages, em], updatedAt: Date.now() }));
            setStreamContent(""); setStreamId(null); abortRef.current = null;
          }
        );
      }, 1800);
      return () => clearTimeout(t);
    } catch { localStorage.removeItem(PENDING_KEY); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const autoResize = () => {
    const ta = taRef.current; if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  };

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setActiveId(null); setInput(""); setImages([]);
    setThinking(false); setStreamContent(""); setStreamId(null);
    setFileCount(0); setShowRunBanner(false);
    if (taRef.current) taRef.current.style.height = "auto";
    setSidebarOpen(false);
  }, []);

  const openConv = (id: string) => {
    abortRef.current?.abort();
    setActiveId(id); setInput(""); setImages([]);
    setThinking(false); setStreamContent(""); setStreamId(null);
    setShowRunBanner(false);
    setSidebarOpen(false);
  };

  const deleteConv = async (id: string) => {
    setConversations(p => p.filter(c => c.id !== id));
    localStorage.removeItem(PENDING_KEY);
    if (activeId === id) newChat();
    await fetch(`/api/agent4/chat/${userId}/${id}`, { method: "DELETE" });
  };

  const handleImgSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []); e.target.value = "";
    files.slice(0, 4 - images.length).forEach(f => {
      const r = new FileReader();
      r.onload = () => { const d = r.result as string; setImages(p => [...p, { base64: d.split(",")[1], mimeType: f.type || "image/jpeg", preview: d }]); };
      r.readAsDataURL(f);
    });
  };

  const isEditRequest = (text: string) => {
    const kw = ["عدل", "تعديل", "غير", "عدّل", "اعدل", "modify", "edit", "change", "fix", "اصلح", "صلح", "بدّل", "بدل", "حدّث", "حدث", "update"];
    const low = text.toLowerCase();
    return kw.some(k => low.includes(k));
  };

  // Handle auto-fix error from RunModal — sends automatically and queues re-run
  const handleAutoFix = useCallback((errorText: string) => {
    const fixMsg = `اكتشفت خطأ عند تشغيل المشروع:\n\`\`\`\n${errorText}\n\`\`\`\nأصلح هذا الخطأ وأعطني الملفات المعدّلة بالكامل.`;
    autoRunAfterFix.current = true;
    setRunOpen(false);
    setRunAutoStart(false);

    // Directly inject message and send
    setInput(fixMsg);
    setTimeout(async () => {
      const trimmed = fixMsg;
      if (!trimmed) return;
      const userMsg: ChatMessage = { id: genId(), role: "user", content: trimmed, ts: Date.now() };
      let convId = activeId;
      let currentMessages: ChatMessage[];

      if (!convId) return;
      currentMessages = [...(conversations.find(c => c.id === convId)?.messages || []), userMsg];
      setConversations(p => p.map(c => c.id === convId ? { ...c, messages: currentMessages, updatedAt: Date.now() } : c));
      setInput("");

      const apiMessages = currentMessages.map(m => ({ role: m.role, content: m.content }));
      localStorage.setItem(PENDING_KEY, JSON.stringify({ convId, apiMessages, hasFiles: true }));

      setThinking(true);
      const ctrl = new AbortController(); abortRef.current = ctrl;
      await new Promise(r => setTimeout(r, 400));
      if (ctrl.signal.aborted) return;

      const aid = genId(); const snap = convId!;
      setStreamId(aid); setThinking(false); setStreamContent("");

      doStream(apiMessages, userId, snap, true, ctrl,
        t => setStreamContent(t),
        (full, truncated) => {
          const fm: ChatMessage = { id: aid, role: "assistant", content: full, ts: Date.now() };
          const updatedMessages = [...currentMessages, fm];
          setConversations(p => p.map(c => c.id !== snap ? c : { ...c, messages: updatedMessages, updatedAt: Date.now() }));
          setStreamContent(""); setStreamId(null); abortRef.current = null;
          setTruncatedMsgId(truncated ? aid : null);
          const cf = extractCodeFiles(full);
          if (cf.length > 0) saveFilesToServer(snap, cf, userId).then(() => refreshFileCount(snap));
          saveChatToServer({ id: snap, title: titleFromMsg(trimmed), messages: updatedMessages, createdAt: Date.now(), updatedAt: Date.now() }, userId);
          const acts = extractAgentActions(full);
          if (acts.length > 0) executeAgentActions(acts, userId, snap, () => { setTimeout(() => { setRunAutoStart(true); setRunOpen(true); }, 800); }).then(() => refreshFileCount(snap));
          // Re-open RunModal to run again
          if (autoRunAfterFix.current) {
            autoRunAfterFix.current = false;
            setTimeout(() => { setRunAutoStart(true); setRunOpen(true); }, 1200);
          }
        },
        msg => {
          const em: ChatMessage = { id: aid, role: "assistant", content: msg, ts: Date.now() };
          setConversations(p => p.map(c => c.id !== snap ? c : { ...c, messages: [...c.messages, em], updatedAt: Date.now() }));
          setStreamContent(""); setStreamId(null); abortRef.current = null;
          autoRunAfterFix.current = false;
        },
        selectedModel
      );
    }, 300);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, conversations]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = textOverride !== undefined ? textOverride.trim() : input.trim();
    if ((!trimmed && images.length === 0) || isStreaming) return;
    setShowRunBanner(false);

    const userMsg: ChatMessage = { id: genId(), role: "user", content: trimmed, images: images.length > 0 ? [...images] : undefined, ts: Date.now() };
    let convId = activeId;
    let currentMessages: ChatMessage[];
    const shouldIncludeFiles = fileCount > 0 && (isEditRequest(trimmed) || trimmed.includes("ملف") || trimmed.includes("كود"));

    if (!convId) {
      const nc: Conversation = { id: genId(), title: titleFromMsg(trimmed || "صورة مرفقة"), messages: [userMsg], createdAt: Date.now(), updatedAt: Date.now() };
      convId = nc.id; currentMessages = [userMsg];
      setConversations(p => [nc, ...p]); setActiveId(convId);
    } else {
      currentMessages = [...messages, userMsg];
      setConversations(p => p.map(c => c.id === convId ? { ...c, messages: currentMessages, updatedAt: Date.now() } : c));
    }

    setInput(""); setImages([]);
    if (taRef.current) taRef.current.style.height = "auto";

    const apiMessages = currentMessages.map(m => {
      if (m.images && m.images.length > 0) {
        return { role: m.role, content: [
          ...m.images.map(img => ({ type: "image_url", image_url: { url: `data:${img.mimeType};base64,${img.base64}` } })),
          ...(m.content ? [{ type: "text", text: m.content }] : []),
        ]};
      }
      return { role: m.role, content: m.content };
    });

    localStorage.setItem(PENDING_KEY, JSON.stringify({ convId, apiMessages, hasFiles: shouldIncludeFiles }));

    setThinking(true);
    const ctrl = new AbortController(); abortRef.current = ctrl;
    await new Promise(r => setTimeout(r, 400));
    if (ctrl.signal.aborted) return;

    const aid = genId(); const snap = convId!;
    setStreamId(aid); setThinking(false); setStreamContent("");

    doStream(apiMessages, userId, snap, shouldIncludeFiles, ctrl,
      t => setStreamContent(t),
      (full, truncated) => {
        const fm: ChatMessage = { id: aid, role: "assistant", content: full, ts: Date.now() };
        const updatedMessages = [...currentMessages, fm];
        setConversations(p => p.map(c => c.id !== snap ? c : { ...c, messages: updatedMessages, updatedAt: Date.now() }));
        setStreamContent(""); setStreamId(null); abortRef.current = null;
        setTruncatedMsgId(truncated ? aid : null);

        // Auto-speak in voice mode
        if (voiceModeRef.current) {
          const clean = full.replace(/```[\s\S]*?```/g, "").replace(/[*_`#]/g, "").trim();
          const firstPara = clean.split("\n").find(l => l.trim().length > 10) || clean.slice(0, 200);
          setTimeout(() => speakText(firstPara), 300);
        }

        // Auto-save code files
        const cf = extractCodeFiles(full);
        if (cf.length > 0) {
          saveFilesToServer(snap, cf, userId).then(() => {
            refreshFileCount(snap);
            callDeductCredits(cf.length);
            if (!truncated) setShowRunBanner(true);
            // Auto-run: open RunModal when the plan includes "تشغيل المشروع" or it's a Discord bot
            const hasRunStep = full.includes("تشغيل المشروع") || full.includes("run the project") || isDiscordBotProject(full);
            if (!truncated && hasRunStep && cf.length >= 1) {
              setTimeout(() => { setRunAutoStart(true); setRunOpen(true); }, 1500);
            }
          });
        } else {
          callDeductCredits(0);
        }
        // Execute any agent-action blocks embedded in the response
        const acts = extractAgentActions(full);
        if (acts.length > 0) {
          executeAgentActions(acts, userId, snap, () => {
            setTimeout(() => { setRunAutoStart(true); setRunOpen(true); }, 800);
          }).then(() => refreshFileCount(snap));
        }
        // [SCREEN_SHOT] — take a preview and inject it as a new message
        if (!truncated && full.includes("[SCREEN_SHOT]") && cf.length > 0) {
          const injectPreview = (content: string) => {
            const previewMsg: ChatMessage = { id: genId(), role: "assistant", content, ts: Date.now() };
            setConversations(p => p.map(c => {
              if (c.id !== snap) return c;
              return { ...c, messages: [...c.messages, previewMsg], updatedAt: Date.now() };
            }));
          };
          startScreenshotFlow(userId, snap, injectPreview);
        }
        // Save chat to server
        const finalConv = { id: snap, title: titleFromMsg(trimmed || "محادثة"), messages: updatedMessages, createdAt: Date.now(), updatedAt: Date.now() };
        saveChatToServer(finalConv, userId);
      },
      msg => {
        setStreamContent(""); setStreamId(null); abortRef.current = null;
        if (msg === "no_credits") {
          setCredits(0);
          setShowCreditsModal(true);
          setConversations(p => p.map(c => c.id !== snap ? c : {
            ...c,
            messages: [...c.messages, { id: aid, role: "assistant", content: "⚠️ انتهى رصيدك. يرجى شراء باقة للمتابعة.", ts: Date.now() }],
            updatedAt: Date.now()
          }));
          return;
        }
        const em: ChatMessage = { id: aid, role: "assistant", content: msg, ts: Date.now() };
        setConversations(p => p.map(c => c.id !== snap ? c : { ...c, messages: [...c.messages, em], updatedAt: Date.now() }));
      },
      selectedModel
    );
  };

  // ── Continue truncated response ────────────────────────────────────────────
  const handleContinue = useCallback(async () => {
    if (!activeId || !truncatedMsgId || isStreaming) return;
    const targetMsgId = truncatedMsgId;
    setTruncatedMsgId(null);
    continueMsgId.current = targetMsgId;

    const currentMsgs = conversations.find(c => c.id === activeId)?.messages || [];
    const apiMessages = [
      ...currentMsgs.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: "أكمل من حيث توقفت بالضبط، ابدأ من الكود المقطوع مباشرة" },
    ];

    const ctrl = new AbortController(); abortRef.current = ctrl;
    const aid = genId();
    setStreamId(aid); setThinking(false); setStreamContent("");

    doStream(apiMessages, userId, activeId, true, ctrl,
      t => setStreamContent(t),
      (full, truncatedAgain) => {
        continueMsgId.current = null;
        // Append continuation to the truncated message
        setConversations(p => p.map(c => {
          if (c.id !== activeId) return c;
          const mergedMsgs = c.messages.map(m => {
            if (m.id !== targetMsgId) return m;
            return { ...m, content: m.content + full };
          });
          return { ...c, messages: mergedMsgs, updatedAt: Date.now() };
        }));
        setStreamContent(""); setStreamId(null); abortRef.current = null;
        setTruncatedMsgId(truncatedAgain ? targetMsgId : null);

        // Re-extract files from merged content
        const existingContent = currentMsgs.find(m => m.id === targetMsgId)?.content || "";
        const mergedContent = existingContent + full;
        const cf = extractCodeFiles(mergedContent);
        if (cf.length > 0) {
          saveFilesToServer(activeId, cf, userId).then(() => {
            refreshFileCount(activeId);
            if (!truncatedAgain) setShowRunBanner(true);
          });
        }
      },
      () => {
        continueMsgId.current = null;
        setStreamContent(""); setStreamId(null); abortRef.current = null;
      },
      selectedModel
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, truncatedMsgId, isStreaming, conversations]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  // ── Pick best available male voice ──────────────────────────────────────────
  const pickMaleVoice = (): SpeechSynthesisVoice | null => {
    const voices = window.speechSynthesis.getVoices();
    const preferredNames = ["Google UK English Male", "Microsoft David", "Alex", "en-US-GuyNeural", "en-GB-RyanNeural"];
    for (const name of preferredNames) {
      const v = voices.find(v2 => v2.name.includes(name));
      if (v) return v;
    }
    const male = voices.find(v2 =>
      v2.name.toLowerCase().includes("male") || v2.name.toLowerCase().includes("guy") ||
      v2.name.toLowerCase().includes("david") || v2.name.toLowerCase().includes("ryan") ||
      v2.name.toLowerCase().includes("alex")
    );
    return male || null;
  };

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      simulateUserAmplitude(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const recog = new SR();
    recog.lang = "ar-SA";
    recog.interimResults = true;
    recog.continuous = true;
    recog.onstart = () => {
      setIsListening(true);
      simulateUserAmplitude(true);
      if (voiceModeRef.current) setVoiceStatusText("يستمع...");
    };
    recog.onend = () => {
      setIsListening(false);
      simulateUserAmplitude(false);
      if (voiceModeRef.current) setVoiceStatusText("اضغط للكلام");
    };
    recog.onerror = () => {
      setIsListening(false);
      simulateUserAmplitude(false);
      if (voiceModeRef.current) setVoiceStatusText("اضغط للكلام");
    };
    recog.onresult = (e: any) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      const transcript = final || interim;
      setInput(transcript);
      if (final && voiceModeRef.current) {
        recog.stop();
        setTimeout(() => sendMessageRef.current?.(final.trim()), 300);
      } else if (final && !voiceModeRef.current) {
        recog.stop();
        setTimeout(() => taRef.current?.focus(), 100);
      }
    };
    recognitionRef.current = recog;
    recog.start();
  };

  // ── User speaking amplitude simulation (avoids mic conflict with SpeechRecognition) ──
  const simulateUserAmplitude = (active: boolean) => {
    if (micAnimRef.current) cancelAnimationFrame(micAnimRef.current);
    if (!active) { setVoiceAmplitude(0); return; }
    const tick = () => {
      // Vary between 0.25 and 0.85 for a natural speech feel
      setVoiceAmplitude(0.25 + Math.random() * 0.6);
      micAnimRef.current = requestAnimationFrame(() => setTimeout(() => {
        if (voiceModeRef.current) tick();
      }, 70));
    };
    tick();
  };

  // ── Mic amplitude (uses actual mic via Web Audio, falls back to simulation) ───
  const startMicAmplitude = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyserRef.current = analyser;
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!voiceModeRef.current) return;
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setVoiceAmplitude(Math.min(avg / 100, 1));
        micAnimRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      simulateUserAmplitude(true);
    }
  };

  const stopMicAmplitude = () => {
    if (micAnimRef.current) { cancelAnimationFrame(micAnimRef.current); micAnimRef.current = null; }
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    micStreamRef.current = null;
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    analyserRef.current = null;
    setVoiceAmplitude(0);
  };

  // ── Agent speaking amplitude simulation ─────────────────────────────────────
  const simulateAgentAmplitude = (active: boolean) => {
    if (agentAnimRef.current) cancelAnimationFrame(agentAnimRef.current);
    if (!active) { setAgentAmplitude(0); return; }
    const tick = () => {
      setAgentAmplitude(0.2 + Math.random() * 0.6);
      agentAnimRef.current = requestAnimationFrame(() => setTimeout(() => {
        if (active) tick();
      }, 80));
    };
    tick();
  };

  const pickBestVoice = (): SpeechSynthesisVoice | null => {
    const voices = window.speechSynthesis.getVoices();
    const arNames = ["Microsoft Hamed", "Microsoft Naayf", "Google العربية", "ar-SA", "ar-EG", "ar-AE"];
    for (const name of arNames) {
      const v = voices.find(v2 => v2.name.includes(name) || v2.lang.startsWith("ar"));
      if (v) return v;
    }
    const ar = voices.find(v2 => v2.lang.startsWith("ar"));
    if (ar) return ar;
    return pickMaleVoice();
  };

  const speakText = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/```[\s\S]*?```/g, "").replace(/[*_`#]/g, "").trim().slice(0, 700);
    if (!clean) return;
    const utt = new SpeechSynthesisUtterance(clean);
    const bestVoice = pickBestVoice();
    if (bestVoice) {
      utt.voice = bestVoice;
      utt.lang = bestVoice.lang;
    } else {
      utt.lang = "ar-SA";
    }
    utt.rate = 1.0;
    utt.pitch = 1.0;
    utt.onstart = () => {
      setIsSpeaking(true);
      if (voiceModeRef.current) { setVoiceStatusText("يتكلم Drox..."); simulateAgentAmplitude(true); }
    };
    utt.onend = () => {
      setIsSpeaking(false);
      simulateAgentAmplitude(false);
      if (voiceModeRef.current) {
        setVoiceStatusText("يستمع...");
        setTimeout(() => toggleVoice(), 600);
      }
    };
    utt.onerror = () => { setIsSpeaking(false); simulateAgentAmplitude(false); };
    window.speechSynthesis.speak(utt);
  };

  // ── Voice mode open/close ────────────────────────────────────────────────────
  const openVoiceMode = async () => {
    voiceModeRef.current = true;
    setVoiceModeOpen(true);
    setVoiceStatusText("يستمع...");
    await startMicAmplitude();
    toggleVoice();
  };

  const closeVoiceMode = () => {
    voiceModeRef.current = false;
    window.speechSynthesis.cancel();
    recognitionRef.current?.stop();
    stopMicAmplitude();
    simulateAgentAmplitude(false);
    setVoiceModeOpen(false);
    setIsListening(false);
    setIsSpeaking(false);
    setVoiceAmplitude(0);
    setAgentAmplitude(0);
    setVoiceStatusText("اضغط للكلام");
  };

  // Sync sendMessageRef to latest sendMessage
  sendMessageRef.current = sendMessage;

  // Update voice status text to reflect build state
  useEffect(() => {
    if (!voiceModeRef.current) return;
    if (thinking) setVoiceStatusText("يفكر...");
    else if (streamId && streamContent) {
      const hasCode = streamContent.includes("```");
      setVoiceStatusText(hasCode ? "يبني المشروع..." : "يكتب الرد...");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thinking, streamId, streamContent]);

  const isEmpty = messages.length === 0 && !thinking && !streamId;
  const canSend = (input.trim() || images.length > 0) && !isStreaming;

  if (isUnauthorized) return <CaughtScreen userId={userId} />;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: C.bg, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <style>{ANIM_CSS}</style>

      {/* Voice mode overlay */}
      <AnimatePresence>
        {voiceModeOpen && (
          <VoiceModeOverlay
            isListening={isListening}
            isSpeaking={isSpeaking}
            amplitude={voiceAmplitude}
            agentAmplitude={agentAmplitude}
            statusText={voiceStatusText}
            onStop={closeVoiceMode}
            onPressMic={toggleVoice}
          />
        )}
      </AnimatePresence>

      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="fixed inset-0 z-30 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Sidebar ── */}
      <div className={`flex-shrink-0 z-40 overflow-hidden ${sidebarOpen ? "fixed inset-y-0 left-0 flex" : "hidden md:flex"}`}
        style={{ width: 248, minWidth: 248, flexDirection: "column", background: C.bgSidebar, borderRight: `1px solid ${C.border}` }}>
        <div className="flex flex-col h-full" style={{ width: 248 }}>

          {/* Sidebar header with drox.png logo */}
          <div className="px-4 pt-5 pb-2 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <img src={droxLogo} alt="Drox" className="w-7 h-7 object-contain rounded-lg" />
              <span className="text-[16px] font-semibold tracking-tight" style={{ color: C.text }}>Drox</span>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full md:hidden transition-all active:scale-90" style={{ color: C.textSec, background: "rgba(0,0,0,0.05)" }}>
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav items */}
          <div className="px-2 pb-3 flex-shrink-0">
            <button onClick={newChat} data-testid="button-new-chat"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all"
              style={{ color: C.textSec }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.05)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <Plus className="w-4 h-4 flex-shrink-0" />
              <span>جلسة جديدة</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all"
              style={{ color: C.textSec }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.05)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 flex-shrink-0"><circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.7"/><path d="M14 14l3 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
              <span>بحث</span>
            </button>
            <button onClick={() => { setShowSettingsModal(true); setSidebarOpen(false); }} data-testid="button-settings"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all"
              style={{ color: C.textSec }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.05)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <Settings className="w-4 h-4 flex-shrink-0" />
              <span>الإعدادات</span>
            </button>
          </div>

          {/* Projects section */}
          <div className="px-4 pb-2 flex-shrink-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>المشاريع</span>
              <div className="flex items-center gap-1">
                <button className="w-5 h-5 flex items-center justify-center rounded-md transition-all" style={{ color: C.textMuted }}>
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.4"/><path d="M11 11l2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
                </button>
                <button className="w-5 h-5 flex items-center justify-center rounded-md transition-all" style={{ color: C.textMuted }}>
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><rect x="2" y="3" width="12" height="1.8" rx="0.9" fill="currentColor"/><rect x="2" y="7.1" width="9" height="1.8" rx="0.9" fill="currentColor"/><rect x="2" y="11.2" width="10.5" height="1.8" rx="0.9" fill="currentColor"/></svg>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "rgba(0,0,0,0.06)" }}>
              <span className="text-[13px] font-medium" style={{ color: C.text }}>الكل</span>
            </div>
          </div>

          {/* Sessions list */}
          <div className="flex-1 overflow-y-auto px-2 pb-4" style={{ scrollbarWidth: "none" }}>
            <div className="flex items-center justify-between px-2 mb-1 mt-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>الجلسات</span>
            </div>
            {convLoading ? (
              <div className="flex items-center justify-center pt-10">
                <Spin size={16} color={C.textMuted} />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center pt-10 gap-2">
                <MessageSquare className="w-7 h-7" style={{ color: C.textMuted, opacity: 0.4 }} />
                <p className="text-[12px]" style={{ color: C.textMuted }}>لا توجد جلسات بعد</p>
              </div>
            ) : (
              conversations.map(c => (
                <ConvItem key={c.id} conv={c} active={c.id === activeId} onClick={() => openConv(c.id)} onDelete={() => deleteConv(c.id)} />
              ))
            )}
          </div>

          {/* Bottom user row */}
          <div className="px-3 py-3 flex-shrink-0 flex items-center gap-2.5" style={{ borderTop: `1px solid ${C.border}`, paddingBottom: "max(env(safe-area-inset-bottom,0px),12px)" }}>
            {session?.user?.avatar ? (
              <img src={`https://cdn.discordapp.com/avatars/${session.user.discordId}/${session.user.avatar}.png?size=64`}
                alt={session.user.username || "User"}
                className="w-7 h-7 rounded-full flex-shrink-0 object-cover" />
            ) : (
              <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[12px] font-bold text-white"
                style={{ background: `linear-gradient(135deg,${C.accent},${C.accentHover})` }}>
                {(session?.user?.username || "U").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-medium truncate" style={{ color: C.text }}>{session?.user?.username || "مستخدم"}</div>
            </div>
            <button onClick={() => { setShowSettingsModal(true); setSidebarOpen(false); }}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-all active:scale-90"
              style={{ color: C.textSec }}>
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Main area ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden" style={{ background: C.bg }}>

        {/* Top bar */}
        <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 sticky top-0 z-10"
          style={{ paddingTop: "max(env(safe-area-inset-top,0px),10px)", borderBottom: `1px solid ${C.border}`, background: C.bg }}>
          {/* Mobile menu toggle */}
          <button onClick={() => setSidebarOpen(o => !o)} data-testid="button-toggle-sidebar"
            className="w-8 h-8 flex items-center justify-center rounded-xl transition-all flex-shrink-0 md:hidden"
            style={{ color: C.textSec }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.06)"}
            onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
            <Menu className="w-[17px] h-[17px]" />
          </button>

          {/* Center: conversation title */}
          <div className="flex-1 flex items-center justify-center min-w-0 px-2">
            <span className="text-[14px] font-semibold truncate max-w-[200px] text-center" style={{ color: C.text }}>
              {activeConv?.title || "Drox"}
            </span>
          </div>

          {/* Right: Run + Speaking + Credits */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Run button — show when files exist on mobile (lg has right panel) */}
            {activeId && fileCount > 0 && (
              <button onClick={() => { setRunOpen(true); setShowRunBanner(false); }} data-testid="button-run"
                className="lg:hidden flex items-center gap-1 px-2.5 h-7 rounded-full text-[11px] font-bold flex-shrink-0 transition-all active:scale-90"
                style={{ background: C.accentLight, color: C.accent, border: `1px solid ${C.accent}25` }}>
                <Play className="w-2.5 h-2.5" fill="currentColor" />
                <span>تشغيل</span>
              </button>
            )}

            {/* Speaking indicator */}
            {isSpeaking && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-full" style={{ background: C.accentLight }}>
                <div className="flex gap-0.5 items-center">
                  {[0,1,2].map(i => <div key={i} className="w-0.5 rounded-full" style={{ background: C.accent, height: 8, animation: `a4dot 1s ease ${i*0.15}s infinite` }} />)}
                </div>
                <span className="text-[10px] font-medium" style={{ color: C.accent }}>يتحدث</span>
              </div>
            )}

            {/* Credits */}
            {(() => {
              const credEmpty = credits !== null && credits !== "&%" && typeof credits === "number" && credits <= 0;
              return (
                <button
                  onClick={() => setShowCreditsModal(true)}
                  data-testid="button-credits"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full transition-all active:scale-95"
                  style={{ background: credEmpty ? "#ff3b3010" : "rgba(255,255,255,0.7)", border: `1px solid ${credEmpty ? "#ff3b3025" : C.border}` }}>
                  <span style={{ fontSize: 10, color: credEmpty ? "#ff3b30" : C.accent }}>$</span>
                  <span className="text-[11px] font-semibold" style={{ color: credEmpty ? "#ff3b30" : C.text }}>
                    {credits === "&%" ? "∞" : credits === null ? "···" : (typeof credits === "number" ? credits.toFixed(2) : credits)}
                  </span>
                </button>
              );
            })()}
          </div>
        </div>

        {/* Auto-run banner */}
        {showRunBanner && activeId && (
          <div className="flex-shrink-0 flex items-center gap-3 px-4 py-2" style={{ background: C.bgCard, borderBottom: `1px solid ${C.border}`, animation: "a4msg .3s ease" }}>
            <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: C.text }} />
            <span className="text-[13px] flex-1" style={{ color: C.text }}>تم حفظ ملفات المشروع</span>
            <button onClick={() => { setRunOpen(true); setShowRunBanner(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all active:scale-95"
              style={{ background: C.text, color: "#fff" }}>
              <Play className="w-3 h-3" fill="currentColor" />تشغيل
            </button>
            <button onClick={() => setShowRunBanner(false)} className="w-7 h-7 flex items-center justify-center rounded-full" style={{ color: C.textMuted }}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto" style={{
          background: C.bg,
          backgroundImage: "radial-gradient(rgba(0,0,0,0.055) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}>
          {isEmpty ? (
            <EmptyState onSuggest={(t) => { setInput(t); setTimeout(() => taRef.current?.focus(), 50); }} username={session?.user?.username} />
          ) : (
            <div className="max-w-[680px] mx-auto px-4 py-6">
              <AnimatePresence initial={false}>
                {messages.map((msg, i) => (
                  <Bubble
                    key={msg.id}
                    msg={msg}
                    isStreaming={msg.id === streamId}
                    onOptionSelect={
                      !isStreaming && i === messages.length - 1 && msg.role === "assistant"
                        ? (text: string) => { setInput(""); sendMessage(text); }
                        : undefined
                    }
                  />
                ))}
                {(thinking || (streamId && !streamContent && !thinking)) && <ThinkingDots key="thinking" />}
              </AnimatePresence>
              {streamId && streamContent && <Bubble msg={{ id: streamId, role: "assistant", content: streamContent, ts: Date.now() }} isStreaming />}
              {/* Truncation continue button */}
              {truncatedMsgId && !isStreaming && (
                <div className="flex justify-center mb-3" style={{ animation: "a4msg .3s ease" }}>
                  <button
                    onClick={handleContinue}
                    data-testid="button-continue-code"
                    className="flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-semibold transition-all active:scale-95"
                    style={{ background: C.bgCard, color: C.text, border: `1.5px solid ${C.border}`, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
                    <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 flex-shrink-0" style={{ color: C.text }}>
                      <path d="M4 10h12M10 4l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    أكمل الكود
                  </button>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="flex-shrink-0 px-3 pb-3 pt-2 relative" style={{ background: C.bg, paddingBottom: "max(env(safe-area-inset-bottom,0px),12px)" }}>
          {/* No credits overlay */}
          {credits !== null && credits !== "&%" && typeof credits === "number" && credits <= 0 && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center"
              style={{ background: `${C.bg}ee`, backdropFilter: "blur(10px)" }}>
              <p className="text-sm font-semibold mb-3" style={{ color: C.text }}>انتهى رصيدك 💳</p>
              <button
                onClick={() => setShowCreditsModal(true)}
                data-testid="button-buy-credits"
                className="px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all active:scale-95"
                style={{ background: C.accent, color: "#fff", boxShadow: `0 4px 14px ${C.accent}55` }}>
                اشتري باقة رصيد لا نهائي
              </button>
            </div>
          )}
          <div className="max-w-[700px] mx-auto">
            {/* Image previews */}
            {images.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {images.map((img, i) => (
                  <div key={i} className="relative group">
                    <img src={img.preview} alt="مرفق" className="w-14 h-14 rounded-2xl object-cover" style={{ border: `1px solid ${C.border}` }} />
                    <button onClick={() => setImages(p => p.filter((_, j) => j !== i))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-all"
                      style={{ background: C.bgCard, border: `1px solid ${C.border}`, color: C.textSec }}>
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Edit hint */}
            {fileCount > 0 && input.trim() && isEditRequest(input) && (
              <div className="flex items-center gap-2 mb-2 px-3 py-1.5 rounded-2xl" style={{ background: C.accentLight, border: `1px solid ${C.accent}30` }}>
                <FileCode className="w-3 h-3 flex-shrink-0" style={{ color: C.accent }} />
                <span className="text-[11px]" style={{ color: C.accent }}>سيقرأ Agent 4 ملفات المشروع ({fileCount} ملف) قبل التعديل</span>
              </div>
            )}

            {/* ── Input Card ── */}
            <div className="rounded-[22px]"
              style={{
                background: "#ffffff",
                border: `1.5px solid ${isStreaming ? C.accent + "35" : "rgba(0,0,0,0.09)"}`,
                boxShadow: isStreaming
                  ? `0 0 0 3px ${C.accent}10, 0 8px 32px rgba(0,0,0,0.10)`
                  : "0 4px 24px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.05)",
                transition: "border-color .25s ease, box-shadow .25s ease",
              }}>


              {/* Textarea */}
              <div className="px-4 pt-4 pb-2">
                <textarea ref={taRef} value={input} onChange={e => { setInput(e.target.value); autoResize(); }} onKeyDown={handleKey}
                  placeholder="اكتب رسالة لـ Drox..."
                  rows={1} disabled={isStreaming} data-testid="input-message"
                  className="w-full bg-transparent resize-none outline-none"
                  style={{ color: C.text, fontSize: 15, minHeight: "26px", maxHeight: "160px", fontFamily: "inherit", direction: "rtl", lineHeight: 1.55 }} />
              </div>

              {/* Bottom bar — clean, minimal */}
              <div className="flex items-center gap-1.5 px-3 pb-3 pt-1">

                {/* Left group: attach + files */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {/* Attach image */}
                  <button onClick={() => fileRef.current?.click()} disabled={images.length >= 4} data-testid="button-attach"
                    className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90"
                    style={{ background: "rgba(0,0,0,0.055)", color: images.length >= 4 ? C.textMuted : C.textSec }}>
                    <ImagePlus className="w-[15px] h-[15px]" />
                  </button>

                  {/* Files badge — only when files exist */}
                  {activeId && fileCount > 0 && (
                    <button onClick={() => { setFilesOpen(true); setShowRunBanner(false); }} data-testid="button-files-input"
                      className="flex items-center gap-1 px-2 h-7 rounded-full flex-shrink-0 transition-all active:scale-90"
                      style={{ background: "rgba(0,122,255,0.08)", color: "#007aff" }}>
                      <FolderOpen className="w-3 h-3" />
                      <span className="text-[11px] font-bold">{fileCount}</span>
                    </button>
                  )}

                  {/* Image generation — only when text entered */}
                  {input.trim() && (
                    <button
                      onClick={handleGenerateImage}
                      disabled={imageGenerating || isStreaming}
                      data-testid="button-generate-image"
                      title="توليد صورة"
                      className="flex items-center gap-1 px-2 h-7 rounded-full flex-shrink-0 transition-all active:scale-90"
                      style={{
                        background: "rgba(139,92,246,0.08)",
                        color: imageGenerating ? "rgba(139,92,246,0.4)" : "#8b5cf6",
                      }}
                    >
                      {imageGenerating
                        ? <Loader2 className="w-3 h-3 animate-spin" />
                        : <Sparkles className="w-3 h-3" />}
                      <span className="text-[11px] font-semibold">صورة</span>
                    </button>
                  )}
                </div>

                <div className="flex-1" />

                {/* Right group: model + mic + send */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {/* Model selector — compact */}
                  <ModelSelector selected={selectedModel} onChange={setSelectedModel} />

                  {/* Send / Stop */}
                  <button
                    onClick={isStreaming ? () => {
                      abortRef.current?.abort();
                      abortRef.current = null;
                      setStreamContent("");
                      setStreamId(null);
                      setThinking(false);
                    } : () => sendMessage()}
                    disabled={!isStreaming && !canSend}
                    data-testid="button-send"
                    className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full transition-all active:scale-90"
                    style={{
                      background: isStreaming ? "#ef4444" : canSend ? C.text : "rgba(0,0,0,0.07)",
                      color: (isStreaming || canSend) ? "#fff" : C.textMuted,
                      boxShadow: (isStreaming || canSend) ? "0 3px 10px rgba(0,0,0,0.22)" : "none",
                      transition: "background .2s, box-shadow .2s",
                    }}>
                    {isStreaming
                      ? <Square className="w-3.5 h-3.5" fill="white" />
                      : <ArrowUp className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImgSelect} />
        </div>
      </div>

      {/* ── PC Right Panel (lg+) ── */}
      <div className="hidden lg:flex flex-col flex-shrink-0 border-l" style={{ width: 290, borderColor: C.border }}>
        <PCRightPanel
          userId={userId}
          chatId={activeId}
          convTitle={activeConv?.title || ""}
          fileCount={fileCount}
          onRunClick={() => { setRunOpen(true); setShowRunBanner(false); }}
        />
      </div>

      {/* Files Modal */}
      {filesOpen && activeId && (
        <FilesModal userId={userId} chatId={activeId} onClose={() => { setFilesOpen(false); refreshFileCount(activeId!); }} />
      )}

      {/* Run Modal */}
      {runOpen && activeId && (
        <RunModal userId={userId} chatId={activeId} onClose={() => { setRunOpen(false); setRunAutoStart(false); }} onAutoFix={handleAutoFix} autoStart={runAutoStart} />
      )}

      {/* ── Credits Modal (Usage style) ── */}
      {showCreditsModal && (
        <div
          className="fixed inset-0 z-[200] flex items-end justify-center"
          style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(6px)", animation: "a4fade .2s ease" }}
          onClick={() => setShowCreditsModal(false)}>
          <div
            className="w-full max-w-md overflow-y-auto"
            style={{ background: "#f5f3ef", borderRadius: "24px 24px 0 0", animation: "a4slideup .28s ease", maxHeight: "90vh", paddingBottom: "max(env(safe-area-inset-bottom,0px),20px)" }}
            onClick={e => e.stopPropagation()}>

            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-0.5">
              <div className="w-10 h-1 rounded-full" style={{ background: "rgba(0,0,0,0.15)" }} />
            </div>

            {/* Header */}
            <div className="flex items-center px-5 pt-3 pb-4">
              <button onClick={() => setShowCreditsModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:opacity-60"
                style={{ background: "transparent", color: "#1a1a1a" }}>
                <svg viewBox="0 0 20 20" fill="none" className="w-5 h-5">
                  <path d="M12 4L6 10l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <span className="flex-1 text-center text-[17px] font-bold" style={{ color: "#1a1a1a" }}>الاستخدام</span>
              <div className="w-8" />
            </div>

            {/* Current session section */}
            <div className="px-5 mb-1">
              <div className="text-[18px] font-bold mb-3" style={{ color: "#1a1a1a" }}>الجلسة الحالية</div>
              {/* Progress bar */}
              <div className="w-full h-2 rounded-full overflow-hidden mb-2" style={{ background: "rgba(0,0,0,0.1)" }}>
                {credits !== "&%" && typeof credits === "number" && (
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.max(credits > 0 ? 2 : 0, Math.min(((5 - credits) / 5) * 100, 100))}%`,
                      background: credits <= 0 ? "#c0392b" : credits < 1 ? "#e67e22" : "#c0392b",
                      opacity: 0.7
                    }} />
                )}
                {credits === "&%" && <div className="h-full w-[2%] rounded-full" style={{ background: "#c0392b", opacity: 0.7 }} />}
              </div>
              <div className="text-[14px] font-medium mb-4" style={{ color: "#4a4a4a" }}>
                {credits === "&%" ? "0% مستخدم" : credits === null ? "جاري التحميل..." :
                  typeof credits === "number" ? `${Math.round(((5 - Math.max(0, credits)) / 5) * 100)}% مستخدم` : "0% مستخدم"}
              </div>
            </div>

            {/* Divider */}
            <div className="h-px mx-0 mb-5" style={{ background: "rgba(0,0,0,0.12)" }} />

            {/* Weekly limits section */}
            <div className="px-5 mb-1">
              <div className="text-[18px] font-bold mb-4" style={{ color: "#1a1a1a" }}>الرصيد المتاح</div>

              {/* Balance display */}
              <div className="text-[16px] font-semibold mb-3" style={{ color: "#1a1a1a" }}>
                {credits === "&%" ? "كل النماذج · لا نهائي" : "كل النماذج"}
              </div>

              {/* Animated $ balance */}
              <div className="flex items-center gap-2 mb-2">
                <svg viewBox="0 0 24 24" width="18" height="18" style={{ animation: "a4pulse 2s ease infinite", flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="11" fill="none" stroke="#c0392b" strokeWidth="1.5" opacity="0.5"/>
                  <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#c0392b">$</text>
                </svg>
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.1)" }}>
                  {credits !== "&%" && typeof credits === "number" && (
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(credits > 0 ? 2 : 0, Math.min((credits / 5) * 100, 100))}%`,
                        background: credits <= 0 ? "#c0392b" : credits < 1 ? "#e67e22" : "#c0392b",
                        opacity: 0.7
                      }} />
                  )}
                  {credits === "&%" && <div className="h-full w-full rounded-full" style={{ background: "#c0392b", opacity: 0.7 }} />}
                </div>
              </div>

              <div className="flex items-center justify-between mb-5">
                <span className="text-[14px] font-medium" style={{ color: "#4a4a4a" }}>
                  {credits === "&%" ? "∞ لا نهائي" : credits === null ? "···" :
                    typeof credits === "number" ? `${credits.toFixed(2)}$ متبقي` : "0$ متبقي"}
                </span>
                <span className="text-[13px]" style={{ color: "#8a8a8a" }}>من $5.00 إجمالاً</span>
              </div>

              {/* Pricing info */}
              <div className="rounded-2xl overflow-hidden mb-5" style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.09)" }}>
                <div className="px-4 py-3.5 flex items-center justify-between" style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                  <div>
                    <div className="text-[14px] font-medium" style={{ color: "#000" }}>رسالة نصية</div>
                    <div className="text-[12px]" style={{ color: "#8e8e93" }}>رد عادي من Agent</div>
                  </div>
                  <span className="text-[14px] font-bold" style={{ color: "#c0392b" }}>$0.10</span>
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[14px] font-medium" style={{ color: "#000" }}>إنشاء / تعديل ملف</div>
                    <div className="text-[12px]" style={{ color: "#8e8e93" }}>لكل ملف يُنشأ أو يُعدّل</div>
                  </div>
                  <span className="text-[14px] font-bold" style={{ color: "#c0392b" }}>$0.10</span>
                </div>
              </div>
            </div>

            {/* Last updated row */}
            <div className="flex items-center justify-between px-5 mb-5">
              <span className="text-[13px]" style={{ color: "#8a8a8a" }}>آخر تحديث: الآن</span>
              <button onClick={fetchCredits} className="w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90"
                style={{ background: "rgba(0,0,0,0.07)" }}>
                <RotateCcw className="w-4 h-4" style={{ color: "#4a4a4a" }} />
              </button>
            </div>

            {/* Buy button */}
            {credits !== "&%" && (
              <div className="px-5">
                <button
                  data-testid="button-buy-infinite"
                  className="w-full py-4 rounded-2xl text-[15px] font-bold transition-all active:scale-95"
                  style={{ background: "#1a1a1a", color: "#fff", boxShadow: "0 4px 16px rgba(0,0,0,0.15)" }}>
                  اشتري باقة رصيد لا نهائي
                </button>
                <p className="text-center text-[11px] mt-2" style={{ color: "#aeaeb2" }}>مزايا خاصة قريباً للمشتركين ✦</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Ad Slider (first visit) ── */}
      {showAdSlider && <AdSlider onClose={() => setShowAdSlider(false)} />}

      {/* ── Settings Modal ── */}
      <SettingsModal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        session={session}
        selectedModel={selectedModel}
        onModelChange={id => { setSelectedModel(id); setShowSettingsModal(false); }}
        credits={credits}
      />
    </div>
  );
}
