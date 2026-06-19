'use strict';

const { getRepos } = require('../services/db');
const { isOwner, parseDuration, planLabel, daysLeft, dateStr,
        addSupportRole, removeSupportRole, buildSubsPage, buildCodesPage } = require('./utils');

async function handle(message) {
    if (!isOwner(message.author.id)) return false;

    const text  = message.content.trim();

    if (/اشتراكات|عرض اشتراكات/.test(text)) {
        const repos = getRepos();
        const subsData = await repos.subscriptionRepo.getAll();
        const subs = subsData.subscriptions.filter(s => s.status === 'active');
        const { content, components } = buildSubsPage(subs, 1);
        await message.reply({ content, components });
        return true;
    }

    if (/اكواد|أكواد|عرض اكواد|عرض الاكواد/.test(text)) {
        const repos = getRepos();
        const codes = await repos.redeemCodeRepo.getAll();
        const { content, components } = buildCodesPage(codes, 1);
        await message.reply({ content, components });
        return true;
    }

    const addMatch = text.match(
        /ضيف\s+اشتراك\s+(pro|max)\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)\s+(?:حق\s+|مستخدم\s+|user\s+)?(?:<@!?)?(\d+)>?\s*(?:مدة\s+)?(\d+)?\s*(شهر|شهور|سنة|سنه|يوم|أيام|ايام)/i
    );
    if (addMatch) {
        const planType  = addMatch[1].toLowerCase();
        const guildId   = addMatch[2];
        const userId    = addMatch[3];
        const n         = parseInt(addMatch[4]) || 1;
        const unit      = addMatch[5];
        const days      = parseDuration(n, unit);

        const { execAddSub } = require('./exec');
        const res = await execAddSub(guildId, userId, planType, days);
        if (res.ok) {
            await addSupportRole(userId, res.planType);
        }
        await message.reply(res.msg);
        return true;
    }

    const delMatch = text.match(/احذف\s+اشتراك\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)/i);
    if (delMatch) {
        const guildId  = delMatch[1];
        const { execDeleteSub } = require('./exec');
        const res = await execDeleteSub(guildId);
        if (res.ok) {
            await removeSupportRole(res.userId, res.plan);
        }
        await message.reply(res.msg);
        return true;
    }

    const renewMatch = text.match(/جدد\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)\s+(?:مدة\s+)?(\d+)\s*(شهر|شهور|سنة|سنه|يوم|أيام|ايام)/i);
    if (renewMatch) {
        const guildId  = renewMatch[1];
        const n        = parseInt(renewMatch[2]);
        const unit     = renewMatch[3];
        const days     = parseDuration(n, unit);

        const { execRenewSub } = require('./exec');
        const res = await execRenewSub(guildId, days);
        await message.reply(res.msg);
        return true;
    }

    const changeMatch = text.match(/غير\s+(?:خطة|الخطة)\s+(\d+)\s+(?:الى|إلى|to)\s+(pro|max)/i);
    if (changeMatch) {
        const guildId  = changeMatch[1];
        const planType  = changeMatch[2].toLowerCase();

        const { execChangePlan } = require('./exec');
        const res = await execChangePlan(guildId, planType);
        if (res.ok) {
            await removeSupportRole(res.userId, res.oldPlan);
            await addSupportRole(res.userId, res.newPlan);
        }
        await message.reply(res.msg);
        return true;
    }

    const transferMatch = text.match(/انقل\s+(?:اشتراك\s+)?(?:من\s+)?(\d+)\s+(?:الى|إلى|to)\s+(\d+)/i);
    if (transferMatch) {
        const fromId   = transferMatch[1];
        const toId     = transferMatch[2];

        const { execTransferSub } = require('./exec');
        const res = await execTransferSub(fromId, toId);
        await message.reply(res.msg);
        return true;
    }

    const codeMatch = text.match(/(?:سوي|كود|انشئ|اعمل)\s+كود\s+(pro|max)\s+(?:مدة\s+)?(\d+)?\s*(ايام|أيام|يوم|شهر|شهور|سنة|سنه|day|month|year)/i);
    if (codeMatch) {
        const planType = codeMatch[1].toLowerCase();
        const n        = parseInt(codeMatch[2]) || 1;
        const unit     = codeMatch[3];
        const days     = parseDuration(n, unit);

        const { execCreateCode } = require('./exec');
        const res = await execCreateCode(planType, days);
        await message.reply(res.msg);
        return true;
    }

    const balCheck = text.match(/^رصيد\s+(\d+)$/i);
    if (balCheck) {
        const userId = balCheck[1];
        const { execGetBalance } = require('./exec');
        const res = await execGetBalance(userId);
        await message.reply(res.msg);
        return true;
    }

    const addBalMatch = text.match(/ضيف\s+رصيد\s+(\d+)\s+(.+)/i);
    if (addBalMatch) {
        const userId = addBalMatch[1];
        const amount = addBalMatch[2].trim();

        const { execAddBalance } = require('./exec');
        const res = await execAddBalance(userId, amount);
        await message.reply(res.msg);
        return true;
    }

    const removeBalMatch = text.match(/(?:اشيل|امسح|اطرح)\s+رصيد\s+(\d+)\s+([0-9.]+)/i);
    if (removeBalMatch) {
        const userId = removeBalMatch[1];
        const amount = removeBalMatch[2].trim();

        const { execRemoveBalance } = require('./exec');
        const res = await execRemoveBalance(userId, amount);
        await message.reply(res.msg);
        return true;
    }

    const setBalMatch = text.match(/(?:عين|غير|حدد|اجعل)\s+رصيد\s+(\d+)\s+(.+)/i);
    if (setBalMatch) {
        const userId = setBalMatch[1];
        const amount = setBalMatch[2].trim();

        const { execSetBalance } = require('./exec');
        const res = await execSetBalance(userId, amount);
        await message.reply(res.msg);
        return true;
    }

    if (/^مساعدة$|^help$/i.test(text)) {
        await message.reply([
            '🎛️ أوامر التحكم في الخاص',
            '',
            '📋 الاشتراكات:',
            'اشتراكات — عرض كل الاشتراكات (مع أزرار تصفح)',
            'ضيف اشتراك pro/max [ID سيرفر] [ID مستخدم] [N] [شهر|سنة|يوم]',
            'احذف اشتراك [ID سيرفر]',
            'جدد [ID سيرفر] [N] [شهر|سنة|يوم]',
            'غير خطة [ID] الى pro/max',
            'انقل [ID1] الى [ID2]',
            '',
            '🔑 الأكواد:',
            'اكواد — عرض كل الأكواد (مع أزرار تصفح)',
            'سوي كود pro [N] [يوم|شهر|سنة]',
            'سوي كود max [N] [يوم|شهر|سنة]',
            '',
            '💰 الرصيد:',
            'رصيد [ID] — عرض رصيد مستخدم',
            'ضيف رصيد [ID] [مبلغ | غير محدود] — يضيف للرصيد الحالي',
            'اشيل رصيد [ID] [مبلغ] — يطرح من الرصيد',
            'عين رصيد [ID] [مبلغ | غير محدود] — يعين رصيد محدد مباشرة',
        ].join('\n'));
        return true;
    }

    return false;
}

async function handleButton(interaction) {
    if (!isOwner(interaction.user.id)) {
        await interaction.reply({ content: '⛔ هذا الزر لصاحب البوت فقط.', ephemeral: true });
        return true;
    }

    const id = interaction.customId;

    if (id.startsWith('ownersubs_')) {
        const parts   = id.split('_');
        const dir     = parts[1];
        const curPage = parseInt(parts[2]) || 1;
        const newPage = dir === 'next' ? curPage + 1 : curPage - 1;
        const repos   = getRepos();
        const subsData = await repos.subscriptionRepo.getAll();
        const subs    = subsData.subscriptions.filter(s => s.status === 'active');
        const { content, components } = buildSubsPage(subs, newPage);
        await interaction.update({ content, components });
        return true;
    }

    if (id.startsWith('ownercodes_')) {
        const parts   = id.split('_');
        const dir     = parts[1];
        const curPage = parseInt(parts[2]) || 1;
        const newPage = dir === 'next' ? curPage + 1 : curPage - 1;
        const repos   = getRepos();
        const codes   = await repos.redeemCodeRepo.getAll();
        const { content, components } = buildCodesPage(codes, newPage);
        await interaction.update({ content, components });
        return true;
    }

    return false;
}

module.exports = { handle, handleButton };
