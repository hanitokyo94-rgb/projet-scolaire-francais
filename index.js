import { execSync, spawn, execFileSync } from "child_process";
import { existsSync, rmSync, copyFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(import.meta.dirname, ".");
const PKG = JSON.parse(existsSync(resolve(ROOT, "package.json"))
  ? execFileSync("node", ["-e", "console.log(JSON.stringify(require('./package.json')))"], { cwd: ROOT, encoding: "utf-8" })
  : "{}");

const BANNER = `
╔══════════════════════════════════════════╗
║        ${PKG.name?.toUpperCase() || "PROJECT"} v${PKG.version || "0.0.0"}${" ".repeat(28 - (PKG.name?.length || 7) - String(PKG.version || "0.0.0").length)}║
║  ${new Date().toISOString()}${" ".repeat(27)}║
╚══════════════════════════════════════════╝
`;

const MAX_RESTARTS = 5;
const RESTART_DELAY = 2000;

let child = null;
let restartCount = 0;
let isShuttingDown = false;

function checkEnv() {
  const env = resolve(ROOT, ".env");
  const example = resolve(ROOT, ".env.example");
  if (!existsSync(env) && existsSync(example)) {
    console.log("[bootstrap] .env not found — copying from .env.example ...");
    copyFileSync(example, env);
  }
}

function checkPort() {
  const port = parseInt(process.env.PORT || "1096", 10);
  try {
    const used = execSync(`ss -tlnp "sport = :${port}" 2>/dev/null | grep -q LISTEN && echo "used" || echo "free"`, { encoding: "utf-8" }).trim();
    if (used === "used") {
      const fallback = port + 1;
      console.log(`[bootstrap] port ${port} in use — trying ${fallback}`);
      process.env.PORT = String(fallback);
    }
  } catch { /* ss not available, skip check */ }
}

function checkGit() {
  const gitDir = resolve(ROOT, ".git");
  const username = process.env.GIT_USERNAME;
  const token = process.env.GIT_ACCESS_TOKEN;
  const branch = process.env.BRANCH || process.env.INSTALL_BRANCH || "main";
  const rawRepo = process.env.GIT_ADDRESS || "https://github.com/KTAI-Official/dorx-agent-discord.git";
  const repo = rawRepo.replace(/\.git$/, "") + ".git";

  let authUrl = repo;
  if (username && token && authUrl.startsWith("https://")) {
    authUrl = `https://${encodeURIComponent(username)}:${encodeURIComponent(token)}@${authUrl.replace("https://", "")}`;
  }

  // 1. If .git folder does NOT exist, self-bootstrap a lightweight shallow git repo directly on server!
  if (!existsSync(gitDir)) {
    console.log("[bootstrap] 🚀 Initializing lightweight Git repository on server (depth=1)...");
    try {
      execSync("git init", { cwd: ROOT, stdio: "pipe" });
      execSync(`git remote add origin ${authUrl}`, { cwd: ROOT, stdio: "pipe" });
      console.log(`[bootstrap] 📥 Fetching latest commit from origin/${branch}...`);
      execSync(`git fetch --depth=1 origin ${branch}`, { cwd: ROOT, stdio: "inherit" });
      execSync(`git reset --hard origin/${branch}`, { cwd: ROOT, stdio: "inherit" });
      execSync(`git branch -M ${branch}`, { cwd: ROOT, stdio: "pipe" });
      execSync(`git branch -u origin/${branch} ${branch}`, { cwd: ROOT, stdio: "pipe" });
      console.log(`[bootstrap] ✅ Git successfully initialized! .git directory is now active.`);
    } catch (err) {
      console.error("[bootstrap] ⚠ Git auto-init failed:", err.message);
    }
    return;
  }

  // 2. If .git exists, ensure remote has credentials and pull updates
  try {
    if (username && token) {
      try {
        execSync(`git config credential.helper store`, { cwd: ROOT, stdio: "pipe" });
        execSync(`git config --global credential.helper store`, { cwd: ROOT, stdio: "pipe" });
      } catch {}
      execSync(`git remote set-url origin ${authUrl}`, { cwd: ROOT, stdio: "pipe" });
    }
    const behind = execSync(`git rev-list --count HEAD..origin/${branch} 2>/dev/null`, { cwd: ROOT, encoding: "utf-8" }).trim();
    if (parseInt(behind) > 0) {
      console.log(`[bootstrap] ⚠ repo is ${behind} commit(s) behind origin/${branch} — pulling updates...`);
      execSync(`git pull origin ${branch}`, { cwd: ROOT, stdio: "inherit" });
    }
  } catch { /* ignore if offline or check fails */ }
}

function clean() {
  const dist = resolve(ROOT, "dist");
  if (existsSync(dist)) {
    console.log("[bootstrap] removing old dist/ ...");
    rmSync(dist, { recursive: true, force: true });
  }
}

function build() {
  console.log("[bootstrap] building project ...");
  execSync("npx tsx scripts/build.ts", { cwd: ROOT, stdio: "inherit" });
}

function start() {
  if (isShuttingDown) return;

  const isDev = process.env.NODE_ENV !== "production";
  const cmd = isDev ? "npx" : "node";
  const args = isDev ? ["tsx", "server/index.ts"] : ["dist/index.cjs"];

  console.log(`[bootstrap] starting server (${isDev ? "development" : "production"}) ...`);

  child = spawn(cmd, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env } });

  child.on("exit", (code, sig) => {
    child = null;
    if (isShuttingDown) {
      console.log(`[bootstrap] server stopped (signal: ${sig}, code: ${code})`);
      process.exit(code ?? 0);
      return;
    }

    console.log(`[bootstrap] server exited with code ${code}`);

    if (restartCount < MAX_RESTARTS) {
      restartCount++;
      console.log(`[bootstrap] restarting in ${RESTART_DELAY}ms (attempt ${restartCount}/${MAX_RESTARTS}) ...`);
      setTimeout(start, RESTART_DELAY);
    } else {
      console.error("[bootstrap] max restarts reached — giving up");
      process.exit(1);
    }
  });

  child.on("error", (err) => {
    console.error("[bootstrap] failed to start server:", err.message);
    process.exit(1);
  });
}

function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[bootstrap] received ${signal} — shutting down ...`);
  if (child) {
    child.kill(signal);
    setTimeout(() => {
      if (child) child.kill("SIGKILL");
    }, 10000);
  } else {
    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGHUP", () => shutdown("SIGHUP"));

console.log(BANNER);
checkEnv();
checkPort();
checkGit();
clean();

try {
  build();
} catch (err) {
  console.error("[bootstrap] build failed:", err.message);
  process.exit(1);
}

restartCount = 0;
start();
