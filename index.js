import { execSync, spawn, execFileSync } from "child_process";
import { existsSync, rmSync, copyFileSync } from "fs";
import { resolve, parse } from "path";
import { createInterface } from "readline";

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

function checkDeps() {
  const nm = resolve(ROOT, "node_modules");
  if (!existsSync(nm)) {
    console.log("[bootstrap] node_modules missing — installing ...");
    execSync("npm install", { cwd: ROOT, stdio: "inherit" });
  }
}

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
  try {
    const behind = execSync("git rev-list --count HEAD..origin/main 2>/dev/null", { cwd: ROOT, encoding: "utf-8" }).trim();
    if (parseInt(behind) > 0) {
      console.log(`[bootstrap] ⚠  repo is ${behind} commit(s) behind origin/main — consider 'git pull'`);
    }
  } catch { /* not a git repo or no remote */ }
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
checkDeps();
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
