import fs from "fs";
import path from "path";
const locks = new Map();
function acquireLock(key) {
    let release;
    const lock = new Promise((resolve) => { release = resolve; });
    const prev = locks.get(key) ?? Promise.resolve();
    locks.set(key, prev.then(() => { }));
    return prev;
}
export function readJSON(filePath, fallback) {
    try {
        const data = fs.readFileSync(filePath, "utf-8");
        return JSON.parse(data);
    }
    catch {
        return fallback;
    }
}
export function writeJSON(filePath, data) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir))
        fs.mkdirSync(dir, { recursive: true });
    const tmp = filePath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmp, filePath);
}
export async function mutateJSON(filePath, mutator, fallback) {
    await acquireLock(filePath);
    try {
        const data = readJSON(filePath, fallback);
        const next = mutator(data);
        writeJSON(filePath, next);
        return next;
    }
    finally {
        locks.delete(filePath);
    }
}
export function readJSONAsync(filePath, fallback) {
    return new Promise((resolve) => {
        fs.readFile(filePath, "utf-8", (err, data) => {
            if (err)
                return resolve(fallback);
            try {
                resolve(JSON.parse(data));
            }
            catch {
                resolve(fallback);
            }
        });
    });
}
export function writeJSONAsync(filePath, data) {
    return new Promise((resolve, reject) => {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        const tmp = filePath + ".tmp";
        fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8", (err) => {
            if (err)
                return reject(err);
            fs.rename(tmp, filePath, (e) => e ? reject(e) : resolve());
        });
    });
}
