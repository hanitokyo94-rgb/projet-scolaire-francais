'use strict';

const {
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeApplicationsConfig } = require('../../shared/config/applications-defaults');
const { dispatchLog } = require('../logs/dispatcher');

const configCache = new Map();

async function getGuildConfig(guildId) {
  if (configCache.has(guildId)) {
    return configCache.get(guildId);
  }
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {});
    const config = mergeApplicationsConfig(stored);
    configCache.set(guildId, config);
    return config;
  } catch (err) {
    console.error(`[Applications] Error loading config for guild ${guildId}:`, err.message);
    return mergeApplicationsConfig({});
  }
}

function invalidateApplicationsCache(guildId) {
  configCache.delete(guildId);
  console.log(`[Applications] Cache invalidated for guild: ${guildId}`);
}

async function sendApplicationPanel(client, guildId, panel) {
  const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) throw new Error("Guild not found");

  const channel = guild.channels.cache.get(panel.channelId) || await guild.channels.fetch(panel.channelId).catch(() => null);
  if (!channel) throw new Error("Target channel not found in guild");

  const container = new ContainerBuilder()
    .setAccentColor(0xE8380D)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## 📝 ${panel.name}\n` +
        (guild.preferredLocale === "ar"
          ? `اضغط على الزر أدناه لتقديم طلب جديد.\nيرجى التأكد من ملء جميع الأسئلة المطلوبة بدقة.`
          : `Click the button below to submit a new application.\nPlease make sure to fill out all required fields accurately.`)
      )
    );

  const button = new ButtonBuilder()
    .setCustomId(`app_apply_${panel.id}`)
    .setLabel(panel.buttonLabel || "تقديم / Apply")
    .setStyle(ButtonStyle.Primary);

  if (panel.buttonEmoji) {
    button.setEmoji(panel.buttonEmoji);
  }

  const row = new ActionRowBuilder().addComponents(button);
  container.addActionRowComponents(row);

  await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
}

async function execute(interaction) {
  const { guild, user, guildId } = interaction;
  if (!guild) return;

  const repos = getRepos();

  // 1. Show Apply Modal
  if (interaction.isButton() && interaction.customId.startsWith('app_apply_')) {
    const panelId = interaction.customId.substring('app_apply_'.length);
    const config = await getGuildConfig(guildId);
    const panel = config.panels.find((p) => p.id === panelId);
    if (!panel) {
      return interaction.reply({ content: "❌ لم يتم العثور على إعدادات هذا التقديم.", ephemeral: true });
    }

    const member = interaction.member;

    // Check Ignored Roles (Block list)
    if (panel.ignoredRoles && panel.ignoredRoles.length > 0) {
      const hasIgnored = member.roles.cache.some((role) => panel.ignoredRoles.includes(role.id));
      if (hasIgnored) {
        return interaction.reply({
          content: guild.preferredLocale === "ar"
            ? "❌ غير مسموح لك بالتقديم بسبب امتلاكك لرتبة مستثناة."
            : "❌ You are not allowed to apply due to having an ignored role.",
          ephemeral: true
        });
      }
    }

    // Check Required Roles (Eligible list)
    if (panel.requiredRoles && panel.requiredRoles.length > 0) {
      const hasRequired = member.roles.cache.some((role) => panel.requiredRoles.includes(role.id));
      if (!hasRequired) {
        return interaction.reply({
          content: guild.preferredLocale === "ar"
            ? "❌ لا تملك الرتبة المطلوبة لكي تتمكن من التقديم."
            : "❌ You do not have the required role to apply.",
          ephemeral: true
        });
      }
    }

    // Check Blocked Users
    if (panel.blockedUsers && panel.blockedUsers.includes(user.id)) {
      return interaction.reply({
        content: guild.preferredLocale === "ar"
          ? "🚫 تم حظرك من تقديم الطلبات في هذا القسم."
          : "🚫 You have been blocked from applying in this section.",
        ephemeral: true
      });
    }

    // Check Submissions states (blockAfterAccept, blockAfterReject)
    const submissions = await repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {});
    const userState = submissions[user.id]?.[panelId];
    if (userState) {
      if (userState.status === "pending") {
        return interaction.reply({
          content: guild.preferredLocale === "ar"
            ? "⏳ لديك طلب قيد المراجعة بالفعل لهذا القسم."
            : "⏳ You already have a pending application for this section.",
          ephemeral: true
        });
      }
      if (userState.status === "accepted" && panel.blockAfterAccept) {
        return interaction.reply({
          content: guild.preferredLocale === "ar"
            ? "✅ تم قبول طلبك سابقاً، ولا يمكنك إعادة التقديم."
            : "✅ Your application was already accepted previously, and re-applying is disabled.",
          ephemeral: true
        });
      }
      if (userState.status === "rejected" && panel.blockAfterReject) {
        return interaction.reply({
          content: guild.preferredLocale === "ar"
            ? "❌ تم رفض طلبك سابقاً، ولا يُسمح لك بإعادة التقديم."
            : "❌ Your application was rejected previously, and re-applying is disabled.",
          ephemeral: true
        });
      }
    }

    // Create Modal
    if (!panel.questions || panel.questions.length === 0) {
      return interaction.reply({ content: "❌ لا توجد أسئلة مضافة لهذا التقديم.", ephemeral: true });
    }

    const modal = new ModalBuilder()
      .setCustomId(`app_modal_${panelId}`)
      .setTitle(panel.name.substring(0, 45));

    // Limit modal inputs to max 5 items due to Discord API constraints
    const questionsToShow = panel.questions.slice(0, 5);
    const rows = questionsToShow.map((q) => {
      const input = new TextInputBuilder()
        .setCustomId(`q_${q.id}`)
        .setLabel(q.text.substring(0, 45))
        .setStyle(q.type === "long" ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(!!q.required);
      return new ActionRowBuilder().addComponents(input);
    });

    modal.addComponents(rows);
    await interaction.showModal(modal);
    return;
  }

  // 2. Submit Apply Modal
  if (interaction.isModalSubmit() && interaction.customId.startsWith('app_modal_')) {
    const panelId = interaction.customId.substring('app_modal_'.length);
    const config = await getGuildConfig(guildId);
    const panel = config.panels.find((p) => p.id === panelId);
    if (!panel) {
      return interaction.reply({ content: "❌ لم يتم العثور على إعدادات هذا التقديم.", ephemeral: true });
    }

    const reviewChannel = guild.channels.cache.get(panel.reviewChannelId) || await guild.channels.fetch(panel.reviewChannelId).catch(() => null);
    if (!reviewChannel) {
      return interaction.reply({ content: "❌ قناة مراجعة التقديمات غير صالحة أو لم يتم تحديدها من قبل الإدارة.", ephemeral: true });
    }

    // Read Fields answers
    const answers = [];
    for (const q of panel.questions.slice(0, 5)) {
      let val = "";
      try {
        val = interaction.fields.getTextInputValue(`q_${q.id}`);
      } catch {}
      answers.push({ question: q.text, answer: val || "لا يوجد / None" });
    }

    // Save submission state to database
    const submissions = await repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {});
    const userPanelSub = submissions[user.id] || {};
    userPanelSub[panelId] = {
      status: "pending",
      timestamp: Date.now(),
      answers
    };
    submissions[user.id] = userPanelSub;
    await repos.jsonDocumentRepo.save("applications_submissions", guildId, submissions);

    // Create Review Container V2
    const reviewContainer = new ContainerBuilder()
      .setAccentColor(0x5865F2);

    let mainText = `## 📋 تقديم جديد: ${panel.name}\n`;
    mainText += `> **العضو / Applicant:** <@${user.id}> (${user.tag})\n`;
    mainText += `> **تاريخ الانضمام / Joined:** <t:${Math.floor(interaction.member.joinedTimestamp / 1000)}:R>\n\n`;

    const qaLines = answers.map(ans => `**${ans.question}**\n${ans.answer}`).join('\n\n');
    mainText += qaLines;

    const avatarUrl = user.displayAvatarURL({ size: 128 });
    
    reviewContainer.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(mainText.substring(0, 4000)))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl))
    );

    const acceptBtn = new ButtonBuilder()
      .setCustomId(`app_accept_${panelId}_${user.id}`)
      .setLabel(guild.preferredLocale === "ar" ? "قبول" : "Accept")
      .setStyle(ButtonStyle.Success);

    const rejectBtn = new ButtonBuilder()
      .setCustomId(`app_reject_${panelId}_${user.id}`)
      .setLabel(guild.preferredLocale === "ar" ? "رفض" : "Reject")
      .setStyle(ButtonStyle.Danger);

    const reasonBtn = new ButtonBuilder()
      .setCustomId(`app_reason_${panelId}_${user.id}`)
      .setLabel(guild.preferredLocale === "ar" ? "رفض مع سبب" : "Reject with Reason")
      .setStyle(ButtonStyle.Primary);

    const blockBtn = new ButtonBuilder()
      .setCustomId(`app_block_${panelId}_${user.id}`)
      .setLabel(guild.preferredLocale === "ar" ? "حظر التقديم" : "Block User")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(acceptBtn, rejectBtn, reasonBtn, blockBtn);
    reviewContainer.addActionRowComponents(row);

    await reviewChannel.send({ components: [reviewContainer], flags: MessageFlags.IsComponentsV2 });

    await interaction.reply({
      content: guild.preferredLocale === "ar"
        ? "✅ تم إرسال طلبك بنجاح! سيتم مراجعته من قبل الإدارة وسوف تتلقى رسالة خاصة بالقرار قريباً."
        : "✅ Your application has been submitted successfully! It will be reviewed by staff and you will receive a DM shortly.",
      ephemeral: true
    });
    return;
  }

  // 3. Manager Action Buttons
  const managerBtnPrefixes = ['app_accept_', 'app_reject_', 'app_reason_', 'app_block_'];
  const matchingPrefix = managerBtnPrefixes.find(pre => interaction.customId.startsWith(pre));
  if (interaction.isButton() && matchingPrefix) {
    const remaining = interaction.customId.substring(matchingPrefix.length);
    const separatorIdx = remaining.lastIndexOf('_');
    if (separatorIdx === -1) return;

    const panelId = remaining.substring(0, separatorIdx);
    const applicantId = remaining.substring(separatorIdx + 1);

    const config = await getGuildConfig(guildId);
    const panel = config.panels.find((p) => p.id === panelId);
    if (!panel) {
      return interaction.reply({ content: "❌ لم يتم العثور على لوحة التقديمات هذه.", ephemeral: true });
    }

    // Check manager authority: must have Administrator permission OR have at least one of managerRoles
    const managerMember = interaction.member;
    const isManager = managerMember.permissions.has(PermissionFlagsBits.Administrator) ||
      (panel.managerRoles && panel.managerRoles.length > 0 && managerMember.roles.cache.some(r => panel.managerRoles.includes(r.id)));

    if (!isManager) {
      return interaction.reply({
        content: guild.preferredLocale === "ar"
          ? "❌ ليس لديك صلاحية اتخاذ قرار بشأن هذا التقديم."
          : "❌ You do not have permission to manage this application.",
        ephemeral: true
      });
    }

    const applicantUser = client.users.cache.get(applicantId) || await client.users.fetch(applicantId).catch(() => null);

    // Block User Button
    if (matchingPrefix === 'app_block_') {
      const guildConfig = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, { panels: [] });
      const targetPanel = guildConfig.panels?.find(p => p.id === panelId);
      if (targetPanel) {
        if (!targetPanel.blockedUsers) targetPanel.blockedUsers = [];
        if (!targetPanel.blockedUsers.includes(applicantId)) {
          targetPanel.blockedUsers.push(applicantId);
        }
      }
      await repos.jsonDocumentRepo.save("applications", guildId, guildConfig);
      invalidateApplicationsCache(guildId);

      return interaction.reply({
        content: guild.preferredLocale === "ar"
          ? `🚫 تم حظر العضو <@${applicantId}> من التقديم بنجاح!`
          : `🚫 Blocked <@${applicantId}> from applying successfully!`,
        ephemeral: true
      });
    }

    const applicantMember = guild.members.cache.get(applicantId) || await guild.members.fetch(applicantId).catch(() => null);

    // Accept Application
    if (matchingPrefix === 'app_accept_') {
      await interaction.deferUpdate();

      if (applicantMember) {
        // Add roles
        if (panel.addRolesOnAccept && panel.addRolesOnAccept.length > 0) {
          await applicantMember.roles.add(panel.addRolesOnAccept).catch(console.error);
        }
        // Remove roles
        if (panel.removeRolesOnAccept && panel.removeRolesOnAccept.length > 0) {
          await applicantMember.roles.remove(panel.removeRolesOnAccept).catch(console.error);
        }
      }

      // Send DM
      if (applicantUser) {
        let template = panel.dmMessageOnAccept ||
          (guild.preferredLocale === "ar"
            ? "تهانينا! لقد تم قبول طلبك لـ **{panel}** في سيرفر **{server}**."
            : "Congratulations! Your application for **{panel}** in **{server}** has been accepted.");

        const dmMsg = template
          .replaceAll("{user}", `<@${applicantId}>`)
          .replaceAll("{server}", guild.name)
          .replaceAll("{panel}", panel.name)
          .replaceAll("{manager}", `<@${user.id}>`);

        await applicantUser.send(dmMsg).catch(() => console.log(`Failed to DM accepted user ${applicantId}`));
      }

      // Update State in DB
      const submissions = await repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {});
      if (submissions[applicantId]?.[panelId]) {
        submissions[applicantId][panelId].status = "accepted";
      }
      await repos.jsonDocumentRepo.save("applications_submissions", guildId, submissions);

      // Update V2 Container
      const originalText = interaction.message.components[0]?.components?.[0]?.components?.[0]?.content || "";
      let updatedText = originalText.replace("📋 تقديم جديد:", "✅ تم قبول التقديم:");
      updatedText += `\n\n**${guild.preferredLocale === "ar" ? "القرار" : "Decision"}:** ${guild.preferredLocale === "ar" ? `مقبول بواسطة <@${user.id}>` : `Accepted by <@${user.id}>`}`;

      const acceptContainer = new ContainerBuilder()
        .setAccentColor(0x57F287);

      const originalThumbnail = interaction.message.components[0]?.components?.[0]?.accessory?.media?.url;

      if (originalThumbnail) {
        acceptContainer.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)))
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(originalThumbnail))
        );
      } else {
        acceptContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)));
      }

      await interaction.editReply({ components: [acceptContainer], flags: MessageFlags.IsComponentsV2 });

      // Dispatch Log
      try {
        dispatchLog({
          guild,
          category: 'server',
          event: 'roleUpdate', // log under general server audit
          client,
          payload: {
            title: `✅ Accept Application: ${panel.name}`,
            description: `**Manager:** <@${user.id}>\n**Applicant:** <@${applicantId}>`,
            color: 0x57F287
          }
        });
      } catch (err) {
        console.error("dispatchLog error:", err);
      }
      return;
    }

    // Reject Application (Without Reason)
    if (matchingPrefix === 'app_reject_') {
      await interaction.deferUpdate();

      if (applicantMember && panel.addRolesOnReject && panel.addRolesOnReject.length > 0) {
        await applicantMember.roles.add(panel.addRolesOnReject).catch(console.error);
      }

      // Send DM
      if (applicantUser) {
        let template = panel.dmMessageOnReject ||
          (guild.preferredLocale === "ar"
            ? "نأسف لإبلاغك بأنه تم رفض طلبك لـ **{panel}** في سيرفر **{server}**."
            : "We regret to inform you that your application for **{panel}** in **{server}** has been rejected.");

        const dmMsg = template
          .replaceAll("{user}", `<@${applicantId}>`)
          .replaceAll("{server}", guild.name)
          .replaceAll("{panel}", panel.name)
          .replaceAll("{manager}", `<@${user.id}>`);

        await applicantUser.send(dmMsg).catch(() => console.log(`Failed to DM rejected user ${applicantId}`));
      }

      // Update State in DB
      const submissions = await repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {});
      if (submissions[applicantId]?.[panelId]) {
        submissions[applicantId][panelId].status = "rejected";
      }
      await repos.jsonDocumentRepo.save("applications_submissions", guildId, submissions);

      // Update V2 Container
      const originalText = interaction.message.components[0]?.components?.[0]?.components?.[0]?.content || "";
      let updatedText = originalText.replace("📋 تقديم جديد:", "❌ تم رفض التقديم:");
      updatedText += `\n\n**${guild.preferredLocale === "ar" ? "القرار" : "Decision"}:** ${guild.preferredLocale === "ar" ? `مرفوض بواسطة <@${user.id}>` : `Rejected by <@${user.id}>`}`;

      const rejectContainer = new ContainerBuilder()
        .setAccentColor(0xED4245);

      const originalThumbnail = interaction.message.components[0]?.components?.[0]?.accessory?.media?.url;

      if (originalThumbnail) {
        rejectContainer.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)))
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(originalThumbnail))
        );
      } else {
        rejectContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)));
      }

      await interaction.editReply({ components: [rejectContainer], flags: MessageFlags.IsComponentsV2 });

      // Dispatch Log
      try {
        dispatchLog({
          guild,
          category: 'server',
          event: 'roleUpdate',
          client,
          payload: {
            title: `❌ Reject Application: ${panel.name}`,
            description: `**Manager:** <@${user.id}>\n**Applicant:** <@${applicantId}>`,
            color: 0xED4245
          }
        });
      } catch (err) {
        console.error("dispatchLog error:", err);
      }
      return;
    }

    // Show Reject Reason Modal
    if (matchingPrefix === 'app_reason_') {
      const modal = new ModalBuilder()
        .setCustomId(`app_reason_modal_${panelId}_${applicantId}`)
        .setTitle(guild.preferredLocale === "ar" ? "سبب الرفض" : "Rejection Reason");

      const input = new TextInputBuilder()
        .setCustomId("reason_text")
        .setLabel(guild.preferredLocale === "ar" ? "اكتب سبب الرفض هنا" : "Enter rejection reason")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      await interaction.showModal(modal);
      return;
    }
  }

  // 4. Submit Rejection Reason Modal
  if (interaction.isModalSubmit() && interaction.customId.startsWith('app_reason_modal_')) {
    const remaining = interaction.customId.substring('app_reason_modal_'.length);
    const lastUnderscore = remaining.lastIndexOf('_');
    if (lastUnderscore === -1) return;
    const panelId = remaining.substring(0, lastUnderscore);
    const applicantId = remaining.substring(lastUnderscore + 1);

    const config = await getGuildConfig(guildId);
    const panel = config.panels.find((p) => p.id === panelId);
    if (!panel) {
      return interaction.reply({ content: "❌ لم يتم العثور على لوحة التقديمات هذه.", ephemeral: true });
    }

    const reason = interaction.fields.getTextInputValue("reason_text");

    await interaction.deferUpdate();

    const applicantMember = guild.members.cache.get(applicantId) || await guild.members.fetch(applicantId).catch(() => null);
    if (applicantMember && panel.addRolesOnReject && panel.addRolesOnReject.length > 0) {
      await applicantMember.roles.add(panel.addRolesOnReject).catch(console.error);
    }

    const applicantUser = client.users.cache.get(applicantId) || await client.users.fetch(applicantId).catch(() => null);

    // Send DM with Reason
    if (applicantUser) {
      let template = panel.dmMessageOnReject ||
        (guild.preferredLocale === "ar"
          ? "نأسف لإبلاغك بأنه تم رفض طلبك لـ **{panel}** في سيرفر **{server}**.\n**السبب:** {reason}"
          : "We regret to inform you that your application for **{panel}** in **{server}** has been rejected.\n**Reason:** {reason}");

      const dmMsg = template
        .replaceAll("{user}", `<@${applicantId}>`)
        .replaceAll("{server}", guild.name)
        .replaceAll("{panel}", panel.name)
        .replaceAll("{manager}", `<@${user.id}>`)
        .replaceAll("{reason}", reason);

      await applicantUser.send(dmMsg).catch(() => console.log(`Failed to DM rejected user ${applicantId}`));
    }

    // Update state
    const submissions = await repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {});
    if (submissions[applicantId]?.[panelId]) {
      submissions[applicantId][panelId].status = "rejected";
      submissions[applicantId][panelId].reason = reason;
    }
    await repos.jsonDocumentRepo.save("applications_submissions", guildId, submissions);

    // Update V2 Container
    const originalText = interaction.message.components[0]?.components?.[0]?.components?.[0]?.content || "";
    let updatedText = originalText.replace("📋 تقديم جديد:", "❌ تم رفض التقديم:");
    updatedText += `\n\n**${guild.preferredLocale === "ar" ? "القرار" : "Decision"}:** ${guild.preferredLocale === "ar" ? `مرفوض بواسطة <@${user.id}>` : `Rejected by <@${user.id}>`}`;
    updatedText += `\n**${guild.preferredLocale === "ar" ? "سبب الرفض" : "Reason"}:** ${reason}`;

    const rejectContainer = new ContainerBuilder()
      .setAccentColor(0xED4245);

    const originalThumbnail = interaction.message.components[0]?.components?.[0]?.accessory?.media?.url;

    if (originalThumbnail) {
      rejectContainer.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)))
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(originalThumbnail))
      );
    } else {
      rejectContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(updatedText.substring(0, 4000)));
    }

    await interaction.editReply({ components: [rejectContainer], flags: MessageFlags.IsComponentsV2 });

    // Dispatch Log
    try {
      dispatchLog({
        guild,
        category: 'server',
        event: 'roleUpdate',
        client,
        payload: {
          title: `❌ Reject Application: ${panel.name}`,
          description: `**Manager:** <@${user.id}>\n**Applicant:** <@${applicantId}>\n**Reason:** ${reason}`,
          color: 0xED4245
        }
      });
    } catch (err) {
      console.error("dispatchLog error:", err);
    }
  }
}

module.exports = {
  invalidateApplicationsCache,
  sendApplicationPanel,
  execute
};
