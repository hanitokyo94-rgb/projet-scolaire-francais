'use strict';

const crypto = require('crypto');
const { loadSubs, saveSubs, loadCodes, saveCodes, loadSettings, saveSettings, loadBal, saveBal,
        OWNER_ID, genCode, planLabel, dateStr } = require('./utils');

function execChangePlan(guildId, plan) {
    const newType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const subsData = loadSubs();
    const sub = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    const oldPlan = sub.plan;
    sub.plan = newType;
    saveSubs(subsData);
    const settings = loadSettings();
    if (!settings[guildId]) settings[guildId] = {};
    settings[guildId].plan = newType === 'max_monthly' ? 'MAX' : 'PRO';
    saveSettings(settings);
    return {
        ok: true,
        oldPlan,
        newPlan: newType,
        userId: sub.userId,
        msg: `✅ تم تغيير خطة السيرفر ${guildId}\n${planLabel(oldPlan)} → ${planLabel(newType)}`
    };
}

function execAddSub(guildId, userId, plan, days) {
    const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const subsData = loadSubs();
    const existing = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
    if (existing) return { ok: false, msg: `⚠️ السيرفر ${guildId} لديه اشتراك نشط — الخطة: ${planLabel(existing.plan)} — ينتهي: ${dateStr(existing.expiresAt)}` };
    const now = new Date();
    const expiry = new Date(now.getTime() + days * 86400000);
    const codeStr = genCode();
    const sub = {
        id: crypto.randomUUID(), code: codeStr, plan: planType, durationDays: days,
        price: planType === 'max_monthly' ? '$14.00' : '$7.00',
        guildId, guildName: guildId, userId, userName: userId,
        activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active',
    };
    subsData.subscriptions.push(sub);
    saveSubs(subsData);
    const settings = loadSettings();
    if (!settings[guildId]) settings[guildId] = {};
    settings[guildId].plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
    saveSettings(settings);
    return { ok: true, userId, planType, days, expiry: expiry.toISOString(), code: codeStr, msg: `✅ تم إضافة الاشتراك\nالسيرفر: ${guildId}\nالخطة: ${planLabel(planType)}\nالمدة: ${days} يوم\nينتهي: ${dateStr(expiry.toISOString())}\nالكود: ${codeStr}` };
}

function execDeleteSub(guildId) {
    const subsData = loadSubs();
    const idx = subsData.subscriptions.findIndex(s => s.guildId === guildId && s.status === 'active');
    if (idx === -1) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    const sub = subsData.subscriptions[idx];
    subsData.subscriptions.splice(idx, 1);
    saveSubs(subsData);
    const settings = loadSettings();
    if (settings[guildId]) { settings[guildId].plan = 'free'; saveSettings(settings); }
    return { ok: true, userId: sub.userId, plan: sub.plan, msg: `✅ تم حذف الاشتراك\nالسيرفر: ${guildId}\nالخطة: ${planLabel(sub.plan)}` };
}

function execRenewSub(guildId, days) {
    const subsData = loadSubs();
    const sub = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${guildId}` };
    const newExpiry = new Date(Math.max(Date.now(), new Date(sub.expiresAt).getTime()) + days * 86400000);
    sub.expiresAt = newExpiry.toISOString();
    saveSubs(subsData);
    return { ok: true, msg: `✅ تم التجديد\nالسيرفر: ${guildId}\nمدة التجديد: ${days} يوم\nينتهي الآن: ${dateStr(newExpiry.toISOString())}` };
}

function execTransferSub(fromId, toId) {
    const subsData = loadSubs();
    const sub = subsData.subscriptions.find(s => s.guildId === fromId && s.status === 'active');
    if (!sub) return { ok: false, msg: `❌ لا يوجد اشتراك نشط للسيرفر ${fromId}` };
    if (subsData.subscriptions.find(s => s.guildId === toId && s.status === 'active')) return { ok: false, msg: `⚠️ السيرفر ${toId} لديه اشتراك نشط بالفعل` };
    const settings = loadSettings();
    if (settings[fromId]) settings[fromId].plan = 'free';
    sub.guildId = toId; sub.guildName = toId;
    if (!settings[toId]) settings[toId] = {};
    settings[toId].plan = sub.plan === 'max_monthly' ? 'MAX' : 'PRO';
    saveSettings(settings); saveSubs(subsData);
    return { ok: true, msg: `✅ تم نقل الاشتراك\nمن: ${fromId} → إلى: ${toId}\nالخطة: ${planLabel(sub.plan)}` };
}

function execCreateCode(plan, days) {
    const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
    const codesData = loadCodes();
    let code; let attempts = 0;
    do { code = genCode(); attempts++; } while (codesData.codes[code] && attempts < 100);
    const pricePerMonth = planType === 'max_monthly' ? 14 : 7;
    const price = `$${Math.round((days / 30) * pricePerMonth)}.00`;
    codesData.codes[code] = { plan: planType, durationDays: days, price, used: false, usedBy: null, usedAt: null, createdBy: OWNER_ID, createdAt: new Date().toISOString() };
    saveCodes(codesData);
    return { ok: true, code, codeObj: codesData.codes[code], msg: `✅ تم إنشاء الكود\nالكود: ${code}\nالخطة: ${planLabel(planType)}\nالمدة: ${days} يوم\nالسعر: ${price}` };
}

function execGetBalance(userId) {
    const store = loadBal();
    const bal = store[userId];
    const label = bal === '&%' ? 'غير محدود' : bal ? `$${parseFloat(bal).toFixed(2)}` : '$0.00';
    return { ok: true, msg: `💰 رصيد ${userId}: ${label}` };
}

function execAddBalance(userId, amount) {
    const store = loadBal();
    const prev = store[userId];
    if (amount === '&%' || amount === 'unlimited') {
        store[userId] = '&%'; saveBal(store);
        return { ok: true, msg: `♾️ تم تعيين رصيد ${userId} غير محدود` };
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
    const prevNum = prev === '&%' ? 0 : (parseFloat(prev) || 0);
    store[userId] = Math.round((prevNum + amt) * 100) / 100;
    saveBal(store);
    return { ok: true, msg: `✅ تم إضافة الرصيد\nالمستخدم: ${userId}\nالمضاف: $${amt.toFixed(2)}\nالجديد: $${store[userId].toFixed(2)}` };
}

function execRemoveBalance(userId, amount) {
    const store = loadBal(); const prev = store[userId];
    if (prev === '&%') return { ok: false, msg: `⚠️ رصيد ${userId} غير محدود — لا يمكن الطرح` };
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
    const prevNum = parseFloat(prev) || 0;
    store[userId] = Math.max(0, Math.round((prevNum - amt) * 100) / 100);
    saveBal(store);
    return { ok: true, msg: `✅ تم طرح الرصيد\nالمستخدم: ${userId}\nالمطروح: $${amt.toFixed(2)}\nالجديد: $${store[userId].toFixed(2)}` };
}

function execSetBalance(userId, amount) {
    const store = loadBal();
    if (amount === '&%' || amount === 'unlimited' || amount === 'غير محدود') {
        store[userId] = '&%'; saveBal(store);
        return { ok: true, msg: `♾️ تم تعيين رصيد ${userId} غير محدود` };
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt < 0) return { ok: false, msg: '❌ مبلغ غير صالح' };
    store[userId] = Math.round(amt * 100) / 100;
    saveBal(store);
    return { ok: true, msg: `✅ تم تعيين رصيد ${userId}: $${store[userId].toFixed(2)}` };
}

module.exports = {
    execChangePlan, execAddSub, execDeleteSub, execRenewSub, execTransferSub,
    execCreateCode, execGetBalance, execAddBalance, execRemoveBalance, execSetBalance,
};
