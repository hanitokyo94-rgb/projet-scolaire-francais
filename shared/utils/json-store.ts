import fs from "fs";
import path from "path";

const locks = new Map<string, Promise<void>>();

function acquireLock(key: string): Promise<void> {
  let release: () => void;
  const lock = new Promise<void>((resolve) => { release = resolve; });
  const prev = locks.get(key) ?? Promise.resolve();
  locks.set(key, prev.then(() => release!));
  return prev;
}

export function readJSON<T>(filePath: string, fallback: T): T {
  try {
    const data = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(data) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(filePath: string, data: T): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, filePath);
}

export async function mutateJSON<T>(
  filePath: string,
  mutator: (data: T) => T,
  fallback: T
): Promise<T> {
  await acquireLock(filePath);
  try {
    const data = readJSON<T>(filePath, fallback);
    const next = mutator(data);
    writeJSON(filePath, next);
    return next;
  } finally {
    locks.delete(filePath);
  }
}

export function readJSONAsync<T>(filePath: string, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) return resolve(fallback);
      try { resolve(JSON.parse(data)); } catch { resolve(fallback); }
    });
  });
}

export function writeJSONAsync<T>(filePath: string, data: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = filePath + ".tmp";
    fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8", (err) => {
      if (err) return reject(err);
      fs.rename(tmp, filePath, (e) => e ? reject(e) : resolve());
    });
  });
}
