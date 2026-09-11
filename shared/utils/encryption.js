import crypto from "crypto";
const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
let encryptionKey = null;
function getKey() {
    if (encryptionKey)
        return encryptionKey;
    const key = process.env.RESPONSE_ENCRYPTION_KEY;
    if (!key) {
        throw new Error("RESPONSE_ENCRYPTION_KEY is not set in environment");
    }
    encryptionKey = Buffer.from(key.padEnd(KEY_LENGTH).slice(0, KEY_LENGTH));
    return encryptionKey;
}
export function encrypt(data) {
    if (process.env.NODE_ENV !== "production")
        return JSON.stringify(data);
    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const text = JSON.stringify(data);
    let encrypted = cipher.update(text, "utf-8", "hex");
    encrypted += cipher.final("hex");
    const authTag = cipher.getAuthTag().toString("hex");
    return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}
export function decrypt(encoded) {
    const parts = encoded.split(":");
    if (parts.length !== 3)
        throw new Error("Invalid encrypted format");
    const [ivHex, tagHex, payload] = parts;
    const key = getKey();
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(tagHex, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(payload, "hex", "utf-8");
    decrypted += decipher.final("utf-8");
    return JSON.parse(decrypted);
}
export function generateEncryptionKey() {
    return crypto.randomBytes(KEY_LENGTH).toString("hex");
}
export function resetKeyCache() {
    encryptionKey = null;
}
