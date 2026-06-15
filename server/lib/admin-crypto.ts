import crypto from "crypto";

// Retrieve key from environment
let encryptionKeyStr = process.env.ADMIN_ENCRYPTION_KEY;
if (!encryptionKeyStr) {
  // Generate a random 32-byte key for runtime fallback
  const tempKey = crypto.randomBytes(32).toString("hex");
  console.warn(
    `\n\x1b[33m[WARNING] ADMIN_ENCRYPTION_KEY is not set in .env!
Generated temporary key: ${tempKey}
Please add this to your .env file:
ADMIN_ENCRYPTION_KEY=${tempKey}
Note: Encryption keys will not persist across restarts if not set in .env.\x1b[0m\n`
  );
  encryptionKeyStr = tempKey;
}

// Convert string key to 32-byte buffer
let key = Buffer.from(encryptionKeyStr, "hex");
if (key.length !== 32) {
  // Hash to 32 bytes if not already a valid 32-byte hex string
  key = crypto.createHash("sha256").update(encryptionKeyStr).digest();
}

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

/**
 * Encrypts cleartext using AES-256-GCM.
 * Returns a colon-separated string: "iv:authTag:encryptedHex"
 */
export function encrypt(text: string): string {
  if (!text) return "";
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

/**
 * Decrypts a colon-separated ciphertext "iv:authTag:encryptedHex" using AES-256-GCM.
 */
export function decrypt(cipherText: string): string {
  if (!cipherText) return "";
  const parts = cipherText.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid cipher text format");
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encryptedHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
