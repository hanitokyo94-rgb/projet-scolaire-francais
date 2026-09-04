'use strict';

const fs   = require('fs');
const path = require('path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const OWNER_IDS       = (process.env.BOT_OWNER_ID || '').split(',').map(id => id.trim()).filter(Boolean);
const OWNER_ID        = OWNER_IDS[0] || '';

function isOwner(userId) {
    return OWNER_IDS.length > 0 && OWNER_IDS.includes(userId);
}

const SUBS_PATH       = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'subs.json');
const CODES_PATH      = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'codes.json');
const SETTINGS_PATH   = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'settings.json');
const BAL_PATH        = path.join(global.PROJECT_ROOT || path.join(__dirname, '..', '..'), 'JSON', 'credits.json');

const SUPPORT_GUILD_ID = '1453206863758889146';
const PRO_ROLE_ID      = '1484006592784367699';
const MAX_ROLE_ID      = '1488341379976401119';
const BOT_TOKEN        = process.env.DISCORD_BOT_TOKEN || '';

const PAGE_SIZE = 5;

function loadSubs()     { try { return JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8')); }     catch { return { subscriptions: [] }; } }
function saveSubs(d)    { fs.writeFileSync(SUBS_PATH, JSON.stringify(d, null, 2)); }
function loadCodes()    { try { return JSON.parse(fs.readFileSync(CODES_PATH, 'utf8')); }    catch { return { codes: {} }; } }
function saveCodes(d)   { fs.writeFileSync(CODES_PATH, JSON.stringify(d, null, 2)); }
function loadSettings() { try { return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')); } catch { return {}; } }
function saveSettings(d){ fs.writeFileSync(SETTINGS_PATH, JSON.stringify(d, null, 2)); }
function loadBal()      { try { return JSON.parse(fs.readFileSync(BAL_PATH, 'utf8')); }      catch { return {}; } }
function saveBal(d)     { fs.writeFileSync(BAL_PATH, JSON.stringify(d, null, 2)); }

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
    const otherId = isMax ? PRO_ROLE_ID : MAX_ROLE_ID;
    await fetch(`${base}/${otherId}`, { method: 'DELETE', headers }).catch(() => {});
}

function parseDuration(n, unit) {
    const num = parseInt(n) || 1;
    const u   = (unit || '').toLowerCase();
    if (/سنة|سنه|year/.test(u)) return num * 365;
    if (/يوم|أيام|ايام|day/.test(u))  return num;
    return num * 30;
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

module.exports = {
    OWNER_ID, OWNER_IDS, isOwner, SUBS_PATH, CODES_PATH, SETTINGS_PATH, BAL_PATH,
    SUPPORT_GUILD_ID, PRO_ROLE_ID, MAX_ROLE_ID, BOT_TOKEN, PAGE_SIZE,
    loadSubs, saveSubs, loadCodes, saveCodes, loadSettings, saveSettings, loadBal, saveBal,
    addSupportRole, removeSupportRole,
    parseDuration, genCode, planLabel, daysLeft, dateStr,
    buildSubsPage, buildCodesPage,
};
