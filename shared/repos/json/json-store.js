import fs from "fs";
import path from "path";
import { LRUCache } from "lru-cache";
import { getLogger } from "../../log/index.js";
const log = getLogger();
const fileMutexes = new Map();
async function withMutex(filePath, fn) {
    const prev = fileMutexes.get(filePath) ?? Promise.resolve();
    const next = prev.then(fn).finally(() => {
        if (fileMutexes.get(filePath) === next)
            fileMutexes.delete(filePath);
    });
    fileMutexes.set(filePath, next);
    return next;
}
export class JsonStore {
    filePath;
    defaultValue;
    options;
    cache;
    constructor(filePath, defaultValue, options = {}) {
        this.filePath = filePath;
        this.defaultValue = defaultValue;
        this.options = options;
        this.cache = new LRUCache({
            max: options.max ?? 500,
            ttl: options.ttlMs ?? 30000,
        });
    }
    ensureDir() {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }
    async read() {
        const key = "__root__";
        const cached = this.cache.get(key);
        if (cached !== undefined)
            return cached;
        return withMutex(this.filePath, async () => {
            if (!fs.existsSync(this.filePath)) {
                this.cache.set(key, this.defaultValue);
                return this.defaultValue;
            }
            try {
                const raw = fs.readFileSync(this.filePath, "utf-8");
                const parsed = JSON.parse(raw);
                this.cache.set(key, parsed);
                return parsed;
            }
            catch (err) {
                log.error({ err, file: this.filePath }, "json_read_error");
                this.cache.set(key, this.defaultValue);
                return this.defaultValue;
            }
        });
    }
    async write(data) {
        const key = "__root__";
        this.cache.set(key, data);
        return withMutex(this.filePath, async () => {
            this.ensureDir();
            const tmp = `${this.filePath}.tmp`;
            fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
            fs.renameSync(tmp, this.filePath);
        });
    }
    async mutate(fn) {
        const data = await this.read();
        const updated = fn(data);
        await this.write(updated);
        return updated;
    }
    invalidate() {
        this.cache.clear();
    }
}
