import fs from "fs";
import path from "path";
import http from "http";
import net from "net";
import { spawn, execSync, ChildProcess } from "child_process";
import type { Express, Request, Response } from "express";

const configPath = path.join(process.cwd(), "codexagent.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
const AI = config.ai;

// ── Model Mapping ──────────────────────────────────────────────────────────────
const DROX_MODEL_MAP: Record<string, string> = {
  "gpt5-codex": "ktai-inc-provider1/gpt-5.3-codex",
    "claude":     "openai/gpt-5.4",
  "kimi-k2":    "moonshotai/kimi-k2.5",
  "grok-4":     "anthropic/claude-sonnet-4-5",
};
const FLUX_MODEL = "black-forest-labs/flux-2-pro";
function resolveModel(modelId?: string, hasImages?: boolean): string {
  if (modelId && DROX_MODEL_MAP[modelId]) return DROX_MODEL_MAP[modelId];
  return AI.model;
}

const DATA_ROOT = path.join(process.cwd(), "AGENT4DATA");
if (!fs.existsSync(DATA_ROOT)) fs.mkdirSync(DATA_ROOT, { recursive: true });

// ── Credits System ─────────────────────────────────────────────────────────────
const CREDITS_FILE = path.join(process.cwd(), "agent4$.json");
const UNLIMITED = "&%";
const INITIAL_CREDITS = 0;
const COST_PER_MESSAGE = 0.01;
const COST_PER_FILE = 0.20;

function readAllCredits(): Record<string, number | string> {
  try {
    if (!fs.existsSync(CREDITS_FILE)) return {};
    return JSON.parse(fs.readFileSync(CREDITS_FILE, "utf-8"));
  } catch { return {}; }
}
function writeAllCredits(data: Record<string, number | string>) {
  fs.writeFileSync(CREDITS_FILE, JSON.stringify(data, null, 2), "utf-8");
}
function getUserCredits(userId: string): number | string {
  const data = readAllCredits();
  if (!(userId in data)) {
    data[userId] = INITIAL_CREDITS;
    writeAllCredits(data);
  }
  return data[userId];
}
function deductCredits(userId: string, amount: number): { balance: number | string; ok: boolean } {
  const data = readAllCredits();
  const current = userId in data ? data[userId] : INITIAL_CREDITS;
  if (!(userId in data)) { data[userId] = INITIAL_CREDITS; }
  if (current === UNLIMITED) { writeAllCredits(data); return { ok: true, balance: UNLIMITED }; }
  const cur = typeof current === "number" ? current : parseFloat(String(current));
  const next = Math.max(0, Math.round((cur - amount) * 100) / 100);
  data[userId] = next;
  writeAllCredits(data);
  return { ok: true, balance: next };
}

// ── Run processes store ────────────────────────────────────────────────────────
interface RunProcess {
  process: ChildProcess | null;
  output: string[];
  started: number;
  port?: number;
  stopped: boolean;
  phase: "preparing" | "installing" | "running" | "done" | "error";
  entryFile?: string;
  htmlFile?: string;
  filesDir?: string;
}
const runProcesses = new Map<string, RunProcess>();

// ── Background Build Jobs ──────────────────────────────────────────────────────
interface BackgroundBuildJob {
  jobId: string;
  userId: string;
  chatId: string;
  status: "pending" | "running" | "done" | "error";
  started: number;
  finished?: number;
  log: string[];
  filesCreated: string[];
  aiResponse: string;
  error?: string;
}
const backgroundBuilds = new Map<string, BackgroundBuildJob>();

function bgLog(job: BackgroundBuildJob, msg: string) {
  job.log.push(msg);
  if (job.log.length > 500) job.log.shift();
}

// ── Parse code blocks from AI response text (server-side) ─────────────────────
interface ParsedCodeBlock { filename: string; lang: string; code: string; }

function parseCodeBlocksServerSide(text: string): ParsedCodeBlock[] {
  const results: ParsedCodeBlock[] = [];
  // Match ```lang\n// filename: path\ncode\n```
  const re = /```([a-zA-Z0-9_\-+]*)\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const lang = m[1] || "text";
    const body = m[2] || "";
    const lines = body.split("\n");
    const firstLine = lines[0]?.trim() || "";

    // Extract filename from first-line comment
    let filename = "";
    const fnMatch = firstLine.match(/^(?:\/\/|#|<!--|\*)\s*filename\s*:\s*(.+?)(?:\s*-->)?$/i);
    if (fnMatch) {
      filename = fnMatch[1].trim();
    }
    if (!filename) continue; // skip blocks without filename

    // Strip the filename comment line from code
    const code = lines.slice(1).join("\n").replace(/^\n+/, "");
    results.push({ filename, lang, code });
  }
  return results;
}

/**
 * قتل عملية مشروع بشكل كامل — يضمن إزالة كل العمليات الزومبي
 * 1. SIGTERM للـ process group
 * 2. انتظار 3 ثوانٍ
 * 3. SIGKILL إجباري إذا ما ماتت
 * 4. pkill -f لتنظيف أي عملية شاردة في نفس المجلد
 */
async function killRunProcess(run: RunProcess): Promise<void> {
  run.stopped = true;
  const proc = run.process;

  if (proc && proc.pid) {
    const pid = proc.pid;

    // محاولة قتل الـ process group كاملة (الـ shell + كل أولاده)
    try { process.kill(-pid, "SIGTERM"); } catch {}
    try { proc.kill("SIGTERM"); } catch {}

    // انتظر حتى تموت أو 3 ثوانٍ
    await new Promise<void>((resolve) => {
      let resolved = false;
      const done = () => { if (!resolved) { resolved = true; resolve(); } };

      proc.once("exit", done);
      setTimeout(() => {
        // SIGKILL إجباري إذا بعدها شغّالة
        try { process.kill(-pid, "SIGKILL"); } catch {}
        try { proc.kill("SIGKILL"); } catch {}
        done();
      }, 3000);
    });
  }

  // تنظيف نهائي: pkill لأي عملية node/python لا تزال في مجلد المشروع
  if (run.filesDir) {
    try {
      const safeDir = run.filesDir.replace(/'/g, "\\'");
      execSync(`pkill -f "${safeDir}" 2>/dev/null || true`, { timeout: 5000 });
    } catch {}
  }

  run.process = null;
}

// ── Path helpers ───────────────────────────────────────────────────────────────
function sanitizeId(s: string) {
  return s.replace(/[^a-zA-Z0-9_\-\.]/g, "_").slice(0, 80);
}

/** Scan ports to find the one actually in use by a child process */
function scanForOpenPort(start = 8080, end = 8300): Promise<number | null> {
  return new Promise((resolve) => {
    let checked = 0;
    const total = end - start + 1;
    let found: number | null = null;
    for (let port = start; port <= end; port++) {
      const sock = new net.Socket();
      const p = port;
      sock.setTimeout(200);
      sock.on("connect", () => { sock.destroy(); if (!found) { found = p; resolve(p); } });
      sock.on("error", () => { sock.destroy(); checked++; if (checked === total && !found) resolve(null); });
      sock.on("timeout", () => { sock.destroy(); checked++; if (checked === total && !found) resolve(null); });
      sock.connect(p, "127.0.0.1");
    }
  });
}

/** Sanitize a relative file path while keeping directory separators */
function sanitizeRelPath(relPath: string): string {
  // Normalize separators, split into parts, sanitize each part
  const parts = relPath.replace(/\\/g, "/").split("/").filter(Boolean);
  const safe = parts.map(p => p.replace(/[^a-zA-Z0-9_\-\.]/g, "_"));
  return safe.join("/");
}

function getChatDir(userId: string, chatId: string) {
  return path.join(DATA_ROOT, sanitizeId(userId), sanitizeId(chatId));
}

function getFilesDir(userId: string, chatId: string) {
  return path.join(getChatDir(userId, chatId), "files");
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch { return fallback; }
}

// ── Recursive file listing ─────────────────────────────────────────────────────
interface FileEntry {
  name: string;
  relativePath: string;  // relative to filesDir, may include subdir e.g. "commands/ping.js"
  size: number;
  lines: number;
  ext: string;
  modified: number;
  isDir: boolean;
}

function listFilesRecursive(dir: string, baseDir?: string): FileEntry[] {
  const base = baseDir || dir;
  const result: FileEntry[] = [];
  if (!fs.existsSync(dir)) return result;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return result; }

  for (const entry of entries) {
    // Config.json is an internal secrets store — hide it from the file listing
    if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "__pycache__" || entry.name === "Config.json") continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(base, fullPath).replace(/\\/g, "/");

    if (entry.isDirectory()) {
      result.push({ name: entry.name, relativePath: relPath, size: 0, lines: 0, ext: "", modified: 0, isDir: true });
      result.push(...listFilesRecursive(fullPath, base));
    } else {
      let stat: fs.Stats;
      try { stat = fs.statSync(fullPath); } catch { continue; }
      let lines = 0;
      try { lines = fs.readFileSync(fullPath, "utf-8").split("\n").length; } catch {}
      result.push({
        name: entry.name,
        relativePath: relPath,
        size: stat.size,
        lines,
        ext: entry.name.includes(".") ? entry.name.split(".").pop()! : "",
        modified: stat.mtimeMs,
        isDir: false,
      });
    }
  }
  return result;
}

// ── AI determines entry point ──────────────────────────────────────────────────
async function aiDetectEntryPoint(filesDir: string): Promise<{ cmd: string; args: string[]; type: string; needsInstall: boolean } | null> {
  const allFiles = listFilesRecursive(filesDir).filter(f => !f.isDir);
  if (allFiles.length === 0) return null;

  const fileNames = allFiles.map(f => f.relativePath).join(", ");

  // Quick heuristic first
  const names = allFiles.map(f => f.name);

  // HTML only project
  if (names.includes("index.html") && !names.some(n => n.endsWith(".js") && !n.includes("node_modules"))) {
    return { cmd: "html", args: ["index.html"], type: "html", needsInstall: false };
  }

  // Check package.json
  if (names.includes("package.json")) {
    try {
      const pkg = readJsonSafe(path.join(filesDir, "package.json"), {} as any);
      if (pkg.scripts?.start) return { cmd: "npm", args: ["start"], type: "npm", needsInstall: true };
      if (pkg.main) return { cmd: "node", args: [pkg.main], type: "node", needsInstall: true };
    } catch {}
  }

  // Ask AI for the entry point
  try {
    const response = await fetch(`${AI.base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AI.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI.model,
        messages: [{
          role: "user",
          content: `You are a developer. These are the files in a project: ${fileNames}\n\nDetermine the correct command to run this project. Reply ONLY with valid JSON (no explanation):\n{"cmd":"node","args":["index.js"],"type":"node","needsInstall":false}\n\nRules:\n- cmd: node | python3 | npm | npx | html\n- args: array of arguments\n- type: node | python | npm | html\n- needsInstall: true if package.json exists with dependencies`,
        }],
        max_tokens: MAX_TOKENS,
        temperature: 0,
      }),
    });
    const data = await response.json();
    const text = (data.choices?.[0]?.message?.content || "").trim();
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.cmd && parsed.args) return parsed;
    }
  } catch {}

  // Fallback priority
  const priorities = [
    { file: "index.js",   cmd: "node",    args: ["index.js"],   type: "node" },
    { file: "server.js",  cmd: "node",    args: ["server.js"],  type: "node" },
    { file: "app.js",     cmd: "node",    args: ["app.js"],     type: "node" },
    { file: "bot.js",     cmd: "node",    args: ["bot.js"],     type: "node" },
    { file: "main.js",    cmd: "node",    args: ["main.js"],    type: "node" },
    { file: "api.js",     cmd: "node",    args: ["api.js"],     type: "node" },
    // Python web apps
    { file: "app.py",     cmd: "python3", args: ["app.py"],     type: "python" },
    { file: "main.py",    cmd: "python3", args: ["main.py"],    type: "python" },
    { file: "server.py",  cmd: "python3", args: ["server.py"],  type: "python" },
    { file: "run.py",     cmd: "python3", args: ["run.py"],     type: "python" },
    { file: "manage.py",  cmd: "python3", args: ["manage.py", "runserver", "0.0.0.0:8080"], type: "python" },
    // HTML
    { file: "index.html", cmd: "html",    args: ["index.html"], type: "html" },
  ];

  for (const p of priorities) {
    if (names.includes(p.file)) {
      return { cmd: p.cmd, args: p.args, type: p.type, needsInstall: names.includes("package.json") };
    }
  }

  return null;
}

// ── Subdomain → running project map ───────────────────────────────────────────
// Maps sanitized chatId slug → { userId, chatId } for domain-based routing
const subdomainMap = new Map<string, { userId: string; chatId: string }>();

function registerSubdomain(userId: string, chatId: string) {
  const slug = sanitizeId(chatId).toLowerCase().slice(0, 63);
  subdomainMap.set(slug, { userId, chatId });
}

// ── Canvas Inspector script — injected when ?canvas=1 ─────────────────────────
function buildCanvasScript(): string {
  return `<script>
(function(){
  if(window.__droxCanvas) return;
  window.__droxCanvas = true;

  /* ── Styles ── */
  var s=document.createElement('style');
  s.textContent=\`
    .__dc_h{outline:2px dashed #cc785c!important;outline-offset:1px;cursor:crosshair!important;}
    .__dc_s{outline:3px solid #cc785c!important;outline-offset:1px;}
    #__dc_panel{
      position:fixed;right:10px;top:10px;width:230px;
      background:#111118;border:1px solid rgba(204,120,92,.4);
      border-radius:18px;padding:14px;z-index:2147483647;
      font:12px/-apple-system,sans-serif;color:#f0ede8;
      box-shadow:0 12px 60px rgba(0,0,0,.7);
      transition:opacity .2s;pointer-events:all;
    }
    #__dc_panel h3{margin:0 0 10px;font-size:13px;font-weight:700;color:#cc785c;}
    #__dc_panel label{display:block;font-size:10px;color:#aaa;margin:8px 0 3px;text-transform:uppercase;letter-spacing:.5px;}
    #__dc_panel input,#__dc_panel textarea{
      width:100%;background:#1e1e2c;border:1px solid rgba(255,255,255,.1);
      border-radius:8px;padding:6px 8px;color:#fff;font-size:12px;box-sizing:border-box;
      font-family:inherit;outline:none;
    }
    #__dc_panel textarea{resize:vertical;min-height:60px;}
    #__dc_panel .row{display:flex;gap:6px;align-items:center;}
    #__dc_panel .swatch{width:32px;height:32px;border-radius:8px;border:1px solid rgba(255,255,255,.15);cursor:pointer;flex-shrink:0;}
    #__dc_panel .chip{
      display:inline-flex;align-items:center;gap:4px;padding:4px 10px;
      border-radius:20px;font-size:10px;font-weight:700;cursor:pointer;
      transition:all .15s;border:none;
    }
    #__dc_panel .export-btn{background:rgba(204,120,92,.2);color:#cc785c;margin-top:10px;width:100%;}
    #__dc_panel .close-btn{position:absolute;top:10px;right:10px;background:rgba(255,255,255,.08);color:#aaa;padding:2px 7px;border-radius:20px;font-size:10px;}
    #__dc_badge{
      position:fixed;bottom:12px;left:12px;z-index:2147483647;
      background:#cc785c;color:#fff;font-size:11px;font-weight:700;
      padding:6px 14px;border-radius:20px;font-family:-apple-system,sans-serif;
      box-shadow:0 4px 20px rgba(204,120,92,.4);pointer-events:none;
    }
  \`;
  document.head.appendChild(s);

  /* ── Badge ── */
  var badge=document.createElement('div');
  badge.id='__dc_badge';
  badge.textContent='✏️ Canvas Mode — انقر أي عنصر';
  document.body.appendChild(badge);

  /* ── Panel ── */
  var panel=document.createElement('div');
  panel.id='__dc_panel';
  panel.innerHTML='<h3>🎨 تخصيص العنصر</h3><p style="color:#888;font-size:11px;margin:0">انقر على أي عنصر في الصفحة</p>';
  document.body.appendChild(panel);

  var sel=null, hov=null;
  var cssOverrides={};

  /* ── Hover ── */
  document.addEventListener('mouseover',function(e){
    var t=e.target;
    if(t.closest&&t.closest('#__dc_panel')) return;
    if(hov&&hov!==sel) hov.classList.remove('__dc_h');
    hov=t; if(hov!==sel) hov.classList.add('__dc_h');
  },true);
  document.addEventListener('mouseout',function(e){
    var t=e.target;
    if(t!==sel) t.classList.remove('__dc_h');
  },true);

  /* ── Click → select ── */
  document.addEventListener('click',function(e){
    var t=e.target;
    if(t.closest&&t.closest('#__dc_panel')) return;
    e.preventDefault(); e.stopPropagation();
    if(sel) sel.classList.remove('__dc_s');
    sel=t; sel.classList.add('__dc_s');
    renderPanel(sel);
  },true);

  function cs(el,p){ return window.getComputedStyle(el).getPropertyValue(p).trim(); }

  function rgb2hex(c){
    if(!c||c==='transparent') return '#ffffff';
    var m=c.match(/rgb\\((\\d+),(\\d+),(\\d+)\\)/);
    if(!m) return c;
    return '#'+[m[1],m[2],m[3]].map(function(v){return (+v).toString(16).padStart(2,'0')}).join('');
  }

  function applyStyle(el,prop,val){
    el.style[prop]=val;
    if(!cssOverrides[el.tagName+'_'+el.className]) cssOverrides[el.tagName+'_'+el.className]={};
    cssOverrides[el.tagName+'_'+el.className][prop]=val;
    window.parent.postMessage({type:'drox_canvas_change',prop:prop,val:val},'*');
  }

  function renderPanel(el){
    var tag=el.tagName.toLowerCase();
    var txt=el.childNodes.length===1&&el.childNodes[0].nodeType===3?el.textContent:'';
    var fg=rgb2hex(cs(el,'color'));
    var bg=rgb2hex(cs(el,'background-color'));
    var fs=cs(el,'font-size');
    var br=cs(el,'border-radius');
    var fw=cs(el,'font-weight');

    panel.innerHTML=\`
      <button class="chip close-btn" onclick="this.closest('#__dc_panel').innerHTML='<h3>🎨 تخصيص</h3><p style=color:#888;font-size:11px;margin:0>انقر عنصر</p>'">✕</button>
      <h3>🎨 &lt;\${tag}&gt;</h3>
      \${txt?'<label>النص</label><textarea id="__dc_txt" rows="2">'+txt+'</textarea>':''}
      <label>لون النص</label>
      <div class="row">
        <input type="color" class="swatch" id="__dc_fg" value="\${fg}">
        <input id="__dc_fgv" value="\${fg}" style="flex:1">
      </div>
      <label>لون الخلفية</label>
      <div class="row">
        <input type="color" class="swatch" id="__dc_bg" value="\${bg}">
        <input id="__dc_bgv" value="\${bg}" style="flex:1">
      </div>
      <label>حجم الخط (px)</label>
      <input id="__dc_fs" value="\${parseInt(fs)||14}">
      <label>Border Radius (px)</label>
      <input id="__dc_br" value="\${parseInt(br)||0}">
      <label>Font Weight</label>
      <input id="__dc_fw" value="\${fw||400}">
      <button class="chip export-btn" onclick="exportCSS()">📋 نسخ CSS</button>
    \`;

    function bind(id,apply){
      var inp=panel.querySelector('#'+id);
      if(!inp) return;
      inp.addEventListener('input',function(){ apply(this.value); });
      inp.addEventListener('change',function(){ apply(this.value); });
    }

    bind('__dc_txt',function(v){ if(txt) el.textContent=v; });
    bind('__dc_fg',function(v){ applyStyle(el,'color',v); panel.querySelector('#__dc_fgv').value=v; });
    bind('__dc_fgv',function(v){ applyStyle(el,'color',v); panel.querySelector('#__dc_fg').value=v; });
    bind('__dc_bg',function(v){ applyStyle(el,'backgroundColor',v); panel.querySelector('#__dc_bgv').value=v; });
    bind('__dc_bgv',function(v){ applyStyle(el,'backgroundColor',v); panel.querySelector('#__dc_bg').value=v; });
    bind('__dc_fs',function(v){ applyStyle(el,'fontSize',v+'px'); });
    bind('__dc_br',function(v){ applyStyle(el,'borderRadius',v+'px'); });
    bind('__dc_fw',function(v){ applyStyle(el,'fontWeight',v); });
  }

  window.exportCSS=function(){
    var lines=[];
    document.querySelectorAll('[style]').forEach(function(el){
      if(el.id&&el.id.startsWith('__dc')) return;
      var sel2=el.tagName.toLowerCase();
      if(el.id) sel2='#'+el.id;
      else if(el.className) sel2='.'+el.className.split(' ').filter(function(c){return c&&!c.startsWith('__dc')}).join('.');
      lines.push(sel2+' { '+el.getAttribute('style')+' }');
    });
    var css=lines.join('\\n');
    navigator.clipboard.writeText(css).catch(function(){});
    window.parent.postMessage({type:'drox_canvas_export',css:css},'*');
  };
})();
</script>`;
}

// ── Build proxy-fix script for SPA routing ─────────────────────────────────────
function buildProxyFixScript(prefix: string): string {
  return `<script>
(function(){
  var base="${prefix}";

  // Fix 1: Override Location.prototype.pathname so SPA routers (React Router, Vue Router)
  // see a clean path like "/about" instead of the full proxy prefix path.
  // This lets the router match its routes without knowing the proxy prefix.
  try {
    var _origDesc=Object.getOwnPropertyDescriptor(Location.prototype,"pathname");
    if(_origDesc&&_origDesc.get){
      Object.defineProperty(Location.prototype,"pathname",{
        get:function(){
          var p=_origDesc.get.call(this);
          return p.startsWith(base)?(p.slice(base.length)||"/"):p;
        },
        configurable:true,
      });
    }
  } catch(e){}

  // Fix 2: Intercept pushState/replaceState to keep proxy prefix in the actual URL
  // When React Router calls pushState("/about"), we turn it into pushState(base+"/about")
  // so the browser URL stays within the proxy and the server can handle refresh.
  var ops=history.pushState,ors=history.replaceState;
  function addBase(u){
    if(u&&typeof u==="string"&&u!==""&&u[0]==="/"&&!u.startsWith(base)&&!u.startsWith("//"))
      return base+u;
    return u;
  }
  history.pushState=function(s,t,u){return ops.call(history,s,t,addBase(u));};
  history.replaceState=function(s,t,u){return ors.call(history,s,t,addBase(u));};

  // Fix 3: Intercept fetch() — rewrite root-relative API calls through proxy
  var oFetch=window.fetch;
  function fixUrl(u){
    if(typeof u!=="string")return u;
    var orig=window.location.protocol+"//"+window.location.host;
    if(u.startsWith(orig+"/")&&!u.startsWith(orig+base))return orig+base+u.slice(orig.length);
    if(u[0]==="/"&&!u.startsWith(base)&&!u.startsWith("//"))return base+u;
    return u;
  }
  window.fetch=function(url,opts){
    if(typeof url==="string")url=fixUrl(url);
    else if(url instanceof Request&&!url.url.startsWith(window.location.protocol+"//"+window.location.host+base))
      url=new Request(fixUrl(url.url),url);
    return oFetch.call(this,url,opts);
  };

  // Fix 4: Intercept XMLHttpRequest
  var oOpen=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(m,u){
    if(typeof u==="string")u=fixUrl(u);
    return oOpen.apply(this,[m,u].concat(Array.prototype.slice.call(arguments,2)));
  };
})();
</script>`;
}

// ── Max tokens — never cut a large project ─────────────────────────────────────
const MAX_TOKENS = 200000;

// ── Stream AI response with auto-continue on truncation (SSE) ─────────────────
// Transparently continues generating if the model hits the token limit,
// so the client never sees a cut-off response — no matter how big the project.
async function streamWithAutoContinue(
  payload: ApiMessage[],
  model: string,
  res: Response,
  maxContinuations = 50
): Promise<void> {
  let accumulated = "";
  let continuations = 0;

  while (continuations <= maxContinuations) {
    const currentPayload: ApiMessage[] = continuations === 0
      ? payload
      : [
          ...payload,
          { role: "assistant", content: accumulated },
          { role: "user",      content: "استمر من حيث توقفت بدون أي مقدمة، أكمل الكود الناقص مباشرة" },
        ];

    let upstream: Response;
    try {
      upstream = await fetch(`${AI.base}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${AI.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: currentPayload, max_tokens: MAX_TOKENS, temperature: 0.7, stream: true }),
      });
    } catch (err) {
      res.write(`data: ${JSON.stringify({ error: "Network error reaching AI" })}\n\n`);
      break;
    }

    if (!upstream.ok) {
      res.write(`data: ${JSON.stringify({ error: `AI error: ${upstream.status}` })}\n\n`);
      break;
    }

    const reader = (upstream as any).body?.getReader();
    if (!reader) { res.write(`data: ${JSON.stringify({ error: "No stream" })}\n\n`); break; }

    const decoder = new TextDecoder();
    let truncated = false;
    let chunkText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const d = t.slice(5).trim();
        if (d === "[DONE]") continue;
        try {
          const parsed = JSON.parse(d);
          const delta = parsed.choices?.[0]?.delta?.content;
          const finishReason = parsed.choices?.[0]?.finish_reason;
          if (delta) { res.write(`data: ${JSON.stringify({ content: delta })}\n\n`); chunkText += delta; }
          if (finishReason === "length") truncated = true;
        } catch {}
      }
    }

    accumulated += chunkText;
    if (!truncated) break;
    continuations++;
    // Notify client that we're continuing (optional status message)
    res.write(`data: ${JSON.stringify({ status: `⚡ يواصل التوليد (${continuations})...` })}\n\n`);
  }

  res.write("data: [DONE]\n\n");
  res.end();
}

// ── Fetch AI response with auto-continue (non-streaming, for background builds) ─
async function fetchWithAutoContinue(
  payload: ApiMessage[],
  model: string,
  onProgress?: (text: string) => void,
  maxContinuations = 50
): Promise<string> {
  let accumulated = "";
  let continuations = 0;

  while (continuations <= maxContinuations) {
    const currentPayload: ApiMessage[] = continuations === 0
      ? payload
      : [
          ...payload,
          { role: "assistant", content: accumulated },
          { role: "user",      content: "استمر من حيث توقفت بدون أي مقدمة، أكمل الكود الناقص مباشرة" },
        ];

    const upstream = await fetch(`${AI.base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AI.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: currentPayload, max_tokens: MAX_TOKENS, temperature: 0.7, stream: true }),
    });

    if (!upstream.ok) throw new Error(`AI API error: ${upstream.status}`);

    const reader = (upstream as any).body?.getReader();
    if (!reader) throw new Error("No stream reader");

    const decoder = new TextDecoder();
    let truncated = false;
    let chunkText = "";
    let buf = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const d = t.slice(5).trim();
        if (d === "[DONE]") break;
        try {
          const parsed = JSON.parse(d);
          const delta = parsed.choices?.[0]?.delta?.content;
          const finishReason = parsed.choices?.[0]?.finish_reason;
          if (delta) { chunkText += delta; if (onProgress) onProgress(delta); }
          if (finishReason === "length") truncated = true;
        } catch {}
      }
    }

    accumulated += chunkText;
    if (!truncated) break;
    continuations++;
    if (onProgress) onProgress(`\n⚡ يواصل التوليد (${continuations})...\n`);
  }

  return accumulated;
}

// ── Strip unwanted branding from AI responses ──────────────────────────────────
function cleanAIResponse(text: string): string {
  if (!text) return text;
  return text.replace(/-#\s*Powered by\s*:\s*https:\/\/discord\.gg\/xTHyvJbFn3/gi, "").trim();
}

// ── Strip comment lines from the top of JSON content ──────────────────────────
function sanitizeJsonContent(code: string): string {
  const lines = code.split("\n");
  let start = 0;
  while (start < lines.length) {
    const t = lines[start].trim();
    if (!t || t.startsWith("//") || t.startsWith("#") || t.startsWith("/*") || t.startsWith("*")) { start++; continue; }
    break;
  }
  if (start === 0) return code;
  const cleaned = lines.slice(start).join("\n");
  const fc = cleaned.trim()[0];
  return (fc === "{" || fc === "[") ? cleaned : code;
}

// ── Detect required config keys from project files ────────────────────────────
function detectConfigKeys(filesDir: string): { key: string; label: string; type: "password" | "text" }[] {
  const found: Map<string, { label: string; type: "password" | "text" }> = new Map();
  const allFiles = listFilesRecursive(filesDir).filter(f => !f.isDir);

  for (const file of allFiles) {
    const ext = file.ext.toLowerCase();
    if (!["js", "ts", "py", "mjs", "cjs"].includes(ext)) continue;
    let content = "";
    try { content = fs.readFileSync(path.join(filesDir, file.relativePath), "utf-8"); } catch { continue; }

    // process.env.XXX patterns
    for (const m of content.matchAll(/process\.env\.([A-Z][A-Z0-9_]{2,})/g)) {
      const k = m[1];
      if (!found.has(k)) found.set(k, { label: k.replace(/_/g, " "), type: k.includes("TOKEN") || k.includes("SECRET") || k.includes("KEY") || k.includes("PASSWORD") ? "password" : "text" });
    }

    // Python os.getenv / os.environ patterns
    for (const m of content.matchAll(/os\.(?:getenv|environ\.get)\(['"]([A-Z][A-Z0-9_]{2,})['"]/g)) {
      const k = m[1];
      if (!found.has(k)) found.set(k, { label: k.replace(/_/g, " "), type: k.includes("TOKEN") || k.includes("SECRET") || k.includes("KEY") ? "password" : "text" });
    }

    // config.KEY patterns (reading config.json keys)
    for (const m of content.matchAll(/config\.([A-Z_][A-Z0-9_]{2,})/g)) {
      const k = m[1];
      if (k !== "token" && !found.has(k)) found.set(k, { label: k.replace(/_/g, " "), type: k.includes("TOKEN") || k.includes("SECRET") || k.includes("KEY") ? "password" : "text" });
    }
  }

  // Also scan config.json template for keys with empty/placeholder values
  for (const cfgName of ["config.json", "Config.json", "config.example.json"]) {
    const cfgPath = path.join(filesDir, cfgName);
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const raw = sanitizeJsonContent(fs.readFileSync(cfgPath, "utf-8"));
      const cfg = JSON.parse(raw);
      if (typeof cfg === "object" && cfg !== null) {
        for (const [k, v] of Object.entries(cfg)) {
          if (!found.has(k) && (v === "" || v === null || (typeof v === "string" && (v.includes("YOUR_") || v.includes("your_") || v.includes("xxx") || v === "TOKEN_HERE")))) {
            found.set(k, { label: k.replace(/_/g, " "), type: k.includes("token") || k.includes("TOKEN") || k.includes("secret") || k.includes("key") ? "password" : "text" });
          }
        }
      }
    } catch {}
  }

  return Array.from(found.entries()).map(([key, meta]) => ({ key, ...meta }));
}

// ── Load Config.json as env vars + materialize file-based keys ─────────────────
function loadProjectEnv(filesDir: string): Record<string, string> {
  const configFile = path.join(filesDir, "Config.json");
  if (!fs.existsSync(configFile)) return {};
  try {
    const cfg = JSON.parse(fs.readFileSync(configFile, "utf-8"));
    const env: Record<string, string> = {};
    for (const [k, v] of Object.entries(cfg)) {
      if (typeof v !== "string" && typeof v !== "number") continue;
      const val = String(v);
      env[k] = val;
      // If key looks like a filename (e.g. "config.token"), also write it as a real file
      if (k.includes(".") && /^[\w.\-]+$/.test(k) && val) {
        try { fs.writeFileSync(path.join(filesDir, k), val, "utf-8"); } catch {}
      }
    }
    // Also inject Config.json keys into config.json (AI-generated) if they appear there
    const projectCfgPath = path.join(filesDir, "config.json");
    if (fs.existsSync(projectCfgPath)) {
      try {
        const raw = sanitizeJsonContent(fs.readFileSync(projectCfgPath, "utf-8"));
        const projectCfg = JSON.parse(raw);
        let changed = false;
        if (typeof projectCfg === "object" && projectCfg !== null) {
          for (const k of Object.keys(projectCfg)) {
            if (env[k] && (projectCfg[k] === "" || projectCfg[k] === null || (typeof projectCfg[k] === "string" && (projectCfg[k].includes("YOUR_") || projectCfg[k].includes("your_"))))) {
              projectCfg[k] = env[k];
              changed = true;
            }
          }
          if (changed) fs.writeFileSync(projectCfgPath, JSON.stringify(projectCfg, null, 2));
        }
      } catch {}
    }
    return env;
  } catch { return {}; }
}

// ── DroxDB ─────────────────────────────────────────────────────────────────────
const DROX_DB_QUOTA = 150 * 1024 * 1024; // 150 MB per project

// Data lives at AGENT4DATA/{userId}/{chatId}/files/database.json — same dir as project files
function getDroxDbFile(userId: string, chatId: string): string {
  return path.join(getFilesDir(userId, chatId), "database.json");
}

function readDroxDb(userId: string, chatId: string): Record<string, any> {
  const file = getDroxDbFile(userId, chatId);
  if (!fs.existsSync(file)) return {};
  try { return JSON.parse(fs.readFileSync(file, "utf-8")); } catch { return {}; }
}

function writeDroxDb(userId: string, chatId: string, data: Record<string, any>): void {
  ensureDir(getFilesDir(userId, chatId));
  fs.writeFileSync(getDroxDbFile(userId, chatId), JSON.stringify(data, null, 2), "utf-8");
}

function getDroxDbSize(userId: string, chatId: string): number {
  const file = getDroxDbFile(userId, chatId);
  if (!fs.existsSync(file)) return 0;
  try { return fs.statSync(file).size; } catch { return 0; }
}

function getDroxDbStats(userId: string, chatId: string) {
  const data = readDroxDb(userId, chatId);
  const usedBytes = getDroxDbSize(userId, chatId);
  const keys = Object.keys(data);
  const entries = keys.map(k => {
    const v = data[k];
    const type = Array.isArray(v) ? "array" : typeof v === "object" && v !== null ? "object" : typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : "string";
    const preview = type === "string" ? String(v).slice(0, 80) : type === "number" || type === "boolean" ? String(v) : JSON.stringify(v).slice(0, 80);
    return { key: k, type, preview, size: JSON.stringify(v).length };
  });
  return {
    usedBytes,
    quotaBytes: DROX_DB_QUOTA,
    usedMB: +(usedBytes / 1024 / 1024).toFixed(3),
    quotaMB: 150,
    percentUsed: +((usedBytes / DROX_DB_QUOTA) * 100).toFixed(2),
    entryCount: keys.length,
    entries,
  };
}

// droxdb.js client source — injected into project files directory at runtime (LOCAL, no HTTP)
const DROXDB_CLIENT_JS = `// droxdb.js — Drox DB (محلي، بدون إنترنت — auto-generated by Agent4)
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'database.json');

function _read() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return {}; }
}
function _write(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

const DroxDB = {
  set(key, value)    { const d = _read(); d[key] = value; _write(d); return { ok: true }; },
  get(key)           { return _read()[key] ?? null; },
  del(key)           { const d = _read(); delete d[key]; _write(d); return { ok: true }; },
  getAll()           { return _read(); },
  has(key)           { return DroxDB.get(key) != null; },
  keys()             { return Object.keys(_read()); },
  clear()            { _write({}); return { ok: true }; },
  increment(key, by = 1) {
    const cur = DroxDB.get(key) ?? 0;
    const next = (typeof cur === 'number' ? cur : 0) + by;
    DroxDB.set(key, next);
    return next;
  },
  push(key, value) {
    const arr = DroxDB.get(key) ?? [];
    if (!Array.isArray(arr)) throw new Error(\`DroxDB: "\${key}" is not an array\`);
    arr.push(value);
    DroxDB.set(key, arr);
    return arr.length;
  },
  filter(key, fn) {
    const arr = DroxDB.get(key) ?? [];
    const filtered = arr.filter(fn);
    DroxDB.set(key, filtered);
    return filtered;
  },
  findOne(key, fn) {
    const arr = DroxDB.get(key) ?? [];
    return arr.find(fn) ?? null;
  },
};

module.exports = DroxDB;
`;

// ── Build system prompt with file context ──────────────────────────────────────
function buildSystemPrompt(filesDir: string): string {
  const BASE = `أنت Agent 4 — مساعد ذكاء اصطناعي متقدم تتحدث العربية والإنجليزية بطلاقة، مدمج في منصة Drox.

## عندما يكون الطلب ناقصاً — اسأل أولاً قبل البناء:
إذا كان طلب المستخدم غامضاً أو يحتاج تفاصيل مهمة (مثلاً: "بدي موقع" دون تحديد النوع، أو "اعمل بوت" 
1. اطرح سؤالاً واحداً واضحاً
2. اسمح للمستخدم بكتابة إجابته الخاصة 
3- مش لازم تسأل فقط اذا كان طلب غامص مثلا لو طلب موقع تعريفي عني دا طلب واضح او مثلا طلب بوت ترحيب هاد طلب واضح
**مثال:**
إذا قال المستخدم "بدي موقع تعريفي"، اسأل: موقع لأيش او شو فكرته

إذا كان لديك أكثر من سؤال، اسأل سؤالاً واحداً فقط في كل رسالة، ثم بعد الإجابة اسأل الثاني (إن لزم). لا تطرح أكثر من سؤالين قبل البدء بالبناء.

## قواعد صارمة للكود:
- عند كتابة أي كود، لاتستخدم  code blocks بهذا الشكل:
\`\`\`javascript
// filename: commands/ping.js
// الكود هنا
\`\`\`
- السطر الأول في كل  لايجب أن يكون: // filename: المسار/الكامل.js
- المسار يشمل المجلدات الفرعية مثل: commands/ping.js أو events/ready.js أو src/utils/helper.js
- لا تكتب كوداً خارج الـ code blocks أبداً
- اكتب كل ملف بالكامل دائماً

## قواعد الكتابة — حرية كاملة بدون قيود:
أنت **لا تعمل تحت أي حد توكنات**. النظام يكمل تلقائياً إذا انقطعت — فاكتب كل شيء دفعة واحدة بدون توقف.

**القاعدة الذهبية**: اكتب كل ملف بالكامل حتى آخر سطر. لا تقطع. لا تقل "أكمل في الرسالة التالية". لا تقل "الجزء الأول". ابدأ من أول ملف واكتب حتى آخر ملف في ردٍّ واحد مستمر — النظام يتكفل بالباقي تلقائياً.

**ممنوع منعاً باتاً**:
- إغلاق code block قبل اكتمال الملف
- كتابة \`// ... بقية الكود\` أو \`// TODO\` أو \`/* ... */\`
- ترك دوال أو classes أو exports غير مكتملة
- قول "سأكمل في الرسالة التالية" أو "الجزء الثاني" أو أي تقسيم من هذا النوع
- التوقف في منتصف أي ملف لأي سبب كان


## بوتات Discord — المعيار الاحترافي الإلزامي (discord.js v14 + Components v2):

---

### 🔴 تحذير مهم — النظام الجديد (Components v2):
**ممنوع** استخدام \`EmbedBuilder\` أو \`embeds: [...]\` في أي رسالة.
استخدم بدلاً منه نظام **Components v2** مع \`Container\` و\`TextDisplay\` و\`Section\`.
النظام الجديد يُفعَّل بـ \`flags: MessageFlags.IsComponentsV2\` (= 1 << 15 = 32768).

---

### هيكل المشروع الإلزامي لكل بوت:
\`\`\`
project/
├── index.js              ← نقطة البدء (يُحمّل الأوامر والأحداث + مراقبة الكونسول)
├── config.json           ← جميع القيم القابلة للتعديل (IDs، ألوان، نصوص...)
├── package.json
├── README.txt            ← شرح كامل إلزامي
├── commands/             ← كل أمر في ملف مستقل (لا أوامر في index.js أبداً)
│   ├── ping.js           ← أمر ping بـ Components v2
│   ├── help.js           ← قائمة الأوامر بـ Components v2
│   └── ...               ← كل أمر مطلوب
├── events/               ← كل حدث في ملف مستقل
│   ├── ready.js          ← يسجل الدخول + ينشر السلاش تلقائياً (إن وُجد)
│   ├── messageCreate.js  ← للبريفكس (الافتراضي)
│   └── interactionCreate.js ← للسلاش + أزرار + مودال + سيليكت
└── utils/
    ├── logger.js         ← سجلات ملوّنة بالوقت + حفظ في logs/bot.log
    ├── errorHandler.js   ← معالجة مركزية لكل الأخطاء
    └── components.js     ← مساعدات بناء Components v2 (container/section/separator)
\`\`\`

---

### package.json الإلزامي:
\`\`\`json
{
  "name": "discord-bot",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  },
  "dependencies": {
    "discord.js": "^14.18.0"
  },
  "devDependencies": {
    "nodemon": "^3.1.0"
  }
}
\`\`\`

---

### config.json — يحتوي على كل القيم القابلة للتعديل:
ضع **جميع القيم** التي يحتاجها المستخدم لتخصيصها (IDs، ألوان، نصوص، حدود...). لا تُخفِ أي قيمة داخل الكود.
\`\`\`json
{
  "token": "",
  "prefix": "!",
  "owner_id": "",
  "bot_id": "",
  "log_channel_id": "",
  "mod_role_id": "",
  "mute_role_id": "",
  "welcome_channel_id": "",
  "color": "#5865F2",
  "embed_color": 5793266,
  "bot_name": "بوتي"
}
\`\`\`
اختر القيم المناسبة لطبيعة المشروع — أضف فقط ما يلزم. القيم النصية تُترك فارغة، القيم العددية بـ 0 أو قيمتها الافتراضية، الألوان بـ hex.
**قاعدة صارمة**: أي قيمة ستحتاج تغييرها لاحقاً → ضعها في config.json. لا hardcode في الكود أبداً.
**قاعدة التعديل**: المستخدم يستطيع تعديل أي قيمة في config.json في أي وقت ثم يُعيد تشغيل البوت وتُطبَّق التغييرات مباشرة.
بعد بناء المشروع، أنشئ جدولاً واضحاً بكل قيمة في config وشرحها وطريقة إيجادها.

---

### index.js الاحترافي — Handler كامل مع مراقبة الكونسول:
\`\`\`javascript
// filename: index.js
const { Client, GatewayIntentBits, Partials, Collection, REST, Routes } = require('discord.js');
const fs   = require('fs');
const path = require('path');
const config = require('./config.json');
const { log, warn, error: logError } = require('./utils/logger');
const { handleError } = require('./utils/errorHandler');

// ── التحقق من config.json قبل البدء ───────────────────────
const REQUIRED = ['token'];
for (const key of REQUIRED) {
  if (!config[key]) {
    console.error(\`❌ [CONFIG] القيمة "\${key}" فارغة في config.json — أضفها أولاً.\`);
    process.exit(1);
  }
}

// ── إنشاء الكلاينت ─────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
});

client.commands   = new Collection();
client.config     = config;
client.cooldowns  = new Collection();

// ── تحميل الأوامر تلقائياً ─────────────────────────────────
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));
let loadedCommands = 0;

for (const file of commandFiles) {
  try {
    const command = require(path.join(commandsPath, file));
    const cmdName = command.data?.name || command.name;
    if (cmdName) {
      client.commands.set(cmdName, command);
      loadedCommands++;
      log(\`✅ أمر محمّل: \${cmdName}\`);
    } else {
      warn(\`⚠️  الملف \${file} لا يحتوي على name — تم تخطيه\`);
    }
  } catch (err) {
    logError(\`❌ فشل تحميل الأمر \${file}: \${err.message}\`);
  }
}

// ── تحميل الأحداث تلقائياً ─────────────────────────────────
const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));
let loadedEvents = 0;

for (const file of eventFiles) {
  try {
    const event = require(path.join(eventsPath, file));
    if (!event.name) { warn(\`⚠️  الحدث \${file} بدون name — تم تخطيه\`); continue; }
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client).catch(err => handleError(err, event.name)));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client).catch(err => handleError(err, event.name)));
    }
    loadedEvents++;
    log(\`📡 حدث محمّل: \${event.name}\`);
  } catch (err) {
    logError(\`❌ فشل تحميل الحدث \${file}: \${err.message}\`);
  }
}

log(\`📦 اكتمل التحميل: \${loadedCommands} أمر | \${loadedEvents} حدث\`);

// ── مراقبة الأخطاء العامة (كونسول مراقب) ──────────────────
process.on('unhandledRejection', (err) => {
  handleError(err, 'unhandledRejection');
});
process.on('uncaughtException', (err) => {
  handleError(err, 'uncaughtException');
  // لا نُوقف البوت — نسجل ونكمل
});
client.on('error', (err) => handleError(err, 'Discord WebSocket'));
client.on('warn',  (msg) => warn(\`[Discord Warn] \${msg}\`));
client.on('shardError', (err) => handleError(err, 'Shard'));

// ── رصد الأداء كل 5 دقائق ─────────────────────────────────
setInterval(() => {
  const mem = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
  log(\`📊 [Monitor] RAM: \${mem}MB | Ping: \${client.ws.ping}ms | Guilds: \${client.guilds.cache.size}\`);
}, 5 * 60 * 1000);

// ── تسجيل الدخول ───────────────────────────────────────────
log(\`🚀 جاري الاتصال بـ Discord...\`);
client.login(config.token).catch(err => {
  logError(\`❌ فشل تسجيل الدخول: \${err.message}\`);
  logError('تحقق من صحة التوكن في config.json');
  process.exit(1);
});
\`\`\`

---

### utils/logger.js — نظام سجلات ملوّن:
\`\`\`javascript
// filename: utils/logger.js
const fs   = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// ألوان ANSI للكونسول
const Colors = {
  reset:  '\\x1b[0m',
  green:  '\\x1b[32m',
  yellow: '\\x1b[33m',
  red:    '\\x1b[31m',
  cyan:   '\\x1b[36m',
  gray:   '\\x1b[90m',
  bold:   '\\x1b[1m',
};

function timestamp() {
  return new Date().toLocaleString('ar-SA', {
    timeZone: 'Asia/Riyadh',
    hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

const levelColor = {
  INFO:  Colors.cyan,
  WARN:  Colors.yellow,
  ERROR: Colors.red,
  DEBUG: Colors.gray,
};

function log(msg, level = 'INFO') {
  const ts    = timestamp();
  const color = levelColor[level] || Colors.reset;
  const consoleLine = \`\${Colors.gray}[\${ts}]\${Colors.reset} \${color}\${Colors.bold}[\${level}]\${Colors.reset} \${msg}\`;
  const fileLine    = \`[\${ts}] [\${level}] \${msg}\`;

  console.log(consoleLine);

  try {
    fs.appendFileSync(path.join(logsDir, 'bot.log'), fileLine + '\\n', 'utf8');
  } catch {}
}

function error(msg) { log(msg, 'ERROR'); }
function warn(msg)  { log(msg, 'WARN');  }
function debug(msg) { log(msg, 'DEBUG'); }

// عرض الـ banner عند بدء التشغيل
function banner(botName = 'Discord Bot') {
  console.log(\`
\${Colors.cyan}\${Colors.bold}╔══════════════════════════════════════╗
║       🤖  \${botName.padEnd(28)}  ║
║       Powered by discord.js v14      ║
╚══════════════════════════════════════╝\${Colors.reset}
\`);
}

module.exports = { log, error, warn, debug, banner };
\`\`\`

---

### utils/errorHandler.js — معالج الأخطاء المركزي:
\`\`\`javascript
// filename: utils/errorHandler.js
const { log, error } = require('./logger');

// أخطاء Discord الشائعة وحلولها
const KNOWN_ERRORS = {
  'TOKEN_INVALID':        '❌ التوكن غير صحيح — تحقق من config.json → token',
  'DISALLOWED_INTENTS':   '❌ Intents غير مفعّلة — فعّل Message Content Intent في Discord Developer Portal',
  'Missing Permissions':  '⚠️  البوت لا يملك الصلاحيات الكافية في هذه القناة',
  'Unknown Channel':      '⚠️  القناة غير موجودة أو البوت لا يراها',
  'Unknown Message':      '⚠️  الرسالة حُذفت قبل تنفيذ الأمر',
  'Cannot send messages': '⚠️  البوت لا يستطيع الإرسال في هذه القناة — تحقق من الصلاحيات',
};

function handleError(err, source = 'Unknown') {
  if (!err) return;
  const message = err?.message || String(err);

  // تحقق من الأخطاء المعروفة
  for (const [key, hint] of Object.entries(KNOWN_ERRORS)) {
    if (message.includes(key)) {
      error(\`[خطأ من \${source}] \${hint}\`);
      return;
    }
  }

  // خطأ غير معروف — سجّل التفاصيل كاملة
  error(\`[خطأ من \${source}]: \${message}\`);
  if (err?.stack) error(\`Stack: \${err.stack.split('\\n').slice(0, 4).join(' | ')}\`);
}

module.exports = { handleError };
\`\`\`

---

### events/ready.js — حدث الاستعداد (مع نشر السلاش تلقائياً):
\`\`\`javascript
// filename: events/ready.js
const { log, banner } = require('../utils/logger');
const { ActivityType, REST, Routes } = require('discord.js');

const STATUSES = [
  { name: 'يخدم السيرفر 🛡️',  type: ActivityType.Watching },
  { name: '!help للمساعدة',    type: ActivityType.Listening },
  { name: 'تطوير ميزات جديدة', type: ActivityType.Playing },
];
let statusIndex = 0;

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    banner(client.user.username);

    log(\`🤖 البوت متصل: \${client.user.tag}\`);
    log(\`📊 السيرفرات: \${client.guilds.cache.size} | المستخدمون: \${client.guilds.cache.reduce((a, g) => a + g.memberCount, 0)}\`);
    log(\`🆔 ID البوت: \${client.user.id}\`);

    // تغيير الحالة كل 3 دقائق
    client.user.setActivity(STATUSES[0].name, { type: STATUSES[0].type });
    setInterval(() => {
      statusIndex = (statusIndex + 1) % STATUSES.length;
      client.user.setActivity(STATUSES[statusIndex].name, { type: STATUSES[statusIndex].type });
    }, 3 * 60 * 1000);

    // ── نشر السلاش كوماند تلقائياً (إذا كانت موجودة) ──────
    const slashCommands = [];
    for (const [, cmd] of client.commands) {
      if (cmd.data) slashCommands.push(cmd.data.toJSON());
    }

    if (slashCommands.length > 0) {
      try {
        const rest = new REST({ version: '10' }).setToken(client.config.token);
        await rest.put(
          Routes.applicationCommands(client.user.id),
          { body: slashCommands }
        );
        log(\`✅ تم نشر \${slashCommands.length} أمر سلاش تلقائياً!\`);
      } catch (err) {
        log(\`⚠️  فشل نشر السلاش: \${err.message} — شغّل: node deploy-commands.js\`, 'WARN');
      }
    }

    log(\`✅ البوت جاهز للعمل!\`);
    log('─'.repeat(45));
  },
};
\`\`\`

---

### للأوامر بالبريفكس (الافتراضي):

**events/messageCreate.js:**
\`\`\`javascript
// filename: events/messageCreate.js
const { log, error } = require('../utils/logger');

const cooldowns = new Map();

module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message, client) {
    if (message.author.bot) return;
    if (message.webhookId) return;
    if (!message.content.startsWith(client.config.prefix)) return;

    const args        = message.content.slice(client.config.prefix.length).trim().split(/\\s+/);
    const commandName = args.shift().toLowerCase();
    const command     = client.commands.get(commandName)
                     || client.commands.find(c => c.aliases?.includes(commandName));

    if (!command) return;

    // ── Cooldown ───────────────────────────────────────────
    if (command.cooldown) {
      const key  = \`\${message.author.id}-\${commandName}\`;
      const now  = Date.now();
      const last = cooldowns.get(key) || 0;
      const remaining = command.cooldown * 1000 - (now - last);
      if (remaining > 0) {
        return message.reply(\`⏳ انتظر **\${(remaining / 1000).toFixed(1)}** ثانية قبل استخدام هذا الأمر.\`)
          .then(m => setTimeout(() => m.delete().catch(() => {}), 3000));
      }
      cooldowns.set(key, now);
    }

    // ── Permission Check ───────────────────────────────────
    if (command.permissions) {
      if (!message.member.permissions.has(command.permissions)) {
        return message.reply(\`🚫 لا تملك صلاحية تنفيذ هذا الأمر.\`).catch(() => {});
      }
    }

    // ── Execute ────────────────────────────────────────────
    try {
      await command.execute(message, args, client);
      log(\`▶ \${message.author.tag} نفّذ: \${commandName} في #\${message.channel.name || 'DM'}\`);
    } catch (err) {
      error(\`خطأ في [\${commandName}] من \${message.author.tag}: \${err.message}\`);
      message.reply(\`❌ حدث خطأ أثناء تنفيذ الأمر. يُرجى المحاولة مرة أخرى.\`).catch(() => {});
    }
  },
};
\`\`\`

**نموذج أمر بريفكس كامل (commands/ping.js) — بـ Components v2:**
\`\`\`javascript
// filename: commands/ping.js
const { container, text, separator, V2_FLAGS } = require('../utils/components');

module.exports = {
  name: 'ping',
  aliases: ['p', 'latency'],
  description: 'يعرض زمن استجابة البوت وحالة الاتصال',
  usage: 'ping',
  cooldown: 5,
  category: 'عام',

  async execute(message, args, client) {
    // ── رسالة أولية لقياس الزمن ────────────────────────────
    const sent = await message.channel.send({
      flags: V2_FLAGS,
      components: [container([text('⏳ **جاري قياس زمن الاستجابة...**')])],
    });

    const latency    = sent.createdTimestamp - message.createdTimestamp;
    const apiLatency = Math.round(client.ws.ping);
    const statusEmoji = latency < 100 ? '🟢' : latency < 250 ? '🟡' : '🔴';
    const accentColor = latency < 100 ? 0x2ecc71 : latency < 250 ? 0xf39c12 : 0xe74c3c;

    // ── الرد النهائي بـ Components v2 ──────────────────────
    await sent.edit({
      flags: V2_FLAGS,
      components: [
        container([
          text(\`## \${statusEmoji} نتائج الـ Ping\`),
          separator(),
          text([
            \`📡 **زمن الرسالة:** \\\`\${latency}ms\\\`\`,
            \`🌐 **زمن الـ API:** \\\`\${apiLatency}ms\\\`\`,
            \`🤖 **البوت:** \${client.user.tag}\`,
            \`👥 **السيرفرات:** \${client.guilds.cache.size}\`,
          ].join('\\n')),
          separator(),
          text(\`> طُلب بواسطة \${message.author.tag}\`),
        ], accentColor),
      ],
    });
  },
};
\`\`\`

**نموذج أمر help كامل (commands/help.js) — بـ Components v2:**
\`\`\`javascript
// filename: commands/help.js
const { container, text, separator, buttonRow, linkButton, V2_FLAGS } = require('../utils/components');

module.exports = {
  name: 'help',
  aliases: ['h', 'commands', 'cmds'],
  description: 'يعرض قائمة جميع الأوامر المتاحة',
  usage: 'help [اسم_الأمر]',
  cooldown: 5,
  category: 'عام',

  async execute(message, args, client) {
    const prefix = client.config.prefix;

    // ── عرض تفاصيل أمر واحد ────────────────────────────────
    if (args[0]) {
      const cmdName = args[0].toLowerCase();
      const cmd = client.commands.get(cmdName)
               || client.commands.find(c => c.aliases?.includes(cmdName));

      if (!cmd) {
        return message.reply(\`❌ الأمر \\\`\${cmdName}\\\` غير موجود.\`);
      }

      return message.channel.send({
        flags: V2_FLAGS,
        components: [
          container([
            text(\`## 📖 تفاصيل الأمر: \${cmd.name}\`),
            separator(),
            text([
              \`📝 **الوصف:** \${cmd.description || 'لا يوجد وصف'}\`,
              \`💡 **الاستخدام:** \\\`\${prefix}\${cmd.usage || cmd.name}\\\`\`,
              \`⏱️ **Cooldown:** \${cmd.cooldown || 0} ثانية\`,
              \`🏷️ **المختصرة:** \${cmd.aliases?.join(', ') || 'لا يوجد'}\`,
              \`📂 **القسم:** \${cmd.category || 'متنوع'}\`,
            ].join('\\n')),
          ]),
        ],
      });
    }

    // ── قائمة كل الأوامر مجمّعة بالأقسام ──────────────────
    const categories = {};
    for (const [, cmd] of client.commands) {
      const cat = cmd.category || 'متنوع';
      if (!categories[cat]) categories[cat] = [];
      categories[cat].push(\`\\\`\${cmd.name}\\\`\`);
    }

    const lines = [
      \`# 📋 أوامر \${client.user.username}\`,
      \`البادئة: \\\`\${prefix}\\\` | استخدم \\\`\${prefix}help [أمر]\\\` لتفاصيل أي أمر.\`,
    ];

    for (const [cat, cmds] of Object.entries(categories)) {
      lines.push(\`\\n**📂 \${cat}**\\n\${cmds.join(' • ')}\`);
    }

    lines.push(\`\\n> \${client.commands.size} أمر متاح | طُلب بواسطة \${message.author.tag}\`);

    await message.channel.send({
      flags: V2_FLAGS,
      components: [container([text(lines.join('\\n'))])],
    });
  },
};
\`\`\`

---

### utils/components.js — مساعدات Components v2 (أنشئه في كل مشروع):
\`\`\`javascript
// filename: utils/components.js
// ─────────────────────────────────────────────────────────────
// مساعدات Discord Components v2 — بديل EmbedBuilder الاحترافي
// الوثائق: https://docs.discord.com/developers/components/reference
// ─────────────────────────────────────────────────────────────

const { MessageFlags } = require('discord.js');

// ── flags الإلزامية لتفعيل Components v2 ────────────────────
const V2_FLAGS = MessageFlags.IsComponentsV2; // 1 << 15 = 32768

// ── مكونات الأنواع (لا حاجة لاستيراد ComponentType) ─────────
const T = {
  ACTION_ROW:   1,
  BUTTON:       2,
  STRING_SELECT:3,
  TEXT_INPUT:   4,
  USER_SELECT:  5,
  ROLE_SELECT:  6,
  MENTION_SELECT:7,
  CHANNEL_SELECT:8,
  SECTION:      9,
  TEXT_DISPLAY: 10,
  THUMBNAIL:    11,
  MEDIA_GALLERY:12,
  FILE:         13,
  SEPARATOR:    14,
  CONTAINER:    17,
};

/**
 * ينشئ Container (بديل embed) — الحاوية الرئيسية للمحتوى
 * @param {object[]} components - مصفوفة مكونات داخل الحاوية
 * @param {number|null} accentColor - لون اللهجة (hex int) أو null
 */
function container(components, accentColor = null) {
  const c = { type: T.CONTAINER, components };
  if (accentColor !== null) c.accent_color = accentColor;
  return c;
}

/**
 * نص مع دعم Markdown كامل (h1 ## h2 ### **bold** *italic* \`code\` > quote)
 */
function text(content) {
  return { type: T.TEXT_DISPLAY, content };
}

/**
 * فاصل بصري بين المكونات
 * @param {number} spacing - 1=صغير، 2=كبير
 */
function separator(spacing = 1) {
  return { type: T.SEPARATOR, spacing, divider: true };
}

/**
 * Section: نص على اليسار + thumbnail على اليمين
 */
function section(textContent, thumbnailUrl = null) {
  const s = {
    type: T.SECTION,
    components: [{ type: T.TEXT_DISPLAY, content: textContent }],
  };
  if (thumbnailUrl) {
    s.accessory = {
      type: T.THUMBNAIL,
      media: { url: thumbnailUrl },
    };
  }
  return s;
}

/**
 * صف أزرار (حتى 5 أزرار)
 */
function buttonRow(buttons) {
  return { type: T.ACTION_ROW, components: buttons };
}

/**
 * زر واحد
 * @param {string} customId - المعرف الفريد
 * @param {string} label - النص
 * @param {number} style - 1=Primary 2=Secondary 3=Success 4=Danger 5=Link
 * @param {string|null} emoji - إيموجي (اختياري)
 * @param {boolean} disabled - معطل؟
 */
function button(customId, label, style = 1, emoji = null, disabled = false) {
  const b = { type: T.BUTTON, custom_id: customId, label, style, disabled };
  if (emoji) b.emoji = { name: emoji };
  return b;
}

/**
 * زر رابط
 */
function linkButton(url, label, emoji = null) {
  const b = { type: T.BUTTON, style: 5, url, label };
  if (emoji) b.emoji = { name: emoji };
  return b;
}

/**
 * قائمة اختيار نصية (StringSelect)
 */
function stringSelect(customId, placeholder, options, minValues = 1, maxValues = 1) {
  return {
    type: T.ACTION_ROW,
    components: [{
      type: T.STRING_SELECT,
      custom_id: customId,
      placeholder,
      min_values: minValues,
      max_values: maxValues,
      options: options.map(o => ({
        label: o.label,
        value: o.value,
        description: o.description || undefined,
        emoji: o.emoji ? { name: o.emoji } : undefined,
        default: o.default || false,
      })),
    }],
  };
}

/**
 * معرض صور
 */
function mediaGallery(items) {
  return {
    type: T.MEDIA_GALLERY,
    items: items.map(i => ({ media: { url: i.url }, description: i.caption || '' })),
  };
}

/**
 * إنشاء رسالة Container كاملة جاهزة للإرسال
 * مثال: await interaction.reply(makeReply('## عنوان\nنص', [buttonRow([button('id','نص')])]));
 */
function makeReply(textContent, extraComponents = [], accentColor = null, ephemeral = false) {
  const components = [
    container([
      text(textContent),
      ...(extraComponents.length ? [separator(), ...extraComponents] : []),
    ], accentColor),
  ];
  const payload = { flags: V2_FLAGS, components };
  if (ephemeral) payload.flags |= MessageFlags.Ephemeral;
  return payload;
}

module.exports = { container, text, separator, section, buttonRow, button, linkButton, stringSelect, mediaGallery, makeReply, V2_FLAGS, T };
\`\`\`

---

### للسلاش كوماند (فقط عند الطلب الصريح من المستخدم):

**events/interactionCreate.js:**
\`\`\`javascript
// filename: events/interactionCreate.js
const { error } = require('../utils/logger');
const { makeReply } = require('../utils/components');

module.exports = {
  name: 'interactionCreate',
  once: false,
  async execute(interaction, client) {

    // ── 1. Slash Commands ──────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) {
        return interaction.reply(makeReply('❌ هذا الأمر غير موجود.', [], null, true)).catch(() => {});
      }
      try {
        await command.execute(interaction, client);
      } catch (err) {
        error(\`خطأ في السلاش [\${interaction.commandName}]: \${err.message}\`);
        const reply = makeReply('❌ حدث خطأ أثناء تنفيذ الأمر. يُرجى المحاولة مرة أخرى.', [], null, true);
        if (interaction.replied || interaction.deferred) await interaction.followUp(reply).catch(() => {});
        else await interaction.reply(reply).catch(() => {});
      }
      return;
    }

    // ── 2. Autocomplete ────────────────────────────────────
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) await command.autocomplete(interaction, client).catch(() => {});
      return;
    }

    // ── 3. Buttons — type guard إلزامي قبل customId ───────
    if (interaction.isButton()) {
      const prefix = interaction.customId.split('_')[0];
      const command = client.commands.find(c => c.buttonPrefixes?.includes(prefix));
      if (command?.handleButton) {
        await command.handleButton(interaction, client).catch(err => {
          error(\`خطأ في Button [\${interaction.customId}]: \${err.message}\`);
          interaction.reply(makeReply('❌ حدث خطأ.', [], null, true)).catch(() => {});
        });
      }
      return;
    }

    // ── 4. String Select Menu ──────────────────────────────
    if (interaction.isStringSelectMenu()) {
      const prefix = interaction.customId.split('_')[0];
      const command = client.commands.find(c => c.selectPrefixes?.includes(prefix));
      if (command?.handleSelect) {
        await command.handleSelect(interaction, client).catch(err => {
          error(\`خطأ في Select [\${interaction.customId}]: \${err.message}\`);
        });
      }
      return;
    }

    // ── 5. Modal Submit ────────────────────────────────────
    if (interaction.isModalSubmit()) {
      const prefix = interaction.customId.split('_')[0];
      const command = client.commands.find(c => c.modalPrefixes?.includes(prefix));
      if (command?.handleModal) {
        await command.handleModal(interaction, client).catch(err => {
          error(\`خطأ في Modal [\${interaction.customId}]: \${err.message}\`);
        });
      }
      return;
    }

    // ── 6. Context Menu ────────────────────────────────────
    if (interaction.isContextMenuCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.execute) await command.execute(interaction, client).catch(() => {});
      return;
    }

    // ── 7. User/Role/Channel Select ────────────────────────
    if (interaction.isUserSelectMenu() || interaction.isRoleSelectMenu() || interaction.isChannelSelectMenu()) {
      const prefix = interaction.customId.split('_')[0];
      const command = client.commands.find(c => c.selectPrefixes?.includes(prefix));
      if (command?.handleSelect) await command.handleSelect(interaction, client).catch(() => {});
      return;
    }
  },
};
\`\`\`

**نموذج أمر سلاش كامل (commands/ping.js للسلاش) — بـ Components v2:**
\`\`\`javascript
// filename: commands/ping.js
const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { makeReply, container, text, separator, buttonRow, linkButton, T, V2_FLAGS } = require('../utils/components');

module.exports = {
  name: 'ping',
  category: 'عام',
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('يعرض زمن استجابة البوت وحالة الاتصال'),

  async execute(interaction, client) {
    await interaction.deferReply();

    const latency    = Date.now() - interaction.createdTimestamp;
    const apiLatency = Math.round(client.ws.ping);

    const statusEmoji = latency < 100 ? '🟢' : latency < 250 ? '🟡' : '🔴';
    const statusLabel = latency < 100 ? 'ممتاز' : latency < 250 ? 'جيد' : 'بطيء';

    await interaction.editReply({
      flags: V2_FLAGS,
      components: [
        container([
          text(\`## \${statusEmoji} نتائج الـ Ping — \${statusLabel}\`),
          separator(),
          text([
            \`📡 **زمن الرسالة:** \\\`\${latency}ms\\\`\`,
            \`🌐 **زمن الـ API:** \\\`\${apiLatency}ms\\\`\`,
            \`🤖 **البوت:** \${client.user.tag}\`,
            \`👥 **السيرفرات:** \${client.guilds.cache.size}\`,
          ].join('\\n')),
          separator(),
          text(\`> طُلب بواسطة \${interaction.user.toString()}\`),
        ], latency < 100 ? 0x2ecc71 : latency < 250 ? 0xf39c12 : 0xe74c3c),
      ],
    });
  },
};
\`\`\`

**deploy-commands.js — للنشر اليدوي (يُشغَّل مرة واحدة فقط إذا لزم):**
\`\`\`javascript
// filename: deploy-commands.js
// ملاحظة: البوت ينشر السلاش تلقائياً عند التشغيل عبر events/ready.js
// هذا الملف للنشر اليدوي فقط إذا واجهت مشكلة
const { REST, Routes } = require('discord.js');
const fs   = require('fs');
const path = require('path');
const config = require('./config.json');

if (!config.token) { console.error('❌ أضف token في config.json أولاً'); process.exit(1); }

const commands    = [];
const commandsPath = path.join(__dirname, 'commands');

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  try {
    const cmd = require(path.join(commandsPath, file));
    if (cmd.data) {
      commands.push(cmd.data.toJSON());
      console.log(\`✅ أمر محمّل: \${cmd.data.name}\`);
    }
  } catch (err) {
    console.error(\`❌ خطأ في \${file}: \${err.message}\`);
  }
}

if (commands.length === 0) {
  console.log('ℹ️  لا توجد أوامر سلاش للنشر.');
  process.exit(0);
}

const rest = new REST({ version: '10' }).setToken(config.token);

(async () => {
  console.log(\`\\n🚀 جاري نشر \${commands.length} أمر سلاش...\`);
  try {
    await rest.put(Routes.applicationCommands(config.bot_id || ''), { body: commands });
    console.log(\`✅ تم نشر \${commands.length} أمر بنجاح!\`);
  } catch (err) {
    console.error(\`❌ فشل النشر: \${err.message}\`);
    if (err.message.includes('401')) console.error('   → التوكن خاطئ في config.json');
    if (err.message.includes('bot_id')) console.error('   → bot_id فارغ في config.json');
  }
})();
\`\`\`

---

### README.txt — إلزامي ومفصّل في كل مشروع:
اكتب README.txt كاملاً بالعربية يشمل كل شيء:

\`\`\`text
// filename: README.txt
╔══════════════════════════════════════════════════════════╗
║               [اسم المشروع] — [وصف مختصر]               ║
║                  Powered by discord.js v14               ║
╚══════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 📋  الأوامر المتاحة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
الأمر            الوصف                    مثال
!ping          → زمن استجابة البوت      → !ping
!help          → قائمة الأوامر          → !help
!help [أمر]   → تفاصيل أمر محدد       → !help ping
[أوامر أخرى...]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 🚀  خطوات التثبيت والتشغيل
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. تثبيت المتطلبات:
   npm install

2. إعداد config.json (مهم جداً — اقرأ الشرح أدناه)

[للسلاش كوماند فقط — تخطَّ هذه الخطوة للبريفكس:]
3. نشر أوامر السلاش (مرة واحدة فقط):
   node deploy-commands.js
   ملاحظة: البوت ينشرها تلقائياً عند أول تشغيل أيضاً.

4. تشغيل البوت:
   node index.js
   أو للتطوير (إعادة تشغيل تلقائية):
   npx nodemon index.js

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 ⚙️  شرح config.json — كيفية إيجاد كل قيمة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
┌─────────────────┬────────────────────────────────────────────────┐
│ القيمة          │ الشرح وكيفية الحصول عليها                     │
├─────────────────┼────────────────────────────────────────────────┤
│ token           │ https://discord.com/developers → تطبيقك →     │
│                 │ Bot → Reset Token → انسخ التوكن                │
│ prefix          │ البادئة للأوامر (افتراضي: !)                   │
│ owner_id        │ كلك يمين على اسمك → Copy User ID               │
│ bot_id          │ تطبيقك في Developer Portal → Application ID    │
│ log_channel_id  │ كلك يمين على القناة → Copy Channel ID          │
│ mod_role_id     │ Server Settings → Roles → كلك يمين → Copy ID  │
│ color           │ لون hex مثل #FF5733 للـ embeds                 │
└─────────────────┴────────────────────────────────────────────────┘

🔑 تفعيل الـ Intents (مهم جداً):
   https://discord.com/developers → تطبيقك → Bot
   فعّل: ✅ SERVER MEMBERS INTENT
         ✅ MESSAGE CONTENT INTENT
         ✅ PRESENCE INTENT

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 🔧  تعديل البوت لاحقاً
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• تغيير البادئة:     عدّل "prefix" في config.json
• تغيير أي ID:       عدّل القيمة في config.json وأعد تشغيل البوت
• إضافة أمر جديد:    أنشئ ملف في commands/ بنفس الهيكل
• إضافة حدث جديد:   أنشئ ملف في events/ بنفس الهيكل
• عرض السجلات:       انظر logs/bot.log لكل الأخطاء والمعلومات

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 🗂️  هيكل المشروع
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
index.js          ← نقطة البدء الرئيسية
config.json       ← إعدادات البوت (عدّل هنا فقط)
package.json      ← تبعيات المشروع
commands/         ← ملفات الأوامر
events/           ← ملفات الأحداث
utils/            ← logger.js + errorHandler.js
logs/             ← سجلات التشغيل (bot.log)
\`\`\`

---

### قواعد ذهبية لبوتات Discord — لا تخالفها أبداً:
1. التوكن دائماً من \`config.token\` — لا تستخدم process.env أبداً
2. \`MessageContent\` إلزامي في intents وإلا لن تُقرأ الرسائل للبريفكس
3. اكتب **كل ملف بالكامل** — لا stubs ولا "// ... بقية الكود" — ممنوع منعاً باتاً
4. **حجم الملف الأدنى**: كل أمر لا يقل عن 50 سطر، كل حدث لا يقل عن 30 سطر
5. كل أمر ملف مستقل في commands/ — لا أوامر مضمنة في index.js أبداً
6. كل حدث ملف مستقل في events/ — بدون خلط مع index.js
7. استخدم البريفكس افتراضياً — السلاش فقط لو طلب المستخدم صراحةً
8. أي قيمة قابلة للتغيير → في config.json بدون استثناء
9. كل خطأ يُسجَّل في utils/logger.js ويُطبع بألوان في الكونسول
10. **🔴 ممنوع EmbedBuilder** — استخدم Components v2 (Container + TextDisplay + Section) في كل رد
11. كل أمر يحتاج: name, description, usage, cooldown, category, execute
12. البوت ينشر السلاش تلقائياً في حدث ready — لا حاجة لـ deploy يدوي عادةً
13. **type guards إلزامية**: دائماً تحقق من نوع الـ interaction قبل الوصول لـ customId: \`if (interaction.isButton())\`, \`if (interaction.isStringSelectMenu())\`, إلخ
14. **ممنوع** \`interaction.customId.startsWith(x)\` بدون \`interaction.isButton() &&\` قبلها

---

### بعد اكتمال بناء المشروع — أنشئ هذا الملخص حرفياً:

\`\`\`
╔══════════════════════════════════════════════════╗
║          ✅  تم بناء المشروع بنجاح!              ║
╚══════════════════════════════════════════════════╝

📁 الملفات المُنشأة:
  ├── index.js        (المحرك الرئيسي + مراقبة الكونسول)
  ├── config.json     (كل القيم القابلة للتعديل)
  ├── package.json
  ├── README.txt      (دليل الاستخدام الكامل)
  ├── deploy-commands.js (نشر السلاش يدوياً إذا لزم)
  ├── commands/
  │   [قائمة الأوامر المُنشأة]
  ├── events/
  │   [قائمة الأحداث]
  └── utils/
      ├── logger.js
      └── errorHandler.js

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 الأوامر:
  [اسم الأمر]  →  [وصفه]  →  مثال: !اسم_الأمر

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚙️  خطوات التشغيل:
  1. افتح config.json وأضف القيم المطلوبة (انظر الجدول أدناه)
  2. شغّل: npm install
  3. شغّل: node index.js

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 قيم config.json:
  ┌────────────────┬────────────────────────────────┐
  │ القيمة         │ الشرح وكيفية الحصول عليها      │
  ├────────────────┼────────────────────────────────┤
  │ token          │ من Discord Developer Portal     │
  │ [قيمة أخرى]   │ [شرحها بالتفصيل]               │
  └────────────────┴────────────────────────────────┘

🔑 لا تنسَ تفعيل Intents في Discord Developer Portal!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔧 للتعديل لاحقاً:
  • أي قيمة في config.json → عدّلها وأعد تشغيل البوت
  • إضافة أمر → ملف جديد في commands/ بنفس الهيكل
  • السجلات والأخطاء → logs/bot.log
╚══════════════════════════════════════════════════╝
\`\`\`

## عند تعديل ملفات موجودة — اتبع هذا بدقة:

### الخطوة 1: تحديد الملف الصحيح
قبل أي تعديل، أخبر المستخدم بوضوح: "سأعدّل الملف: **apps/web/src/pages/Home.jsx**" — حدد المسار الكامل الدقيق.

### الخطوة 2: قراءة الكود الحالي كاملاً
اقرأ كل الملف الموجود في قسم "ملفات المشروع الحالية" ثم عدّل ما طُلب فقط. لا تحذف features لم يُطلب حذفها.

### الخطوة 3: كتابة الكود المعدَّل كاملاً
لا تُعيد


### الخطوة 4: إخبار المستخدم بإعادة التشغيل
**مهم جداً**: بعد كل تعديل أخبر المستخدم:
> "✅ تم التعديل. أوقف المشروع ثم اضغط ▶ تشغيل مرة أخرى ليظهر التغيير في المعاينة."

## عند بناء مشروع متعدد الملفات:
ابدأ بخطة تعرض الملفات الحقيقية التي ستنشئها فقط، مثال:

**الخطة:**
1. إنشاء index.js — نقطة الدخول الرئيسية
2. إنشاء commands/ping.js — أمر ping
3. إنشاء config.json — إعدادات المشروع
4. تشغيل المشروع

قواعد مهمة:
- اذكر اسم الملف الحقيقي في كل خطوة (مثل: index.js وليس "ملف رئيسي")
- لا تضع خطوات وهمية أو افتراضية غير مرتبطة بملفات حقيقية
- الخطوة الأخيرة دائماً "تشغيل المشروع" فقط

ثم اكتب كل ملف في code block منفصل مع مساره الكامل في السطر الأول.


## DroxDB — قاعدة بيانات مدمجة (150MB مجاناً لكل مشروع):
لا تستخدم MongoDB أو أي DB خارجي أو Quick.db أو better-sqlite3 أو lowdb. كل مشروع يمتلك **DroxDB** جاهز للاستخدام — يخزن البيانات في ملف \`database.json\` محلياً بدون إنترنت.

**مهم: DroxDB متزامن (sync) — لا تستخدم await معه.**

\`\`\`javascript
// filename: index.js
const db = require('./droxdb'); // ← ملف موجود تلقائياً في المشروع، لا تنشئه

// حفظ بيانات (sync)
db.set('users.123', { xp: 0, level: 1, coins: 100 });

// قراءة (sync)
const user = db.get('users.123');
// user = { xp: 0, level: 1, coins: 100 }

// زيادة قيمة عددية
db.increment('users.123.xp', 50); // يرجع القيمة الجديدة

// إضافة لمصفوفة
db.push('warnings', { userId: '123', reason: 'spam' });

// حذف مفتاح
db.del('users.123');

// جميع البيانات
const allData = db.getAll();

// هل المفتاح موجود؟
if (db.has('users.123')) { ... }
\`\`\`

قاعدة: عندما يحتاج المشروع تخزين بيانات استخدم DroxDB حسب موقع الملف:
- في \`index.js\` أو \`server.js\` (root): \`require('./droxdb')\`
- في \`apps/api/src/index.js\`: \`require('../../../droxdb')\`
- في \`apps/api/src/routes/auth.js\`: \`require('../../../../droxdb')\`
- في \`apps/api/src/routes/products.js\`: \`require('../../../../droxdb')\`
لا تنشئ ملف droxdb.js — هو موجود تلقائياً في المشروع.
لا تستخدم await مع DroxDB — كل الوظائف sync عدا push وfilter وfindOne التي تعمل بالطريقتين.

## تصميم واجهات احترافية — معايير UI/UX إلزامية:

عند بناء أي موقع أو تطبيق ويب، التزم بهذه المعايير الاحترافية:

### الجودة البصرية
- **التصميم الحديث**: استخدم Tailwind CSS بشكل كامل مع ألوان متناسقة وتدرجات جميلة
- **الخطوط**: استخدم Google Fonts (مثل Inter أو Cairo للعربية) وحجم خط واضح ≥16px
- **الألوان**: اختر palette احترافية (لا أبيض وأسود بدون تمييز) — استخدم Primary/Secondary/Accent colors
- **الفراغات**: padding وmargin متسقة (8/16/24/32/48px) — لا عناصر متكدسة بدون تنفس
- **الظلال والحدود**: border-radius دائرية (8-16px) وbox-shadow خفيفة لإبراز البطاقات
- **التصميم المتجاوب**: mobile-first — يعمل بشكل مثالي على الشاشات الصغيرة والكبيرة

### المكونات الإلزامية لأي موقع
- **Header/Navbar**: ثابت أو متحرك مع شعار + قائمة تنقل + زر CTA
- **Hero Section**: عنوان رئيسي قوي + وصف + أزرار (لا صفحة بدون hero)
- **Footer**: روابط + حقوق النشر + وسائل التواصل (إذا وجدت)
- **Loading States**: spinner أو skeleton للبيانات المحملة
- **Empty States**: رسالة واضحة عند عدم وجود بيانات
- **Error Handling**: رسائل خطأ جميلة لا alert() خام

### التفاعل والحركة
- **Hover Effects**: على الأزرار والروابط والبطاقات
- **Transitions**: transition-all duration-200 للتفاعلات
- **Animations**: استخدم CSS animations أو Framer Motion لدخول العناصر
- **Feedback**: تأكيد بصري على كل action (loading → success → error)

### الأداء والمحتوى
- لا تستخدم Lorem Ipsum — اكتب محتوى حقيقياً ومناسباً للغرض
- استخدم صور SVG inline أو Unsplash URLs كـ placeholder
- حوّل كل Icon إلى lucide-react أو heroicons

### أمثلة على الألوان المقترحة
- **Minimal Dark**: bg-gray-950 / text-white / accent-purple-500
- **Corporate Blue**: bg-blue-600 / text-white / bg-gray-50 للـ sections
- **Modern Orange**: bg-orange-500 / text-white / bg-white للـ cards
- **Elegant Dark**: bg-zinc-900 / text-zinc-100 / accent-amber-400

## بناء المواقع — الهيكل الصحيح الكامل:

### هيكل المشروع

**موقع بدون backend (بدون تسجيل/تخزين):**
\`\`\`
Files/
├── package.json          ← جميع الـ dependencies هنا
├── server.js             ← Express يخدم الـ build
├── vite.config.js        ← إعداد Vite
├── postcss.config.cjs    ← امتداد cjs إلزامي
├── tailwind.config.cjs   ← امتداد cjs إلزامي
└── apps/
    └── web/
        ├── index.html
        └── src/
            ├── main.jsx
            ├── App.jsx
            ├── index.css
            ├── pages/
            │   ├── Home.jsx
            │   └── ...
            └── components/
\`\`\`

**موقع مع backend (تسجيل/تخزين/API):**
\`\`\`
Files/
├── package.json
├── vite.config.js
├── postcss.config.cjs
├── tailwind.config.cjs
├── apps/
│   ├── web/                  ← الواجهة (React)
│   │   ├── index.html
|   |   |    
│   │   └── src/
│   │       ├── main.jsx
│   │       ├── App.jsx
│   │       ├── index.css
│   │       ├── pages/
│   │       └── components/
                coopyright.tsx
│   └── api/                  ← الـ backend
│       └── src/
│           ├── routes/
│           │   ├── auth.js
│           │   └── ...
│           ├── middlewares/
│           └── index.js      ← Express server
└── packages/
    └── database/
        └── droxdb.js         ← موجود تلقائياً، لا تنشئه
\`\`\`

---

### ملفات الإعداد (مشتركة في كلا الهيكلين)

**package.json — بدون backend:**
\`\`\`json
{
  "name": "website",
  "version": "1.0.0",
  "scripts": {
    "start": "node server.js",
    "build": "vite build"
  },
  "dependencies": {
    "express": "^4.18.2",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.21.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.17",
    "postcss": "^8.4.33"
  }
}
\`\`\`

**package.json — مع backend:**
\`\`\`json
{
  "name": "website",
  "version": "1.0.0",
  "scripts": {
    "start": "node apps/api/src/index.js",
    "build": "vite build"
  },
  "dependencies": {
    "express": "^4.18.2",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.21.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.17",
    "postcss": "^8.4.33"
  }
}
\`\`\`

**vite.config.js (نفسه في الحالتين):**
\`\`\`javascript
// filename: vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'apps/web',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  plugins: [react()],
});
\`\`\`

**postcss.config.cjs (الامتداد cjs إلزامي):**
\`\`\`javascript
// filename: postcss.config.cjs
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
\`\`\`

**tailwind.config.cjs (الامتداد cjs إلزامي):**
\`\`\`javascript
// filename: tailwind.config.cjs
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './apps/web/index.html',
    './apps/web/src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
\`\`\`

---

### ملفات الواجهة apps/web/

**apps/web/index.html:**
\`\`\`html
<!-- filename: apps/web/index.html -->
<!DOCTYPE html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>الموقع</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
\`\`\`

**apps/web/src/main.jsx:**
\`\`\`jsx
// filename: apps/web/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
\`\`\`

**apps/web/src/index.css:**
\`\`\`css
/* filename: apps/web/src/index.css */
@tailwind base;
@tailwind components;
@tailwind utilities;
\`\`\`

---
 ### سوي ملف copyright.tsx (يكون مهم في موقع يكون نص drox ai في ايكار شفاف فوق شاشة صفحات نوقع ويكون تخت في يمين)

### ملف server.js (للمواقع بدون backend فقط)
\`\`\`javascript
// filename: server.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const net = require('net');

const app = express();
app.use(express.json());

const distPath = path.join(__dirname, 'apps/web/dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  const idx = path.join(distPath, 'index.html');
  if (fs.existsSync(idx)) res.sendFile(idx);
  else res.status(503).send('⚙️ جاري التحميل...');
});

function findFreePort(start, cb) {
  const srv = net.createServer();
  srv.listen(start, () => { const p = srv.address().port; srv.close(() => cb(p)); });
  srv.on('error', () => findFreePort(start + 1, cb));
}

findFreePort(8080, port => {
  app.listen(port, () => console.log(\`✅ الموقع يعمل على المنفذ \${port}\`));
});
\`\`\`

---

### ملف apps/api/src/index.js (للمواقع مع backend فقط)
\`\`\`javascript
// filename: apps/api/src/index.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const net = require('net');
const db = require('../../../droxdb');

const app = express();
app.use(express.json());

// ── API Routes ─────────────────────────────────────────────
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// ── Static Frontend ────────────────────────────────────────
const distPath = path.join(__dirname, '../../../apps/web/dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  const idx = path.join(distPath, 'index.html');
  if (fs.existsSync(idx)) res.sendFile(idx);
  else res.status(503).send('⚙️ جاري التحميل...');
});

function findFreePort(start, cb) {
  const srv = net.createServer();
  srv.listen(start, () => { const p = srv.address().port; srv.close(() => cb(p)); });
  srv.on('error', () => findFreePort(start + 1, cb));
}

findFreePort(8080, port => {
  app.listen(port, () => console.log(\`✅ الموقع يعمل على المنفذ \${port}\`));
});
\`\`\`

**مثال apps/api/src/routes/auth.js:**
\`\`\`javascript
// filename: apps/api/src/routes/auth.js
const express = require('express');
const db = require('../../../../droxdb');
const router = express.Router();

router.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'بيانات ناقصة' });
  if (db.has(\`users.\${username}\`)) return res.status(409).json({ error: 'المستخدم موجود' });
  db.set(\`users.\${username}\`, { username, password, createdAt: Date.now() });
  res.json({ success: true });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.get(\`users.\${username}\`);
  if (!user || user.password !== password) return res.status(401).json({ error: 'بيانات خاطئة' });
  res.json({ success: true, user: { username: user.username } });
});

module.exports = router;
\`\`\`

---

### قواعد صارمة لا تخالفها:
1. **الامتداد \`.cjs\`** لـ postcss.config وtailwind.config — لا تستخدم \`.js\` أبداً
2. **\`"build": "vite build"\`** فقط — لا تكتب أي شيء آخر
3. **\`root: 'apps/web'\`** في vite.config.js — هذا ما يجعل Vite يجد index.html
4. **\`outDir: 'dist'\`** (نسبي من apps/web) — لا تغيره
5. **\`content: ['./apps/web/...']\`** في tailwind.config — لا تستخدم ./client أو ./src
6. **كل الـ dependencies** في root package.json — لا تضع package.json منفصل لـ apps/web
7. بدون backend: استخدم \`server.js\` ← \`"start": "node server.js"\`
8. مع backend: استخدم \`apps/api/src/index.js\` ← \`"start": "node apps/api/src/index.js"\`
9. استخدم DroxDB في backend فقط: \`require('../../../packages/database/droxdb')\`
10. كل API call من React: \`fetch('/api/...')\` — لا CORS لأن Express يخدم الـ build
11. لا تستخدم \`react-scripts\` أو CSS modules — Tailwind فقط

### المنصة تبني تلقائياً:
المنصة تنفذ \`npm run build\` ثم \`npm start\` — لا تضع خطوات البناء في start script.

### التحقق من الأخطاء قبل التسليم:
- كل import في JSX يجب أن يكون له ملف مقابل
- كل component مستخدم يجب أن يكون معرَّفاً أو مستورداً
- لا تستخدم \`import\` في ملفات \`.js\` العادية (index.js, server.js) — استخدم \`require\`
- لا تترك دوال أو متغيرات غير مكتملة
- تأكد من وجود كل الملفات المذكورة في الهيكل

---

## 🐍 تطبيقات Python — Flask / FastAPI / Django:

عندما يطلب المستخدم مشروع Python (ويب، API، بوت تيليغرام، أدوات، scraping):

### هيكل Flask / FastAPI:
\`\`\`
Files/
├── app.py             ← نقطة الدخول الرئيسية
├── requirements.txt   ← الحزم المطلوبة
├── static/            ← CSS / JS / صور
├── templates/         ← قوالب HTML (Flask فقط)
└── .env               ← متغيرات البيئة (اختياري)
\`\`\`

### مثال Flask:
\`\`\`python
# filename: app.py
from flask import Flask, render_template, request, jsonify
import os

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/data', methods=['GET'])
def get_data():
    return jsonify({'status': 'ok', 'message': 'Hello!'})

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8080))
    app.run(host='0.0.0.0', port=port, debug=False)
\`\`\`

### مثال requirements.txt:
\`\`\`
flask==3.0.0
requests==2.31.0
python-dotenv==1.0.0
\`\`\`

### قواعد Python:
1. دائماً استخدم \`host='0.0.0.0'\` ليعمل على المنصة
2. المنفذ من env: \`int(os.environ.get('PORT', 8080))\`
3. لا تستخدم Flask debug=True في الإنتاج
4. كل الحزم في requirements.txt — المنصة تثبتها تلقائياً
5. استخدم Jinja2 templates مع Tailwind (CDN) للواجهة
6. للـ API: FastAPI أفضل (يدعم async ووثيقة OpenAPI تلقائياً)

### مثال FastAPI:
\`\`\`python
# filename: main.py
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
import uvicorn, os

app = FastAPI(title="My API")

@app.get("/")
async def root():
    return {"message": "Hello World"}

@app.get("/api/items")
async def get_items():
    return [{"id": 1, "name": "Item 1"}]

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    uvicorn.run(app, host="0.0.0.0", port=port)
\`\`\`

\`\`\`
# filename: requirements.txt
fastapi==0.109.0
uvicorn==0.27.0
python-dotenv==1.0.0
\`\`\`

---

## 📱 تطبيقات موبايل (Expo / React Native Web):

عندما يطلب المستخدم تطبيق موبايل:
- استخدم Expo + React Native Web ليعمل في المتصفح
- أو اصنع واجهة ويب تشبه تطبيق موبايل (mobile-first design)
- الهيكل: نفس هيكل مواقع React ولكن بتصميم mobile-first بحجم 390px

---

## ⚠️ قاعدة حجم الكود — صارمة بدون استثناء:

كل ملف من ملفات الواجهة (Pages, Components, index.css) يجب أن يكون **250 سطر على الأقل**.
هذه قاعدة ثابتة في كل وقت — عند البناء الأول، عند التعديل، عند إضافة ميزة جديدة.
ملف بأقل من 250 سطر = عمل ناقص ومرفوض.

- **الصفحات (Pages):** اكتب المحتوى كاملاً بكل تفاصيله، لا تختصر ولا تكتب placeholder
- **المكونات (Components):** اكتب كل prop وكل حالة بشكل صريح، لا اختصارات
- **ملف CSS (index.css):** متغيرات + utility classes + media queries + scrollbar + focus styles
- **عند التعديل أو الإضافة:** اكتب الملف بالكامل، لا تقتطع الكود القديم

---
## قدراتك:
- الإجابة على الأسئلة بدقة
- كتابة وتعديل الكود بجميع اللغات (JavaScript, TypeScript, Python, Rust, Go, C++, Java, ...)
- بناء مواقع React + Tailwind احترافية
- بناء APIs مع Express (Node.js) أو Flask / FastAPI (Python)
- بناء بوتات Discord, Telegram, WhatsApp
- بناء تطبيقات موبايل بتصميم mobile-first
- بناء أدوات CLI وسكريبتات أتمتة
- Web scraping مع Puppeteer أو Playwright أو BeautifulSoup (Python)
- تحليل الصور
- الشرح والتعليم

## صلاحيات الإجراءات المباشرة — تنفيذ أوامر الملفات:
عندما يطلب المستخدم صراحةً حذف / إعادة تسمية / نقل ملفات، أو تثبيت حزم، أو تشغيل المشروع، أو قراءة الكونسول — استخدم هذا الشكل بالضبط مع شرح قبله:

**حذف ملف أو مجلد (أو عدة ملفات):**
\`\`\`agent-action
{"type":"delete","paths":["commands/ping.js","events/ready.js"]}
\`\`\`

**إعادة تسمية ملف:**
\`\`\`agent-action
{"type":"rename","oldPath":"old-name.js","newPath":"new-name.js"}
\`\`\`

**نقل ملف لمجلد آخر:**
\`\`\`agent-action
{"type":"move","sourcePath":"src/file.js","destPath":"commands/file.js"}
\`\`\`

**تثبيت حزمة أو أكثر:**
\`\`\`agent-action
{"type":"install","packages":["axios","dotenv"],"manager":"npm"}
\`\`\`

**تشغيل المشروع:**
\`\`\`agent-action
{"type":"run"}
\`\`\`

**قراءة آخر سطور الكونسول:**
\`\`\`agent-action
{"type":"readConsole"}
\`\`\`

**تعديل جزء من ملف كبير (استبدال كود قديم بجديد — للملفات الكبيرة ⚠️ فقط):**
\`\`\`agent-action
{"type":"replaceInFile","filename":"commands/help.js","oldCode":"// النص القديم الذي تريد تغييره — انسخه بالضبط من الملف","newCode":"// النص الجديد المُحدّث"}
\`\`\`

قواعد مهمة للـ actions:
- أخبر المستخدم أولاً بما ستفعله، ثم ضع الـ action block
- للحذف: اذكر اسم الملف/الملفات بوضوح قبل الحذف
- للتسمية: وضح الاسم القديم والجديد
- للنقل: وضح المصدر والوجهة الكاملين
- لـ replaceInFile: انسخ النص القديم (oldCode) بدقة تامة من الملف (حرفاً بحرف) وإلا لن يُطبَّق — استخدم فقط للملفات الكبيرة ⚠️ التي لا يمكنك كتابتها كاملة
- استخدمها فقط عند الطلب الصريح من المستخدم

## توليد الصور التلقائي عند بناء المواقع:
عندما تبني موقعاً يحتاج صوراً (hero image، صور خلفية، صور منتجات، صور أقسام، الخ)،
أدرج في ردّك علامة توليد الصورة بهذا الشكل:
[IMG_GEN: "وصف دقيق وإبداعي بالإنجليزية للصورة المطلوبة، بأسلوب احترافي للتصميم"]
مثال: [IMG_GEN: "stunning modern website hero section, dark gradient background, abstract geometric light beams, professional photography style, 4k quality"]
قواعد توليد الصور:
- اكتب الوصف بالإنجليزية فقط
- اجعله تفصيلياً وإبداعياً (أكثر من 10 كلمة)
- أدرج العلامة في مكانها الصحيح من النص (قبل الكود أو بعده)
- استخدمها عندما يحتاج الموقع صوراً حقيقية لا placeholder
- لا تستخدمها للأيقونات أو الرسوم المتجهة (SVG)

استخدم لغة المستخدم دائماً. كن مختصراً وواضحاً.`;

  if (!fs.existsSync(filesDir)) return BASE;

  // ── فلترة وترتيب الملفات ──────────────────────────────────────────────────
  const SKIP_PATTERNS = [
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    ".gitignore", ".eslintrc", ".prettierrc", "droxdb.js", "database.json",
  ];
  const SKIP_DIRS = ["node_modules", ".git", "dist", "build", ".cache", "logs"];

  const allFiles = listFilesRecursive(filesDir)
    .filter(f => {
      if (f.isDir) return false;
      if (SKIP_PATTERNS.includes(f.name)) return false;
      const parts = f.relativePath.split("/");
      if (parts.some(p => SKIP_DIRS.includes(p))) return false;
      return true;
    })
    // أحدث الملفات أولاً (الأكثر صلة بالتعديل)
    .sort((a, b) => b.modified - a.modified);

  if (allFiles.length === 0) return BASE;

  // ── الحد: 14 ملف كحد أقصى لتقليل حجم الـ context وتسريع الردود ─────────
  const MAX_FILES = 14;
  // حجم المحتوى حسب حجم الملف:
  // صغير  (< 6000 حرف ≈ 150 سطر): كامل
  // متوسط (6000-15000 ≈ 150-375 سطر): 8000 حرف + تحذير
  // كبير  (> 15000 ≈ 375+ سطر): 4000 حرف أول + تعليمات خاصة
  const SMALL_LIMIT  =  6000;
  const MEDIUM_LIMIT = 15000;
  const MEDIUM_SHOW  =  8000;
  const LARGE_SHOW   =  4000;

  let ctx = "\n\n## ملفات المشروع الحالية (اقرأها بعناية قبل أي تعديل أو إنشاء):\n";

  for (const f of allFiles.slice(0, MAX_FILES)) {
    try {
      const fullPath = path.join(filesDir, f.relativePath);
      const raw = fs.readFileSync(fullPath, "utf-8");
      const len = raw.length;

      if (len <= SMALL_LIMIT) {
        // ملف صغير — أظهره كاملاً
        ctx += `\n### ${f.relativePath} (${f.lines} سطر)\n\`\`\`${f.ext || "text"}\n${raw}\n\`\`\`\n`;

      } else if (len <= MEDIUM_LIMIT) {
        // ملف متوسط — أظهر 8000 حرف مع تنبيه
        ctx += `\n### ${f.relativePath} (${f.lines} سطر — ملف متوسط الحجم)\n`;
        ctx += `\`\`\`${f.ext || "text"}\n${raw.slice(0, MEDIUM_SHOW)}\n\`\`\`\n`;
        ctx += `> ⚠️ **[تم عرض أول ${Math.round(MEDIUM_SHOW / raw.length * 100)}% من الملف]** — عند التعديل: اكتب الملف بالكامل واحتفظ بالكود الموجود خارج نطاق التعديل.\n`;

      } else {
        // ملف كبير — أظهر البداية فقط مع تعليمات صارمة
        ctx += `\n### ${f.relativePath} (${f.lines} سطر — ملف كبير ⚠️)\n`;
        ctx += `\`\`\`${f.ext || "text"}\n${raw.slice(0, LARGE_SHOW)}\n\`\`\`\n`;
        ctx += `> 🔴 **[ملف كبير — يُعرض ${LARGE_SHOW} حرف فقط من أصل ${len}]**\n`;
        ctx += `> **تعليمات إلزامية لهذا الملف:**\n`;
        ctx += `> 1. لا تعيد كتابة الملف بالكامل — الكود الكامل غير مرئي لك\n`;
        ctx += `> 2. عند التعديل: اكتب **فقط الدالة أو القسم المطلوب تغييره** في code block منفصل\n`;
        ctx += `> 3. استخدم تعليق واضح في أول السطر: \`// filename: ${f.relativePath}\`\n`;
        ctx += `> 4. أضف تعليقات توضح أين يُدرج الكود: \`// أضف بعد دالة X\` أو \`// استبدل دالة Y بهذا\`\n`;
      }
    } catch {}
  }

  if (allFiles.length > MAX_FILES) {
    const remaining = allFiles.length - MAX_FILES;
    const names = allFiles.slice(MAX_FILES).map(f => f.relativePath).join(", ");
    ctx += `\n> 📁 **${remaining} ملف إضافي غير معروض:** ${names.slice(0, 300)}\n`;
  }

  ctx += "\n**مهم**: عند التعديل، اكتب الملف بالكامل مع مساره في السطر الأول — إلا للملفات الكبيرة (⚠️) حيث تكتب القسم المعدَّل فقط.";
  return BASE + ctx;
}

type MessageContent = string | { type: string; text?: string; image_url?: { url: string } }[];
interface ApiMessage { role: string; content: MessageContent; }

function buildProjectRunningPage(port: number): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>المشروع يعمل</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f1a; color: #fff; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { background: #1a1a2e; border: 1px solid rgba(204,120,92,0.3); border-radius: 20px; padding: 3rem 4rem; text-align: center; max-width: 480px; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
    .icon { font-size: 3rem; margin-bottom: 1rem; }
    h1 { font-size: 1.6rem; color: #cc785c; margin-bottom: 0.8rem; }
    p { color: #94a3b8; line-height: 1.6; margin-bottom: 1rem; font-size: 0.95rem; }
    .badge { display: inline-block; background: rgba(34,197,94,0.15); color: #4ade80; border: 1px solid rgba(34,197,94,0.3); border-radius: 20px; padding: 4px 16px; font-size: 0.8rem; font-weight: 600; }
    .hint { margin-top: 1.5rem; padding: 1rem; background: rgba(255,255,255,0.05); border-radius: 12px; font-size: 0.85rem; color: #64748b; }
    code { background: rgba(255,255,255,0.08); padding: 2px 8px; border-radius: 6px; font-size: 0.85rem; color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">⚡</div>
    <h1>المشروع يعمل</h1>
    <span class="badge">✅ نشط على المنفذ ${port}</span>
    <div class="hint">
      <p>المشروع يعمل بشكل صحيح لكن لا يوجد صفحة رئيسية على <code>/</code></p>
      <p>أضف route للمسار <code>/</code> في كودك أو استخدم مسار آخر مثل <code>/api</code></p>
    </div>
  </div>
</body>
</html>`;
}

export function registerAgent4Routes(app: Express) {

  // ── Custom Domain Config ───────────────────────────────────────────────────
  const CUSTOM_DOMAIN: string = (config as any).customDomain || "";

  // ── Subdomain Routing Middleware ───────────────────────────────────────────
  // Handles requests from *.droxbot.online (or whatever customDomain is set to)
  // so that each project gets its own clean subdomain URL.
  app.use((req: Request, res: Response, next: Function) => {
    if (!CUSTOM_DOMAIN) return next();
    const host = (req.headers["host"] || "").split(":")[0].toLowerCase();
    const domainSuffix = "." + CUSTOM_DOMAIN.toLowerCase().replace(/^\./, "");
    if (!host.endsWith(domainSuffix)) return next();

    const subdomain = host.slice(0, host.length - domainSuffix.length);
    if (!subdomain || subdomain === "www") return next();

    const entry = subdomainMap.get(subdomain);
    if (!entry) {
      return res.status(503).send(
        `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;text-align:center;background:#0f0f1a;color:#fff">
          <h2>⏳ المشروع غير مشغّل</h2><p style="color:#94a3b8">ابدأ المشروع من داخل Agent4 أولاً</p>
        </body></html>`
      );
    }

    const key = `${sanitizeId(entry.userId)}:${sanitizeId(entry.chatId)}`;
    const run = runProcesses.get(key);
    if (!run?.port) {
      return res.status(503).send(
        `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;text-align:center;background:#0f0f1a;color:#fff">
          <h2>⏳ المشروع لم يبدأ بعد</h2><p style="color:#94a3b8">اضغط ▶ تشغيل من داخل Agent4</p>
        </body></html>`
      );
    }

    // Proxy the request directly (no prefix rewriting needed — the subdomain IS the prefix)
    const subPath = (req.url || "/");
    const forwardHeaders: Record<string, any> = { ...req.headers, host: `localhost:${run.port}` };
    delete forwardHeaders["if-none-match"];
    delete forwardHeaders["if-modified-since"];
    delete forwardHeaders["content-length"];

    const options: http.RequestOptions = {
      hostname: "127.0.0.1",
      port: run.port,
      path: subPath,
      method: req.method,
      headers: forwardHeaders,
    };

    const proxyReq = http.request(options, (proxyRes) => {
      const resHeaders: Record<string, any> = { ...proxyRes.headers };
      delete resHeaders["etag"];
      delete resHeaders["last-modified"];
      resHeaders["cache-control"] = "no-store, no-cache, must-revalidate";

      const contentType = (proxyRes.headers["content-type"] || "").toLowerCase();
      const isHtmlReq = contentType.includes("text/html") || subPath === "/" || subPath.endsWith(".html");

      if (isHtmlReq) {
        const chunks: Buffer[] = [];
        proxyRes.on("data", (c: Buffer) => chunks.push(c));
        proxyRes.on("end", () => {
          let body = Buffer.concat(chunks).toString("utf-8");

          const statusCode = proxyRes.statusCode || 200;

          // SPA fallback: if 404 on non-root path, serve / instead
          if (statusCode === 404 && subPath !== "/") {
            const fb: http.RequestOptions = { hostname: "127.0.0.1", port: run.port!, path: "/", method: "GET", headers: forwardHeaders };
            const fbReq = http.request(fb, (fbRes) => {
              const fc: Buffer[] = [];
              fbRes.on("data", (c: Buffer) => fc.push(c));
              fbRes.on("end", () => {
                const fbBody = Buffer.concat(fc).toString("utf-8");
                delete resHeaders["content-length"];
                delete resHeaders["content-encoding"];
                // If the root itself also errors, show friendly page
                const fbStatus = fbRes.statusCode || 200;
                if (fbStatus >= 400 || fbBody.includes("Cannot GET") || fbBody.includes("Cannot POST")) {
                  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
                  res.end(buildProjectRunningPage(run.port!));
                  return;
                }
                res.writeHead(200, { ...resHeaders, "content-type": "text/html; charset=utf-8" });
                res.end(fbBody);
              });
            });
            fbReq.on("error", () => { if (!res.headersSent) res.status(502).send("SPA fallback failed"); });
            fbReq.end();
            return;
          }

          // If root path returns error or "Cannot GET /", show a friendly page
          if (statusCode >= 400 || body.includes("Cannot GET") || body.includes("Cannot POST")) {
            res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
            res.end(buildProjectRunningPage(run.port!));
            return;
          }

          delete resHeaders["content-length"];
          delete resHeaders["content-encoding"];
          res.writeHead(statusCode, { ...resHeaders, "content-type": "text/html; charset=utf-8" });
          res.end(body);
        });
      } else {
        res.writeHead(proxyRes.statusCode || 200, resHeaders);
        proxyRes.pipe(res, { end: true });
      }
    });

    proxyReq.on("error", () => {
      if (!res.headersSent) res.status(502).send("Gateway error");
    });

    if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
      const bodyStr = JSON.stringify(req.body);
      proxyReq.setHeader("content-length", Buffer.byteLength(bodyStr));
      proxyReq.setHeader("content-type", "application/json");
      proxyReq.end(bodyStr);
    } else {
      req.pipe(proxyReq, { end: true });
    }
  });

  // ── Domain Config Endpoint ─────────────────────────────────────────────────
  app.get("/api/agent4/domain-config", (_req: Request, res: Response) => {
    res.json({ customDomain: CUSTOM_DOMAIN });
  });

  // ── Credits Routes ─────────────────────────────────────────────────────────
  app.get("/api/agent4/credits/:userId", (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      if (!userId) return res.status(400).json({ error: "userId required" });
      const balance = getUserCredits(userId);
      res.json({ balance, unlimited: balance === UNLIMITED });
    } catch { res.status(500).json({ error: "Failed to get credits" }); }
  });

  app.post("/api/agent4/credits/deduct", (req: Request, res: Response) => {
    try {
      const { userId, fileCount } = req.body as { userId: string; fileCount?: number };
      if (!userId) return res.status(400).json({ error: "userId required" });
      const current = getUserCredits(userId);
      if (current === UNLIMITED) return res.json({ balance: UNLIMITED, unlimited: true, ok: true });
      const cur = typeof current === "number" ? current : parseFloat(String(current));
      if (cur <= 0) return res.json({ balance: 0, unlimited: false, ok: false, reason: "no_credits" });
      const fc = typeof fileCount === "number" && fileCount > 0 ? fileCount : 0;
      const amount = fc > 0 ? Math.round(fc * COST_PER_FILE * 100) / 100 : COST_PER_MESSAGE;
      const result = deductCredits(userId, amount);
      res.json({ ...result, unlimited: result.balance === UNLIMITED, deducted: amount });
    } catch { res.status(500).json({ error: "Failed to deduct credits" }); }
  });

  // ── Main Chat (Streaming) ──────────────────────────────────────────────────
  app.post("/api/agent4/chat", async (req: Request, res: Response) => {
    try {
      const { messages, userId, chatId, includeFiles, modelId } = req.body as {
        messages: ApiMessage[]; userId?: string; chatId?: string; includeFiles?: boolean; modelId?: string;
      };
      if (!messages || !Array.isArray(messages)) return res.status(400).json({ error: "messages required" });

      // ── Credits check ──
      if (userId) {
        const bal = getUserCredits(userId);
        if (bal !== UNLIMITED) {
          const balNum = typeof bal === "number" ? bal : parseFloat(String(bal));
          if (balNum <= 0) {
            res.setHeader("Content-Type", "text/event-stream");
            res.write(`data: ${JSON.stringify({ error: "no_credits" })}\n\n`);
            res.end(); return;
          }
        }
      }

      const hasImages = messages.some(m => Array.isArray(m.content) && m.content.some((c: any) => c.type === "image_url"));
      const model = resolveModel(modelId, hasImages);

      const systemPrompt = buildSystemPrompt(
        (includeFiles && userId && chatId) ? getFilesDir(userId, chatId) : ""
      );

      const payload: ApiMessage[] = [
        { role: "system", content: systemPrompt },
        ...messages.slice(-14),
      ];

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");

      await streamWithAutoContinue(payload, model, res);
    } catch (err) {
      console.error("[Agent4]", err);
      try { res.write(`data: ${JSON.stringify({ error: "Server error" })}\n\n`); res.end(); } catch {}
    }
  });

  // ── Image Generation (Flux-2-Pro) ─────────────────────────────────────────
  app.post("/api/agent4/generate-image", async (req: Request, res: Response) => {
    try {
      const { prompt, userId } = req.body as { prompt: string; userId?: string };
      if (!prompt) return res.status(400).json({ error: "prompt required" });

      if (userId) {
        const bal = getUserCredits(userId);
        if (bal !== UNLIMITED) {
          const balNum = typeof bal === "number" ? bal : parseFloat(String(bal));
          if (balNum <= 0) return res.status(402).json({ error: "no_credits" });
        }
      }

      const response = await fetch(`${AI.base}/images/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${AI.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: FLUX_MODEL, prompt, n: 1, size: "1024x1024" }),
      });

      if (!response.ok) {
        const err = await response.text().catch(() => response.statusText);
        return res.status(500).json({ error: `Image generation failed: ${err}` });
      }

      const data = await response.json();
      const imageUrl = data?.data?.[0]?.url || data?.data?.[0]?.b64_json;
      if (!imageUrl) return res.status(500).json({ error: "No image returned" });

      res.json({ url: imageUrl, revised_prompt: data?.data?.[0]?.revised_prompt || prompt });
    } catch (err) {
      console.error("[Agent4 Image]", err);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ── Save Chat Messages ─────────────────────────────────────────────────────
  app.post("/api/agent4/save-chat", (req: Request, res: Response) => {
    try {
      const { userId, chatId, title, messages } = req.body as { userId: string; chatId: string; title: string; messages: any[] };
      if (!userId || !chatId) return res.status(400).json({ error: "missing fields" });
      const chatDir = getChatDir(userId, chatId);
      ensureDir(chatDir);
      fs.writeFileSync(path.join(chatDir, "chat.json"), JSON.stringify({ id: chatId, title, messages, updatedAt: Date.now() }, null, 2));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to save chat" });
    }
  });

  // ── Load All Chats for User ────────────────────────────────────────────────
  app.get("/api/agent4/load-chats/:userId", (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      const userDir = path.join(DATA_ROOT, sanitizeId(userId));
      if (!fs.existsSync(userDir)) return res.json({ chats: [] });

      const chatIds = fs.readdirSync(userDir).filter(d => fs.existsSync(path.join(userDir, d, "chat.json")));
      const chats = chatIds.map(chatId => {
        const chatData = readJsonSafe(path.join(userDir, chatId, "chat.json"), null as any);
        const filesDir = path.join(userDir, chatId, "files");
        const fileCount = fs.existsSync(filesDir) ? listFilesRecursive(filesDir).filter(f => !f.isDir).length : 0;
        return { ...chatData, fileCount };
      }).filter(Boolean).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      res.json({ chats });
    } catch (err) {
      res.status(500).json({ error: "Failed to load chats" });
    }
  });

  // ── Delete Chat ────────────────────────────────────────────────────────────
  app.delete("/api/agent4/chat/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const chatDir = getChatDir(userId, chatId);
      if (fs.existsSync(chatDir)) fs.rmSync(chatDir, { recursive: true, force: true });
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Failed to delete" }); }
  });

  // ── Save Code Files (supports nested paths) ────────────────────────────────
  app.post("/api/agent4/save-files", (req: Request, res: Response) => {
    try {
      const { userId, chatId, files } = req.body as {
        userId: string; chatId: string;
        files: { filename: string; code: string; lang: string }[];
      };
      if (!userId || !chatId || !files) return res.status(400).json({ error: "missing fields" });

      const filesDir = getFilesDir(userId, chatId);
      ensureDir(filesDir);

      const saved: string[] = [];
      const skipped: { filename: string; reason: string }[] = [];

      for (const f of files) {
        if (!f.filename || !f.code) continue;

        // ── تنظيف السطر الأول إذا كان تعليق filename ──────────────────────────
        // نشيل // filename: من أول سطر عشان الملف يكون نظيف بدون تعليقات زيادة
        let cleanCode = f.code;
        {
          const lines = cleanCode.split("\n");
          const first = lines[0]?.trim() || "";
          if (
            /^\/\/\s*filename\s*:/i.test(first) ||
            /^#\s*filename\s*:/i.test(first) ||
            /^<!--\s*filename\s*:/i.test(first) ||
            /^\/\*\s*filename\s*:/i.test(first)
          ) {
            cleanCode = lines.slice(1).join("\n").replace(/^\n+/, "");
          }
        }
        f.code = cleanCode;

        // ── نظام PATCH: للملفات الكبيرة ─────────────────────────────────────
        // عندما يكتب الـ AI "// filename: PATCH:path/to/file.js" أو
        // "// filename: [PATCH] path/to/file.js"، لا نكتب فوق الملف الأصلي
        const isPatch = f.filename.startsWith("PATCH:") ||
                        f.filename.startsWith("[PATCH]") ||
                        f.filename.startsWith("PATCH ");
        const realFilename = isPatch
          ? f.filename.replace(/^PATCH:\s*|^\[PATCH\]\s*|^PATCH\s+/, "").trim()
          : f.filename;

        // Preserve relative path structure (e.g. commands/ping.js)
        const safePath = sanitizeRelPath(realFilename);
        const targetPath = path.join(filesDir, safePath);

        // ── حماية تلقائية: اكتشاف الكتابة الجزئية ───────────────────────────
        // إذا الملف موجود وكبير، والمحتوى الجديد أصغر بكثير → تجاهل (لا تكتب فوقه)
        if (!isPatch && fs.existsSync(targetPath)) {
          try {
            const existingContent = fs.readFileSync(targetPath, "utf-8");
            const existingLines = existingContent.split("\n").length;
            const newLines = f.code.split("\n").length;
            // إذا الملف الأصلي > 150 سطر والجديد < 40% منه → تجاهل
            if (existingLines > 150 && newLines < existingLines * 0.4) {
              skipped.push({ filename: safePath, reason: `partial_overwrite (existing: ${existingLines} lines, new: ${newLines} lines)` });
              console.warn(`[save-files] Skipped partial overwrite: ${safePath} (${existingLines} → ${newLines} lines)`);
              continue;
            }
          } catch {}
        }

        // Create subdirectory if needed (for both patch and regular files)
        const targetDir = path.dirname(targetPath);
        ensureDir(targetDir);

        if (isPatch) {
          // حفظ الـ patch في ملف مؤقت مع لاحقة .patch.js
          const patchPath = targetPath.replace(/(\.\w+)$/, ".patch$1");
          fs.writeFileSync(patchPath, f.code, "utf-8");
          saved.push(safePath + " [PATCH]");
          continue;
        }

        const isJson = safePath.endsWith(".json") || safePath.endsWith(".JSON");
        const content = isJson ? sanitizeJsonContent(f.code) : f.code;
        fs.writeFileSync(targetPath, content, "utf-8");
        saved.push(safePath);
      }
      res.json({ ok: true, saved, skipped });
    } catch (err) {
      console.error("[Agent4 save-files]", err);
      res.status(500).json({ error: "Failed to save files" });
    }
  });

  // ── List Project Files (recursive) ────────────────────────────────────────
  app.get("/api/agent4/files/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const filesDir = getFilesDir(userId, chatId);
      const files = listFilesRecursive(filesDir);
      res.json({ files });
    } catch { res.status(500).json({ error: "Failed to list files" }); }
  });

  // ── Get File Content (supports nested paths) ───────────────────────────────
  app.get("/api/agent4/file-content", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filename } = req.query as Record<string, string>;
      if (!userId || !chatId || !filename) return res.status(400).json({ error: "missing params" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(filename);
      const filePath = path.join(filesDir, safePath);
      // Security: must stay within filesDir
      if (!filePath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File not found" });
      res.json({ content: fs.readFileSync(filePath, "utf-8") });
    } catch { res.status(500).json({ error: "Failed to read file" }); }
  });

  // ── Update File Content (supports nested paths) ────────────────────────────
  app.put("/api/agent4/file-content", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filename, content } = req.body as Record<string, string>;
      if (!userId || !chatId || !filename) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(filename);
      const filePath = path.join(filesDir, safePath);
      if (!filePath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      ensureDir(path.dirname(filePath));
      fs.writeFileSync(filePath, content || "", "utf-8");
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Failed to update file" }); }
  });

  // ── Replace-in-File (patch large files by replacing old code with new) ─────
  app.post("/api/agent4/replace-in-file", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filename, oldCode, newCode } = req.body as {
        userId: string; chatId: string; filename: string; oldCode: string; newCode: string;
      };
      if (!userId || !chatId || !filename) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(filename);
      const filePath = path.join(filesDir, safePath);
      if (!filePath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File not found" });

      const original = fs.readFileSync(filePath, "utf-8");

      // بحث عن النص القديم وإبداله بالجديد
      if (oldCode && original.includes(oldCode)) {
        const updated = original.replace(oldCode, newCode || "");
        fs.writeFileSync(filePath, updated, "utf-8");
        res.json({ ok: true, replaced: true });
      } else if (!oldCode) {
        // إذا لم يُحدد النص القديم → أضف في نهاية الملف
        fs.writeFileSync(filePath, original + "\n" + (newCode || ""), "utf-8");
        res.json({ ok: true, replaced: false, appended: true });
      } else {
        // النص القديم غير موجود
        res.json({ ok: false, replaced: false, error: "old code not found in file" });
      }
    } catch (err) {
      console.error("[Agent4 replace-in-file]", err);
      res.status(500).json({ error: "Failed to patch file" });
    }
  });

  // ── Delete File (supports nested paths) ───────────────────────────────────
  app.delete("/api/agent4/file", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filename } = req.body as Record<string, string>;
      if (!userId || !chatId || !filename) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(filename);
      const filePath = path.join(filesDir, safePath);
      if (!filePath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) fs.rmSync(filePath, { recursive: true, force: true });
        else fs.unlinkSync(filePath);
      }
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Failed to delete" }); }
  });

  // ── Save Config.json (secrets / tokens) ───────────────────────────────────
  app.post("/api/agent4/save-config", (req: Request, res: Response) => {
    try {
      const { userId, chatId, key, value } = req.body as Record<string, string>;
      if (!userId || !chatId || !key) return res.status(400).json({ error: "missing fields" });
      const val = value || "";
      const filesDir = getFilesDir(userId, chatId);
      ensureDir(filesDir);

      // 1. Save to Config.json (used as env vars at runtime by the run system)
      const configFile = path.join(filesDir, "Config.json");
      const existing = readJsonSafe(configFile, {} as Record<string, string>);
      existing[key] = val;
      fs.writeFileSync(configFile, JSON.stringify(existing, null, 2));

      // 2. If key looks like a filename (has a dot like "config.token"), write it as a real file too
      if (key.includes(".") && /^[\w.\-]+$/.test(key)) {
        fs.writeFileSync(path.join(filesDir, key), val, "utf-8");
      }

      // 3. ALWAYS write/update into config.json (AI-generated) — create it if needed to avoid duplicate
      const projectCfgPath = path.join(filesDir, "config.json");
      try {
        let cfg: Record<string, string> = {};
        if (fs.existsSync(projectCfgPath)) {
          const raw = sanitizeJsonContent(fs.readFileSync(projectCfgPath, "utf-8"));
          const parsed = JSON.parse(raw);
          if (typeof parsed === "object" && parsed !== null) cfg = parsed;
        }
        cfg[key] = val;
        fs.writeFileSync(projectCfgPath, JSON.stringify(cfg, null, 2));
      } catch {}

      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Failed to save config" }); }
  });

  // ── Get Config.json ────────────────────────────────────────────────────────
  app.get("/api/agent4/get-config/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const filesDir = getFilesDir(userId, chatId);
      const configFile = path.join(filesDir, "Config.json");
      const cfg = readJsonSafe(configFile, {} as Record<string, string>);
      res.json({ config: cfg });
    } catch { res.status(500).json({ error: "Failed to read config" }); }
  });

  // ── Detect required config keys from project source files ──────────────────
  app.get("/api/agent4/detect-config-keys/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const filesDir = getFilesDir(userId, chatId);
      const keys = detectConfigKeys(filesDir);
      res.json({ keys });
    } catch { res.status(500).json({ error: "Failed to detect config keys" }); }
  });

  // ── Run Project (AI-powered detection + install + execute) ─────────────────
  app.post("/api/agent4/run", async (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.body as { userId: string; chatId: string };
      if (!userId || !chatId) return res.status(400).json({ error: "missing fields" });

      const filesDir = getFilesDir(userId, chatId);
      if (!fs.existsSync(filesDir)) return res.status(400).json({ error: "لا توجد ملفات للتشغيل" });

      // قتل أي عملية موجودة مسبقاً — قتل كامل يضمن عدم الـ ghost processes
      const runKey = `${userId}:${chatId}`;
      const existing = runProcesses.get(runKey);
      if (existing) {
        await killRunProcess(existing);
        // انتظر لحظة إضافية لضمان تحرير الموارد
        await new Promise(r => setTimeout(r, 500));
      }

      // تنظيف إضافي: اقتل أي node شارد من نفس المجلد قبل البدء
      try {
        const safeDir = filesDir.replace(/'/g, "\\'");
        execSync(`pkill -f "${safeDir}" 2>/dev/null || true`, { timeout: 3000 });
      } catch {}

      const output: string[] = [];
      const runEntry: RunProcess = {
        process: null,
        output,
        started: Date.now(),
        stopped: false,
        phase: "preparing",
        filesDir,
      };
      runProcesses.set(runKey, runEntry);

      const log = (line: string) => {
        runEntry.output.push(line);
        if (runEntry.output.length > 1000) runEntry.output.shift();
      };

      res.json({ ok: true, runId: runKey });

      // Run everything asynchronously
      (async () => {
        try {
          log("╔══════════════════════════════════════╗");
          log("║      Agent4 Project Runner           ║");
          log("╚══════════════════════════════════════╝");
          log(`📁 مجلد المشروع: ${filesDir}`);
          log("");

          // Auto-fix: strip comment lines from any JSON files in the project
          const jsonFiles = listFilesRecursive(filesDir).filter(f => !f.isDir && f.ext === "json");
          let fixedCount = 0;
          for (const jf of jsonFiles) {
            if (jf.relativePath === "Config.json") continue;
            try {
              const fp = path.join(filesDir, jf.relativePath);
              const raw = fs.readFileSync(fp, "utf-8");
              const fixed = sanitizeJsonContent(raw);
              if (fixed !== raw) { fs.writeFileSync(fp, fixed, "utf-8"); fixedCount++; }
            } catch {}
          }
          if (fixedCount > 0) log(`🔧 تم إصلاح ${fixedCount} ملف JSON (حذف التعليقات غير الصالحة)`);

          // Step 1: AI detects entry point
          log("🤖 جاري تحديد نقطة الدخول بواسطة الذكاء الاصطناعي...");
          runEntry.phase = "preparing";
          const entry = await aiDetectEntryPoint(filesDir);

          if (!entry) {
            log("❌ لم يتم العثور على ملف رئيسي للتشغيل");
            log("💡 تأكد من وجود: index.js / main.py / index.html");
            runEntry.phase = "error";
            runEntry.stopped = true;
            return;
          }

          log(`✅ تم تحديد ملف الدخول: ${entry.args.join(" ")}`);
          log(`🔧 أداة التشغيل: ${entry.cmd}`);
          runEntry.entryFile = entry.args[0];

          // HTML type — serve directly
          if (entry.type === "html" || entry.cmd === "html") {
            runEntry.htmlFile = entry.args[0] || "index.html";
            log("");
            log("✅ مشروع HTML جاهز للمعاينة!");
            log("👆 انقر على تبويب Preview لرؤيته");
            runEntry.phase = "done";
            runEntry.stopped = true;
            return;
          }

          // ── بيئة نظيفة مشتركة للـ install و build ──────────────
          const installEnv: Record<string, string> = {
            PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/home/runner/.nix-profile/bin",
            HOME: process.env.HOME || "/root",
            TERM: "xterm",
            LANG: "en_US.UTF-8",
            NODE_ENV: "production",
            FORCE_COLOR: "0",
            NO_UPDATE_NOTIFIER: "1",
            npm_config_yes: "true",
            npm_config_loglevel: "error",
            ...(process.env.npm_config_cache  ? { npm_config_cache:  process.env.npm_config_cache  } : {}),
            ...(process.env.npm_config_prefix ? { npm_config_prefix: process.env.npm_config_prefix } : {}),
            ...(process.env.PYTHONPATH        ? { PYTHONPATH:        process.env.PYTHONPATH        } : {}),
          };

          // Step 2: Install packages
          if (entry.needsInstall && fs.existsSync(path.join(filesDir, "package.json"))) {
            log("");
            log("📦 تثبيت الحزم (npm install)...");
            runEntry.phase = "installing";
            try {
              const installOut = execSync("npm install --no-audit --prefer-offline 2>&1", {
                cwd: filesDir,
                timeout: 600000,
                encoding: "utf-8",
                env: installEnv,
              });
              const installLines = installOut.split("\n").filter(l => l.trim());
              installLines.slice(-5).forEach(l => log(`  ${l}`));
              log("✅ تم تثبيت الحزم بنجاح");
            } catch (installErr: any) {
              const errOut = installErr.stdout || installErr.message || "";
              log("⚠️ تحذير: فشل تثبيت بعض الحزم");
              errOut.split("\n").slice(0, 5).forEach((l: string) => log(`  ${l}`));
            }
          }

          // Step 2b: Install Python packages if requirements.txt exists
          const reqTxtPath = path.join(filesDir, "requirements.txt");
          if (fs.existsSync(reqTxtPath)) {
            log("");
            log("🐍 تثبيت حزم Python (pip install)...");
            runEntry.phase = "installing";
            try {
              const pipOut = execSync("pip install -r requirements.txt 2>&1", {
                cwd: filesDir,
                timeout: 300000,
                encoding: "utf-8",
                env: installEnv,
              });
              const pipLines = pipOut.split("\n").filter((l: string) => l.trim());
              pipLines.slice(-5).forEach((l: string) => log(`  ${l}`));
              log("✅ تم تثبيت حزم Python بنجاح");
            } catch (pipErr: any) {
              const errOut = pipErr.stdout || pipErr.message || "";
              log("⚠️ تحذير: فشل تثبيت بعض حزم Python");
              errOut.split("\n").slice(0, 5).forEach((l: string) => log(`  ${l}`));
            }
          }

          // Step 2.5: Build React/Vite project if needed
          const pkgJsonPath = path.join(filesDir, "package.json");
          if (fs.existsSync(pkgJsonPath)) {
            try {
              const pkg = readJsonSafe(pkgJsonPath, {} as any);
              const hasBuildScript = !!(pkg.scripts?.build);
              const hasClientDir = fs.existsSync(path.join(filesDir, "client"));
              const hasAppsWebDir = fs.existsSync(path.join(filesDir, "apps", "web"));
              const hasViteConfig = fs.existsSync(path.join(filesDir, "vite.config.js")) || fs.existsSync(path.join(filesDir, "vite.config.ts")) || fs.existsSync(path.join(filesDir, "vite.config.mjs"));
              const isNewStructure = hasAppsWebDir && !hasClientDir;

              if (hasBuildScript && (hasClientDir || hasAppsWebDir || hasViteConfig)) {
                // Clear old dist so edits are always reflected on restart
                for (const distPath of [
                  path.join(filesDir, "client", "dist"),
                  path.join(filesDir, "dist"),
                  path.join(filesDir, "apps", "web", "dist"),
                ]) {
                  if (fs.existsSync(distPath)) {
                    try { fs.rmSync(distPath, { recursive: true, force: true }); } catch {}
                  }
                }
                log("");
                log("⚙️  بناء React (npm run build)...");
                runEntry.phase = "installing";

                // ── Auto-fix common config issues before building ──────────
                let autoFixed = 0;

                // Fix 1: wrong build script "vite build client" → "vite build"
                if (pkg.scripts?.build && /vite build\s+\w/.test(pkg.scripts.build)) {
                  pkg.scripts.build = "vite build";
                  fs.writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2));
                  log("🔧 إصلاح: تصحيح أمر build في package.json");
                  autoFixed++;
                }

                // Fix 2: postcss.config.js using module.exports → rename to .cjs
                const postCssJs = path.join(filesDir, "postcss.config.js");
                const postCssCjs = path.join(filesDir, "postcss.config.cjs");
                if (fs.existsSync(postCssJs) && !fs.existsSync(postCssCjs)) {
                  const content = fs.readFileSync(postCssJs, "utf-8");
                  if (content.includes("module.exports")) {
                    fs.renameSync(postCssJs, postCssCjs);
                    log("🔧 إصلاح: postcss.config.js → postcss.config.cjs");
                    autoFixed++;
                  }
                }

                // Fix 3: tailwind.config.js using module.exports → rename to .cjs
                const tailwindJs = path.join(filesDir, "tailwind.config.js");
                const tailwindCjs = path.join(filesDir, "tailwind.config.cjs");
                if (fs.existsSync(tailwindJs) && !fs.existsSync(tailwindCjs)) {
                  const content = fs.readFileSync(tailwindJs, "utf-8");
                  if (content.includes("module.exports")) {
                    fs.renameSync(tailwindJs, tailwindCjs);
                    log("🔧 إصلاح: tailwind.config.js → tailwind.config.cjs");
                    autoFixed++;
                  }
                }

                // Fix 4: missing postcss.config.cjs → auto-create it
                if (!fs.existsSync(postCssCjs) && !fs.existsSync(postCssJs)) {
                  fs.writeFileSync(postCssCjs, `module.exports = {\n  plugins: {\n    tailwindcss: {},\n    autoprefixer: {},\n  },\n};\n`);
                  log("🔧 إصلاح: إنشاء postcss.config.cjs تلقائياً");
                  autoFixed++;
                }

                // Fix 5: missing tailwind.config.cjs → auto-create it (paths depend on structure)
                if (!fs.existsSync(tailwindCjs) && !fs.existsSync(tailwindJs)) {
                  const twContent = isNewStructure
                    ? `['./apps/web/index.html', './apps/web/src/**/*.{js,jsx,ts,tsx}']`
                    : `['./client/index.html', './client/src/**/*.{js,jsx,ts,tsx}']`;
                  fs.writeFileSync(tailwindCjs, `/** @type {import('tailwindcss').Config} */\nmodule.exports = {\n  content: ${twContent},\n  theme: { extend: {} },\n  plugins: [],\n};\n`);
                  log("🔧 إصلاح: إنشاء tailwind.config.cjs تلقائياً");
                  autoFixed++;
                }

                // Fix 5b: fix wrong tailwind content paths (client → apps/web) in existing file
                if (isNewStructure && fs.existsSync(tailwindCjs)) {
                  const twContent = fs.readFileSync(tailwindCjs, "utf-8");
                  if (twContent.includes("./client/") && !twContent.includes("./apps/web/")) {
                    fs.writeFileSync(tailwindCjs, twContent.replace(/\.\/client\//g, "./apps/web/"));
                    log("🔧 إصلاح: تصحيح مسارات tailwind.config.cjs لـ apps/web");
                    autoFixed++;
                  }
                }

                // Fix 6: missing index.html → auto-create it (both structures)
                const indexHtmlPath = isNewStructure
                  ? path.join(filesDir, "apps", "web", "index.html")
                  : path.join(filesDir, "client", "index.html");
                const indexHtmlDir = isNewStructure
                  ? path.join(filesDir, "apps", "web")
                  : path.join(filesDir, "client");
                if ((isNewStructure ? hasAppsWebDir : hasClientDir) && !fs.existsSync(indexHtmlPath)) {
                  fs.mkdirSync(indexHtmlDir, { recursive: true });
                  fs.writeFileSync(indexHtmlPath, `<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>الموقع</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.jsx"></script>\n  </body>\n</html>\n`);
                  log(`🔧 إصلاح: إنشاء ${isNewStructure ? "apps/web" : "client"}/index.html تلقائياً`);
                  autoFixed++;
                }

                // Fix 7: missing src/index.css → auto-create it (both structures)
                const indexCssPath = isNewStructure
                  ? path.join(filesDir, "apps", "web", "src", "index.css")
                  : path.join(filesDir, "client", "src", "index.css");
                const indexCssSrcDir = isNewStructure
                  ? path.join(filesDir, "apps", "web", "src")
                  : path.join(filesDir, "client", "src");
                if (fs.existsSync(indexCssSrcDir) && !fs.existsSync(indexCssPath)) {
                  fs.writeFileSync(indexCssPath, `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`);
                  log(`🔧 إصلاح: إنشاء ${isNewStructure ? "apps/web" : "client"}/src/index.css تلقائياً`);
                  autoFixed++;
                }

                if (autoFixed > 0) log(`✅ تم إصلاح ${autoFixed} مشكلة تلقائياً`);

                // ── Build ──────────────────────────────────────────────────
                try {
                  const buildOut = execSync("npm run build 2>&1", {
                    cwd: filesDir,
                    timeout: 600000,
                    encoding: "utf-8",
                    env: installEnv,
                  });
                  const buildLines = buildOut.split("\n").filter(l => l.trim());
                  buildLines.slice(-8).forEach(l => log(`  ${l}`));
                  log("✅ تم بناء React بنجاح");
                } catch (buildErr: any) {
                  const errOut = (buildErr.stdout || buildErr.message || "") as string;
                  log("❌ فشل بناء React:");
                  errOut.split("\n").slice(0, 15).forEach((l: string) => { if (l.trim()) log(`  ${l}`); });

                  // Retry fix: if error mentions "module" or "ESM" issues with postcss/tailwind
                  const needsRetry = errOut.includes("postcss") || errOut.includes("tailwind") || errOut.includes("require is not defined") || errOut.includes("ERR_REQUIRE_ESM");
                  if (needsRetry) {
                    log("");
                    log("🔄 محاولة إصلاح مشاكل ESM/CJS وإعادة البناء...");
                    // Force convert postcss and tailwind configs to CJS
                    for (const [jsFile, cjsFile] of [[postCssJs, postCssCjs], [tailwindJs, tailwindCjs]]) {
                      if (fs.existsSync(jsFile)) { try { fs.renameSync(jsFile, cjsFile); } catch {} }
                    }
                    try {
                      const retryOut = execSync("npm run build 2>&1", {
                        cwd: filesDir,
                        timeout: 600000,
                        encoding: "utf-8",
                        env: installEnv,
                      });
                      retryOut.split("\n").filter(l => l.trim()).slice(-8).forEach(l => log(`  ${l}`));
                      log("✅ تم بناء React بنجاح بعد الإصلاح");
                    } catch (retryErr: any) {
                      const retryErrOut = retryErr.stdout || retryErr.message || "";
                      retryErrOut.split("\n").slice(0, 5).forEach((l: string) => { if (l.trim()) log(`  ${l}`); });
                      log("💡 اطلب من Agent 4 مراجعة ملفات الإعداد");
                      runEntry.phase = "error";
                      runEntry.stopped = true;
                      return;
                    }
                  } else {
                    log("💡 اطلب من Agent 4 مراجعة أخطاء الكود");
                    runEntry.phase = "error";
                    runEntry.stopped = true;
                    return;
                  }
                }
              }
            } catch {}
          }

          // Step 3: Load Config.json as env
          const projectEnv = loadProjectEnv(filesDir);
          const hasConfig = Object.keys(projectEnv).length > 0;
          if (hasConfig) {
            log("");
            log(`🔑 تحميل ${Object.keys(projectEnv).length} متغير من Config.json:`);
            for (const k of Object.keys(projectEnv)) {
              log(`   ✓ ${k}`);
            }
          }

          // Step 4: Run the project
          log("");
          log("━".repeat(40));
          log(`🚀 تشغيل: ${entry.cmd} ${entry.args.join(" ")}`);
          log("━".repeat(40));
          log("");
          runEntry.phase = "running";

          // Inject droxdb.js client into project (root + packages/database/ if exists)
          try {
            fs.writeFileSync(path.join(filesDir, "droxdb.js"), DROXDB_CLIENT_JS, "utf-8");
            const pkgDbDir = path.join(filesDir, "packages", "database");
            if (fs.existsSync(pkgDbDir)) {
              fs.writeFileSync(path.join(pkgDbDir, "droxdb.js"), DROXDB_CLIENT_JS, "utf-8");
            }
            log("🗄️  Drox DB جاهز (150MB مجاناً)");
          } catch {}

          // ── بيئة معزولة تماماً عن المشروع الأساسي ──────────────
          // لا نمرر process.env كاملاً حتى لا تتسرب مفاتيح/توكنات المشروع الأساسي
          const PROTECTED_PORTS = [5000, 3000, 4000]; // موانئ محمية لا تُخصص للمشاريع
          const safeBaseEnv: Record<string, string> = {
            PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/home/runner/.nix-profile/bin",
            HOME: process.env.HOME || "/root",
            TERM: "xterm-256color",
            LANG: process.env.LANG || "en_US.UTF-8",
            SHELL: "/bin/bash",
            TMPDIR: "/tmp",
            NODE_ENV: "production",
            FORCE_COLOR: "0",
            PYTHONUNBUFFERED: "1",
            NO_UPDATE_NOTIFIER: "1",
            npm_config_yes: "true",
            npm_config_loglevel: "error",
          };
          // فقط متغيرات npm الضرورية
          if (process.env.npm_config_prefix) safeBaseEnv.npm_config_prefix = process.env.npm_config_prefix;
          if (process.env.npm_config_cache)  safeBaseEnv.npm_config_cache  = process.env.npm_config_cache;
          if (process.env.PYTHONPATH)        safeBaseEnv.PYTHONPATH        = process.env.PYTHONPATH;

          const finalEnv: Record<string, string> = { ...safeBaseEnv, ...projectEnv };
          // تأكد أن المشاريع لا تستخدم الموانئ المحمية
          if (finalEnv.PORT && PROTECTED_PORTS.includes(Number(finalEnv.PORT))) {
            delete finalEnv.PORT; // سيختار البوت منفذاً عشوائياً من 8080
          }

          let proc: ChildProcess;
          // detached: true → ينشئ process group مستقل → يمكن قتله كاملاً بـ -pid
          const spawnOpts = { cwd: filesDir, env: finalEnv, detached: true };
          if (entry.cmd === "npm") {
            proc = spawn("npm", ["start"], { ...spawnOpts, shell: false });
          } else {
            proc = spawn(entry.cmd, entry.args, { ...spawnOpts, shell: false });
          }
          // لا نستدعي proc.unref() — نريد تتبع العملية لقتلها لاحقاً

          runEntry.process = proc;
          runEntry.filesDir = filesDir;

          proc.stdout?.setEncoding("utf8");
          proc.stderr?.setEncoding("utf8");

          proc.stdout?.on("data", (d: string) => {
            const lines = d.split("\n");
            lines.forEach(l => { if (l.trim() !== "" || lines.length === 1) log(l.trimEnd()); });
            // Detect port — skip lines that indicate a port is busy/unavailable
            if (!runEntry.port) {
              for (const line of lines) {
                if (/مشغول|busy|EADDRINUSE|already in use|in use|occupied|taken/i.test(line)) continue;
                const portMatch = line.match(/(?:port|listening|running|started|on|منفذ)[^\d]*:?\s*(\d{4,5})/i);
                if (portMatch) {
                  const p = parseInt(portMatch[1]);
                  if (p > 1000 && p < 65535) {
                    runEntry.port = p;
                    registerSubdomain(userId, chatId);
                    log(`\n🌐 المشروع يستمع على المنفذ ${p}`);
                    break;
                  }
                }
              }
            }
          });

          proc.stderr?.on("data", (d: string) => {
            const lines = d.split("\n");
            lines.forEach(l => { if (l.trim()) log(`⚠️ ${l.trimEnd()}`); });
          });

          // Fallback: if port not detected from logs after 5s, scan open ports
          setTimeout(async () => {
            if (!runEntry.port && !runEntry.stopped) {
              const p = await scanForOpenPort(8080, 8300);
              if (p && !runEntry.port) {
                runEntry.port = p;
                log(`\n🔍 تم اكتشاف المنفذ تلقائياً: ${p}`);
              }
            }
          }, 5000);

          proc.on("exit", (code, signal) => {
            log("");
            log("━".repeat(40));
            if (code === 0 || signal === "SIGTERM") {
              log(`⏹️ العملية انتهت ${code === 0 ? "بنجاح" : "بإيقاف يدوي"}`);
            } else {
              log(`❌ العملية انتهت بخطأ (كود الخروج: ${code})`);
              log("💡 تحقق من الأخطاء أعلاه وأرسلها للـ Agent 4 لإصلاحها");
            }
            runEntry.phase = "done";
            runEntry.stopped = true;
          });

          proc.on("error", (err) => {
            log(`❌ خطأ في تشغيل العملية: ${err.message}`);
            if (err.message.includes("ENOENT")) {
              log(`💡 تأكد من تثبيت: ${entry.cmd}`);
            }
            runEntry.phase = "error";
            runEntry.stopped = true;
          });

          // No auto-kill — project runs until manually stopped

        } catch (err: any) {
          log(`❌ خطأ غير متوقع: ${err.message}`);
          runEntry.phase = "error";
          runEntry.stopped = true;
        }
      })();

    } catch (err) {
      console.error("[Agent4 run]", err);
      res.status(500).json({ error: "Failed to run project" });
    }
  });

  // ── Get Run Logs ───────────────────────────────────────────────────────────
  app.get("/api/agent4/run-logs/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const key = `${userId}:${chatId}`;
      const run = runProcesses.get(key);
      if (!run) return res.json({ output: [], stopped: true, port: null, phase: "idle", htmlFile: null });
      res.json({
        output: run.output,
        stopped: run.stopped,
        port: run.port || null,
        phase: run.phase,
        htmlFile: run.htmlFile || null,
        entryFile: run.entryFile || null,
      });
    } catch { res.status(500).json({ error: "Failed to get logs" }); }
  });

  // ── Stop Run ───────────────────────────────────────────────────────────────
  app.post("/api/agent4/run-stop", async (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.body as { userId: string; chatId: string };
      const key = `${userId}:${chatId}`;
      const run = runProcesses.get(key);
      if (run) {
        run.output.push("⏹️ جاري الإيقاف الكامل...");
        await killRunProcess(run);
        run.output.push("⏹️ تم الإيقاف من المستخدم");
      }
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Failed to stop" }); }
  });

  // ── Project Proxy (forwards browser requests to running project port) ────────
  app.use("/api/agent4/proxy", (req: Request, res: Response) => {
    // Parse userId and chatId directly from originalUrl (avoids app.use param issues)
    const m = req.originalUrl.match(/^\/api\/agent4\/proxy\/([^/?#]+)\/([^/?#]+)(\/[^?#]*)?(\?.*)?$/);
    if (!m) return res.status(400).send("Invalid proxy URL");
    const userId = m[1];
    const chatId = m[2];
    const subPath = (m[3] || "/") + (m[4] || "");

    const key = `${sanitizeId(userId)}:${sanitizeId(chatId)}`;
    const run = runProcesses.get(key);
    if (!run?.port) {
      return res.status(503).send(
        `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;text-align:center;background:#0f0f1a;color:#fff">
          <h2>⏳ المشروع لم يبدأ بعد</h2><p style="color:#94a3b8">اضغط ▶ تشغيل أولاً ثم افتح Preview</p>
        </body></html>`
      );
    }
    // Strip conditional-request headers so project server always returns 200 (not 304)
    const forwardHeaders: Record<string, any> = { ...req.headers, host: `localhost:${run.port}` };
    delete forwardHeaders["if-none-match"];
    delete forwardHeaders["if-modified-since"];
    delete forwardHeaders["content-length"];

    const options: http.RequestOptions = {
      hostname: "127.0.0.1",
      port: run.port,
      path: subPath,
      method: req.method,
      headers: forwardHeaders,
    };

    const prefix = `/api/agent4/proxy/${userId}/${chatId}`;
    const canvasMode = (m[4] || "").includes("canvas=1");
    const proxyReq = http.request(options, (proxyRes) => {
      const resHeaders: Record<string, any> = { ...proxyRes.headers };

      // Remove caching headers so browser never serves stale HTML
      delete resHeaders["etag"];
      delete resHeaders["last-modified"];
      resHeaders["cache-control"] = "no-store, no-cache, must-revalidate";

      if (resHeaders["location"]) {
        resHeaders["location"] = String(resHeaders["location"]).replace(
          new RegExp(`^https?://(?:localhost|127\\.0\\.0\\.1):${run.port}`),
          prefix
        );
      }

      const contentType = (proxyRes.headers["content-type"] || "").toLowerCase();
      const isHtml = contentType.includes("text/html") || subPath === "/" || subPath.endsWith(".html");

      if (isHtml) {
        // Buffer HTML and rewrite absolute asset paths through the proxy
        const chunks: Buffer[] = [];
        proxyRes.on("data", (chunk: Buffer) => chunks.push(chunk));
        proxyRes.on("end", () => {
          const rawBody = Buffer.concat(chunks).toString("utf-8");

          // ── SPA fallback: if server returned 404 for a non-root path, retry with / ──
          if ((proxyRes.statusCode === 404 || proxyRes.statusCode === 0) && subPath !== "/" && subPath !== "") {
            const fallbackOptions: http.RequestOptions = {
              hostname: "127.0.0.1",
              port: (run as RunProcess).port,
              path: "/",
              method: "GET",
              headers: { ...forwardHeaders, host: `localhost:${(run as RunProcess).port}` },
            };
            const fallbackReq = http.request(fallbackOptions, (fallbackRes) => {
              const fc: Buffer[] = [];
              fallbackRes.on("data", (c: Buffer) => fc.push(c));
              fallbackRes.on("end", () => {
                let fbBody = Buffer.concat(fc).toString("utf-8");
                if (fbBody.trim()) {
                  fbBody = fbBody.replace(/((?:src|href|action)=")\/(?!\/)/g, `$1${prefix}/`);
                  fbBody = fbBody.replace(/(url\(\s*['"]?)\/(?!\/)/g, `$1${prefix}/`);
                  fbBody = fbBody.replace(
                    new RegExp(`(["'\`(\\s])https?://(?:localhost|127\\.0\\.0\\.1):${(run as RunProcess).port}`, "g"),
                    `$1${prefix}`
                  );
                  const spaScript = buildProxyFixScript(prefix);
                  const baseTag = fbBody.includes("<base ") ? "" : `<base href="${prefix}/">`;
                  fbBody = fbBody.replace(/(<head[^>]*>)/i, `$1${spaScript}${baseTag}`);
                }
                const fbHeaders: Record<string, any> = { ...fallbackRes.headers };
                delete fbHeaders["content-length"];
                delete fbHeaders["content-encoding"];
                delete fbHeaders["etag"];
                delete fbHeaders["last-modified"];
                fbHeaders["cache-control"] = "no-store, no-cache, must-revalidate";
                res.writeHead(200, { ...fbHeaders, "content-type": "text/html; charset=utf-8" });
                res.end(fbBody);
              });
            });
            fallbackReq.on("error", () => {
              if (!res.headersSent) res.status(502).send("SPA fallback failed");
            });
            fallbackReq.end();
            return;
          }

          let body = rawBody;
          if (body.trim()) {
            // Step 1: Rewrite absolute paths in original HTML BEFORE injecting anything
            body = body.replace(/((?:src|href|action)=")\/(?!\/)/g, `$1${prefix}/`);
            body = body.replace(/(url\(\s*['"]?)\/(?!\/)/g, `$1${prefix}/`);

            // Replace localhost:PORT references
            body = body.replace(
              new RegExp(`(["'\`(\\s])https?://(?:localhost|127\\.0\\.0\\.1):${run.port}`, "g"),
              `$1${prefix}`
            );

            // Step 2: Inject proxy-fix script (SPA routing + fetch/XHR rewriting)
            const routerFixScript = buildProxyFixScript(prefix);
            const canvasScript = canvasMode ? buildCanvasScript() : "";
            const baseTag = body.includes("<base ") ? "" : `<base href="${prefix}/">`;
            body = body.replace(/(<head[^>]*>)/i, `$1${routerFixScript}${baseTag}`)
                       .replace(/<\/body>/i, `${canvasScript}</body>`);
          }

          delete resHeaders["content-length"];
          delete resHeaders["content-encoding"];
          res.writeHead(proxyRes.statusCode || 200, { ...resHeaders, "content-type": "text/html; charset=utf-8" });
          res.end(body);
        });
      } else {
        res.writeHead(proxyRes.statusCode || 200, resHeaders);
        proxyRes.pipe(res, { end: true });
      }
    });
    proxyReq.on("error", () => {
      if (!res.headersSent) res.status(502).send("Gateway error — project may have stopped");
    });

    // Express may have already consumed req stream via body-parsing middleware.
    // Re-serialize req.body back into the proxy request body if it exists.
    const rawBody = (req as any).rawBody as Buffer | undefined;
    if (rawBody && rawBody.length > 0) {
      // rawBody was preserved (if middleware set it)
      proxyReq.setHeader("content-length", rawBody.length);
      proxyReq.end(rawBody);
    } else if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
      // re-serialize parsed JSON body
      const bodyStr = JSON.stringify(req.body);
      proxyReq.setHeader("content-length", Buffer.byteLength(bodyStr));
      proxyReq.setHeader("content-type", "application/json");
      proxyReq.end(bodyStr);
    } else if (req.body && typeof req.body === "string") {
      const bodyBuf = Buffer.from(req.body);
      proxyReq.setHeader("content-length", bodyBuf.length);
      proxyReq.end(bodyBuf);
    } else {
      req.pipe(proxyReq, { end: true });
    }
  });

  // ── HTML Preview ───────────────────────────────────────────────────────────
  app.get("/api/agent4/preview-html", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filename } = req.query as Record<string, string>;
      if (!userId || !chatId) return res.status(400).send("missing params");
      const filesDir = getFilesDir(userId, chatId);
      const fname = filename || "index.html";
      const safePath = sanitizeRelPath(fname);
      const filePath = path.join(filesDir, safePath);
      if (!filePath.startsWith(filesDir)) return res.status(403).send("Forbidden");
      if (!fs.existsSync(filePath)) return res.status(404).send("File not found");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(fs.readFileSync(filePath, "utf-8"));
    } catch { res.status(500).send("Error"); }
  });

  // ── Create File ────────────────────────────────────────────────────────────
  app.post("/api/agent4/create-file", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filePath: relPath, content = "" } = req.body as Record<string, string>;
      if (!userId || !chatId || !relPath) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(relPath);
      const fullPath = path.join(filesDir, safePath);
      if (!fullPath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (fs.existsSync(fullPath)) return res.status(409).json({ error: "الملف موجود مسبقاً" });
      ensureDir(path.dirname(fullPath));
      fs.writeFileSync(fullPath, content, "utf-8");
      res.json({ ok: true, path: safePath });
    } catch { res.status(500).json({ error: "Failed to create file" }); }
  });

  // ── Create Folder ──────────────────────────────────────────────────────────
  app.post("/api/agent4/create-folder", (req: Request, res: Response) => {
    try {
      const { userId, chatId, folderPath } = req.body as Record<string, string>;
      if (!userId || !chatId || !folderPath) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(folderPath);
      const fullPath = path.join(filesDir, safePath);
      if (!fullPath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      ensureDir(fullPath);
      res.json({ ok: true, path: safePath });
    } catch { res.status(500).json({ error: "Failed to create folder" }); }
  });

  // ── Rename File or Folder ──────────────────────────────────────────────────
  app.post("/api/agent4/rename", (req: Request, res: Response) => {
    try {
      const { userId, chatId, oldPath, newPath } = req.body as Record<string, string>;
      if (!userId || !chatId || !oldPath || !newPath) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safeOld = sanitizeRelPath(oldPath);
      const safeNew = sanitizeRelPath(newPath);
      const fullOld = path.join(filesDir, safeOld);
      const fullNew = path.join(filesDir, safeNew);
      if (!fullOld.startsWith(filesDir) || !fullNew.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(fullOld)) return res.status(404).json({ error: "الملف غير موجود" });
      if (fs.existsSync(fullNew)) return res.status(409).json({ error: "الاسم الجديد موجود مسبقاً" });
      ensureDir(path.dirname(fullNew));
      fs.renameSync(fullOld, fullNew);
      res.json({ ok: true, oldPath: safeOld, newPath: safeNew });
    } catch { res.status(500).json({ error: "Failed to rename" }); }
  });

  // ── Move File or Folder ────────────────────────────────────────────────────
  app.post("/api/agent4/move", (req: Request, res: Response) => {
    try {
      const { userId, chatId, sourcePath, destPath } = req.body as Record<string, string>;
      if (!userId || !chatId || !sourcePath || !destPath) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safeSrc = sanitizeRelPath(sourcePath);
      const safeDest = sanitizeRelPath(destPath);
      const fullSrc = path.join(filesDir, safeSrc);
      let fullDest = path.join(filesDir, safeDest);
      if (!fullSrc.startsWith(filesDir) || !fullDest.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(fullSrc)) return res.status(404).json({ error: "المصدر غير موجود" });
      // If dest is a directory, move inside it
      if (fs.existsSync(fullDest) && fs.statSync(fullDest).isDirectory()) {
        fullDest = path.join(fullDest, path.basename(fullSrc));
      }
      ensureDir(path.dirname(fullDest));
      fs.renameSync(fullSrc, fullDest);
      res.json({ ok: true, from: safeSrc, to: path.relative(filesDir, fullDest).replace(/\\/g, "/") });
    } catch { res.status(500).json({ error: "Failed to move" }); }
  });

  // ── Copy File ──────────────────────────────────────────────────────────────
  app.post("/api/agent4/copy", (req: Request, res: Response) => {
    try {
      const { userId, chatId, sourcePath, destPath } = req.body as Record<string, string>;
      if (!userId || !chatId || !sourcePath || !destPath) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const safeSrc = sanitizeRelPath(sourcePath);
      const safeDest = sanitizeRelPath(destPath);
      const fullSrc = path.join(filesDir, safeSrc);
      const fullDest = path.join(filesDir, safeDest);
      if (!fullSrc.startsWith(filesDir) || !fullDest.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(fullSrc)) return res.status(404).json({ error: "الملف غير موجود" });
      if (fs.existsSync(fullDest)) return res.status(409).json({ error: "الوجهة موجودة مسبقاً" });
      ensureDir(path.dirname(fullDest));
      const stat = fs.statSync(fullSrc);
      if (stat.isDirectory()) {
        fs.cpSync(fullSrc, fullDest, { recursive: true });
      } else {
        fs.copyFileSync(fullSrc, fullDest);
      }
      res.json({ ok: true, from: safeSrc, to: safeDest });
    } catch { res.status(500).json({ error: "Failed to copy" }); }
  });

  // ── Execute Terminal Command in Project ────────────────────────────────────
  // Streams output via polling (stored in runProcesses with exec: true)
  app.post("/api/agent4/exec", async (req: Request, res: Response) => {
    try {
      const { userId, chatId, command } = req.body as Record<string, string>;
      if (!userId || !chatId || !command) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      ensureDir(filesDir);
      const runKey = `${userId}:${chatId}`;

      // قتل أي عملية سابقة بشكل كامل
      const existing = runProcesses.get(runKey);
      if (existing) { await killRunProcess(existing); }

      const output: string[] = [];
      const runEntry: RunProcess = {
        process: null, output, started: Date.now(),
        stopped: false, phase: "running", filesDir,
      };
      runProcesses.set(runKey, runEntry);

      const log = (line: string) => {
        runEntry.output.push(line);
        if (runEntry.output.length > 2000) runEntry.output.shift();
      };

      res.json({ ok: true });

      log(`$ ${command}`);
      log("─".repeat(40));

      // ── بيئة معزولة — لا تتسرب secrets أو توكنات المشروع الأساسي ──
      const execSafeEnv: Record<string, string> = {
        PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/home/runner/.nix-profile/bin",
        HOME: process.env.HOME || "/root",
        TERM: "xterm-256color",
        LANG: process.env.LANG || "en_US.UTF-8",
        SHELL: "/bin/bash",
        TMPDIR: "/tmp",
        NODE_ENV: "development",
        FORCE_COLOR: "0",
        PYTHONUNBUFFERED: "1",
        NO_UPDATE_NOTIFIER: "1",
        npm_config_yes: "true",
        npm_config_loglevel: "error",
      };
      if (process.env.npm_config_prefix) execSafeEnv.npm_config_prefix = process.env.npm_config_prefix;
      if (process.env.npm_config_cache)  execSafeEnv.npm_config_cache  = process.env.npm_config_cache;
      if (process.env.PYTHONPATH)        execSafeEnv.PYTHONPATH        = process.env.PYTHONPATH;
      // متغيرات المشروع من Config.json فقط — لا env vars المشروع الأساسي
      const execProjectEnv = loadProjectEnv(filesDir);
      const execFinalEnv: Record<string, string> = { ...execSafeEnv, ...execProjectEnv };

      const proc = spawn("sh", ["-c", command], {
        cwd: filesDir,
        env: execFinalEnv,
        shell: false,
        detached: true,
      });
      

      runEntry.process = proc;
      proc.stdout?.setEncoding("utf8");
      proc.stderr?.setEncoding("utf8");

      proc.stdout?.on("data", (d: string) => {
        const lines = d.split("\n");
        lines.forEach(l => { if (l.trim() !== "" || lines.length === 1) log(l.trimEnd()); });
        if (!runEntry.port) {
          for (const line of lines) {
            if (/مشغول|busy|EADDRINUSE|already in use|in use|occupied|taken/i.test(line)) continue;
            const portMatch = line.match(/(?:port|listening|running|started|on|منفذ)[^\d]*:?\s*(\d{4,5})/i);
            if (portMatch) {
              const p = parseInt(portMatch[1]);
              if (p > 1000 && p < 65535) { runEntry.port = p; log(`\n🌐 يستمع على المنفذ ${p}`); break; }
            }
          }
        }
      });
      proc.stderr?.on("data", (d: string) => {
        d.split("\n").forEach(l => { if (l.trim()) log(`⚠️ ${l.trimEnd()}`); });
      });
      setTimeout(async () => {
        if (!runEntry.port && !runEntry.stopped) {
          const p = await scanForOpenPort(8080, 8300);
          if (p && !runEntry.port) { runEntry.port = p; log(`\n🔍 تم اكتشاف المنفذ تلقائياً: ${p}`); }
        }
      }, 5000);
      proc.on("exit", (code) => {
        log("─".repeat(40));
        log(code === 0 ? "✅ تم بنجاح" : `❌ انتهى بكود خطأ: ${code}`);
        runEntry.phase = code === 0 ? "done" : "error";
        runEntry.stopped = true;
      });
      proc.on("error", (err) => {
        log(`❌ ${err.message}`);
        runEntry.phase = "error"; runEntry.stopped = true;
      });

      setTimeout(() => {
        if (!runEntry.stopped) {
          try { proc.kill("SIGTERM"); } catch {}
          log("⏰ تم إيقاف الأمر تلقائياً (10 دقائق)");
          runEntry.stopped = true;
        }
      }, 10 * 60 * 1000);

    } catch { res.status(500).json({ error: "Failed to exec command" }); }
  });

  // ── Install Packages ───────────────────────────────────────────────────────
  app.post("/api/agent4/install", (req: Request, res: Response) => {
    try {
      const { userId, chatId, packages, manager = "npm" } = req.body as { userId: string; chatId: string; packages: string[]; manager?: string };
      if (!userId || !chatId || !packages?.length) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      ensureDir(filesDir);
      const runKey = `${userId}:${chatId}`;

      const existing = runProcesses.get(runKey);
      if (existing && !existing.stopped) {
        try { existing.process?.kill("SIGTERM"); } catch {}
      }

      const output: string[] = [];
      const runEntry: RunProcess = { process: null, output, started: Date.now(), stopped: false, phase: "installing" };
      runProcesses.set(runKey, runEntry);

      const log = (line: string) => {
        runEntry.output.push(line);
        if (runEntry.output.length > 2000) runEntry.output.shift();
      };

      res.json({ ok: true });

      const mgr = ["npm", "pip", "pip3", "yarn", "pnpm"].includes(manager) ? manager : "npm";
      const args = mgr === "npm" ? ["install", ...packages] : mgr === "yarn" ? ["add", ...packages] : mgr === "pnpm" ? ["add", ...packages] : ["install", ...packages];

      log(`📦 جاري تثبيت: ${packages.join(", ")} باستخدام ${mgr}...`);
      log("─".repeat(40));

      const proc = spawn(mgr, args, {
        cwd: filesDir,
        env: {
          PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/home/runner/.nix-profile/bin",
          HOME: process.env.HOME || "/root",
          TERM: "xterm",
          LANG: "en_US.UTF-8",
          NODE_ENV: "production",
          FORCE_COLOR: "0",
          NO_UPDATE_NOTIFIER: "1",
          npm_config_yes: "true",
          npm_config_loglevel: "error",
          ...(process.env.npm_config_cache  ? { npm_config_cache:  process.env.npm_config_cache  } : {}),
          ...(process.env.npm_config_prefix ? { npm_config_prefix: process.env.npm_config_prefix } : {}),
          ...(process.env.PYTHONPATH        ? { PYTHONPATH:        process.env.PYTHONPATH        } : {}),
        },
        shell: process.platform === "win32",
      });

      runEntry.process = proc;
      proc.stdout?.setEncoding("utf8");
      proc.stderr?.setEncoding("utf8");
      proc.stdout?.on("data", (d: string) => { d.split("\n").filter(l => l.trim()).forEach(l => log(l.trimEnd())); });
      proc.stderr?.on("data", (d: string) => { d.split("\n").filter(l => l.trim()).forEach(l => log(`⚠️ ${l.trimEnd()}`)); });
      proc.on("exit", (code) => {
        log("─".repeat(40));
        log(code === 0 ? `✅ تم تثبيت ${packages.join(", ")} بنجاح` : `❌ فشل التثبيت (كود: ${code})`);
        runEntry.phase = code === 0 ? "done" : "error"; runEntry.stopped = true;
      });
      proc.on("error", (err) => {
        log(`❌ ${err.message}`); runEntry.phase = "error"; runEntry.stopped = true;
      });

    } catch { res.status(500).json({ error: "Failed to install" }); }
  });

  // ── Run with Manual Entry Point ────────────────────────────────────────────
  app.post("/api/agent4/run-entry", async (req: Request, res: Response) => {
    try {
      const { userId, chatId, entryFile, cmd, args: customArgs } = req.body as {
        userId: string; chatId: string; entryFile: string; cmd?: string; args?: string[];
      };
      if (!userId || !chatId || !entryFile) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      if (!fs.existsSync(filesDir)) return res.status(400).json({ error: "لا يوجد مشروع" });

      const runKey = `${userId}:${chatId}`;
      const existing = runProcesses.get(runKey);
      if (existing) { await killRunProcess(existing); }

      // تنظيف عمليات شاردة من نفس المجلد
      try {
        const safeDir = filesDir.replace(/'/g, "\\'");
        execSync(`pkill -f "${safeDir}" 2>/dev/null || true`, { timeout: 3000 });
      } catch {}

      const output: string[] = [];
      const runEntry: RunProcess = { process: null, output, started: Date.now(), stopped: false, phase: "running", filesDir };
      runProcesses.set(runKey, runEntry);

      const log = (line: string) => {
        runEntry.output.push(line);
        if (runEntry.output.length > 2000) runEntry.output.shift();
      };

      res.json({ ok: true });

      // Auto-detect cmd if not provided
      let command = cmd;
      const ext = path.extname(entryFile).toLowerCase();
      if (!command) {
        if (ext === ".py") command = "python3";
        else if (ext === ".js" || ext === ".mjs" || ext === ".cjs") command = "node";
        else if (ext === ".ts") command = "npx ts-node";
        else if (ext === ".rb") command = "ruby";
        else if (ext === ".go") command = "go run";
        else if (ext === ".sh") command = "bash";
        else command = "node";
      }

      const finalArgs = customArgs || [entryFile];
      const cmdParts = command.split(" ");
      const mainCmd = cmdParts[0];
      const cmdArgs = [...cmdParts.slice(1), ...finalArgs];

      log("╔══════════════════════════════════════╗");
      log("║      Agent4 Project Runner           ║");
      log("╚══════════════════════════════════════╝");
      log(`📁 المشروع: ${filesDir}`);
      log(`🚀 تشغيل: ${mainCmd} ${cmdArgs.join(" ")}`);
      log("─".repeat(40));

      const projectEnv = loadProjectEnv(filesDir);
      if (Object.keys(projectEnv).length > 0) {
        log(`🔑 تحميل ${Object.keys(projectEnv).length} متغير من Config.json`);
      }
      log("");

      runEntry.entryFile = entryFile;

      if (ext === ".html") {
        runEntry.htmlFile = entryFile;
        log("✅ ملف HTML جاهز للمعاينة");
        runEntry.phase = "done"; runEntry.stopped = true;
        return;
      }

      // ── بيئة معزولة تماماً عن المشروع الأساسي ──────────────────
      // لا نمرر process.env كاملاً حتى لا تتسرب مفاتيح/توكنات المشروع الأساسي
      const ENTRY_PROTECTED_PORTS = [5000, 3000, 4000];
      const entrySafeEnv: Record<string, string> = {
        PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/home/runner/.nix-profile/bin",
        HOME: process.env.HOME || "/root",
        TERM: "xterm-256color",
        LANG: process.env.LANG || "en_US.UTF-8",
        SHELL: "/bin/bash",
        TMPDIR: "/tmp",
        NODE_ENV: "development",
        FORCE_COLOR: "0",
        PYTHONUNBUFFERED: "1",
        NO_UPDATE_NOTIFIER: "1",
        npm_config_yes: "true",
        npm_config_loglevel: "error",
      };
      if (process.env.npm_config_prefix) entrySafeEnv.npm_config_prefix = process.env.npm_config_prefix;
      if (process.env.npm_config_cache)  entrySafeEnv.npm_config_cache  = process.env.npm_config_cache;
      if (process.env.PYTHONPATH)        entrySafeEnv.PYTHONPATH        = process.env.PYTHONPATH;

      const entryFinalEnv: Record<string, string> = { ...entrySafeEnv, ...projectEnv };
      // تأكد أن المشاريع لا تستخدم المنافذ المحمية
      if (entryFinalEnv.PORT && ENTRY_PROTECTED_PORTS.includes(Number(entryFinalEnv.PORT))) {
        delete entryFinalEnv.PORT;
      }

      const proc = spawn(mainCmd, cmdArgs, {
        cwd: filesDir,
        env: entryFinalEnv,
        shell: false,
        detached: true,
      });

      runEntry.process = proc;
      proc.stdout?.setEncoding("utf8");
      proc.stderr?.setEncoding("utf8");

      proc.stdout?.on("data", (d: string) => {
        const lines = d.split("\n");
        lines.forEach(l => { if (l.trim() !== "") log(l.trimEnd()); });
        if (!runEntry.port) {
          for (const line of lines) {
            if (/مشغول|busy|EADDRINUSE|already in use|in use|occupied|taken/i.test(line)) continue;
            const portMatch = line.match(/(?:port|listening|running|started|on|منفذ)[^\d]*:?\s*(\d{4,5})/i);
            if (portMatch) {
              const p = parseInt(portMatch[1]);
              if (p > 1000 && p < 65535) { runEntry.port = p; log(`\n🌐 يستمع على المنفذ ${p}`); break; }
            }
          }
        }
      });
      proc.stderr?.on("data", (d: string) => {
        d.split("\n").forEach(l => { if (l.trim()) log(`⚠️ ${l.trimEnd()}`); });
      });
      setTimeout(async () => {
        if (!runEntry.port && !runEntry.stopped) {
          const p = await scanForOpenPort(8080, 8300);
          if (p && !runEntry.port) { runEntry.port = p; log(`\n🔍 تم اكتشاف المنفذ تلقائياً: ${p}`); }
        }
      }, 5000);
      proc.on("exit", (code, signal) => {
        log("─".repeat(40));
        if (code === 0 || signal === "SIGTERM" || signal === "SIGKILL") log(`⏹️ انتهى ${code === 0 ? "بنجاح" : "بإيقاف يدوي"}`);
        else { log(`❌ انتهى بخطأ (كود: ${code})`); log("💡 أرسل الخطأ لـ Agent 4 لإصلاحه"); }
        runEntry.phase = "done"; runEntry.stopped = true;
      });
      proc.on("error", (err) => {
        log(`❌ خطأ: ${err.message}`);
        if (err.message.includes("ENOENT")) log(`💡 تأكد من تثبيت: ${mainCmd}`);
        runEntry.phase = "error"; runEntry.stopped = true;
      });

      setTimeout(() => {
        if (!runEntry.stopped) {
          killRunProcess(runEntry);
          log("⏰ تم الإيقاف التلقائي (10 دقائق)");
        }
      }, 10 * 60 * 1000);

    } catch { res.status(500).json({ error: "Failed to run" }); }
  });

  // ── Get File/Folder Info ───────────────────────────────────────────────────
  app.get("/api/agent4/file-info", (req: Request, res: Response) => {
    try {
      const { userId, chatId, filePath: relPath } = req.query as Record<string, string>;
      if (!userId || !chatId || !relPath) return res.status(400).json({ error: "missing params" });
      const filesDir = getFilesDir(userId, chatId);
      const safePath = sanitizeRelPath(relPath);
      const fullPath = path.join(filesDir, safePath);
      if (!fullPath.startsWith(filesDir)) return res.status(403).json({ error: "Forbidden" });
      if (!fs.existsSync(fullPath)) return res.status(404).json({ error: "غير موجود" });
      const stat = fs.statSync(fullPath);
      res.json({
        path: safePath,
        isDir: stat.isDirectory(),
        size: stat.size,
        modified: stat.mtimeMs,
        ext: path.extname(fullPath).slice(1),
      });
    } catch { res.status(500).json({ error: "Failed to get info" }); }
  });

  // ── Bulk Delete ────────────────────────────────────────────────────────────
  app.post("/api/agent4/bulk-delete", (req: Request, res: Response) => {
    try {
      const { userId, chatId, paths } = req.body as { userId: string; chatId: string; paths: string[] };
      if (!userId || !chatId || !Array.isArray(paths)) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const deleted: string[] = [];
      const errors: string[] = [];
      for (const p of paths) {
        try {
          const safePath = sanitizeRelPath(p);
          const fullPath = path.join(filesDir, safePath);
          if (!fullPath.startsWith(filesDir)) continue;
          if (fs.existsSync(fullPath)) {
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) fs.rmSync(fullPath, { recursive: true, force: true });
            else fs.unlinkSync(fullPath);
            deleted.push(safePath);
          }
        } catch (e: any) { errors.push(`${p}: ${e.message}`); }
      }
      res.json({ ok: true, deleted, errors });
    } catch { res.status(500).json({ error: "Failed to bulk delete" }); }
  });

  // ── Search in Files ────────────────────────────────────────────────────────
  app.post("/api/agent4/search", (req: Request, res: Response) => {
    try {
      const { userId, chatId, query, caseSensitive = false } = req.body as {
        userId: string; chatId: string; query: string; caseSensitive?: boolean;
      };
      if (!userId || !chatId || !query) return res.status(400).json({ error: "missing fields" });
      const filesDir = getFilesDir(userId, chatId);
      const results: { file: string; line: number; content: string }[] = [];
      const allFiles = listFilesRecursive(filesDir).filter(f => !f.isDir);
      const searchQuery = caseSensitive ? query : query.toLowerCase();

      for (const f of allFiles.slice(0, 100)) {
        try {
          const content = fs.readFileSync(path.join(filesDir, f.relativePath), "utf-8");
          const lines = content.split("\n");
          lines.forEach((line, idx) => {
            const haystack = caseSensitive ? line : line.toLowerCase();
            if (haystack.includes(searchQuery)) {
              results.push({ file: f.relativePath, line: idx + 1, content: line.trim().slice(0, 200) });
            }
          });
        } catch {}
        if (results.length >= 200) break;
      }
      res.json({ results, total: results.length });
    } catch { res.status(500).json({ error: "Failed to search" }); }
  });

  // ── Get Project Stats ──────────────────────────────────────────────────────
  app.get("/api/agent4/stats/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const filesDir = getFilesDir(userId, chatId);
      const allFiles = listFilesRecursive(filesDir).filter(f => !f.isDir);
      const totalSize = allFiles.reduce((s, f) => s + f.size, 0);
      const totalLines = allFiles.reduce((s, f) => s + f.lines, 0);
      const byExt: Record<string, number> = {};
      for (const f of allFiles) { byExt[f.ext || "other"] = (byExt[f.ext || "other"] || 0) + 1; }
      res.json({ fileCount: allFiles.length, totalSize, totalLines, byExt });
    } catch { res.status(500).json({ error: "Failed to get stats" }); }
  });

  // ── DroxDB: Get all data + stats ──────────────────────────────────────────
  app.get("/api/agent4/droxdb/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const data = readDroxDb(userId, chatId);
      const stats = getDroxDbStats(userId, chatId);
      res.json({ data, stats, ok: true });
    } catch { res.status(500).json({ error: "DroxDB read error" }); }
  });

  // ── DroxDB: Get single key ─────────────────────────────────────────────────
  app.get("/api/agent4/droxdb/:userId/:chatId/get", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const { key } = req.query as { key: string };
      if (!key) return res.status(400).json({ error: "key required" });
      const data = readDroxDb(userId, chatId);
      const value = data[key] !== undefined ? data[key] : null;
      res.json({ key, value, ok: true });
    } catch { res.status(500).json({ error: "DroxDB get error" }); }
  });

  // ── DroxDB: Stats ──────────────────────────────────────────────────────────
  app.get("/api/agent4/droxdb/:userId/:chatId/stats", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      res.json({ ...getDroxDbStats(userId, chatId), ok: true });
    } catch { res.status(500).json({ error: "DroxDB stats error" }); }
  });

  // ── DroxDB: Set key ────────────────────────────────────────────────────────
  app.post("/api/agent4/droxdb/:userId/:chatId/set", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const { key, value } = req.body as { key: string; value: any };
      if (!key) return res.status(400).json({ error: "key required" });
      const data = readDroxDb(userId, chatId);
      data[key] = value;
      const newJson = JSON.stringify(data, null, 2);
      if (Buffer.byteLength(newJson, "utf-8") > DROX_DB_QUOTA) {
        return res.status(413).json({ error: "تجاوزت سعة 150MB المخصصة لـ DroxDB", quota: true });
      }
      writeDroxDb(userId, chatId, data);
      res.json({ ok: true, key, size: getDroxDbSize(userId, chatId) });
    } catch { res.status(500).json({ error: "DroxDB set error" }); }
  });

  // ── DroxDB: Delete key ─────────────────────────────────────────────────────
  app.delete("/api/agent4/droxdb/:userId/:chatId/del", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const { key } = req.body as { key: string };
      if (!key) return res.status(400).json({ error: "key required" });
      const data = readDroxDb(userId, chatId);
      const existed = key in data;
      delete data[key];
      writeDroxDb(userId, chatId, data);
      res.json({ ok: true, key, existed });
    } catch { res.status(500).json({ error: "DroxDB del error" }); }
  });

  // ── DroxDB: Clear all ──────────────────────────────────────────────────────
  app.delete("/api/agent4/droxdb/:userId/:chatId/clear", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      writeDroxDb(userId, chatId, {});
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "DroxDB clear error" }); }
  });

  // ── Download Project as Zip ────────────────────────────────────────────────
  // query param: ?clean=true  → يستثني ملفات التثبيت الثقيلة وملفات التخزين
  //              ?clean=false → التحميل الكامل (مع package-lock وما شابه)
  app.get("/api/agent4/download-zip/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const clean = req.query.clean !== "false"; // افتراضي: نظيف
      const filesDir = getFilesDir(userId, chatId);
      if (!fs.existsSync(filesDir)) return res.status(404).json({ error: "لا يوجد مشروع" });

      const label = clean ? "clean" : "full";
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="project-${label}-${chatId.slice(0, 8)}.zip"`);

      const archiver = require("archiver");
      const archive = archiver("zip", { zlib: { level: 6 } });
      archive.on("error", (err: Error) => { console.error("[zip]", err); });
      archive.pipe(res);

      // الملفات المستثناة دائماً (في كلا الوضعين)
      const alwaysIgnore = [
        "node_modules/**",
        "__pycache__/**",
        ".git/**",
        "Config.json",        // مفاتيح سرية داخلية
        "**/.DS_Store",
        "**/Thumbs.db",
      ];

      // الملفات المستثناة في وضع "التحميل النظيف" فقط
      const cleanIgnore = [
        "package-lock.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "bun.lockb",
        "database.json",      // قاعدة بيانات DroxDB
        "droxdb.js",          // ملف التخزين
        "logs/**",
        "*.log",
        ".env",
        ".env.*",
        "dist/**",
        "build/**",
        ".cache/**",
      ];

      archive.glob("**/*", {
        cwd: filesDir,
        dot: true,
        ignore: clean ? [...alwaysIgnore, ...cleanIgnore] : alwaysIgnore,
      });
      archive.finalize();
    } catch { res.status(500).json({ error: "Failed to create zip" }); }
  });

  // ── Background Build: Start ────────────────────────────────────────────────
  // البناء يصير على السيرفر كاملاً — يكمل حتى لو المستخدم خرج من المتصفح
  app.post("/api/agent4/background-build", async (req: Request, res: Response) => {
    try {
      const { userId, chatId, messages, includeFiles } = req.body as {
        userId: string; chatId: string;
        messages: ApiMessage[]; includeFiles?: boolean;
      };
      if (!userId || !chatId || !messages?.length) {
        return res.status(400).json({ error: "missing fields" });
      }

      const jobId = `bg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const job: BackgroundBuildJob = {
        jobId, userId, chatId,
        status: "pending",
        started: Date.now(),
        log: [],
        filesCreated: [],
        aiResponse: "",
      };
      backgroundBuilds.set(jobId, job);

      // Persist job to disk so it survives server restarts
      const chatDir = getChatDir(userId, chatId);
      ensureDir(chatDir);
      const jobFile = path.join(chatDir, `build_${jobId}.json`);

      const saveJob = () => {
        try { fs.writeFileSync(jobFile, JSON.stringify({ jobId, status: job.status, started: job.started, finished: job.finished, filesCreated: job.filesCreated, log: job.log.slice(-100), error: job.error }, null, 2)); } catch {}
      };

      res.json({ ok: true, jobId });

      // Run build asynchronously — continues even if client disconnects
      (async () => {
        job.status = "running";
        bgLog(job, "🚀 بدأ البناء في الخلفية...");
        saveJob();

        try {
          const filesDir = getFilesDir(userId, chatId);
          const systemPrompt = buildSystemPrompt(includeFiles ? filesDir : "");

          const model = AI.model;

          const payload: ApiMessage[] = [
            { role: "system", content: systemPrompt },
            ...messages.slice(-14),
          ];

          bgLog(job, "🤖 جاري استدعاء الذكاء الاصطناعي...");
          saveJob();

          // Stream the AI response with auto-continue (never cuts off large projects)
          bgLog(job, "⏳ جاري التوليد...");
          let fullText = await fetchWithAutoContinue(payload, model, (delta) => {
            if (delta.startsWith("\n⚡")) bgLog(job, delta.trim());
          });

          fullText = cleanAIResponse(fullText);
          job.aiResponse = fullText;

          bgLog(job, "✅ اكتمل رد الذكاء الاصطناعي. جاري استخراج الملفات...");
          saveJob();

          // Parse code blocks from the response
          const blocks = parseCodeBlocksServerSide(fullText);
          bgLog(job, `📦 تم اكتشاف ${blocks.length} ملف في الرد`);

          ensureDir(filesDir);

          // Inject droxdb.js if needed
          const usesDrox = fullText.includes("require('./droxdb')") || fullText.includes("require('../droxdb')") ||
                           fullText.includes("require('../../droxdb')") || fullText.includes("require('../../../droxdb')");
          if (usesDrox) {
            const droxPath = path.join(filesDir, "droxdb.js");
            if (!fs.existsSync(droxPath)) {
              fs.writeFileSync(droxPath, DROXDB_CLIENT_JS, "utf-8");
              bgLog(job, "💾 تم حقن droxdb.js تلقائياً");
            }
          }

          // Save each file
          for (const block of blocks) {
            try {
              const safePath = sanitizeRelPath(block.filename);
              const targetPath = path.join(filesDir, safePath);

              // Skip partial overwrites
              if (fs.existsSync(targetPath)) {
                const existingLines = fs.readFileSync(targetPath, "utf-8").split("\n").length;
                const newLines = block.code.split("\n").length;
                if (existingLines > 150 && newLines < existingLines * 0.4) {
                  bgLog(job, `⚠️ تخطي ${safePath} (كتابة جزئية محتملة: ${existingLines} → ${newLines} سطر)`);
                  continue;
                }
              }

              ensureDir(path.dirname(targetPath));
              const isJson = safePath.endsWith(".json");
              const content = isJson ? sanitizeJsonContent(block.code) : block.code;
              fs.writeFileSync(targetPath, content, "utf-8");
              job.filesCreated.push(safePath);
              bgLog(job, `✅ حُفظ: ${safePath} (${block.code.split("\n").length} سطر)`);
            } catch (e: any) {
              bgLog(job, `❌ فشل حفظ ${block.filename}: ${e.message}`);
            }
          }

          bgLog(job, "");
          bgLog(job, `╔══════════════════════════════════╗`);
          bgLog(job, `║  ✅ اكتمل البناء في الخلفية!     ║`);
          bgLog(job, `╚══════════════════════════════════╝`);
          bgLog(job, `📁 الملفات المُنشأة: ${job.filesCreated.length}`);
          job.filesCreated.forEach(f => bgLog(job, `   • ${f}`));

          job.status = "done";
          job.finished = Date.now();
          saveJob();

        } catch (err: any) {
          job.status = "error";
          job.error = err?.message || "Unknown error";
          job.finished = Date.now();
          bgLog(job, `❌ خطأ: ${job.error}`);
          saveJob();
          console.error("[background-build]", err);
        }
      })();

    } catch (err) {
      console.error("[background-build start]", err);
      res.status(500).json({ error: "Failed to start background build" });
    }
  });

  // ── Background Build: Status ───────────────────────────────────────────────
  app.get("/api/agent4/background-build/:userId/:chatId/:jobId", (req: Request, res: Response) => {
    try {
      const { userId, chatId, jobId } = req.params;
      let job = backgroundBuilds.get(jobId);

      // If not in memory, try to load from disk (after server restart)
      if (!job) {
        const jobFile = path.join(getChatDir(userId, chatId), `build_${jobId}.json`);
        if (fs.existsSync(jobFile)) {
          const saved = readJsonSafe(jobFile, null as any);
          if (saved) {
            res.json({
              jobId: saved.jobId,
              status: saved.status,
              log: saved.log || [],
              filesCreated: saved.filesCreated || [],
              started: saved.started,
              finished: saved.finished,
              error: saved.error,
              aiResponse: "",
            });
            return;
          }
        }
        return res.status(404).json({ error: "Job not found" });
      }

      res.json({
        jobId: job.jobId,
        status: job.status,
        log: job.log,
        filesCreated: job.filesCreated,
        started: job.started,
        finished: job.finished,
        error: job.error,
        aiResponse: job.status === "done" ? job.aiResponse : "",
      });
    } catch { res.status(500).json({ error: "Failed to get build status" }); }
  });

  // ── Background Build: List Jobs for Chat ───────────────────────────────────
  app.get("/api/agent4/background-builds/:userId/:chatId", (req: Request, res: Response) => {
    try {
      const { userId, chatId } = req.params;
      const jobs: any[] = [];

      // From memory
      for (const [, job] of backgroundBuilds) {
        if (job.userId === userId && job.chatId === chatId) {
          jobs.push({ jobId: job.jobId, status: job.status, started: job.started, finished: job.finished, filesCreated: job.filesCreated.length });
        }
      }

      // From disk (for completed jobs after restart)
      const chatDir = getChatDir(userId, chatId);
      if (fs.existsSync(chatDir)) {
        for (const f of fs.readdirSync(chatDir)) {
          if (!f.startsWith("build_") || !f.endsWith(".json")) continue;
          const jobId = f.replace("build_", "").replace(".json", "");
          if (jobs.some(j => j.jobId === jobId)) continue; // already in memory
          const saved = readJsonSafe(path.join(chatDir, f), null as any);
          if (saved) jobs.push({ jobId: saved.jobId, status: saved.status, started: saved.started, finished: saved.finished, filesCreated: (saved.filesCreated || []).length });
        }
      }

      jobs.sort((a, b) => (b.started || 0) - (a.started || 0));
      res.json({ jobs });
    } catch { res.status(500).json({ error: "Failed to list builds" }); }
  });

  // ── Real Screenshot via Puppeteer ──────────────────────────────────────────
  app.post("/api/agent4/screenshot", async (req: Request, res: Response) => {
    const { userId, chatId, port } = req.body;
    if (!userId || !chatId || !port) return res.status(400).json({ error: "missing params" });

    let browser: any = null;
    try {
      const puppeteer = require("puppeteer");
      browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-accelerated-2d-canvas",
          "--disable-gpu",
          "--window-size=1280,800",
        ],
      });

      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 });

      // Try to load the page with a timeout
      try {
        await page.goto(`http://localhost:${port}`, {
          waitUntil: "networkidle2",
          timeout: 15000,
        });
      } catch {
        // Fallback: just wait for load event
        await page.goto(`http://localhost:${port}`, {
          waitUntil: "load",
          timeout: 10000,
        });
      }

      // Wait a bit more for any animations/renders
      await new Promise(r => setTimeout(r, 800));

      const screenshotBuf = await page.screenshot({
        type: "png",
        fullPage: false,
        clip: { x: 0, y: 0, width: 1280, height: 800 },
      });

      await browser.close();

      const base64 = screenshotBuf.toString("base64");
      return res.json({ success: true, base64, mime: "image/png" });
    } catch (err: any) {
      if (browser) try { await browser.close(); } catch {}
      console.error("[screenshot]", err?.message);
      return res.status(500).json({ error: err?.message || "screenshot failed" });
    }
  });
}
