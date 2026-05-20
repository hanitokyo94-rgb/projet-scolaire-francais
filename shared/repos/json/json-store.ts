import fs from "fs";
import path from "path";
import { LRUCache } from "lru-cache";
import { getLogger } from "../../log/index.js";

const log = getLogger();
const fileMutexes = new Map<string, Promise<unknown>>();

async function withMutex<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
  const prev = fileMutexes.get(filePath) ?? Promise.resolve();
  const next = prev.then(fn).finally(() => {
    if (fileMutexes.get(filePath) === next) fileMutexes.delete(filePath);
  });
  fileMutexes.set(filePath, next);
  return next as Promise<T>;
}

export class JsonStore<T> {
  private cache: LRUCache<string, T>;

  constructor(
    private filePath: string,
    private defaultValue: T,
    private options: { ttlMs?: number; max?: number } = {}
  ) {
    this.cache = new LRUCache({
      max: options.max ?? 500,
      ttl: options.ttlMs ?? 30000,
    });
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async read(): Promise<T> {
    const key = "__root__";
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;

    return withMutex(this.filePath, async () => {
      if (!fs.existsSync(this.filePath)) {
        this.cache.set(key, this.defaultValue);
        return this.defaultValue;
      }
      try {
        const raw = fs.readFileSync(this.filePath, "utf-8");
        const parsed = JSON.parse(raw) as T;
        this.cache.set(key, parsed);
        return parsed;
      } catch (err) {
        log.error({ err, file: this.filePath }, "json_read_error");
        this.cache.set(key, this.defaultValue);
        return this.defaultValue;
      }
    });
  }

  async write(data: T): Promise<void> {
    const key = "__root__";
    this.cache.set(key, data);

    return withMutex(this.filePath, async () => {
      this.ensureDir();
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
      fs.renameSync(tmp, this.filePath);
    });
  }

  async mutate(fn: (data: T) => T): Promise<T> {
    const data = await this.read();
    const updated = fn(data);
    await this.write(updated);
    return updated;
  }

  invalidate(): void {
    this.cache.clear();
  }
}
