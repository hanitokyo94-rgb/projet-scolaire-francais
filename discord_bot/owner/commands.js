'use strict';

const crypto = require('crypto');
const { loadSubs, saveSubs, loadCodes, saveCodes, loadSettings, saveSettings, loadBal, saveBal,
        OWNER_ID, parseDuration, genCode, planLabel, daysLeft, dateStr,
        addSupportRole, removeSupportRole, buildSubsPage, buildCodesPage } = require('./utils');

async function handle(message) {
    if (message.author.id !== OWNER_ID) return false;

    const text  = message.content.trim();

    if (/اشتراكات|عرض اشتراكات/.test(text)) {
        const subs = loadSubs().subscriptions.filter(s => s.status === 'active');
        const { content, components } = buildSubsPage(subs, 1);
        await message.reply({ content, components });
        return true;
    }

    if (/اكواد|أكواد|عرض اكواد|عرض الاكواد/.test(text)) {
        const codes = loadCodes().codes;
        const { content, components } = buildCodesPage(codes, 1);
        await message.reply({ content, components });
        return true;
    }

    const addMatch = text.match(
        /ضيف\s+اشتراك\s+(pro|max)\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)\s+(?:حق\s+|مستخدم\s+|user\s+)?(?:<@!?)?(\d+)>?\s*(?:مدة\s+)?(\d+)?\s*(شهر|شهور|سنة|سنه|يوم|أيام|ايام)/i
    );
    if (addMatch) {
        const planType  = addMatch[1].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';
        const guildId   = addMatch[2];
        const userId    = addMatch[3];
        const n         = parseInt(addMatch[4]) || 1;
        const unit      = addMatch[5];
        const days      = parseDuration(n, unit);

        const subsData = loadSubs();
        const existing = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
        if (existing) {
            await message.reply(
                `⚠️ السيرفر ${guildId} لديه اشتراك نشط!\n` +
                `الخطة: ${planLabel(existing.plan)}\n` +
                `ينتهي: ${dateStr(existing.expiresAt)}\n\n` +
                `استخدم "جدد ${guildId} ${n} ${unit}" لتمديده أو "احذف اشتراك ${guildId}" أولاً.`
            );
            return true;
        }

        const now      = new Date();
        const expiry   = new Date(now.getTime() + days * 86400000);
        const codeStr  = genCode();
        const sub = {
            id:          crypto.randomUUID(),
            code:        codeStr,
            plan:        planType,
            durationDays: days,
            price:       planType === 'max_monthly' ? '$14.00' : '$7.00',
            guildId,
            guildName:   guildId,
            userId,
            userName:    userId,
            activatedAt: now.toISOString(),
            expiresAt:   expiry.toISOString(),
            status:      'active',
        };
        subsData.subscriptions.push(sub);
        saveSubs(subsData);

        const settings = loadSettings();
        if (!settings[guildId]) settings[guildId] = {};
        settings[guildId].plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
        saveSettings(settings);

        await addSupportRole(userId, planType);

        await message.reply(
            `✅ تم إضافة الاشتراك\n` +
            `السيرفر: ${guildId}\n` +
            `المستخدم: ${userId}\n` +
            `الخطة: ${planLabel(planType)}\n` +
            `المدة: ${days} يوم\n` +
            `ينتهي: ${dateStr(expiry.toISOString())}\n` +
            `الكود: ${codeStr}`
        );
        return true;
    }

    const delMatch = text.match(/احذف\s+اشتراك\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)/i);
    if (delMatch) {
        const guildId  = delMatch[1];
        const subsData = loadSubs();
        const idx      = subsData.subscriptions.findIndex(s => s.guildId === guildId && s.status === 'active');
        if (idx === -1) {
            await message.reply(`❌ لا يوجد اشتراك نشط للسيرفر ${guildId}`);
            return true;
        }
        const sub = subsData.subscriptions[idx];
        subsData.subscriptions.splice(idx, 1);
        saveSubs(subsData);

        const settings = loadSettings();
        if (settings[guildId]) { settings[guildId].plan = 'free'; saveSettings(settings); }

        await removeSupportRole(sub.userId, sub.plan);

        await message.reply(
            `✅ تم حذف الاشتراك\n` +
            `السيرفر: ${guildId}\n` +
            `الخطة: ${planLabel(sub.plan)}\n` +
            `المستخدم: ${sub.userId}`
        );
        return true;
    }

    const renewMatch = text.match(/جدد\s+(?:لسيرفر\s+|سيرفر\s+)?(\d+)\s+(?:مدة\s+)?(\d+)\s*(شهر|شهور|سنة|سنه|يوم|أيام|ايام)/i);
    if (renewMatch) {
        const guildId  = renewMatch[1];
        const n        = parseInt(renewMatch[2]);
        const unit     = renewMatch[3];
        const days     = parseDuration(n, unit);

        const subsData = loadSubs();
        const sub      = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
        if (!sub) {
            await message.reply(`❌ لا يوجد اشتراك نشط للسيرفر ${guildId}`);
            return true;
        }

        const newExpiry        = new Date(Math.max(Date.now(), new Date(sub.expiresAt).getTime()) + days * 86400000);
        sub.expiresAt          = newExpiry.toISOString();
        saveSubs(subsData);

        await message.reply(
            `✅ تم التجديد\n` +
            `السيرفر: ${guildId}\n` +
            `مدة التجديد: ${days} يوم\n` +
            `ينتهي الآن: ${dateStr(newExpiry.toISOString())}`
        );
        return true;
    }

    const changeMatch = text.match(/غير\s+(?:خطة|الخطة)\s+(\d+)\s+(?:الى|إلى|to)\s+(pro|max)/i);
    if (changeMatch) {
        const guildId  = changeMatch[1];
        const newType  = changeMatch[2].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';

        const subsData = loadSubs();
        const sub      = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
        if (!sub) {
            await message.reply(`❌ لا يوجد اشتراك نشط للسيرفر ${guildId}`);
            return true;
        }

        const oldPlan = sub.plan;
        sub.plan      = newType;
        saveSubs(subsData);

        const settings = loadSettings();
        if (!settings[guildId]) settings[guildId] = {};
        settings[guildId].plan = newType === 'max_monthly' ? 'MAX' : 'PRO';
        saveSettings(settings);

        await removeSupportRole(sub.userId, oldPlan);
        await addSupportRole(sub.userId, newType);

        await message.reply(
            `✅ تم تغيير الخطة\n` +
            `السيرفر: ${guildId}\n` +
            `${planLabel(oldPlan)} → ${planLabel(newType)}`
        );
        return true;
    }

    const transferMatch = text.match(/انقل\s+(?:اشتراك\s+)?(?:من\s+)?(\d+)\s+(?:الى|إلى|to)\s+(\d+)/i);
    if (transferMatch) {
        const fromId   = transferMatch[1];
        const toId     = transferMatch[2];

        const subsData = loadSubs();
        const sub      = subsData.subscriptions.find(s => s.guildId === fromId && s.status === 'active');
        if (!sub) {
            await message.reply(`❌ لا يوجد اشتراك نشط للسيرفر ${fromId}`);
            return true;
        }
        const target = subsData.subscriptions.find(s => s.guildId === toId && s.status === 'active');
        if (target) {
            await message.reply(`⚠️ السيرفر ${toId} لديه اشتراك نشط بالفعل`);
            return true;
        }

        const settings = loadSettings();
        if (settings[fromId]) { settings[fromId].plan = 'free'; }
        sub.guildId   = toId;
        sub.guildName = toId;
        if (!settings[toId]) settings[toId] = {};
        settings[toId].plan = sub.plan === 'max_monthly' ? 'MAX' : 'PRO';
        saveSettings(settings);
        saveSubs(subsData);

        await message.reply(
            `✅ تم النقل\n` +
            `من: ${fromId} → الى: ${toId}\n` +
            `الخطة: ${planLabel(sub.plan)}`
        );
        return true;
    }

    const codeMatch = text.match(/(?:سوي|كود|انشئ|اعمل)\s+كود\s+(pro|max)\s+(?:مدة\s+)?(\d+)?\s*(ايام|أيام|يوم|شهر|شهور|سنة|سنه|day|month|year)/i);
    if (codeMatch) {
        const planType = codeMatch[1].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';
        const n        = parseInt(codeMatch[2]) || 1;
        const unit     = codeMatch[3];
        const days     = parseDuration(n, unit);

        const codesData = loadCodes();
        let code;
        let attempts = 0;
        do { code = genCode(); attempts++; } while (codesData.codes[code] && attempts < 100);

        const pricePerMonth = planType === 'max_monthly' ? 14 : 7;
        const price = `$${Math.round((days / 30) * pricePerMonth)}.00`;

        codesData.codes[code] = {
            plan:        planType,
            durationDays: days,
            price,
            used:        false,
            usedBy:      null,
            usedAt:      null,
            createdBy:   OWNER_ID,
            createdAt:   new Date().toISOString(),
        };
        saveCodes(codesData);

        const unitLabel = /يوم|ايام|أيام|day/.test(unit) ? `${days} يوم` : /شهر|month/.test(unit) ? `${n} شهر` : `${n} سنة`;
        await message.reply(
            `✅ تم إنشاء الكود\n` +
            `الكود: ${code}\n` +
            `الخطة: ${planLabel(planType)}\n` +
            `المدة: ${unitLabel} (${days} يوم)\n` +
            `السعر: ${price}`
        );
        return true;
    }

    const balCheck = text.match(/^رصيد\s+(\d+)$/i);
    if (balCheck) {
        const userId = balCheck[1];
        const store  = loadBal();
        const bal    = store[userId];
        const label  = bal === '&%' ? 'غير محدود' : bal ? `$${parseFloat(bal).toFixed(2)}` : '$0.00';
        await message.reply(`💰 رصيد ${userId}: ${label}`);
        return true;
    }

    const addBalMatch = text.match(/ضيف\s+رصيد\s+(\d+)\s+(.+)/i);
    if (addBalMatch) {
        const userId = addBalMatch[1];
        const amtStr = addBalMatch[2].trim().toLowerCase();
        const store  = loadBal();
        const prev   = store[userId];
        const prevLabel = prev === '&%' ? 'غير محدود' : `$${(parseFloat(prev) || 0).toFixed(2)}`;

        if (amtStr === 'غير محدود' || amtStr === 'unlimited' || amtStr === '&%') {
            store[userId] = '&%';
            saveBal(store);
            await message.reply(`♾️ تم تعيين رصيد ${userId} غير محدود\nالسابق: ${prevLabel}`);
        } else {
            const amount  = parseFloat(amtStr);
            if (isNaN(amount) || amount <= 0) {
                await message.reply(`❌ مبلغ غير صالح. استخدم رقم أكبر من صفر أو "غير محدود"`);
                return true;
            }
            const prevNum     = prev === '&%' ? 0 : (parseFloat(prev) || 0);
            store[userId]     = Math.round((prevNum + amount) * 100) / 100;
            saveBal(store);
            await message.reply(
                `✅ تم إضافة الرصيد\n` +
                `المستخدم: ${userId}\n` +
                `المضاف: $${amount.toFixed(2)}\n` +
                `السابق: ${prevLabel} → الجديد: $${store[userId].toFixed(2)}`
            );
        }
        return true;
    }

    const removeBalMatch = text.match(/(?:اشيل|امسح|اطرح)\s+رصيد\s+(\d+)\s+([0-9.]+)/i);
    if (removeBalMatch) {
        const userId = removeBalMatch[1];
        const amount = parseFloat(removeBalMatch[2]);
        const store  = loadBal();
        const prev   = store[userId];

        if (prev === '&%') {
            await message.reply(`⚠️ رصيد ${userId} غير محدود — لا يمكن الطرح منه.\nاستخدم "ضيف رصيد ${userId} [مبلغ]" لتعيين قيمة محددة أولاً.`);
            return true;
        }
        const prevNum     = parseFloat(prev) || 0;
        store[userId]     = Math.max(0, Math.round((prevNum - amount) * 100) / 100);
        saveBal(store);
        await message.reply(
            `✅ تم طرح الرصيد\n` +
            `المستخدم: ${userId}\n` +
            `المطروح: $${amount.toFixed(2)}\n` +
            `السابق: $${prevNum.toFixed(2)} → الجديد: $${store[userId].toFixed(2)}`
        );
        return true;
    }

    const setBalMatch = text.match(/(?:عين|غير|حدد|اجعل)\s+رصيد\s+(\d+)\s+(.+)/i);
    if (setBalMatch) {
        const userId = setBalMatch[1];
        const amtStr = setBalMatch[2].trim().toLowerCase();
        const store  = loadBal();
        const prev   = store[userId];
        const prevLabel = prev === '&%' ? 'غير محدود' : `$${(parseFloat(prev) || 0).toFixed(2)}`;

        if (amtStr === 'غير محدود' || amtStr === 'unlimited' || amtStr === '&%') {
            store[userId] = '&%';
            saveBal(store);
            await message.reply(`♾️ تم تعيين رصيد ${userId} غير محدود\nالسابق: ${prevLabel}`);
        } else {
            const amount = parseFloat(amtStr);
            if (isNaN(amount) || amount < 0) {
                await message.reply(`❌ مبلغ غير صالح. استخدم رقم (0 أو أكبر) أو "غير محدود"`);
                return true;
            }
            store[userId] = Math.round(amount * 100) / 100;
            saveBal(store);
            await message.reply(
                `✅ تم تعيين الرصيد\n` +
                `المستخدم: ${userId}\n` +
                `السابق: ${prevLabel} → الجديد: $${store[userId].toFixed(2)}`
            );
        }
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
    if (interaction.user.id !== OWNER_ID) {
        await interaction.reply({ content: '⛔ هذا الزر لصاحب البوت فقط.', ephemeral: true });
        return true;
    }

    const id = interaction.customId;

    if (id.startsWith('ownersubs_')) {
        const parts   = id.split('_');
        const dir     = parts[1];
        const curPage = parseInt(parts[2]) || 1;
        const newPage = dir === 'next' ? curPage + 1 : curPage - 1;
        const subs    = loadSubs().subscriptions.filter(s => s.status === 'active');
        const { content, components } = buildSubsPage(subs, newPage);
        await interaction.update({ content, components });
        return true;
    }

    if (id.startsWith('ownercodes_')) {
        const parts   = id.split('_');
        const dir     = parts[1];
        const curPage = parseInt(parts[2]) || 1;
        const newPage = dir === 'next' ? curPage + 1 : curPage - 1;
        const codes   = loadCodes().codes;
        const { content, components } = buildCodesPage(codes, newPage);
        await interaction.update({ content, components });
        return true;
    }

    return false;
}

module.exports = { handle, handleButton };
