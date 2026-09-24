'use strict';

const {
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  SeparatorBuilder,
  MessageFlags,
} = require('discord.js');

const dict = {
  ar: {
    executor: "المنفذ",
    reason: "السبب",
    target: "المستهدف",
    channel: "القناة",
    message: "الرسالة",
    user: "العضو",
    role: "الرتبة",
    id: "المعرف ID",
    createdAt: "تاريخ الإنشاء",
    joinedAt: "تاريخ الانضمام",
    duration: "المدة",
    content: "المحتوى",
    attachments: "المرفقات",
    stickers: "الملصقات",
    old: "قبل التعديل",
    new: "بعد التعديل",
    voiceChannel: "القناة الصوتية",
    permissions: "الصلاحيات",
    inviteCode: "كود الدعوة",
    inviteCreator: "منشئ الدعوة",
    inviteUses: "الاستخدامات",
    blockedKeyword: "الكلمة المحظورة",
    timeLimit: "الوضع البطيء",
    nsfw: "محتوى للبالغين",
  },
  en: {
    executor: "Executor",
    reason: "Reason",
    target: "Target",
    channel: "Channel",
    message: "Message",
    user: "User",
    role: "Role",
    id: "ID",
    createdAt: "Created At",
    joinedAt: "Joined At",
    duration: "Duration",
    content: "Content",
    attachments: "Attachments",
    stickers: "Stickers",
    old: "Before",
    new: "After",
    voiceChannel: "Voice Channel",
    permissions: "Permissions",
    inviteCode: "Invite Code",
    inviteCreator: "Creator",
    inviteUses: "Uses",
    blockedKeyword: "Blocked Keyword",
    timeLimit: "Slowmode",
    nsfw: "NSFW",
  },
  fr: {
    executor: "Exécuteur",
    reason: "Raison",
    target: "Cible",
    channel: "Salon",
    message: "Message",
    user: "Utilisateur",
    role: "Rôle",
    id: "ID",
    createdAt: "Créé le",
    joinedAt: "Rejoint le",
    duration: "Durée",
    content: "Contenu",
    attachments: "Pièces jointes",
    stickers: "Autocollants",
    old: "Avant",
    new: "Après",
    voiceChannel: "Salon Vocal",
    permissions: "Permissions",
    inviteCode: "Code d'invitation",
    inviteCreator: "Créateur",
    inviteUses: "Utilisations",
    blockedKeyword: "Mot bloqué",
    timeLimit: "Mode lent",
    nsfw: "NSFW",
  }
};

/**
 * Builds localized, styled Components V2 containers based on layout options
 */
function buildLogEmbed({
  title,
  description = "",
  color = "#5865F2",
  fields = [],
  thumbnail = null,
  image = null,
  author = null, // { name, iconURL }
  footer = null,  // { text, iconURL }
  style = "modern",
  locale = "ar",
  verbosity = "standard"
}) {
  const t = dict[locale] || dict.en;

  // Verbosity controls how much detail each log carries:
  // minimal -> only the first 3 fields; standard/verbose -> everything.
  let activeFields = Array.isArray(fields) ? fields : [];
  if (verbosity === "minimal") activeFields = activeFields.slice(0, 3);
  
  const rawColor = color || '#5865F2';
  const accentColor = typeof rawColor === 'number' ? rawColor : (rawColor ? parseInt(String(rawColor).replace('#', ''), 16) : 0x5865F2);
  const container = new ContainerBuilder().setAccentColor(isNaN(accentColor) ? 0x5865F2 : accentColor);

  let finalDescription = "";

  // Handle Embed Layout Styles
  if (style === "minimal") {
    // Minimal layout: no title, no fields, compact descriptions
    finalDescription = description + "\n" + activeFields.map(f => `**${f.name}:** ${f.value}`).join(' | ');
  } 
  else if (style === "compact") {
    // Compact: title and dense description, single inline field formatting
    let descLines = description ? [description] : [];
    activeFields.forEach(f => {
      descLines.push(`• **${f.name}:** ${f.value}`);
    });
    finalDescription = descLines.join('\n');
  } 
  else if (style === "classic") {
    // Classic: Standard title, description, and standard bold fields
    if (description) finalDescription = description;
    const descLines = [];
    activeFields.forEach(f => {
      descLines.push(`**${f.name}:** ${f.value}`);
    });
    if (descLines.length > 0) {
      finalDescription += "\n\n" + descLines.join('\n');
    }
  } 
  else {
    // Default "modern" layout: glassmorphism structure with nicely formatted sections
    let modernDescription = description ? `${description}\n\n` : "";
    
    // Group fields into codeblocks or bulleted lists for high legibility
    const details = [];
    activeFields.forEach(f => {
      details.push(`> **${f.name}**\n> ${f.value.split('\n').join('\n> ')}`);
    });
    
    modernDescription += details.join('\n\n');
    finalDescription = modernDescription;
  }

  let mainBody = "";
  if (author) {
    mainBody += `**${author.name}**\n`;
  }
  if (title && style !== "minimal") {
    mainBody += `## ${title}\n`;
  }
  mainBody += finalDescription;

  // Add text and optional thumbnail accessory via a Section
  if (thumbnail) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(mainBody.substring(0, 4000)))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail))
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(mainBody.substring(0, 4000)));
  }

  // Add image if specified via Media Gallery
  if (image) {
    container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: image } }));
  }

  // Add footer if specified
  if (footer) {
    container.addSeparatorComponents(s => s.setSpacing(1));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer.text}`));
  }

  return container;
}

module.exports = {
  buildLogEmbed,
  dict,
};
