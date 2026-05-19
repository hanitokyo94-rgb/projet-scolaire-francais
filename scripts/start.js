#!/usr/bin/env node
import { register } from 'module';
import { pathToFileURL } from 'node:url';
import { existsSync, readFileSync, rmSync } from 'fs';
import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const envPath = path.resolve(__dirname, '.env');
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function buildProject() {
  console.log('[Startup] Building project...');
  const distPath = path.resolve(__dirname, 'dist');
  if (existsSync(distPath)) {
    rmSync(distPath, { recursive: true, force: true });
    console.log('[Startup] Removed old dist folder.');
  }
  try {
    execSync('npm run build', { stdio: 'inherit', cwd: __dirname, env: process.env });
    console.log('[Startup] Build completed successfully.');
  } catch (err) {
    console.error('[Startup] Build failed:', err);
    process.exit(1);
  }
}

loadEnv();

buildProject();

try {
  register('tsx/esm', pathToFileURL('./'));
} catch (e) {
  try {
    register('tsx', pathToFileURL('./'));
  } catch (e2) {
    console.log('Loader registration failed');
  }
}

import('./server/index.ts').catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
