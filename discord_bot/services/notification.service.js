// @ts-check
import mongoose from "mongoose";
import { EmbedBuilder } from "discord.js";

// Support server invite & billing base URL
const SUPPORT_INVITE = "https://discord.gg/Bcncnarw2";
const BILLING_BASE_URL =
  process.env.DASHBOARD_URL ||
  `http://localhost:${process.env.PORT || 1096}`;

/**
 * Returns the native MongoDB Db instance from the active mongoose connection.
 * Uses mongoose.connection.db — the same pattern used by all Mongo repos in this project.
 * Falls back to null when the connection is not yet ready (readyState !== 1).
 * @returns {import('mongodb').Db | null}
 */
function getDb() {
  if (mongoose.connection.readyState !== 1) return null;
  return mongoose.connection.db ?? null;
}

/**
 * Checks if a notification of given type was recently sent (within cooldown period)
 * @param {string} guildId
 * @param {string} type - Notification type
 * @param {number} cooldownHours - Hours to wait before resending
 * @returns {Promise<boolean>}
 */
async function wasRecentlySent(guildId, type, cooldownHours = 24) {
  try {
    const db = getDb();
    if (!db) return false;

    const cutoff = new Date(Date.now() - cooldownHours * 60 * 60 * 1000);
    const recent = await db
      .collection("billing_notifications")
      .findOne({ guildId, type, sentAt: { $gte: cutoff } });

    return !!recent;
  } catch (err) {
    console.error(`[notification.service] Error checking recent notification:`, err);
    return false;
  }
}

/**
 * Records that a notification was sent
 * @param {string} guildId
 * @param {string} type
 * @param {object} [metadata]
 */
async function recordNotification(guildId, type, metadata = {}) {
  try {
    const db = getDb();
    if (!db) return;

    await db.collection("billing_notifications").insertOne({
      guildId,
      type,
      sentAt: new Date(),
      metadata,
    });
  } catch (err) {
    console.error(`[notification.service] Error recording notification:`, err);
  }
}

/**
 * Sends DM to guild owner about billing event
 * @param {import('discord.js').Client} client
 * @param {string} guildId
 * @param {string} type
 * @param {object} data
 */
async function sendBillingNotification(client, guildId, type, data = {}) {
  try {
    const guild = await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) return;

    const owner = await guild.fetchOwner().catch(() => null);
    if (!owner) return;

    const embed = buildNotificationEmbed(type, data, guildId, guild);
    if (!embed) return;

    await owner.send({ embeds: [embed] }).catch((err) => {
      console.error(
        `[notification.service] Failed to send DM to ${owner.user.tag}:`,
        err.message
      );
    });

    await recordNotification(guildId, type, data);
  } catch (err) {
    console.error(`[notification.service] Error sending billing notification:`, err);
  }
}

/**
 * Builds embed for notification type
 * @param {string} type
 * @param {object} data
 * @param {string} guildId
 * @param {import('discord.js').Guild|null} [guild]
 * @returns {EmbedBuilder|null}
 */
function buildNotificationEmbed(type, data, guildId, guild = null) {
  const base = new EmbedBuilder().setTimestamp();
  const billingUrl = `${BILLING_BASE_URL}/dashboard/${guildId}/billing`;

  switch (type) {
    case "low_balance":
      return base
        .setColor(0xf59e0b)
        .setTitle("⚠️ رصيد منخفض — Low Balance")
        .setDescription(
          `رصيد الذكاء الاصطناعي في السيرفر أصبح منخفضًا.\n\n` +
            `**الرصيد الحالي:** $${data.balance?.toFixed(2) ?? "0.00"}\n\n` +
            `لتجنب انقطاع الخدمة، يُرجى:\n` +
            `• شحن رصيد إضافي (Top-Up)\n` +
            `• الترقية لباقة أعلى\n` +
            `• استخدام كود رصيد`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "empty_balance":
      return base
        .setColor(0xef4444)
        .setTitle("🚫 نفذ الرصيد — Balance Empty")
        .setDescription(
          `نفذ رصيد الذكاء الاصطناعي في السيرفر تمامًا.\n\n` +
            `**جميع مميزات AI متوقفة حتى الشحن.**\n\n` +
            `للمتابعة:\n` +
            `• شحن رصيد (Top-Up)\n` +
            `• الاشتراك في باقة\n` +
            `• استخدام كود رصيد`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "sub_expiring": {
      const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
      const expiryDateStr = expiresAt
        ? expiresAt.toLocaleDateString("ar-SA", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "قريبًا";
      const daysLeft = data.daysLeft ?? 0;
      const activationMethod = data.activationMethod ?? "code"; // 'code' | 'paypal'
      const isCode = activationMethod === "code";

      const renewalLines = isCode
        ? `التواصل مع الدعم الفني لتجديد الاشتراك عبر الأكواد: ${SUPPORT_INVITE}\n` +
          `أو تجديد الخطة تلقائياً وسهولة عبر PayPal من رابط الفواتير والتجديد الخاص بسيرفرك:\n` +
          `🔗 ${billingUrl}`
        : `تجديد الخطة تلقائياً وسهولة عبر PayPal من رابط الفواتير والتجديد الخاص بسيرفرك:\n` +
          `🔗 ${billingUrl}`;

      return base
        .setColor(0xf59e0b)
        .setTitle("⚠️ تنبيه بقرب انتهاء اشتراكك في بوت دروكس")
        .setDescription(
          `نود تذكيرك بأن اشتراك سيرفرك **${guildId}** يقترب من الانتهاء في **${expiryDateStr}**.\n\n` +
            (isCode
              ? `لقد قمت بتفعيل هذا الاشتراك مسبقاً باستخدام الأكواد. `
              : "") +
            `لتجنب انقطاع الخدمة ومميزات البوت، يمكنك:\n` +
            renewalLines +
            `\n\nنشكرك على استخدامك بوت دروكس! ❤️`
        )
        .setThumbnail(guild?.iconURL() ?? null)
        .addFields({
          name: "⏳ الوقت المتبقي",
          value: `**${daysLeft}** ${daysLeft === 1 ? "يوم" : "أيام"}`,
          inline: true,
        })
        .setFooter({ text: `Guild: ${guildId}` });
    }

    case "topup_success":
      return base
        .setColor(0x10b981)
        .setTitle("✅ شحن ناجح — Top-Up Successful")
        .setDescription(
          `تم شحن الرصيد بنجاح!\n\n` +
            `**المبلغ المُضاف:** $${data.amount?.toFixed(2) ?? "0.00"}\n` +
            `**الرصيد الجديد:** $${data.newBalance?.toFixed(2) ?? "0.00"}`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "redeem_success":
      return base
        .setColor(0x10b981)
        .setTitle("✅ استرداد كود رصيد ناجح — Credit Code Redeemed")
        .setDescription(
          `تم استرداد كود الرصيد بنجاح!\n\n` +
            `**الكود:** \`${data.code ?? ""}\`\n` +
            `**المبلغ المُضاف:** $${data.amount?.toFixed(2) ?? "0.00"}\n` +
            `**الرصيد الجديد:** $${data.newBalance?.toFixed(2) ?? "0.00"}`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "discount_success":
      return base
        .setColor(0x10b981)
        .setTitle("🎉 كود خصم مُطبّق — Discount Applied")
        .setDescription(
          `تم تطبيق كود الخصم بنجاح!\n\n` +
            `**الكود:** \`${data.code ?? ""}\`\n` +
            `**التوفير:** $${data.savings?.toFixed(2) ?? "0.00"}`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "transfer_complete":
      return base
        .setColor(0x3b82f6)
        .setTitle("📦 نقل البيانات مكتمل — Data Transfer Complete")
        .setDescription(
          `تم نقل بيانات السيرفر بنجاح.\n\n` +
            `**من:** ${data.fromGuildId ?? "Unknown"}\n` +
            `**إلى:** ${data.toGuildId ?? "Unknown"}\n\n` +
            `تم نقل الرصيد والاشتراك والإعدادات.`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    case "data_deleted":
      return base
        .setColor(0xef4444)
        .setTitle("🗑️ حذف البيانات مكتمل — Data Deleted")
        .setDescription(
          `تم حذف جميع بيانات السيرفر نهائيًا.\n\n` +
            `هذا الإجراء لا يمكن التراجع عنه.`
        )
        .setFooter({ text: `Guild: ${guildId}` });

    default:
      return null;
  }
}

/**
 * Checks balance and sends notification if needed
 * @param {import('discord.js').Client} client
 * @param {string} guildId
 * @param {number} balance
 */
async function checkBalanceAndNotify(client, guildId, balance) {
  try {
    const { repos } = await import("../../shared/repos/registry.js");
    const billingConfig = await repos.pricingConfigRepo.getBillingConfig();
    const lowThreshold = Number(billingConfig["balance.lowThreshold"] ?? 5);

    if (balance <= 0) {
      const alreadySent = await wasRecentlySent(guildId, "empty_balance", 24);
      if (!alreadySent) {
        await sendBillingNotification(client, guildId, "empty_balance", { balance });
      }
    } else if (balance <= lowThreshold) {
      const alreadySent = await wasRecentlySent(guildId, "low_balance", 24);
      if (!alreadySent) {
        await sendBillingNotification(client, guildId, "low_balance", { balance });
      }
    }
  } catch (err) {
    console.error(`[notification.service] Error checking balance notification:`, err);
  }
}

export default {
  sendBillingNotification,
  checkBalanceAndNotify,
  wasRecentlySent,
  recordNotification,
};
