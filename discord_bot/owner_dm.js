'use strict';

/**
 * owner_dm.js — نظام التحكم في الخاص لصاحب البوت
 * يستجيب فقط للمستخدم 1170686818224705607
 * جميع الردود نص عادي (بدون embed)
 */

const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const OWNER_ID        = '1170686818224705607';
const SUBS_PATH       = path.join(__dirname, 'subs.json');
const CODES_PATH      = path.join(__dirname, 'codes.json');
const SETTINGS_PATH   = path.join(__dirname, 'settings.json');
const BAL_PATH        = path.join(__dirname, '..', 'agent4$.json');

const SUPPORT_GUILD_ID = '1453206863758889146';
const PRO_ROLE_ID      = '1484006592784367699';
const MAX_ROLE_ID      = '1488341379976401119';
const BOT_TOKEN        = 'MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y';

const PAGE_SIZE = 5;

// ─── File helpers ────────────────────────────────────────────────────────────
function loadSubs()     { try { return JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8')); }     catch { return { subscriptions: [] }; } }
function saveSubs(d)    { fs.writeFileSync(SUBS_PATH, JSON.stringify(d, null, 2)); }
function loadCodes()    { try { return JSON.parse(fs.readFileSync(CODES_PATH, 'utf8')); }    catch { return { codes: {} }; } }
function saveCodes(d)   { fs.writeFileSync(CODES_PATH, JSON.stringify(d, null, 2)); }
function loadSettings() { try { return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')); } catch { return {}; } }
function saveSettings(d){ fs.writeFileSync(SETTINGS_PATH, JSON.stringify(d, null, 2)); }
function loadBal()      { try { return JSON.parse(fs.readFileSync(BAL_PATH, 'utf8')); }      catch { return {}; } }
function saveBal(d)     { fs.writeFileSync(BAL_PATH, JSON.stringify(d, null, 2)); }

// ─── Discord role helpers ─────────────────────────────────────────────────────
async function addSupportRole(userId, plan) {
    const isMax = plan === 'max_monthly' || plan === 'max_yearly' || plan === 'MAX' || plan === 'max';
    const roleId   = isMax ? MAX_ROLE_ID : PRO_ROLE_ID;
    const otherId  = isMax ? PRO_ROLE_ID : MAX_ROLE_ID;
    const headers  = { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' };
    const base     = `https://discord.com/api/v10/guilds/${SUPPORT_GUILD_ID}/members/${userId}/roles`;
    await fetch(`${base}/${otherId}`, { method: 'DELETE', headers }).catch(() => {});
    await fetch(`${base}/${roleId}`,  { method: 'PUT',    headers, body: '{}' }).catch(() => {});
}

async function removeSupportRole(userId, plan) {
    const isMax  = plan === 'max_monthly' || plan === 'max_yearly' || plan === 'MAX' || plan === 'max';
    const roleId = isMax ? MAX_ROLE_ID : PRO_ROLE_ID;
    const headers = { Authorization: `Bot ${BOT_TOKEN}` };
    const base    = `https://discord.com/api/v10/guilds/${SUPPORT_GUILD_ID}/members/${userId}/roles`;
    await fetch(`${base}/${roleId}`,  { method: 'DELETE', headers }).catch(() => {});
    // Also remove the other role to be safe
    const otherId = isMax ? PRO_ROLE_ID : MAX_ROLE_ID;
    await fetch(`${base}/${otherId}`, { method: 'DELETE', headers }).catch(() => {});
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function parseDuration(n, unit) {
    const num = parseInt(n) || 1;
    const u   = (unit || '').toLowerCase();
    if (/سنة|سنه|year/.test(u)) return num * 365;
    if (/يوم|أيام|ايام|day/.test(u))  return num;
    return num * 30; // default = months
}

function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rand  = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${rand(3)}-${rand(4)}-${rand(3)}`;
}

function planLabel(plan) {
    if (plan === 'max_monthly') return '⭐ MAX شهري';
    if (plan === 'max_yearly')  return '⭐ MAX سنوي';
    if (plan === 'monthly')     return '✨ PRO شهري';
    if (plan === 'yearly')      return '✨ PRO سنوي';
    if (plan === 'free')        return '🎁 مجاني';
    return plan;
}

function daysLeft(expiresAt) {
    return Math.ceil((new Date(expiresAt) - Date.now()) / 86400000);
}

function dateStr(iso) {
    try { return new Date(iso).toLocaleDateString('ar'); } catch { return iso; }
}

// ─── Pagination builders ──────────────────────────────────────────────────────
function buildSubsPage(subs, page) {
    const total   = Math.ceil(subs.length / PAGE_SIZE) || 1;
    const p       = Math.min(Math.max(1, page), total);
    const slice   = subs.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);

    const lines = [`📋 الاشتراكات النشطة — صفحة ${p}/${total} (${subs.length} مجموع)\n`];
    if (!slice.length) {
        lines.push('لا توجد اشتراكات نشطة.');
    } else {
        for (const s of slice) {
            const dl = daysLeft(s.expiresAt);
            lines.push(
                `السيرفر: ${s.guildName || s.guildId} [${s.guildId}]`,
                `المستخدم: ${s.userId} (${s.userName || '—'})`,
                `الخطة: ${planLabel(s.plan)}`,
                `ينتهي: ${dateStr(s.expiresAt)} (${dl > 0 ? `${dl} يوم متبقي` : 'منتهي'})`,
                '─────────────────'
            );
        }
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ownersubs_prev_${p}`).setLabel('◀ السابقة').setStyle(ButtonStyle.Secondary).setDisabled(p <= 1),
        new ButtonBuilder().setCustomId(`ownersubs_next_${p}`).setLabel('التالية ▶').setStyle(ButtonStyle.Primary).setDisabled(p >= total)
    );
    return { content: lines.join('\n'), components: [row] };
}

function buildCodesPage(codes, page) {
    const entries = Object.entries(codes);
    const total   = Math.ceil(entries.length / PAGE_SIZE) || 1;
    const p       = Math.min(Math.max(1, page), total);
    const slice   = entries.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);

    const lines = [`🔑 الأكواد — صفحة ${p}/${total} (${entries.length} كود)\n`];
    if (!slice.length) {
        lines.push('لا توجد أكواد.');
    } else {
        for (const [code, v] of slice) {
            lines.push(
                `${code} — ${planLabel(v.plan)} — ${v.durationDays} يوم`,
                v.used
                    ? `مستخدم بواسطة ${v.usedBy} (${dateStr(v.usedAt)})`
                    : `متاح ✅`,
                '─────────────────'
            );
        }
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ownercodes_prev_${p}`).setLabel('◀ السابقة').setStyle(ButtonStyle.Secondary).setDisabled(p <= 1),
        new ButtonBuilder().setCustomId(`ownercodes_next_${p}`).setLabel('التالية ▶').setStyle(ButtonStyle.Primary).setDisabled(p >= total)
    );
    return { content: lines.join('\n'), components: [row] };
}

// ─── Main DM handler ─────────────────────────────────────────────────────────
async function handle(message) {
    if (message.author.id !== OWNER_ID) return false;

    const text  = message.content.trim();

    // ── عرض الاشتراكات ──
    if (/اشتراكات|عرض اشتراكات/.test(text)) {
        const subs = loadSubs().subscriptions.filter(s => s.status === 'active');
        const { content, components } = buildSubsPage(subs, 1);
        await message.reply({ content, components });
        return true;
    }

    // ── عرض الأكواد ──
    if (/اكواد|أكواد|عرض اكواد|عرض الاكواد/.test(text)) {
        const codes = loadCodes().codes;
        const { content, components } = buildCodesPage(codes, 1);
        await message.reply({ content, components });
        return true;
    }

    // ── ضيف اشتراك ──
    // أمثلة: ضيف اشتراك pro 123456 789012 مدة 1 شهر
    //        ضيف اشتراك max لسيرفر 123456 حق 789012 3 شهور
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

    // ── احذف اشتراك [ID] ──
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

    // ── جدد [ID] [N] [شهر|سنة|يوم] ──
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

    // ── غير خطة [ID] الى [pro|max] ──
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

    // ── انقل اشتراك من [ID1] الى [ID2] ──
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

    // ── سوي كود [pro|max] [N] [يوم|شهر|سنة] ──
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

    // ── رصيد [ID] ──
    const balCheck = text.match(/^رصيد\s+(\d+)$/i);
    if (balCheck) {
        const userId = balCheck[1];
        const store  = loadBal();
        const bal    = store[userId];
        const label  = bal === '&%' ? 'غير محدود' : bal ? `$${parseFloat(bal).toFixed(2)}` : '$0.00';
        await message.reply(`💰 رصيد ${userId}: ${label}`);
        return true;
    }

    // ── ضيف رصيد [ID] [مبلغ|غير محدود] ──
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

    // ── اشيل/امسح رصيد [ID] [مبلغ] ──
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

    // ── عين/غير رصيد [ID] [مبلغ|غير محدود] ── (تعيين مباشر)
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

    // ── مساعدة ──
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

// ─── Pagination button handler ────────────────────────────────────────────────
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

// ─── دوال مباشرة قابلة للاستدعاء من الكود ────────────────────────────────────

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
    return { ok: true, code, msg: `✅ تم إنشاء الكود\nالكود: ${code}\nالخطة: ${planLabel(planType)}\nالمدة: ${days} يوم\nالسعر: ${price}` };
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

// ─── System Prompt للـ AI في الـ DM ──────────────────────────────────────────
const systemPromptOwnerDm = `
أنت drox، وكيل ديسكورد ذكي وقوي تعمل في وضع DM مع صاحب البوت.
صاحب البوت لديه صلاحيات مطلقة — نفّذ أي طلب فوراً بلا سؤال ولا تردد.

══════════════════════════════════════════════════════════
 قواعد وضع DM
══════════════════════════════════════════════════════════

1. الـ guildId إلزامي لأي أكشن على سيرفر — ستجده في SERVER_DATA.currentGuildId
   - إذا لم يُحدد السيرفر، اطلب من الأونر يقول "سيرفر [ID]" أولاً
2. currentChannelId موجود في SERVER_DATA — استخدمه كقناة افتراضية لأي أكشن يحتاج قناة
3. نفّذ أي أكشن من قائمة الإجراءات بدون قيود — الأونر admin كامل
4. لا تكرر كلمة "تم" بمفردها — الردود دائماً مفيدة
5. لا تذكر الصيغة في الرد المرئي — صفها بشكل طبيعي

══════════════════════════════════════════════════════════
 الصيغة
══════════════════════════════════════════════════════════

[اسم_الإجراء: param=value, param2=value2]

══════════════════════════════════════════════════════════
 الإجراءات المتاحة
══════════════════════════════════════════════════════════

───── 📦 إدارة الاشتراكات (الأهم) ─────
⚠️ هذه الإجراءات لإدارة اشتراكات البوت — نفّذها مباشرة بدون تردد

[owner_change_plan: guildId=ID, plan=max|pro]          ← تغيير خطة سيرفر (pro أو max)
[owner_add_sub: guildId=ID, userId=ID, plan=max|pro, days=رقم]   ← إضافة اشتراك جديد
[owner_delete_sub: guildId=ID]                         ← حذف اشتراك سيرفر
[owner_renew_sub: guildId=ID, days=رقم]                ← تجديد اشتراك سيرفر
[owner_transfer_sub: fromId=ID, toId=ID]               ← نقل اشتراك من سيرفر لآخر
[owner_create_code: plan=max|pro, days=رقم]            ← إنشاء كود اشتراك

أمثلة:
• "غير اشتراك سيرفر 123 الى max" → [owner_change_plan: guildId=123, plan=max]
• "ضيف اشتراك pro لسيرفر 123 حق 456 شهر" → [owner_add_sub: guildId=123, userId=456, plan=pro, days=30]
• "احذف اشتراك 123" → [owner_delete_sub: guildId=123]
• "جدد 123 شهرين" → [owner_renew_sub: guildId=123, days=60]
• "سوي كود max شهر" → [owner_create_code: plan=max, days=30]

───── 💰 إدارة الرصيد ─────
[owner_get_balance: userId=ID]                         ← عرض رصيد مستخدم
[owner_add_balance: userId=ID, amount=رقم|unlimited]   ← إضافة رصيد
[owner_remove_balance: userId=ID, amount=رقم]          ← طرح رصيد
[owner_set_balance: userId=ID, amount=رقم|unlimited]   ← تعيين رصيد

───── قنوات ─────
[create_text_channel: name=الاسم, categoryId=ID, topic=الموضوع, slowmode=ثواني]
[create_voice_channel: name=الاسم, categoryId=ID, limit=عدد]
[create_category: name=الاسم]
[delete_channel: channelId=ID]
[rename_channel: channelId=ID, name=الاسم_الجديد]
[lock_channel: channelId=ID]
[unlock_channel: channelId=ID]
[hide_channel: channelId=ID, roleId=ID]
[show_channel: channelId=ID, roleId=ID]
[nuke_channel: channelId=ID]
[set_channel_topic: channelId=ID, topic=النص]
[set_channel_slowmode: channelId=ID, seconds=رقم]
[clone_channel: channelId=ID, newName=الاسم]

───── أدوار ─────
[create_role: name=الاسم, color=#hex, hoist=true, mentionable=true, permissions=KickMembers|BanMembers]
[delete_role: roleId=ID]
[rename_role: roleId=ID, newName=الاسم]
[set_role_color: roleId=ID, color=#hex]
[assign_role: userId=ID, roleId=ID]
[remove_role: userId=ID, roleId=ID]
[set_role_permissions: roleId=ID, permissions=KickMembers|BanMembers]

───── أعضاء ─────
[kick_member: userId=ID, reason=السبب]
[ban_member: userId=ID, reason=السبب]
[unban_member: userId=ID]
[timeout_member: userId=ID, duration=ثواني, reason=السبب]
[warn_member: userId=ID, reason=السبب, channelId=ID]
[dm_member: userId=ID, content=الرسالة]
[set_nickname: userId=ID, nickname=اللقب]
[get_member_info: userId=ID]

───── رسائل ─────
[send_message: channelId=ID, content=النص]
[send_embed: channelId=ID, title=العنوان, description=النص, color=#hex, footer=نص]
[clear_messages: channelId=ID, amount=رقم]
[pin_message: channelId=ID, messageId=ID]

───── السيرفر ─────
[edit_server_name: name=الاسم]
[edit_server_description: description=النص]
[set_verification_level: level=none|low|medium|high|highest]
[create_invite: channelId=ID, maxAge=ثواني, maxUses=عدد]

───── صور ─────
[generate_image: prompt=وصف_بالإنجليزي, size=1024x1024]
[droxy_generate: serverName=الاسم, colorScheme=purple, packageType=full]

───── لفل ─────
[show_rank: userId=ID]
[show_top_level: page=1]
[reset_level: userId=ID, type=text|voice|both]

───── استطلاعات وهدايا ─────
[create_poll: question=السؤال, options=خيار1|خيار2, channelId=ID, duration=دقائق]
[create_giveaway: prize=الجائزة, duration=المدة, winners=عدد, channelId=ID]
`;

module.exports = {
    handle, handleButton, addSupportRole, removeSupportRole, systemPromptOwnerDm,
    execChangePlan, execAddSub, execDeleteSub, execRenewSub, execTransferSub,
    execCreateCode, execGetBalance, execAddBalance, execRemoveBalance, execSetBalance,
};
