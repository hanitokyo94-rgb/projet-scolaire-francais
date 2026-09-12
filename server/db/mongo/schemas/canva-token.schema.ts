import { Schema } from "mongoose";

/** Per-user Canva Connect OAuth tokens (the DROX agent's Canva power).
 *  Tokens are encrypted at rest with AES-256-GCM (server/lib/admin-crypto). */
export const CanvaTokenSchema = new Schema({
  discordId: { type: String, required: true, unique: true, index: true },
  /** AES-256-GCM payload (iv:tag:ciphertext, base64) — never logged. */
  accessTokenEnc: { type: String, required: true },
  refreshTokenEnc: { type: String, required: true },
  /** ms epoch — refresh when now > expiresAt - 120s. */
  expiresAt: { type: Number, required: true },
  scope: { type: String, default: "" },
  canvaUserId: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { collection: "canva_tokens" });

CanvaTokenSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});
