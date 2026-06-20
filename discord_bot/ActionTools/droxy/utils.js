'use strict';

const fs   = require('fs');
const path = require('path');

const KTAI_KEY    = process.env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const KTAI_BASE   = 'https://ktai.koyeb.app/v1';
const IMG_MODEL   = 'black-forest-labs/flux-2-pro';
const CHAT_MODEL  = 'ktai-inc-provider1/gpt-5.3-codex';
const PERSIST_DIR = path.join(global.BOT_ROOT || path.join(__dirname, '../..'), 'ActionTools', 'data', 'droxy');

if (!fs.existsSync(PERSIST_DIR)) fs.mkdirSync(PERSIST_DIR, { recursive: true });

const MODEL_ID_MAP = {
    'ktai-inc-provider1/Flux-2-pro':  'black-forest-labs/flux-2-pro',
    'ktai-inc-provider1/flux-2-pro':  'black-forest-labs/flux-2-pro',
    'ktai-inc-provider1/Flux-1-pro':  'black-forest-labs/flux-1.1-pro',
};

const droxyPackages = new Map();

function persistSave(pkgId, pkg) {
    try {
        const obj = {
            serverName:   pkg.serverName,
            serverNameEn: pkg.serverNameEn,
            userId:       pkg.userId,
            colorScheme:  pkg.colorScheme,
            designStyle:  pkg.designStyle,
            extractedPrompt: pkg.extractedPrompt,
            currentIndex: pkg.currentIndex,
            images: pkg.images.map(img => ({
                label:  img.label,
                item:   img.item,
                result: img.result
                    ? { type: img.result.type, value: img.result.value.toString('base64') }
                    : null,
            })),
        };
        fs.writeFileSync(path.join(PERSIST_DIR, `${pkgId}.json`), JSON.stringify(obj));
    } catch (e) { console.error('[Droxy] persist save error:', e.message); }
}

function persistLoad(pkgId) {
    try {
        const file = path.join(PERSIST_DIR, `${pkgId}.json`);
        if (!fs.existsSync(file)) return null;
        const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
        obj.images = obj.images.map(img => ({
            ...img,
            result: img.result
                ? { type: img.result.type, value: Buffer.from(img.result.value, 'base64') }
                : null,
        }));
        return obj;
    } catch { return null; }
}

function persistDelete(pkgId) {
    try {
        const file = path.join(PERSIST_DIR, `${pkgId}.json`);
        if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {}
}

function getPkg(pkgId) {
    if (droxyPackages.has(pkgId)) return droxyPackages.get(pkgId);
    const loaded = persistLoad(pkgId);
    if (loaded) { droxyPackages.set(pkgId, loaded); return loaded; }
    return null;
}

function buildItemList(packageType, botNames = []) {
    const base = {
        full:    ['banner', 'logo', 'welcome'],
        logo:    ['logo'],
        banner:  ['banner'],
        welcome: ['welcome'],
        info:    ['info'],
    };
    const coreItems = packageType === 'full' || !packageType
        ? ['showcase', ...base.full]
        : [...(base[packageType] || base.full)];
    botNames.forEach(n => coreItems.push(`bot:${n.trim()}`));
    return coreItems;
}

function itemLabel(item) {
    if (item.startsWith('bot:')) return `🤖 لوغو بوت "${item.slice(4)}"`;
    return {
        showcase: '🎨 Visual Identity Presentation',
        banner:   '🖼️ البنر الرئيسي',
        logo:     '🎯 لوغو السيرفر',
        welcome:  '👋 صورة الترحيب',
        info:     '📋 بطاقة الإنفو',
    }[item] || item;
}

function itemSize(item) {
    if (['showcase', 'banner', 'welcome', 'info'].includes(item)) return '1024x576';
    return '1024x1024';
}

module.exports = {
    KTAI_KEY, KTAI_BASE, IMG_MODEL, CHAT_MODEL, PERSIST_DIR, MODEL_ID_MAP,
    droxyPackages, persistSave, persistLoad, persistDelete, getPkg,
    buildItemList, itemLabel, itemSize,
};
