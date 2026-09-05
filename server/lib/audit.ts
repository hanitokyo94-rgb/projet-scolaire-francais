import { connectMongo } from "../db/mongo/client.js";

export async function auditGuildAction(
  req: any,
  guildId: string,
  action: string,
  detail?: any,
  before?: any
): Promise<void> {
  try {
    const user = req.user;
    if (!user) return;

    const mongoose = await connectMongo();
    const col = mongoose.connection.db.collection("audit_logs");

    await col.insertOne({
      guildId,
      actorType: "user",
      actorId: user.discordId || user.discord_id || user.id,
      actorUsername: user.username || user.globalName || "Unknown",
      actorAvatar: user.avatarHash || user.avatar || null,
      action,
      timestamp: new Date(),
      ip: req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress,
      userAgent: req.headers["user-agent"],
      success: true,
      detail: detail || null,
      before: before === undefined ? null : before
    });
  } catch (err) {
    console.error("[Audit] Failed to log guild action:", err);
  }
}
