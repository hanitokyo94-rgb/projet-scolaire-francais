'use strict';

const crypto = require('crypto');
const { getRepos } = require('../services/db');
const { OWNER_ID, genCode, planLabel, dateStr } = require('./utils');

async function execChangePlan(guildId, plan) {
    const newType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const repos = getRepos();
    const sub = await repos.subscriptionRepo.getByGuildId(guildId);
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    const oldPlan = sub.plan;
    sub.plan = newType;
    await repos.subscriptionRepo.save(sub);

    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
    settings.plan = newType === 'max_monthly' ? 'MAX' : 'PRO';
    await repos.guildSettingsRepo.save(guildId, settings);

    return {
        ok: true,
        oldPlan,
        newPlan: newType,
        userId: sub.userId,
        msg: `✅ تم تغيير خطة السيرفر ${guildId}\n${planLabel(oldPlan)} → ${planLabel(newType)}`
    };
}

async function execAddSub(guildId, userId, plan, days) {
    const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const repos = getRepos();
    const existing = await repos.subscriptionRepo.getByGuildId(guildId);
    if (existing && existing.status === 'active') return { ok: false, msg: `⚠️ السيرفر ${guildId} لديه اشتراك نشط — الخطة: ${planLabel(existing.plan)} — ينتهي: ${dateStr(existing.expiresAt)}` };
    const now = new Date();
    const expiry = new Date(now.getTime() + days * 86400000);
    const codeStr = genCode();
    const sub = {
        id: crypto.randomUUID(), code: codeStr, plan: planType, durationDays: days,
        price: planType === 'max_monthly' ? '$14.00' : '$7.00',
        guildId, guildName: guildId, userId, userName: userId,
        activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active',
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiry.toISOString(),
        planCode: planType,
    };
    await repos.subscriptionRepo.save(sub);

    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
    settings.plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
    await repos.guildSettingsRepo.save(guildId, settings);

    return { ok: true, userId, planType, days, expiry: expiry.toISOString(), code: codeStr, msg: `✅ تم إضافة الاشتراك\nالسيرفر: ${guildId}\nالخطة: ${planLabel(planType)}\nالمدة: ${days} يوم\nينتهي: ${dateStr(expiry.toISOString())}\nالكود: ${codeStr}` };
}

async function execDeleteSub(guildId) {
    const repos = getRepos();
    const sub = await repos.subscriptionRepo.getByGuildId(guildId);
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    await repos.subscriptionRepo.remove(guildId);

    const settings = await repos.guildSettingsRepo.getByGuildId(guildId);
    if (settings) {
        settings.plan = 'free';
        await repos.guildSettingsRepo.save(guildId, settings);
    }
    return { ok: true, userId: sub.userId, plan: sub.plan, msg: `✅ تم حذف الاشتراك\nالسيرفر: ${guildId}\nالخطة: ${planLabel(sub.plan)}` };
}

async function execRenewSub(guildId, days) {
    const repos = getRepos();
    const sub = await repos.subscriptionRepo.getByGuildId(guildId);
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    const newExpiry = new Date(Math.max(Date.now(), new Date(sub.expiresAt).getTime()) + days * 86400000);
    sub.expiresAt = newExpiry.toISOString();
    sub.currentPeriodEnd = newExpiry.toISOString();
    await repos.subscriptionRepo.save(sub);
    return { ok: true, msg: `✅ تم التجديد\nالسيرفر: ${guildId}\nمدة التجديد: ${days} يوم\nينتهي الآن: ${dateStr(newExpiry.toISOString())}` };
}

async function execTransferSub(fromId, toId) {
    const repos = getRepos();
    const sub = await repos.subscriptionRepo.getByGuildId(fromId);
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${fromId}` };
    const target = await repos.subscriptionRepo.getByGuildId(toId);
    if (target && target.status === 'active') return { ok: false, msg: `⚠️ السيرفر ${toId} لديه اشتراك نشط بالفعل` };

    const fromSettings = await repos.guildSettingsRepo.getByGuildId(fromId);
    if (fromSettings) {
        fromSettings.plan = 'free';
        await repos.guildSettingsRepo.save(fromId, fromSettings);
    }
    await repos.subscriptionRepo.remove(fromId);

    sub.guildId = toId;
    sub.guildName = toId;
    await repos.subscriptionRepo.save(sub);

    const toSettings = await repos.guildSettingsRepo.getByGuildId(toId) || {};
    toSettings.plan = sub.plan === 'max_monthly' ? 'MAX' : 'PRO';
    await repos.guildSettingsRepo.save(toId, toSettings);

    return { ok: true, msg: `✅ تم نقل الاشتراك\nمن: ${fromId} → إلى: ${toId}\nالخطة: ${planLabel(sub.plan)}` };
}

async function execCreateCode(plan, days) {
    const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const repos = getRepos();
    let code;
    let attempts = 0;
    do {
        code = genCode();
        attempts++;
        const existing = await repos.redeemCodeRepo.getByCode(code);
        if (!existing) break;
    } while (attempts < 100);

    const pricePerMonth = planType === 'max_monthly' ? 14 : 7;
    const price = `$${Math.round((days / 30) * pricePerMonth)}.00`;

    const codeData = {
        plan: planType,
        durationDays: days,
        price,
        used: false,
        usedBy: null,
        usedAt: null,
        createdBy: OWNER_ID,
        createdAt: new Date().toISOString(),
    };
    await repos.redeemCodeRepo.save(code, codeData);

    return { ok: true, code, codeObj: codeData, msg: `✅ تم إنشاء الكود\nالكود: ${code}\nالخطة: ${planLabel(planType)}\nالمدة: ${days} يوم\nالسعر: ${price}` };
}

async function execGetBalance(userId) {
    const repos = getRepos();
    const user = await repos.userRepo.getByDiscordId(userId);
    const bal = user ? user.balance : 0;
    const label = bal === '&%' ? 'غير محدود' : bal ? `$${parseFloat(bal).toFixed(2)}` : '$0.00';
    return { ok: true, msg: `💰 رصيد ${userId}: ${label}` };
}

async function execAddBalance(userId, amount) {
    const repos = getRepos();
    let user = await repos.userRepo.getByDiscordId(userId);
    if (!user) {
        user = {
            id: crypto.randomUUID(),
            discordId: userId,
            username: `user_${userId}`,
            createdAt: new Date().toISOString(),
            balance: 0,
            currency: 'USD',
        };
    }
    const prev = user.balance;
    const prevLabel = prev === '&%' ? 'غير محدود' : `$${(parseFloat(prev) || 0).toFixed(2)}`;

    if (amount === '&%' || amount === 'unlimited') {
        user.balance = '&%';
        await repos.userRepo.save(user);
        return { ok: true, msg: `♾️ تم تعيين رصيد ${userId} غير محدود\nالسابق: ${prevLabel}` };
    } else {
        const amt = parseFloat(amount);
        if (isNaN(amt) || amt <= 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
        const prevNum = prev === '&%' ? 0 : (parseFloat(prev) || 0);
        user.balance = Math.round((prevNum + amt) * 100) / 100;
        await repos.userRepo.save(user);
        return { ok: true, msg: `✅ تم إضافة الرصيد\nالمستخدم: ${userId}\nالمضاف: $${amt.toFixed(2)}\nالسابق: ${prevLabel} → الجديد: $${user.balance.toFixed(2)}` };
    }
}

async function execRemoveBalance(userId, amount) {
    const repos = getRepos();
    let user = await repos.userRepo.getByDiscordId(userId);
    if (!user) return { ok: false, msg: `❌ المستخدم ${userId} غير موجود في قاعدة البيانات` };
    const prev = user.balance;
    if (prev === '&%') return { ok: false, msg: `⚠️ رصيد ${userId} غير محدود — لا يمكن الطرح منه.\nاستخدم "ضيف رصيد ${userId} [مبلغ]" لتعيين قيمة محددة أولاً.` };
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
    const prevNum = parseFloat(prev) || 0;
    user.balance = Math.max(0, Math.round((prevNum - amt) * 100) / 100);
    await repos.userRepo.save(user);
    return { ok: true, msg: `✅ تم طرح الرصيد\nالمستخدم: ${userId}\nالمطروح: $${amt.toFixed(2)}\nالسابق: $${prevNum.toFixed(2)} → الجديد: $${user.balance.toFixed(2)}` };
}

async function execSetBalance(userId, amount) {
    const repos = getRepos();
    let user = await repos.userRepo.getByDiscordId(userId);
    if (!user) {
        user = {
            id: crypto.randomUUID(),
            discordId: userId,
            username: `user_${userId}`,
            createdAt: new Date().toISOString(),
            balance: 0,
            currency: 'USD',
        };
    }
    const prev = user.balance;
    const prevLabel = prev === '&%' ? 'غير محدود' : `$${(parseFloat(prev) || 0).toFixed(2)}`;

    if (amount === '&%' || amount === 'unlimited' || amount === 'غير محدود') {
        user.balance = '&%';
        await repos.userRepo.save(user);
        return { ok: true, msg: `♾️ تم تعيين رصيد ${userId} غير محدود\nالسابق: ${prevLabel}` };
    } else {
        const amt = parseFloat(amount);
        if (isNaN(amt) || amt < 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
        user.balance = Math.round(amt * 100) / 100;
        await repos.userRepo.save(user);
        return { ok: true, msg: `✅ تم تعيين الرصيد\nالمستخدم: ${userId}\nالسابق: ${prevLabel} → الجديد: $${user.balance.toFixed(2)}` };
    }
}

module.exports = {
    execChangePlan, execAddSub, execDeleteSub, execRenewSub, execTransferSub,
    execCreateCode, execGetBalance, execAddBalance, execRemoveBalance, execSetBalance,
};
