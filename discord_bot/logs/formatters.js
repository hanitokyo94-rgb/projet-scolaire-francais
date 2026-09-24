'use strict';

const translations = {
  ar: {
    seconds: "ثانية",
    minutes: "دقيقة",
    hours: "ساعة",
    days: "يوم",
    added: "تمت إضافة",
    removed: "تمت إزالة",
    changedTo: "تغير إلى",
    none: "لا يوجد",
    bytes: "بايت",
    kb: "كيلوبايت",
    mb: "ميغابايت",
  },
  en: {
    seconds: "s",
    minutes: "m",
    hours: "h",
    days: "d",
    added: "Added",
    removed: "Removed",
    changedTo: "changed to",
    none: "None",
    bytes: "B",
    kb: "KB",
    mb: "MB",
  },
  fr: {
    seconds: "s",
    minutes: "m",
    hours: "h",
    days: "d",
    added: "Ajouté",
    removed: "Supprimé",
    changedTo: "remplacé par",
    none: "Aucun",
    bytes: "o",
    kb: "Ko",
    mb: "Mo",
  }
};

/**
 * Format milliseconds to localized duration string (e.g., 2h 15m 30s)
 */
function formatDuration(ms, locale = "ar") {
  const t = translations[locale] || translations.en;
  let seconds = Math.floor(ms / 1000);
  let minutes = Math.floor(seconds / 60);
  let hours = Math.floor(minutes / 60);
  let days = Math.floor(hours / 24);

  seconds %= 60;
  minutes %= 60;
  hours %= 24;

  const parts = [];
  if (days > 0) parts.push(`${days}${t.days}`);
  if (hours > 0) parts.push(`${hours}${t.hours}`);
  if (minutes > 0) parts.push(`${minutes}${t.minutes}`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}${t.seconds}`);

  return parts.join(" ");
}

/**
 * Format an epoch-ms timestamp according to the guild's configured time format.
 * - relative  -> dynamic Discord timestamp (<t::R>)
 * - 12h/24h   -> static localized date-time string with the requested clock convention
 */
function formatTimestamp(ms, timeFormat = "relative", locale = "ar") {
  if (!ms && ms !== 0) return "Unknown";
  const sec = Math.floor(ms / 1000);
  if (timeFormat === "relative") return `<t:${sec}:R>`;
  const tag = locale === "ar" ? "ar-u-nu-latn" : locale === "fr" ? "fr-FR" : "en-US";
  try {
    const fmt = new Intl.DateTimeFormat(tag, {
      dateStyle: "medium",
      timeStyle: "short",
      hour12: timeFormat === "12h",
    });
    return fmt.format(new Date(ms));
  } catch (err) {
    return `<t:${sec}:f>`;
  }
}

/**
 * Format bytes to readable size
 */
function formatBytes(bytes, locale = "ar") {
  const t = translations[locale] || translations.en;
  if (bytes === 0) return `0 ${t.bytes}`;
  const k = 1024;
  const sizes = [t.bytes, t.kb, t.mb, 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Simple diff formatter showing added/removed lines
 */
function formatDiff(oldText, newText) {
  if (!oldText) oldText = "";
  if (!newText) newText = "";
  
  if (oldText === newText) return oldText;

  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const diff = [];

  // Very simple line-by-line comparison
  const maxLines = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < maxLines; i++) {
    const oldLine = oldLines[i];
    const newLine = newLines[i];

    if (oldLine !== undefined && newLine === undefined) {
      diff.push(`- ${oldLine}`);
    } else if (oldLine === undefined && newLine !== undefined) {
      diff.push(`+ ${newLine}`);
    } else if (oldLine !== newLine) {
      diff.push(`- ${oldLine}`);
      diff.push(`+ ${newLine}`);
    } else {
      diff.push(`  ${oldLine}`);
    }
  }

  return diff.join('\n');
}

/**
 * Compare role permissions and format differences
 */
function formatPermissionChanges(oldRole, newRole, locale = "ar") {
  const t = translations[locale] || translations.en;
  const oldPerms = oldRole.permissions.toArray();
  const newPerms = newRole.permissions.toArray();

  const added = newPerms.filter(p => !oldPerms.includes(p));
  const removed = oldPerms.filter(p => !newPerms.includes(p));

  const lines = [];
  if (added.length > 0) {
    lines.push(`🟢 **${t.added}**: ${added.map(p => `\`${p}\``).join(', ')}`);
  }
  if (removed.length > 0) {
    lines.push(`🔴 **${t.removed}**: ${removed.map(p => `\`${p}\``).join(', ')}`);
  }

  return lines.join('\n') || `*${t.none}*`;
}

/**
 * Clean up channel permission overwrites changes
 */
function formatOverwriteChanges(oldOverwrites, newOverwrites, guild, locale = "ar") {
  // Convert collection to array
  const oldArr = oldOverwrites ? Array.from(oldOverwrites.values()) : [];
  const newArr = newOverwrites ? Array.from(newOverwrites.values()) : [];

  const changes = [];

  for (const newOw of newArr) {
    const oldOw = oldArr.find(o => o.id === newOw.id);
    const target = guild.roles.cache.get(newOw.id) || guild.members.cache.get(newOw.id);
    const targetName = target ? (target.name || target.user?.tag) : `ID: ${newOw.id}`;

    if (!oldOw) {
      changes.push(`➕ Added permissions for **${targetName}**`);
      continue;
    }

    const addedAllows = newOw.allow.toArray().filter(p => !oldOw.allow.has(p));
    const addedDenys = newOw.deny.toArray().filter(p => !oldOw.deny.has(p));
    const clearedAllows = oldOw.allow.toArray().filter(p => !newOw.allow.has(p));
    const clearedDenys = oldOw.deny.toArray().filter(p => !newOw.deny.has(p));

    const parts = [];
    if (addedAllows.length) parts.push(`Allow: ${addedAllows.map(p => `\`${p}\``).join(', ')}`);
    if (addedDenys.length) parts.push(`Deny: ${addedDenys.map(p => `\`${p}\``).join(', ')}`);
    if (clearedAllows.length || clearedDenys.length) {
      parts.push(`Reset: ${[...clearedAllows, ...clearedDenys].map(p => `\`${p}\``).join(', ')}`);
    }

    if (parts.length) {
      changes.push(`✏️ Updated **${targetName}**:\n${parts.map(p => `   • ${p}`).join('\n')}`);
    }
  }

  // Check deleted overwrites
  for (const oldOw of oldArr) {
    if (!newArr.some(o => o.id === oldOw.id)) {
      const target = guild.roles.cache.get(oldOw.id) || guild.members.cache.get(oldOw.id);
      const targetName = target ? (target.name || target.user?.tag) : `ID: ${oldOw.id}`;
      changes.push(`🗑️ Removed permission overwrites for **${targetName}**`);
    }
  }

  return changes.join('\n');
}

module.exports = {
  formatDuration,
  formatBytes,
  formatTimestamp,
  formatDiff,
  formatPermissionChanges,
  formatOverwriteChanges,
};
