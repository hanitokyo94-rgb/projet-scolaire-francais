const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
const { resolveChannel } = require('../utils/helpers');

module.exports = {
  send_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.send(p.content || p.message);
    return `✅ تم إرسال الرسالة في **${c.name}**`;
  },

  edit_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.edit(p.content || p.newContent);
    return `✏️ تم تعديل الرسالة`;
  },

  delete_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.delete();
    return `🗑️ تم حذف الرسالة`;
  },

  pin_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.pin(p.reason || 'تم التثبيت بواسطة Flyt');
    return `📌 تم تثبيت الرسالة في **${c.name}**`;
  },

  unpin_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.unpin(p.reason || 'تم إزالة التثبيت');
    return `📌 تم إزالة تثبيت الرسالة من **${c.name}**`;
  },

  crosspost_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.crosspost();
    return `📢 تم نشر الرسالة في **${c.name}**`;
  },

  embed_message: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const rawColor = p.color || '#5865F2';
    const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;
    const container = new ContainerBuilder().setAccentColor(accentColor);

    let bodyText = "";
    if (p.title) bodyText += `## ${p.title}\n`;
    if (p.description) bodyText += p.description;

    if (p.fields) {
      const fieldLines = p.fields.split('|').map(f => {
        const [name, value] = f.split(':');
        return `**${name?.trim()}**\n${value?.trim()}`;
      });
      if (fieldLines.length > 0) {
        bodyText += "\n\n" + fieldLines.join('\n\n');
      }
    }

    if (p.thumbnail) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)))
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(p.thumbnail))
      );
    } else if (bodyText) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
    }

    if (p.image) {
      container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
    }

    if (p.footer) {
      container.addSeparatorComponents(s => s.setSpacing(1));
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${p.footer}`));
    }

    await c.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return `📇 تم إرسال الـ Embed في **${c.name}**`;
  },

  embed_edit: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');

    const rawColor = p.color || '#5865F2';
    const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;
    const container = new ContainerBuilder().setAccentColor(accentColor);

    let bodyText = "";
    if (p.title) bodyText += `## ${p.title}\n`;
    if (p.description) bodyText += p.description;

    if (p.fields) {
      const fieldLines = p.fields.split('|').map(f => {
        const [name, value] = f.split(':');
        return `**${name?.trim()}**\n${value?.trim()}`;
      });
      if (fieldLines.length > 0) {
        bodyText += "\n\n" + fieldLines.join('\n\n');
      }
    }

    if (bodyText) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
    }

    await m.edit({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return `✏️ تم تعديل الـ Embed`;
  },

  bulk_delete: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const count = parseInt(p.count || p.amount) || 10;
    const fetched = await c.messages.fetch({ limit: Math.min(count, 100) });
    await c.bulkDelete(fetched, true);
    return `🗑️ تم حذف ${fetched.size} رسالة من **${c.name}**`;
  },

  slowmode: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const secs = parseInt(p.seconds || p.time) || 0;
    await c.setRateLimitPerUser(secs);
    return secs ? `⏱️ تم ضبط slowmode: ${secs}ث` : `⏱️ تم إلغاء slowmode`;
  },

  nuke_channel: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const cloned = await c.clone({ name: c.name, position: c.position, parent: c.parentId, topic: c.topic, nsfw: c.nsfw });
    await c.delete();
    await cloned.send('💣 تم تفجير القناة');
    return `💣 تم تفجير **${c.name}**`;
  },

  create_thread: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = p.messageId ? await c.messages.fetch(p.messageId).catch(() => null) : null;
    const t = m
      ? await m.startThread({ name: p.name || 'موضوع جديد', autoArchiveDuration: 60 })
      : await c.threads.create({ name: p.name || 'موضوع جديد', autoArchiveDuration: 60, type: 11 });
    return `🧵 تم إنشاء الموضوع **${t.name}**`;
  },

  archive_thread: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const t = c.threads?.cache?.get(p.threadId) || await c.threads.fetch(p.threadId).catch(() => null);
    if (!t) throw new Error('الموضوع غير موجود');
    await t.setArchived(true);
    return `📦 تم أرشفة **${t.name}**`;
  },

  unarchive_thread: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const t = c.threads?.cache?.get(p.threadId) || await c.threads.fetch(p.threadId).catch(() => null);
    if (!t) throw new Error('الموضوع غير موجود');
    await t.setArchived(false);
    return `📂 تم إلغاء أرشفة **${t.name}**`;
  },
};
