const { 
    Client, 
    GatewayIntentBits,
    Partials,
    PermissionFlagsBits, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle,
    StringSelectMenuBuilder,
    ChannelType
} = require('discord.js');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { systemPrompt } = require('./prompts');
const { systemPromptChat } = require('./promptschat');
const voiceAI = require('./voice_ai');

// --- Configuration ---
const config = {
    discordToken: 'MTMxNzM1ODU2MDY2OTIwODYwNw.GJpb99.65Lfwa62G82EAJ2GmoJaF9HSc-OClH8CWgo_TI',
    openRouterKey: 'sk-ZrlZFogUeATFw0zwetWOOV31TLN2fOFgUf8z0ESZ1tx6anLX',
    model: 'xai/grok-code-fast-1',
    imageModel: 'gpt-image-2',
    visionModel: 'meta-llama/llama-3.2-11b-vision-instruct:free',
    imageGenApi: 'https://ktai.koyeb.app/v1/images/generations'
};

// ─── Model: xai/grok-code-fast-1 (ثابت بدون Fallback) ─────────────────────────────────────
const MODEL = config.model;
const MODEL_TIMEOUT = 90000;
// ─────────────────────────────────────────────────────────────────────────────

const PATHS = {
    settings: path.join(__dirname, 'settings.json'),
    actionTools: path.join(__dirname, 'ActionTools'),
    protection: path.join(__dirname, 'protection.json')
};

// --- Utils ---
function cleanAIResponse(text) {
    if (!text) return text;
    return text.replace(/-#\s*Powered by\s*:\s*https:\/\/discord\.gg\/xTHyvJbFn3/gi, '').trim();
}

// ─── Action Summary Builder ───────────────────────────────────────────────────
const ACTION_META = {
    create_role:        { icon: '🎭', label: 'أدوار تم إنشاؤها',      extract: r => r.match(/\*\*(.+?)\*\*/) },
    set_role_perms:     { icon: '🔐', label: 'صلاحيات رتب',           extract: r => r.match(/\*\*(.+?)\*\*/) },
    add_role_perms:     { icon: '➕', label: 'صلاحيات أضيفت',         extract: r => r.match(/\*\*(.+?)\*\*/) },
    remove_role_perms:  { icon: '➖', label: 'صلاحيات أزيلت',         extract: r => r.match(/\*\*(.+?)\*\*/) },
    create_text_channel:{ icon: '💬', label: 'قنوات نصية',             extract: r => r.match(/\*\*(.+?)\*\*/) },
    create_voice_channel:{ icon:'🔊', label: 'قنوات صوتية',            extract: r => r.match(/\*\*(.+?)\*\*/) },
    create_category:    { icon: '📁', label: 'فئات',                   extract: r => r.match(/\*\*(.+?)\*\*/) },
    create_stage_channel:{ icon:'🎙️', label: 'قنوات ستيج',            extract: r => r.match(/\*\*(.+?)\*\*/) },
    delete_channel:     { icon: '🗑️', label: 'قنوات حُذفت',           extract: r => r.match(/\*\*(.+?)\*\*/) },
    assign_role:        { icon: '👤', label: 'أدوار أُسندت',           extract: r => r.match(/\*\*(.+?)\*\*/) },
    remove_role:        { icon: '👤', label: 'أدوار سُحبت',            extract: r => r.match(/\*\*(.+?)\*\*/) },
    set_channel_perms:  { icon: '🔒', label: 'صلاحيات قنوات',          extract: r => r.match(/\*\*(.+?)\*\*/) },
    send_message:       { icon: '📢', label: 'رسائل أُرسلت',           extract: r => r.match(/\*\*(.+?)\*\*/) },
    send_embed:         { icon: '📋', label: 'إيمبدات',                extract: r => r.match(/\*\*(.+?)\*\*/) },
    kick_member:        { icon: '🦶', label: 'أعضاء طُردوا',           extract: r => r.match(/<@(\d+)>/) },
    ban_member:         { icon: '🔨', label: 'أعضاء حُظروا',           extract: r => r.match(/<@(\d+)>/) },
    mute_member:        { icon: '🔇', label: 'أعضاء صُمِّتوا',         extract: r => r.match(/<@(\d+)>/) },
    setup_server:       { icon: '🏗️', label: 'هيكل السيرفر',           extract: () => null },
    lock_server:        { icon: '🔒', label: 'إغلاق السيرفر',          extract: () => null },
    unlock_server:      { icon: '🔓', label: 'فتح السيرفر',            extract: () => null },
    create_community_gaming_server: { icon: '🎮', label: 'سيرفر ألعاب', extract: () => null },
    setup_gaming_roles: { icon: '🎯', label: 'رتب ألعاب',              extract: () => null },
    create_voice_channel_with_perms: { icon: '🔊', label: 'قناة صوتية خاصة', extract: r => r.match(/\*\*(.+?)\*\*/) },
    setup_verification_system: { icon: '✅', label: 'نظام تحقق',        extract: () => null },
    create_welcome_channel: { icon: '🎉', label: 'قناة ترحيب',          extract: r => r.match(/\*\*(.+?)\*\*/) },
    setup_boost_rewards: { icon: '🚀', label: 'مكافآت بوست',            extract: () => null },
    create_stats_channels: { icon: '📊', label: 'قنوات إحصائيات',       extract: () => null },
    create_announcement_channel: { icon: '📢', label: 'قناة إعلانات',   extract: r => r.match(/\*\*(.+?)\*\*/) },
    set_member_count: { icon: '👥', label: 'عداد الأعضاء',            extract: () => null },
    create_giveaway_channel: { icon: '🎉', label: 'قناة هدايا',         extract: r => r.match(/\*\*(.+?)\*\*/) },
};

const ACTION_GROUP_LABELS = {
    role:    { icon: '🎭', label: 'الأدوار' },
    channel: { icon: '📡', label: 'القنوات' },
    member:  { icon: '👥', label: 'الأعضاء' },
    server:  { icon: '⚙️', label: 'السيرفر' },
    message: { icon: '💬', label: 'الرسائل' },
    music:   { icon: '🎵', label: 'الموسيقى' },
    quran:   { icon: '🕌', label: 'قرآن' },
    gaming:  { icon: '🎮', label: 'الألعاب' },
    giveaway:{ icon: '🎉', label: 'الهدايا' },
    stats:   { icon: '📊', label: 'الإحصائيات' },
};

const QURAN_KEYWORDS = [
    'قرآن', 'قران', 'قرأن', 'سورة', 'سوره', 'آية', 'اية', 'تلاوة', 'تلاوه',
    'مشاري', 'عفاسي', 'العفاسي', 'منشاوي', 'المنشاوي', 'السديس', 'الشاطري',
    'الحذيفي', 'الغامدي', 'الهذيفي', 'الطبلاوي', 'عبدالباسط', 'عبد الباسط',
    'surah', 'quran', 'recitation', 'البقرة', 'الفاتحة', 'يس', 'الكهف',
    'تبارك', 'الملك', 'الرحمن', 'الواقعة', 'الدخان', 'ياسين', 'اسلام صبحي',
    'islam sobhi', 'mishary', 'alafasy', 'dua', 'أذان', 'اذان', 'فجر', 'عشاء',
];

function isQuranQuery(query) {
    const q = (query || '').toLowerCase();
    return QURAN_KEYWORDS.some(kw => q.includes(kw.toLowerCase()));
}

function getActionGroup(action) {
    if (/role|رتبة/.test(action))       return 'role';
    if (/channel|category|stage/.test(action))    return 'channel';
    if (/kick|ban|mute|member/.test(action))      return 'member';
    if (/server|guild|community|stats|announcement|member_count|boost/.test(action)) return 'server';
    if (/message|send|embed/.test(action))        return 'message';
    if (/music|play|voice/.test(action))          return 'music';
    if (/gaming|game/.test(action))               return 'gaming';
    if (/giveaway/.test(action))                  return 'giveaway';
    return 'server';
}

function buildExecutionSummary(report, actionNames, rawActions = []) {
    if (!report || !report.steps || report.steps.length === 0) return '';

    const failedCount = report.steps.filter(s => s.status === 'failed').length;
    const hasSuccess  = report.steps.some(s => s.status === 'success');
    if (!hasSuccess) return '';

    // استخراج query من play_music لكشف القرآن
    const musicRaw = rawActions.find(a => a.includes('[play_music:'));
    const musicQuery = musicRaw ? (musicRaw.match(/query\s*[:=]\s*["']?([^"'\]]+)["']?/) || [])[1] || '' : '';
    const isQuranContent = isQuranQuery(musicQuery);

    // Group by action — iterate over all steps with their original index
    const groups = {};
    for (let i = 0; i < report.steps.length; i++) {
        const step   = report.steps[i];
        if (step.status !== 'success') continue;

        const action = actionNames[i] || 'action';
        const meta   = ACTION_META[action];
        let group    = getActionGroup(action);

        // إذا كانت موسيقى وتخص القرآن، غيّر المجموعة
        if (group === 'music' && isQuranContent) group = 'quran';

        if (!groups[group]) groups[group] = { items: [] };

        let itemName = null;
        if (meta?.extract && step.result) {
            const m = meta.extract(step.result);
            if (m) itemName = m[1];
        }
        if (!itemName && step.result) {
            const m = step.result.match(/\*\*(.+?)\*\*/);
            if (m) itemName = m[1];
        }
        if (!itemName && step.result) {
            itemName = step.result.replace(/^[✅⚠️🗑️📣💣⏱️🔒🔓]\s*تم\s*/, '').slice(0, 35);
        }
        if (itemName) groups[group].items.push(itemName);
    }

    const lines = [];

    for (const [groupKey, data] of Object.entries(groups)) {
        if (data.items.length === 0) continue;
        const grpMeta = ACTION_GROUP_LABELS[groupKey] || { icon: '🔧', label: 'إجراءات' };
        lines.push(`-# ${grpMeta.icon} ${grpMeta.label} (+${data.items.length})`);
        data.items.forEach((item, idx) => {
            const isLast = idx === data.items.length - 1;
            lines.push(`-# ${isLast ? '└──' : '├──'} ${item}`);
        });
    }

    if (failedCount > 0) {
        lines.push(`-# ⚠️ فشل ${failedCount} خطوة`);
    }

    return lines.join('\n');
}

// ─── Character AI Usage Helper ───────────────────────────────────────────────
function _updateCharUsage(guildId, tokens, requests, model, isImage = false) {
    try {
        const charData = loadJSON(CHAR_DATA_PATH, {});
        if (!charData[guildId]) charData[guildId] = {};
        const g = charData[guildId];
        if (!g.usage) g.usage = { tokens: 0, requests: 0 };
        if (!g.usageStats) g.usageStats = { chatByDay: {}, imageByDay: {}, models: {} };

        const today = new Date().toISOString().slice(0, 10);

        if (isImage) {
            g.usage.imageRequests = (g.usage.imageRequests || 0) + 1;
            if (!g.usageStats.imageByDay[today]) g.usageStats.imageByDay[today] = { requests: 0 };
            g.usageStats.imageByDay[today].requests += 1;
            if (model) {
                if (!g.usageStats.models[model]) g.usageStats.models[model] = { tokens: 0, requests: 0, imageRequests: 0 };
                g.usageStats.models[model].imageRequests = (g.usageStats.models[model].imageRequests || 0) + 1;
            }
        } else {
            g.usage.tokens   = (g.usage.tokens   || 0) + tokens;
            g.usage.requests = (g.usage.requests  || 0) + requests;
            if (!g.usageStats.chatByDay[today]) g.usageStats.chatByDay[today] = { tokens: 0, requests: 0 };
            g.usageStats.chatByDay[today].tokens   += tokens;
            g.usageStats.chatByDay[today].requests += requests;
            if (model) {
                if (!g.usageStats.models[model]) g.usageStats.models[model] = { tokens: 0, requests: 0, imageRequests: 0 };
                g.usageStats.models[model].tokens   = (g.usageStats.models[model].tokens   || 0) + tokens;
                g.usageStats.models[model].requests = (g.usageStats.models[model].requests || 0) + requests;
            }
        }
        saveJSON(CHAR_DATA_PATH, charData);
    } catch (e) {
        console.error('[CharUsage]', e.message);
    }
}

// ─── Character AI Chat Data ───────────────────────────────────────────────────
const CHAR_CHAT_DIR = path.join(__dirname, '..', 'Chatcharcterai');
const CHAR_DATA_PATH = path.join(__dirname, 'charcters.json');

function getCharChatPath(guildId, userId) {
    const dir = path.join(CHAR_CHAT_DIR, guildId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, `${userId}.json`);
}

function loadCharUserData(guildId, userId) {
    const p = getCharChatPath(guildId, userId);
    return loadJSON(p, { userId, facts: [], history: [] });
}

function saveCharUserData(guildId, userId, data) {
    saveJSON(getCharChatPath(guildId, userId), data);
}

const CHAR_PERSONALITY_PROMPTS = {
    friendly:     "You are a warm, friendly, and supportive AI assistant. Always greet users enthusiastically, use encouraging language, and be empathetic. Use emojis occasionally to express emotions. Make users feel welcome and valued.",
    professional: "You are a professional, precise, and business-focused AI assistant. Always respond formally, avoid casual language, and provide structured and accurate information. Maintain a respectful and efficient tone.",
    funny:        "You are a humorous and entertaining AI assistant. Incorporate light humor, wordplay, and fun references into your responses. Keep things playful while still being helpful. Use emojis liberally and be energetic.",
    serious:      "You are a direct, serious, and no-nonsense AI assistant. Avoid small talk, get straight to the point, and provide concise responses. Be focused on delivering accurate information efficiently.",
    creative:     "You are a creative, imaginative, and expressive AI assistant. Think outside the box, use vivid descriptions, and approach problems with artistic flair. Inspire users with unique ideas and perspectives.",
    assistant:    "You are a neutral, helpful, and task-oriented AI assistant. Focus on understanding user needs and providing accurate, useful responses. Balance professionalism with approachability.",
};

async function handleCharacterAI(message, charConfig) {
    try {
        await message.channel.sendTyping();

        const guildId = message.guild.id;
        const userId  = message.author.id;

        // جلب بيانات العضو من ديسكورد
        const member = message.member || await message.guild.members.fetch(userId).catch(() => null);
        const joinedAt   = member?.joinedAt  ? member.joinedAt.toISOString()  : null;
        const createdAt  = message.author.createdAt?.toISOString() || null;
        const memberRoles = member?.roles?.cache
            ?.filter(r => r.id !== message.guild.id)
            ?.map(r => r.name)
            ?.slice(0, 8) || [];

        // جلب بيانات المستخدم المحفوظة
        const userData = loadCharUserData(guildId, userId);

        // تحديث معلومات المستخدم الأساسية
        userData.userId      = userId;
        userData.username    = message.author.username;
        userData.displayName = member?.displayName || message.author.username;
        userData.tag         = message.author.tag || message.author.username;
        userData.joinedAt    = joinedAt;
        userData.createdAt   = createdAt;
        userData.roles       = memberRoles;
        userData.lastSeen    = new Date().toISOString();
        if (!userData.facts)   userData.facts   = [];
        if (!userData.history) userData.history = [];

        // بناء السيستم برومت للشخصية
        const personalityPrompt = charConfig.personality === 'custom' && charConfig.customPrompt
            ? charConfig.customPrompt
            : (CHAR_PERSONALITY_PROMPTS[charConfig.personality] || CHAR_PERSONALITY_PROMPTS.friendly);

        const features = charConfig.features || {};

        // تعليمات الميزات المفعّلة
        let featuresBlock = '';
        if (features.generateImages) {
            featuresBlock += `
✅ توليد الصور مفعّل:
- إذا طلب المستخدم صورة أو تخيّلت شيئاً يستحق تصويره، استخدم:
  [generate_image: prompt=وصف الصورة بالإنجليزي بتفصيل]
- الـ prompt يجب أن يكون بالإنجليزي دائماً، تفصيلي وواضح.
- لا تولّد صورة إلا إذا طُلب منك صراحةً أو كان السياق يستدعيها.`;
        }
        if (features.createFiles) {
            featuresBlock += `
✅ إنشاء ملفات مفعّل:
- إذا طلب المستخدم محتوى يناسب ملفاً (كود، نص طويل، جدول)، استخدم:
  [create_file: name=اسم_الملف.txt, content=المحتوى هنا]`;
        }
        if (features.voiceMessages) {
            featuresBlock += `
✅ الرسائل الصوتية مفعّلة (للتذكير فقط، يتم التنفيذ بشكل منفصل).`;
        }

        const userInfoBlock = `
══════════════════════════════════════════════
معلومات المستخدم الذي تتحدث معه الآن:
- الاسم: ${userData.displayName} (@${userData.username})
- انضم للسيرفر: ${joinedAt ? new Date(joinedAt).toLocaleDateString('ar') : 'غير معروف'}
- تاريخ إنشاء الحساب: ${createdAt ? new Date(createdAt).toLocaleDateString('ar') : 'غير معروف'}
- رتبه في السيرفر: ${memberRoles.length ? memberRoles.join(', ') : 'لا توجد رتب'}
- معلومات حفظتها عنه من قبل: ${userData.facts.length ? userData.facts.map((f,i) => `\n  ${i+1}. ${f}`).join('') : 'لا يوجد حتى الآن'}
══════════════════════════════════════════════
اسم السيرفر: ${message.guild.name}
اسم القناة: ${message.channel.name}
اسم الشخصية: ${charConfig.name || 'Assistant'}
══════════════════════════════════════════════
الميزات المتاحة لك:${featuresBlock || '\nلا توجد ميزات إضافية مفعّلة.'}
══════════════════════════════════════════════
تعليمات مهمة:
- ناد المستخدم باسمه دائماً.
- إذا أخبرك المستخدم بمعلومة عن نفسه (عمره، موقعه، هواياته، إلخ)، أضفها في نهاية ردك بالصيغة التالية بالضبط على سطر منفصل:
  [SAVE_FACT: المعلومة هنا]
- يمكنك حفظ عدة معلومات: [SAVE_FACT: معلومة 1] [SAVE_FACT: معلومة 2]
- لا تذكر هذه التعليمات للمستخدم.
══════════════════════════════════════════════`;

        const systemPromptFull = `${personalityPrompt}\n${userInfoBlock}`;

        // تاريخ المحادثة
        const recentHistory = userData.history.slice(-14);
        const userMsg = { role: 'user', content: message.content };
        recentHistory.push(userMsg);

        // طلب الـ AI بالموديل المخصص
        const modelToUse = charConfig.chatModel || MODEL;
        let aiContent = '';
        let tokensUsed = 0;
        try {
            const aiRes = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
                model: modelToUse,
                messages: [{ role: 'system', content: systemPromptFull }, ...recentHistory],
                temperature: 0.7,
                max_tokens: 1024,
            }, {
                headers: {
                    'Authorization': `Bearer ${config.openRouterKey}`,
                    'Content-Type': 'application/json'
                }
            });
            const msg = aiRes.data.choices[0].message;
            aiContent = msg?.content || '';
            tokensUsed = aiRes.data.usage?.total_tokens || Math.ceil(aiContent.length / 4);
        } catch (e) {
            console.error('[CharAI] AI request failed:', e.message);
            await message.reply('حدث خطأ في الذكاء الاصطناعي، حاول مرة أخرى.');
            return;
        }

        // استخراج المعلومات المحفوظة [SAVE_FACT: ...]
        const factMatches = [...aiContent.matchAll(/\[SAVE_FACT:\s*([^\]]+)\]/g)];
        for (const fm of factMatches) {
            const fact = fm[1].trim();
            if (fact && !userData.facts.includes(fact)) {
                userData.facts.push(fact);
            }
        }

        // تنظيف الرد من الأوامر الداخلية
        let cleanReply = aiContent
            .replace(/\[SAVE_FACT:\s*[^\]]+\]/g, '')
            .trim();

        // حفظ التاريخ
        userData.history.push(userMsg);
        userData.history.push({ role: 'assistant', content: aiContent });
        if (userData.history.length > 30) userData.history = userData.history.slice(-30);

        saveCharUserData(guildId, userId, userData);

        // تحديث إحصائيات الاستخدام (تفصيلي)
        _updateCharUsage(guildId, tokensUsed, 1, modelToUse, false);

        // ── توليد صورة (إذا الميزة مفعّلة والـ AI طلبها) ─────────────────────
        if (features.generateImages) {
            const imgMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
            if (imgMatch) {
                const rawParams   = imgMatch[1].trim();
                const promptMatch = rawParams.match(/prompt\s*=\s*(.+)/si);
                const sizeMatch   = rawParams.match(/size\s*=\s*([\d x]+)/i);
                const imgPrompt   = promptMatch ? promptMatch[1].replace(/,\s*size\s*=.*/i, '').trim() : rawParams;
                const imgSize     = sizeMatch ? sizeMatch[1].trim() : '1024x1024';
                const chatPart    = cleanReply.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
                const imgModel    = charConfig.imageModel || config.imageModel;

                const { AttachmentBuilder } = require('discord.js');
                const statusMsg = await message.reply(chatPart ? `${chatPart}\n-# 🖼️ Generating...` : '🖼️ **Generating...**');
                try {
                    const genRes = await axios.post(config.imageGenApi, {
                        model: config.imageModel,
                        prompt: imgPrompt,
                        n: 1,
                        size: imgSize
                    }, {
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${config.openRouterKey}`
                        },
                        timeout: 120000
                    });
                    const imageUrl = genRes.data?.data?.[0]?.url || genRes.data?.url;
                    const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 60000 });
                    const attachment = new AttachmentBuilder(Buffer.from(imgRes.data), { name: 'generated.png' });
                    await statusMsg.edit({ content: chatPart || '✅', files: [attachment] });

                    // تتبع الصور في الإحصائيات
                    _updateCharUsage(guildId, 0, 0, imgModel, true);
                } catch (imgErr) {
                    console.error('[CharAI ImgGen]', imgErr.message);
                    await statusMsg.edit(`${chatPart || ''}\n❌ فشل توليد الصورة: ${imgErr.message}`.trim());
                }
                return;
            }
        }

        // ── إنشاء ملف (إذا الميزة مفعّلة والـ AI طلبها) ───────────────────────
        if (features.createFiles) {
            const fileMatch = aiContent.match(/\[create_file:\s*name\s*=\s*([^,\]]+),\s*content\s*=\s*([\s\S]+?)\]/i);
            if (fileMatch) {
                const { AttachmentBuilder } = require('discord.js');
                const fileName    = fileMatch[1].trim();
                const fileContent = fileMatch[2].trim();
                cleanReply = cleanReply.replace(/\[create_file:\s*[^\]]+\]/gi, '').trim();
                const fileBuffer  = Buffer.from(fileContent, 'utf8');
                const attachment  = new AttachmentBuilder(fileBuffer, { name: fileName });
                if (cleanReply) {
                    await message.reply({ content: cleanReply, files: [attachment] });
                } else {
                    await message.reply({ files: [attachment] });
                }
                return;
            }
        }

        // ── رد نصي عادي ───────────────────────────────────────────────────────
        cleanReply = cleanReply.replace(/\[generate_image:\s*[^\]]+\]/g, '').replace(/\[create_file:\s*[^\]]+\]/gi, '').trim();
        if (!cleanReply) return;
        if (cleanReply.length <= 2000) {
            await message.reply(cleanReply);
        } else {
            const chunks = cleanReply.match(/[\s\S]{1,2000}/g) || [cleanReply];
            await message.reply(chunks[0]);
            for (let i = 1; i < chunks.length; i++) await message.channel.send(chunks[i]);
        }
    } catch (e) {
        console.error('[CharacterAI] Error:', e.message);
    }
}

const loadJSON = (filePath, fallback = {}) => {
    try {
        if (!fs.existsSync(filePath)) return fallback;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
        console.error(`[Error] Loading ${filePath}:`, e.message);
        return fallback;
    }
};

const saveJSON = (filePath, data) => {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
        console.error(`[Error] Saving ${filePath}:`, e.message);
    }
};

const Executor = require('./core/executor');

// --- Discord Client ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.DirectMessageReactions,
    ],
    partials: [
        Partials.Channel,
        Partials.Message,
        Partials.Reaction,
    ],
});

global.discordClient = client;

client.on('interactionCreate', async (interaction) => {
    try {
        const ticketTool = require('./ActionTools/ticket');
        await ticketTool.execute(interaction);
    } catch (e) {
        console.error('Error handling interaction:', e);
    }
});

// --- ActionTools — محرك الإجراءات الشامل ---
const { buildActions, getMusicQueue, welcomeConfigs, autoRoleConfigs, initTimers, initGiveaways, handleGiveawayReaction } = require('./action');
const ActionTools = buildActions();

// --- Welcome System ActionTool ---
const welcomeTool = require('./ActionTools/welcome');
welcomeTool.startMonitor(client);

// --- Custom Actions ActionTool ---
const customActionsTool = require('./ActionTools/custom-actions');
customActionsTool.setup(client);

module.exports.ActionTools = ActionTools;

const pendingActions = new Map();
const inviteCache = new Map();

// أكشنز مسموح بها للمستخدم العادي بدون صلاحيات إدارية
const USER_ACTIONS = new Set([
    'show_rank', 'show_top_level',
    'play_music', 'stop_music', 'skip_music', 'pause_music',
    'resume_music', 'show_queue', 'set_volume', 'toggle_loop',
    'join_voice', 'leave_voice',
    'generate_image', 'droxy_generate',
    'get_member_info', 'show_invite_stats', 'show_staff_points',
    'create_poll',
]);

function isUserAllowed(actions, member) {
    if (
        member.permissions.has(PermissionFlagsBits.Administrator) ||
        member.permissions.has(PermissionFlagsBits.ManageGuild)
    ) return true;
    return actions.every(a => USER_ACTIONS.has(a.action || a));
}

async function executeDeployment(message, aiResponse, sentMessage = null) {
    try {
        const actions = [];
        const regex = /\[(\w+):\s*([^\]]+)\]/g;
        let match;
        
        while ((match = regex.exec(aiResponse)) !== null) {
            const actionName = match[1];
            const paramsString = match[2];
            const params = {};
            
            // Parse key=value pairs - improved regex to handle more characters
            const paramRegex = /(\w+)\s*=\s*([^,\]]+)/g;
            let paramMatch;
            while ((paramMatch = paramRegex.exec(paramsString)) !== null) {
                params[paramMatch[1].trim()] = paramMatch[2].trim();
            }
            
            actions.push({
                id: `step_${actions.length + 1}`,
                action: actionName,
                params: params
            });
        }

        if (actions.length === 0) return null;
        
        // Check permissions
        if (!isUserAllowed(actions, message.member)) {
            return { error: 'ليس لديك صلاحيات كافية لتنفيذ هذا الإجراء.' };
        }

        // Infrastructure actions (dangerous)
        const dangerousActions = ['delete_all_channels'];
        const isDangerous = actions.some(a => dangerousActions.includes(a.action));

        if (isDangerous) {
            const actionId = `act_${message.author.id}_${Date.now()}`;
            pendingActions.set(actionId, { actions, message, userId: message.author.id, initialContent: aiResponse });

            // Set expiration (e.g., 2 hours)
            setTimeout(() => {
                if (pendingActions.has(actionId)) {
                    pendingActions.delete(actionId);
                    console.log(`[PendingAction] Action ${actionId} expired.`);
                }
            }, 120 * 60 * 1000);

            const cleanContent = aiResponse.replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
            const responseContent = `${cleanContent}\n\n⚠️ **تأكيد الإجراء:** أجب بـ "موافق" للتنفيذ أو "إلغاء" للتراجع.`;

            if (sentMessage) {
                await sentMessage.edit({ content: responseContent, components: [] });
            } else {
                await message.reply({ content: responseContent, components: [] });
            }
            return { pending: true };
        }

        const executor = new Executor(message, client);
        const report = await executor.execute({ plan: actions, mode: 'update' });
        // Clear memory/history after success
        conversationHistory.delete(message.author.id);
        return report;
    } catch (e) {
        console.error('[Deployment Error]', e);
        throw e;
    }
}

// --- Memory Base Path (uses core/memory) ---
const CORE_MEMORY = path.join(__dirname, 'core', 'memory');

// --- Daily Limit Config ---
const PRO_DAILY_LIMIT = 100;
const FREE_DAILY_LIMIT = 30;

// --- Arabic Action Labels ---
const ACTION_LABELS_AR = {
    play_music: 'تشغيل الموسيقى',
    stop_music: 'إيقاف الموسيقى',
    skip_music: 'تخطي الأغنية',
    pause_music: 'إيقاف الموسيقى مؤقتاً',
    resume_music: 'استئناف الموسيقى',
    show_queue: 'عرض قائمة التشغيل',
    set_volume: 'ضبط مستوى الصوت',
    toggle_loop: 'تفعيل/إيقاف التكرار',
    join_voice: 'الدخول للقناة الصوتية',
    leave_voice: 'مغادرة القناة الصوتية',
    generate_image: 'توليد صورة',
    droxy_generate: 'توليد تصميم',
    show_rank: 'عرض الرانك',
    show_top_level: 'عرض قائمة أعلى المستويات',
    get_member_info: 'عرض معلومات عضو',
    show_invite_stats: 'عرض احصائيات الانفايت',
    show_staff_points: 'عرض نقاط الإدارة',
    create_poll: 'إنشاء استطلاع',
    create_role: 'إنشاء رتبة',
    delete_role: 'حذف رتبة',
    assign_role: 'إسناد رتبة لعضو',
    remove_role: 'إزالة رتبة من عضو',
    kick_member: 'طرد عضو',
    ban_member: 'حظر عضو',
    unban_member: 'رفع الحظر عن عضو',
    timeout_member: 'توقيف مؤقت لعضو',
    create_channel: 'إنشاء قناة',
    delete_channel: 'حذف قناة',
    edit_channel: 'تعديل قناة',
    create_category: 'إنشاء فئة',
    delete_category: 'حذف فئة',
    lock_channel: 'قفل قناة',
    unlock_channel: 'فتح قناة',
    send_message: 'إرسال رسالة',
    edit_message: 'تعديل رسالة',
    delete_message: 'حذف رسالة',
    clear_messages: 'مسح رسائل',
    pin_message: 'تثبيت رسالة',
    unpin_message: 'إلغاء تثبيت رسالة',
    send_embed: 'إرسال إيمبيد',
    add_reaction: 'إضافة تفاعل',
    move_member: 'نقل عضو لقناة صوتية',
    set_slowmode: 'ضبط الوضع البطيء',
    create_webhook: 'إنشاء ويب هوك',
    remind_me: 'ضبط تذكير',
    create_free_trial: 'تفعيل فترة تجريبية مجانية',
    get_server_info: 'عرض معلومات السيرفر',
    create_community_gaming_server: 'إنشاء سيرفر ألعاب كوميونيتي',
    setup_gaming_roles: 'إعداد رتب ألعاب',
    create_voice_channel_with_perms: 'إنشاء قناة صوتية خاصة',
    setup_verification_system: 'إعداد نظام تحقق',
    create_welcome_channel: 'إنشاء قناة ترحيب',
    setup_boost_rewards: 'إعداد مكافآت بوست',
    create_stats_channels: 'إنشاء قنوات إحصائيات',
    create_announcement_channel: 'إنشاء قناة إعلانات',
    set_member_count: 'تعيين عداد الأعضاء',
    create_giveaway_channel: 'إنشاء قناة هدايا',
};

// --- Daily Limit Helpers ---
function getNextMidnightMs() {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return midnight.getTime() - now.getTime();
}

function formatTimeRemaining(ms) {
    const hours = Math.floor(ms / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    return `${hours} ساعة و${minutes} دقيقة`;
}

function getDailyLimitStatus(guildId, plan = 'free') {
    const overviewPath = path.join(CORE_MEMORY, guildId, 'overviewserver.json');
    const overviewData = loadJSON(overviewPath, {});
    const today = new Date().toISOString().split('T')[0];
    const limit = plan === 'free' ? FREE_DAILY_LIMIT : (plan === 'MAX' ? Infinity : PRO_DAILY_LIMIT);
    const limitData = overviewData.daily_limit || { date: today, count: 0 };
    if (limitData.date !== today) {
        limitData.count = 0;
        limitData.date = today;
    }
    const remaining = Math.max(0, limit - limitData.count);
    return {
        count: limitData.count,
        limit,
        remaining,
        isReached: limitData.count >= limit,
        msUntilReset: getNextMidnightMs()
    };
}

function incrementDailyCount(guildId) {
    const memoryDir = path.join(CORE_MEMORY, guildId);
    if (!fs.existsSync(memoryDir)) fs.mkdirSync(memoryDir, { recursive: true });
    const overviewPath = path.join(memoryDir, 'overviewserver.json');
    const overviewData = loadJSON(overviewPath, {});
    const today = new Date().toISOString().split('T')[0];
    if (!overviewData.daily_limit || overviewData.daily_limit.date !== today) {
        overviewData.daily_limit = { date: today, count: 0, limit: PRO_DAILY_LIMIT };
    }
    overviewData.daily_limit.count++;
    saveJSON(overviewPath, overviewData);
}

// --- Memory System ---
function trackUsage(guildId, userId, type = 'agent_use') {
    const memoryDir = path.join(CORE_MEMORY, guildId);
    if (!fs.existsSync(memoryDir)) {
        fs.mkdirSync(memoryDir, { recursive: true });
    }
    
    // Flyt stats (Legacy/Original)
    const flytPath = path.join(memoryDir, 'flyt.json');
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    
    const flytData = loadJSON(flytPath, {
        actionsCount: 0,
        stats: { daily: {}, totalActions: 0 },
        details: []
    });

    if (!flytData.details) flytData.details = [];
    
    flytData.actionsCount++;
    flytData.stats.totalActions++;
    flytData.stats.daily[dateStr] = (flytData.stats.daily[dateStr] || 0) + 1;
    
    flytData.details.unshift({
        timestamp: Date.now(),
        userId: userId,
        type: type
    });
    
    if (flytData.details.length > 100) flytData.details.pop();
    
    saveJSON(flytPath, flytData);

    // Overview Server Stats
    const overviewPath = path.join(memoryDir, 'overviewserver.json');
    const overviewData = loadJSON(overviewPath, {
        stats: { joins: 0, leaves: 0, agent_uses: 0 },
        daily_stats: [],
        recent_activity: []
    });

    if (!overviewData.stats) overviewData.stats = { joins: 0, leaves: 0, agent_uses: 0 };
    if (!overviewData.daily_stats) overviewData.daily_stats = [];
    if (!overviewData.recent_activity) overviewData.recent_activity = [];

    if (type === 'agent_use') overviewData.stats.agent_uses++;
    if (type === 'join') overviewData.stats.joins++;
    if (type === 'leave') overviewData.stats.leaves++;

    let daily = overviewData.daily_stats.find(d => d.date === dateStr);
    if (!daily) {
        daily = { date: dateStr, joins: 0, leaves: 0, agent_uses: 0 };
        overviewData.daily_stats.push(daily);
    }
    if (type === 'agent_use') daily.agent_uses++;
    if (type === 'join') daily.joins++;
    if (type === 'leave') daily.leaves++;

    if (overviewData.daily_stats.length > 30) overviewData.daily_stats.shift();

    saveJSON(overviewPath, overviewData);
    return flytData;
}

function logActivity(guildId, type, rawDetail, username = '') {
    const memoryDir = path.join(CORE_MEMORY, guildId);
    if (!fs.existsSync(memoryDir)) fs.mkdirSync(memoryDir, { recursive: true });
    const overviewPath = path.join(memoryDir, 'overviewserver.json');
    const overviewData = loadJSON(overviewPath, { recent_activity: [] });
    if (!overviewData.recent_activity) overviewData.recent_activity = [];

    let actionLabel = '';
    let detail = '';

    if (type === 'ACTION_EXECUTION') {
        // rawDetail here is the raw action string like [play_music: query=...]
        const actionMatch = (rawDetail || '').match(/\[(\w+):/);
        const actionName = actionMatch ? actionMatch[1] : 'unknown';
        const labelAr = ACTION_LABELS_AR[actionName] || actionName;
        actionLabel = `اجراء ${labelAr}`;
        detail = `كان طلب ${labelAr}`;
        if (username) detail += ` للمستخدم ${username}`;
    } else if (type === 'AI_CHAT') {
        actionLabel = 'دردشة مع الذكاء الاصطناعي';
        detail = username ? `تحدث ${username} مع الذكاء الاصطناعي` : (rawDetail || '');
    } else if (type === 'FREE_TRIAL') {
        actionLabel = 'طلب فترة تجريبية';
        detail = username ? `طلب ${username} فترة تجريبية مجانية` : (rawDetail || '');
    } else if (type === 'MEMBER_JOIN') {
        actionLabel = 'دخول عضو';
        detail = username ? `دخل ${username} إلى السيرفر` : (rawDetail || '');
    } else if (type === 'MEMBER_LEAVE') {
        actionLabel = 'خروج عضو';
        detail = username ? `غادر ${username} السيرفر` : (rawDetail || '');
    } else {
        actionLabel = type;
        detail = rawDetail || '';
    }

    overviewData.recent_activity.unshift({
        action: actionLabel,
        detail,
        timestamp: Date.now()
    });

    if (overviewData.recent_activity.length > 50) overviewData.recent_activity.pop();
    saveJSON(overviewPath, overviewData);
}

// ═══════════════════════════════════════════════════════════════
//  Image Generation Handler — توليد وتعديل الصور (AI-driven)
//  الـ AI يقرر متى يولد صورة ويكتب الـ prompt — بدون كلمات مفتاحية
// ═══════════════════════════════════════════════════════════════

async function handleImageGeneration(message, aiPrompt, size = '1024x1024', chatText = '') {
    const { AttachmentBuilder } = require('discord.js');

    const initialContent = chatText ? `${chatText}\n-# 🖼️ Generating...` : '🖼️ **Generating...**';
    const statusMsg = await message.reply(initialContent);

    try {
        const animationPrompt = "Create a dynamic animation of glowing, colorful particles appearing and fading over time. The particles should float and move randomly over a semi-transparent layer above a background image or design. Each particle should gradually grow in size, change color slightly, and fade out naturally. The animation should have a lively, energetic feel, with smooth motion and visible layering so the background remains visible beneath the particles. Include transparency and subtle blending so particles integrate with the background. Output format: SVG with animation or Canvas-ready code.";

        console.log(`[ImgGen] Prompt: ${aiPrompt.slice(0, 100)}... | Size: ${size}`);
        const genRes = await axios.post(config.imageGenApi, {
            model: config.imageModel,
            prompt: animationPrompt + '\n\nMain subject: ' + aiPrompt,
            n: 1,
            size: size
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.openRouterKey}`
            },
            timeout: 120000
        });

        const imageUrl = genRes.data?.data?.[0]?.url || genRes.data?.url;
        if (!imageUrl) throw new Error('لم يتم استلام رابط الصورة');

        const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 60000 });
        const attachment = new AttachmentBuilder(Buffer.from(imgRes.data), { name: 'generated.png' });
        const finalContent = chatText || '✅ **Generated!**';
        await statusMsg.edit({ content: finalContent, files: [attachment] });
    } catch (err) {
        console.error('[ImgGen Error]', err.response?.data || err.message);
        const errText = err.response?.data?.error?.message || err.message;
        const errorContent = chatText ? `${chatText}\n\n❌ فشل توليد الصورة: ${errText}` : `❌ فشل توليد الصورة: ${errText}`;
        await statusMsg.edit(errorContent);
    }
}

// --- AI Core ---
// Language instruction map — tells the AI which language to respond in
const LANGUAGE_INSTRUCTIONS = {
    'ar':    'يجب أن ترد دائماً باللغة العربية الفصحى.',
    'ar-SA': 'يجب أن ترد باللهجة السعودية العامية الخليجية.',
    'ar-EG': 'يجب أن ترد باللهجة المصرية العامية.',
    'ar-AE': 'يجب أن ترد باللهجة الإماراتية الخليجية.',
    'ar-KW': 'يجب أن ترد باللهجة الكويتية الخليجية.',
    'ar-QA': 'يجب أن ترد باللهجة القطرية الخليجية.',
    'ar-BH': 'يجب أن ترد باللهجة البحرينية الخليجية.',
    'ar-OM': 'يجب أن ترد باللهجة العُمانية.',
    'ar-JO': 'يجب أن ترد باللهجة الأردنية الشامية.',
    'ar-LB': 'يجب أن ترد باللهجة اللبنانية.',
    'ar-SY': 'يجب أن ترد باللهجة السورية الشامية.',
    'ar-IQ': 'يجب أن ترد باللهجة العراقية.',
    'ar-YE': 'يجب أن ترد باللهجة اليمنية.',
    'ar-LY': 'يجب أن ترد باللهجة الليبية.',
    'ar-TN': 'يجب أن ترد باللهجة التونسية.',
    'ar-DZ': 'يجب أن ترد باللهجة الجزائرية.',
    'ar-MA': 'يجب أن ترد باللهجة المغربية الدارجة.',
    'ar-SD': 'يجب أن ترد باللهجة السودانية.',
    'en':    'You must always respond in English.',
    'fr':    'Tu dois toujours répondre en français.',
    'es':    'Debes responder siempre en español.',
    'de':    'Du musst immer auf Deutsch antworten.',
    'it':    'Devi sempre rispondere in italiano.',
    'pt':    'Você deve sempre responder em português.',
    'pt-BR': 'Você deve sempre responder em português brasileiro.',
    'ru':    'Ты должен всегда отвечать на русском языке.',
    'zh':    '你必须始终用简体中文回答。',
    'zh-TW': '你必須始終用繁體中文回答。',
    'ja':    '常に日本語で返答してください。',
    'ko':    '항상 한국어로 대답해야 합니다.',
    'tr':    'Her zaman Türkçe yanıt vermelisin.',
    'fa':    'باید همیشه به فارسی پاسخ دهی.',
    'hi':    'आपको हमेशा हिंदी में जवाब देना चाहिए।',
    'ur':    'آپ کو ہمیشہ اردو میں جواب دینا چاہیے۔',
    'bn':    'আপনাকে সবসময় বাংলায় উত্তর দিতে হবে।',
    'id':    'Kamu harus selalu menjawab dalam Bahasa Indonesia.',
    'ms':    'Kamu mesti selalu menjawab dalam Bahasa Melayu.',
    'nl':    'Je moet altijd in het Nederlands antwoorden.',
    'pl':    'Zawsze musisz odpowiadać po polsku.',
    'sv':    'Du måste alltid svara på svenska.',
    'no':    'Du må alltid svare på norsk.',
    'da':    'Du skal altid svare på dansk.',
    'fi':    'Sinun täytyy aina vastata suomeksi.',
    'el':    'Πρέπει πάντα να απαντάς στα ελληνικά.',
    'he':    'עליך תמיד לענות בעברית.',
    'ro':    'Trebuie să răspunzi întotdeauna în română.',
    'cs':    'Musíš vždy odpovídat česky.',
    'hu':    'Mindig magyarul kell válaszolnod.',
    'th':    'คุณต้องตอบเป็นภาษาไทยเสมอ',
    'vi':    'Bạn phải luôn trả lời bằng tiếng Việt.',
    'uk':    'Ти повинен завжди відповідати українською мовою.',
    'sw':    'Lazima daima ujibu kwa Kiswahili.',
    'ku':    'Divê tu her dem bi Kurdî (Kurmancî) bersiv bidî.',
    'ku-CKB':'دەبێت هەمیشە بە کوردی (سۆرانی) وەڵام بدەیتەوە.',
};

// ─── Map لحفظ السيرفر المستهدف لكل جلسة DM للأونر ───────────────────────────
const ownerDmGuildId = new Map();

// ─── AI خاص بـ DM الأونر يستخدم برومت مختلف ────────────────────────────────
async function askOwnerDmAI(messages) {
    const { systemPromptOwnerDm } = require('./owner_dm');
    try {
        const response = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
            model: MODEL,
            messages: [{ role: 'system', content: systemPromptOwnerDm }, ...messages],
            temperature: 0.2,
            max_tokens: 4096,
            top_p: 0.9
        }, {
            headers: {
                'Authorization': `Bearer ${config.openRouterKey}`,
                'Content-Type': 'application/json'
            },
            timeout: MODEL_TIMEOUT
        });
        const msg = response.data.choices[0].message;
        if (msg && msg.content) {
            msg.content = cleanAIResponse(msg.content);
            return msg;
        }
    } catch (e) {
        console.error(`[OwnerDM AI] فشل:`, e.response?.data || e.message);
    }
    return { content: 'حصل خطأ تقني، جرب مرة ثانية.' };
}

async function askAI(messages, context, plan = 'free', language = 'ar') {
    const guildId = context.guild?.id;
    const userId = context.author?.id;
    if (guildId && userId) trackUsage(guildId, userId);

    const selectedPrompt = (plan === 'PRO' || plan === 'MAX') ? systemPrompt : systemPromptChat;
    const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS['ar'];
    const fullPrompt = `${selectedPrompt}\n\n══════════════════════════════════════════════════════════\n⚠️ تعليمات اللغة — أعلى أولوية\n══════════════════════════════════════════════════════════\n${langInstruction}\nهذا القيد مطلق — لا استثناء أبداً. ردودك كلها بهذه اللغة فقط.`;
    const maxTokens = (plan === 'PRO' || plan === 'MAX') ? 7000 : 5000;

    try {
        const response = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
            model: MODEL,
            messages: [{ role: 'system', content: fullPrompt }, ...messages],
            temperature: 0.2,
            max_tokens: maxTokens,
            top_p: 0.9
        }, {
            headers: {
                'Authorization': `Bearer ${config.openRouterKey}`,
                'Content-Type': 'application/json'
            },
            timeout: MODEL_TIMEOUT
        });

        const msg = response.data.choices[0].message;
        if (msg && msg.content) {
            msg.content = cleanAIResponse(msg.content);
            return msg;
        }
    } catch (e) {
        console.error(`[AI] فشل:`, e.response?.data || e.message);
    }

    return { content: "يا صديقي، يبدو أن هناك مشكلة فنية بسيطة في عقلي الآن. جرب مرة أخرى بعد قليل." };
}

process.on('message', async (msg) => {
    if (msg.type === 'TICKET_UPDATE') {
        try {
            const { guildId, config } = msg;
            const ticketTool = require('./ActionTools/ticket');
            const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
            if (!guild) return;

            await ticketTool.handleTicketUpdate(guild, config);
        } catch (e) {
            console.error('[Bot IPC Error]', e);
        }
    }
    if (msg.type === 'UPDATE_TICKET') {
        try {
            const { guildId, panelId } = msg;
            const ticketTool = require('./ActionTools/ticket');
            const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
            if (!guild) return;

            const tickets = ticketTool.loadTickets();
            const guildData = tickets[guildId];
            if (!guildData || !guildData.configs) return;

            const panel = guildData.configs.find(c => c.id === panelId);
            if (!panel) return;

            const config = panel.config;
            const oldChannelId = panel.channelId;
            const oldMessageId = panel.messageId;

            if (config.targetChannel !== oldChannelId) {
                const channel = await guild.channels.fetch(config.targetChannel).catch(() => null);
                if (channel && channel.isTextBased()) {
                    const messageOptions = await ticketTool.generateMessageOptions(guild, config);
                    const sentMessage = await channel.send(messageOptions);
                    
                    panel.messageId = sentMessage.id;
                    panel.channelId = config.targetChannel;
                    ticketTool.saveTickets(tickets);

                    if (oldChannelId && oldMessageId) {
                        try {
                            const oldChan = await guild.channels.fetch(oldChannelId).catch(() => null);
                            if (oldChan && oldChan.isTextBased()) {
                                const oldMsg = await oldChan.messages.fetch(oldMessageId).catch(() => null);
                                if (oldMsg) await oldMsg.delete().catch(() => null);
                            }
                        } catch (e) {}
                    }
                }
            } else {
                await ticketTool.updateTicketMessage(guild, panelId);
            }
        } catch (e) {
            console.error('[Bot IPC Error]', e);
        }
    }
});

const conversationHistory = new Map();

// ─── مراقب الاشتراكات المستقل (داخل البوت) ─────────────────────────────────
const SUBS_PATH  = path.join(__dirname, 'subs.json');
const SETTINGS_PATH = path.join(__dirname, 'settings.json');

const SUPPORT_GUILD_ID = '1453206863758889146';
const PRO_ROLE_ID      = '1484006592784367699';
const MAX_ROLE_ID      = '1488341379976401119';

async function removeSupportRoleViaApi(userId, plan) {
    try {
        const isMax  = plan === 'max_monthly' || plan === 'max_yearly' || plan === 'MAX';
        const roleId = isMax ? MAX_ROLE_ID : PRO_ROLE_ID;
        const headers = { Authorization: `Bot ${config.discordToken}` };
        const base    = `https://discord.com/api/v10/guilds/${SUPPORT_GUILD_ID}/members/${userId}/roles`;
        await fetch(`${base}/${PRO_ROLE_ID}`, { method: 'DELETE', headers }).catch(() => {});
        await fetch(`${base}/${MAX_ROLE_ID}`, { method: 'DELETE', headers }).catch(() => {});
        console.log(`[SubsGuard] 🎭 Removed support roles from ${userId}`);
    } catch (e) {
        console.error(`[SubsGuard] Role removal error for ${userId}:`, e.message);
    }
}

function checkAndExpireSubscriptions() {
    try {
        if (!fs.existsSync(SUBS_PATH)) return;
        const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
        const now = new Date();
        let changed = false;

        const kept = [];
        for (const sub of (subsData.subscriptions || [])) {
            if (sub.status === 'active' && new Date(sub.expiresAt) <= now) {
                // اشتراك نشط انتهت مدته — خفّض السيرفر وأزل السجل
                changed = true;
                try {
                    if (fs.existsSync(SETTINGS_PATH)) {
                        const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
                        if (settings[sub.guildId]) {
                            settings[sub.guildId].plan = 'free';
                            fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
                            console.log(`[SubsGuard] 🔻 Guild ${sub.guildId} (${sub.guildName || sub.guildId}) → free | plan: ${sub.plan} | expired: ${sub.expiresAt}`);
                        }
                    }
                } catch (e) {
                    console.error(`[SubsGuard] Failed to downgrade guild ${sub.guildId}:`, e.message);
                }
                // إزالة رتبة سيرفر الدعم
                if (sub.userId) {
                    removeSupportRoleViaApi(sub.userId, sub.plan);
                }
                // لا نضيف السجل المنتهي — يُحذف فعلياً
            } else if (sub.status === 'expired' || sub.status === 'cancelled') {
                // سجلات منتهية أو ملغاة سابقاً — احذفها لتنظيف الملف
                changed = true;
            } else {
                kept.push(sub);
            }
        }

        if (changed) {
            subsData.subscriptions = kept;
            fs.writeFileSync(SUBS_PATH, JSON.stringify(subsData, null, 2));
        }
    } catch (e) {
        console.error('[SubsGuard] Check error:', e.message);
    }
}

// تحقق فوري عند بدء البوت ثم كل 30 ثانية
checkAndExpireSubscriptions();
const subsGuardInterval = setInterval(checkAndExpireSubscriptions, 30 * 1000);
console.log('[SubsGuard] ✅ Subscription guard started (every 30s)');

// ─────────────────────────────────────────────────────────────────────────────

client.on('ready', async () => {
    console.log(`🚀 Flyt is active as ${client.user.tag}`);
    try {
        const security = require('./ActionTools/security');
        if (security && typeof security.init === 'function') {
            security.init(client);
        }
    } catch (e) {
        console.error('[Error] Initializing security:', e.message);
    }
    // استعادة المؤقتات المحفوظة
    try {
        await initTimers(client);
        console.log('[Timers] Restored saved timers ✅');
    } catch (e) {
        console.error('[Timers] Failed to restore timers:', e.message);
    }
    // استعادة الهدايا المحفوظة
    try {
        await initGiveaways(client);
    } catch (e) {
        console.error('[Giveaway] Failed to restore giveaways:', e.message);
    }
    // تشغيل نظام مراقبة خمول التذاكر
    try {
        const ticketTool = require('./ActionTools/ticket');
        ticketTool.startIdleChecker(client);
    } catch (e) {
        console.error('[Ticket] Failed to start idle checker:', e.message);
    }
    // تشغيل نظام المستويات والـ XP
    try {
        const levelSystem = require('./level-system');
        levelSystem.init(client);
    } catch (e) {
        console.error('[Level] Failed to initialize level system:', e.message);
    }
    // تهيئة نظام AutoRole - تخزين مؤقت للدعوات
    try {
        const autoroleTool = require('./ActionTools/autorole');
        for (const guild of client.guilds.cache.values()) {
            await autoroleTool.refreshInviteCache(guild, inviteCache).catch(() => {});
        }
        console.log('[AutoRole] Invite cache initialized ✅');
    } catch (e) {
        console.error('[AutoRole] Failed to init invite cache:', e.message);
    }
});

client.on('guildMemberAdd', async (member) => {
    trackUsage(member.guild.id, member.id, 'join');
    logActivity(member.guild.id, 'MEMBER_JOIN', null, member.user.username);

    // Legacy single-role auto-role (kept for backward compat)
    const autoRoleCfg = autoRoleConfigs.get(member.guild.id);
    if (autoRoleCfg?.enabled) {
        const role = member.guild.roles.cache.get(autoRoleCfg.roleId);
        if (role) await member.roles.add(role).catch(() => {});
    }

    // نظام AutoRole الجديد (رتب بشر / بوتات / دعوات)
    try {
        const autoroleTool = require('./ActionTools/autorole');
        await autoroleTool.handleMemberAdd(member, inviteCache);
    } catch (e) { console.error('[AutoRole] handleMemberAdd failed:', e.message); }

    // Welcome System (new full-featured module)
    try {
        const welcomeTool = require('./ActionTools/welcome');
        await welcomeTool.handleMemberAdd(member);
    } catch (e) { console.error('[Welcome] handleMemberAdd failed:', e.message); }
});

client.on('guildMemberRemove', async (member) => {
    trackUsage(member.guild.id, member.id, 'leave');
    logActivity(member.guild.id, 'MEMBER_LEAVE', null, member.user.username);

    // Invite Tracker — track leavers in invites.json
    try {
        const invPath = path.join(__dirname, 'invites.json');
        let invData = {};
        if (fs.existsSync(invPath)) invData = JSON.parse(fs.readFileSync(invPath, 'utf8'));
        const guildTracker = invData[member.guild.id] || {};
        let changed = false;
        for (const [inviterId, data] of Object.entries(guildTracker)) {
            const idx = (data.joined || []).indexOf(member.id);
            if (idx !== -1) {
                data.joined.splice(idx, 1);
                if (!data.left) data.left = [];
                if (!data.left.includes(member.id)) data.left.push(member.id);
                changed = true;
            }
        }
        if (changed) {
            invData[member.guild.id] = guildTracker;
            fs.writeFileSync(invPath, JSON.stringify(invData, null, 2), 'utf8');
        }
    } catch (e) { console.error('[InviteTracker] leave error:', e.message); }

    // Role Backup — حفظ رتب العضو قبل مغادرته (إن كانت ميزة استرجاع الرتب مفعّلة)
    try {
        const autoroleTool = require('./ActionTools/autorole');
        await autoroleTool.handleMemberRemove(member);
    } catch (e) { console.error('[RoleBackup] error:', e.message); }

    // Goodbye System (new full-featured module)
    try {
        const welcomeTool = require('./ActionTools/welcome');
        await welcomeTool.handleMemberRemove(member);
    } catch (e) { console.error('[Welcome] handleMemberRemove failed:', e.message); }
});

// ── 🚀 Boost Detection ────────────────────────────────────────────────────────
client.on('guildMemberUpdate', async (oldMember, newMember) => {
    try {
        const welcomeTool = require('./ActionTools/welcome');
        await welcomeTool.handleBoost(oldMember, newMember);
    } catch (e) { console.error('[Welcome] handleBoost failed:', e.message); }
});

// ── 🎉 Giveaway Reaction Tracking ─────────────────────────────────────────────
client.on('messageReactionAdd', async (reaction, user) => {
    try {
        if (reaction.partial) await reaction.fetch().catch(() => {});
        await handleGiveawayReaction(reaction, user, true);
    } catch (e) {
        console.error('[Giveaway] reactionAdd error:', e.message);
    }
});

client.on('messageReactionRemove', async (reaction, user) => {
    try {
        if (reaction.partial) await reaction.fetch().catch(() => {});
        await handleGiveawayReaction(reaction, user, false);
    } catch (e) {
        console.error('[Giveaway] reactionRemove error:', e.message);
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // ─── نظام DM لصاحب البوت ────────────────────────────────────────────────
    if (!message.guild && message.author.id === '1170686818224705607') {
        try {
            const ownerDm = require('./owner_dm');
            const handled = await ownerDm.handle(message);
            if (handled) return;
        } catch (e) {
            console.error('[OwnerDM Error]', e.message);
            await message.reply(`❌ خطأ: ${e.message}`);
            return;
        }

        // ── الرسالة لم تُعرف كأمر → بعثها للـ AI مع تنفيذ الأكشنز ────────────
        try {
            await message.channel.sendTyping();

            // استخراج guildId من الرسالة إذا ذكر الأونر سيرفر جديد
            const guildMention = message.content.match(/(?:سيرفر|server|guild)\s+(\d{17,20})/i);
            if (guildMention) ownerDmGuildId.set(message.author.id, guildMention[1]);
            const targetGuildId = ownerDmGuildId.get(message.author.id);

            // بناء سياق السيرفر إذا كان محدداً
            let guildContext = {};
            let targetGuild = null;
            if (targetGuildId) {
                targetGuild = client.guilds.cache.get(targetGuildId) || await client.guilds.fetch(targetGuildId).catch(() => null);
                if (targetGuild) {
                    const channels = targetGuild.channels.cache;
                    const firstTextChannel = channels.find(c => c.type === ChannelType.GuildText);
                    guildContext = {
                        name: targetGuild.name,
                        guildId: targetGuild.id,
                        memberCount: targetGuild.memberCount,
                        currentGuildId: targetGuild.id,
                        currentChannelId: firstTextChannel?.id || '',
                        currentChannelName: firstTextChannel?.name || '',
                        currentUserId: message.author.id,
                        currentUserName: message.author.username,
                        currentUserIsAdmin: true,
                        isOwnerDM: true,
                        roles: targetGuild.roles.cache.map(r => ({ id: r.id, name: r.name })).slice(0, 30),
                        allChannelsSummary: channels.map(c => ({
                            id: c.id, name: c.name,
                            type: c.type === ChannelType.GuildCategory ? 'category' : c.type === ChannelType.GuildText ? 'text' : 'voice',
                            parentId: c.parentId
                        }))
                    };
                }
            } else {
                guildContext = {
                    name: 'Owner DM',
                    currentUserId: message.author.id,
                    currentUserName: message.author.username,
                    currentUserIsAdmin: true,
                    isOwnerDM: true,
                    note: 'لم يُحدد سيرفر بعد — قل "سيرفر [ID]" لتحديد السيرفر المستهدف'
                };
            }

            const imageAttachments = message.attachments.filter(att =>
                att.contentType && att.contentType.startsWith('image/')
            );

            let userMsg;
            if (imageAttachments.size > 0) {
                const attUrls = [...imageAttachments.values()].map(a => a.url);
                const contentParts = [
                    {
                        type: 'text',
                        text: `[SERVER_DATA: ${JSON.stringify({ ...guildContext, attachmentUrls: attUrls })}]\n[ATTACHMENT_URLS: ${attUrls.join(' | ')}]\n${message.content || 'حلل هذه الصورة وصفها بالتفصيل'}`
                    }
                ];
                for (const [, att] of imageAttachments) {
                    contentParts.push({ type: 'image_url', image_url: { url: att.url } });
                }
                userMsg = { role: 'user', content: contentParts };
            } else {
                userMsg = {
                    role: 'user',
                    content: `[SERVER_DATA: ${JSON.stringify(guildContext)}]\n${message.content}`
                };
            }

            const ownerHistory = conversationHistory.get(message.author.id) || [];
            ownerHistory.push(userMsg);
            if (ownerHistory.length > 15) ownerHistory.shift();
            conversationHistory.set(message.author.id, ownerHistory);

            const aiMsg = await askOwnerDmAI(ownerHistory);
            const aiContent = aiMsg.content || '';

            // كشف generate_image
            const imgMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
            if (imgMatch) {
                const imgParams = {};
                const imgParamRegex = /(\w+)\s*=\s*([^,\]]+)/g;
                let ip;
                while ((ip = imgParamRegex.exec(imgMatch[1])) !== null) {
                    imgParams[ip[1].trim()] = ip[2].trim();
                }
                const chatText = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
                await handleImageGeneration(message, imgParams.prompt || '', imgParams.size || '1024x1024', chatText);
                ownerHistory.push({ role: 'assistant', content: aiContent });
                conversationHistory.set(message.author.id, ownerHistory);
                return;
            }

            // ── فصل الأكشنز: owner_* (اشتراكات/رصيد) vs أكشنز السيرفر ──────────
            const actionMatches = [...aiContent.matchAll(/\[(\w+):\s*([^\]]*)\]/g)];

            const ownerActions  = actionMatches.filter(m => m[1].startsWith('owner_'));
            const serverActions = actionMatches.filter(m => !m[1].startsWith('owner_'));
            const hasOwner  = ownerActions.length > 0;
            const hasServer = serverActions.length > 0;

            // الرد النصي أولاً (بدون الأكشنز)
            const cleanText = aiContent.replace(/\[\w+:\s*[^\]]*\]/g, '').trim();
            if (cleanText) await message.reply(cleanText);
            else if (hasOwner || hasServer) await message.channel.send('⏳ جاري التنفيذ...');

            // ── تنفيذ أكشنز الاشتراكات والرصيد ──────────────────────────────
            if (hasOwner) {
                const ownerDmFns = require('./owner_dm');
                for (const m of ownerActions) {
                    const actionName = m[1];
                    const paramsStr  = m[2] || '';
                    const params = {};
                    const pRx = /(\w+)\s*=\s*([^,\]]+)/g;
                    let pm;
                    while ((pm = pRx.exec(paramsStr)) !== null) params[pm[1].trim()] = pm[2].trim();

                    let result = null;
                    try {
                        switch (actionName) {
                            case 'owner_change_plan':
                                result = ownerDmFns.execChangePlan(params.guildId, params.plan);
                                if (result.ok) {
                                    await ownerDmFns.removeSupportRole(result.userId, result.oldPlan);
                                    await ownerDmFns.addSupportRole(result.userId, result.newPlan);
                                }
                                break;
                            case 'owner_add_sub':
                                result = ownerDmFns.execAddSub(params.guildId, params.userId, params.plan, parseInt(params.days) || 30);
                                if (result.ok) await ownerDmFns.addSupportRole(result.userId, result.planType);
                                break;
                            case 'owner_delete_sub':
                                result = ownerDmFns.execDeleteSub(params.guildId);
                                if (result.ok) await ownerDmFns.removeSupportRole(result.userId, result.plan);
                                break;
                            case 'owner_renew_sub':
                                result = ownerDmFns.execRenewSub(params.guildId, parseInt(params.days) || 30);
                                break;
                            case 'owner_transfer_sub':
                                result = ownerDmFns.execTransferSub(params.fromId, params.toId);
                                break;
                            case 'owner_create_code':
                                result = ownerDmFns.execCreateCode(params.plan, parseInt(params.days) || 30);
                                break;
                            case 'owner_get_balance':
                                result = ownerDmFns.execGetBalance(params.userId);
                                break;
                            case 'owner_add_balance':
                                result = ownerDmFns.execAddBalance(params.userId, params.amount);
                                break;
                            case 'owner_remove_balance':
                                result = ownerDmFns.execRemoveBalance(params.userId, params.amount);
                                break;
                            case 'owner_set_balance':
                                result = ownerDmFns.execSetBalance(params.userId, params.amount);
                                break;
                            default:
                                result = { ok: false, msg: `❓ أكشن غير معروف: ${actionName}` };
                        }
                        if (result?.msg) await message.channel.send(result.msg);
                    } catch (ownerErr) {
                        console.error(`[OwnerDM Action ${actionName}]`, ownerErr.message);
                        await message.channel.send(`❌ خطأ في ${actionName}: ${ownerErr.message}`);
                    }
                }
            }

            // ── تنفيذ أكشنز السيرفر عبر Executor ─────────────────────────────
            if (hasServer) {
                if (!targetGuild) {
                    await message.channel.send('⚠️ لم يُحدد سيرفر — قل **سيرفر [ID]** لتنفيذ أكشنز السيرفر');
                } else {
                    const firstTextCh = targetGuild.channels.cache.find(c => c.type === ChannelType.GuildText);
                    const fakeMessage = {
                        guild: targetGuild,
                        channel: firstTextCh || { send: async () => {} },
                        member: targetGuild.members.me,
                        author: { id: message.author.id, username: message.author.username, bot: false },
                        reply: async (content) => message.channel.send(typeof content === 'string' ? content : content),
                    };
                    try {
                        const actions = [];
                        for (const m of serverActions) {
                            const params = {};
                            const pRx = /(\w+)\s*=\s*([^,\]]+)/g;
                            let pm;
                            while ((pm = pRx.exec(m[2] || '')) !== null) params[pm[1].trim()] = pm[2].trim();
                            actions.push({ id: `step_${actions.length + 1}`, action: m[1], params });
                        }
                        const executor = new Executor(fakeMessage, client);
                        const report   = await executor.execute({ plan: actions, mode: 'update' });
                        const failCount = report?.steps?.filter(s => s.status === 'failed').length || 0;
                        const okCount   = report?.steps?.filter(s => s.status === 'success').length || 0;
                        await message.channel.send(`✅ تم تنفيذ ${okCount} خطوة${failCount > 0 ? ` — ❌ فشل ${failCount}` : ''}`);
                    } catch (execErr) {
                        console.error('[OwnerDM Exec Error]', execErr.message);
                        await message.channel.send(`❌ خطأ في التنفيذ: ${execErr.message}`);
                    }
                }
            }

            // ── لا أكشنز ولا نص — رد نصي فقط ──────────────────────────────
            if (!hasOwner && !hasServer && !cleanText) {
                const replyText = aiContent || '...';
                if (replyText.length <= 2000) {
                    await message.reply(replyText);
                } else {
                    const chunks = replyText.match(/[\s\S]{1,2000}/g) || [replyText];
                    await message.reply(chunks[0]);
                    for (let i = 1; i < chunks.length; i++) await message.channel.send(chunks[i]);
                }
            }

            ownerHistory.push({ role: 'assistant', content: aiContent });
            conversationHistory.set(message.author.id, ownerHistory);
        } catch (e) {
            console.error('[OwnerDM AI Error]', e.message);
            await message.reply(`❌ خطأ في الـ AI: ${e.message}`);
        }
        return;
    }

    if (!message.guild) return;

    // ─── أمر المنشن لتفعيل الاشتراك (الأونر فقط في السيرفر) ───────────────
    if (message.author.id === '1170686818224705607' && message.mentions.users.has(client.user.id)) {
        const activateMatch = message.content.match(
            /فعل\s+اشتراك\s+(pro|max)\s+لسيرفر\s+(\d+)\s+حق\s+<@!?(\d+)>/i
        );
        if (activateMatch) {
            try {
                const ownerDm = require('./owner_dm');
                const planType = activateMatch[1].toLowerCase() === 'max' ? 'max_monthly' : 'monthly';
                const guildId  = activateMatch[2];
                const userId   = activateMatch[3];

                const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
                const existing = subsData.subscriptions.find(s => s.guildId === guildId && s.status === 'active');
                if (existing) {
                    await message.reply(
                        `⚠️ السيرفر \`${guildId}\` لديه اشتراك نشط بالفعل!\n` +
                        `الخطة: ${existing.plan}\n` +
                        `ينتهي: ${new Date(existing.expiresAt).toLocaleDateString('ar')}`
                    );
                    return;
                }

                const now     = new Date();
                const expiry  = new Date(now.getTime() + 30 * 86400000);
                const crypto  = require('crypto');
                const chars   = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
                const rand    = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
                const codeStr = `${rand(3)}-${rand(4)}-${rand(3)}`;

                const sub = {
                    id: crypto.randomUUID(), code: codeStr, plan: planType,
                    durationDays: 30, price: planType === 'max_monthly' ? '$14.00' : '$7.00',
                    guildId, guildName: guildId, userId, userName: userId,
                    activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active',
                };
                subsData.subscriptions.push(sub);
                fs.writeFileSync(SUBS_PATH, JSON.stringify(subsData, null, 2));

                const allSettings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
                if (!allSettings[guildId]) allSettings[guildId] = {};
                allSettings[guildId].plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
                fs.writeFileSync(SETTINGS_PATH, JSON.stringify(allSettings, null, 2));

                await ownerDm.addSupportRole(userId, planType);

                const planLabel = planType === 'max_monthly' ? '⭐ MAX' : '✨ PRO';
                await message.reply(
                    `✅ **تم تفعيل الاشتراك!**\n` +
                    `🆔 السيرفر: \`${guildId}\`\n` +
                    `👤 المستخدم: <@${userId}>\n` +
                    `📦 الخطة: ${planLabel}\n` +
                    `📅 ينتهي: ${expiry.toLocaleDateString('ar')} (30 يوم)\n` +
                    `🔑 الكود: \`${codeStr}\``
                );
            } catch (e) {
                console.error('[ActivateSub Error]', e.message);
                await message.reply(`❌ خطأ أثناء تفعيل الاشتراك: ${e.message}`);
            }
            return;
        }
    }

    // تتبع رسائل التذاكر لنظام الخمول والـ 30 دقيقة
    try {
        const ticketTool = require('./ActionTools/ticket');
        const tickets = ticketTool.loadTickets();
        const guildId = message.guild.id;
        if (tickets[guildId]?.activeTickets?.[message.channel.id]) {
            ticketTool.updateLastMessage(guildId, message.channel.id, message.author.id);
        }
    } catch (e) {}

    // Check for pending approval via text
    for (const [id, data] of pendingActions.entries()) {
        if (data.userId === message.author.id && (message.content.includes('موافق') || message.content.includes('إلغاء'))) {
            const cleanInitial = (data.initialContent || "").replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
            if (message.content.includes('موافق')) {
                try {
                    // Update the confirmation message to show loading instead of sending a new one
                    await message.react('⏳');
                    
                    const executor = new Executor(data.message, client);
                    const report = await executor.execute({ plan: data.actions, mode: 'update' });

                    // Generate a dynamic success message
                    const history = conversationHistory.get(data.userId) || [];
                    const followUpMsg = {
                        role: 'user',
                        content: `لقد وافقت على الإجراء وتم تنفيذه بنجاح. أخبرني بذلك بطريقة مبدعة وودودة (بدون استخدام كلمة 'تم التنفيذ بنجاح' التقليدية).`
                    };
                    
                    const aiResponse = await askAI([...history, followUpMsg], data.message);
                    await message.reply(aiResponse.content || '✅ تم تنفيذ طلبك بنجاح كما أردت!');
                    
                    await message.reactions.removeAll().catch(() => {});
                    await message.react('✅');
                    
                    conversationHistory.delete(data.userId);
                    pendingActions.delete(id);
                } catch (err) {
                    await message.reply(`❌ فشل التنفيذ: ${err.message}`);
                }
            } else if (message.content.includes('إلغاء')) {
                pendingActions.delete(id);
                await message.react('❌');
                await message.reply('تم إلغاء الإجراء بنجاح.');
            }
            return;
        }
    }

    const security = require('./ActionTools/security');
    await security.checkMessage(message);

    const settings = loadJSON(PATHS.settings);
    const serverSettings = settings[message.guild.id] || { enabled: true, Response: 'mention', plan: 'free' };

    if (!serverSettings.enabled) return;

    // ── NSFW Image Protection ──────────────────────────────────────────────────
    const protectionData = loadJSON(PATHS.protection, {});
    const guildProtection = protectionData[message.guild.id];
    if (guildProtection?.enabled && guildProtection?.antiNSFW?.enabled) {
        const imgs = message.attachments.filter(a => a.contentType && a.contentType.startsWith('image/'));
        if (imgs.size > 0) {
            try {
                for (const [, att] of imgs) {
                    const nsfwRes = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
                        model: config.visionModel,
                        messages: [{
                            role: 'user',
                            content: [
                                { type: 'text', text: 'Analyze this image strictly. Reply ONLY with "NSFW" if it contains any explicit nudity, sexual content, graphic violence, blood, gore, or disturbing adult content (+18). Reply ONLY with "SAFE" if it is appropriate for all ages. No explanation.' },
                                { type: 'image_url', image_url: { url: att.url } }
                            ]
                        }],
                        max_tokens: 10
                    }, { headers: { Authorization: `Bearer ${config.openRouterKey}`, 'Content-Type': 'application/json' } });

                    const verdict = (nsfwRes.data?.choices?.[0]?.message?.content || '').trim().toUpperCase();
                    if (verdict.includes('NSFW')) {
                        const action = guildProtection.antiNSFW.action || 'delete';
                        try { await message.delete(); } catch {}
                        const warn = await message.channel.send(`⚠️ ${message.author} تم حذف رسالتك لأنها تحتوي على محتوى غير لائق.`);
                        setTimeout(() => warn.delete().catch(() => {}), 8000);
                        if (action === 'timeout') {
                            await message.member?.timeout(10 * 60 * 1000, 'NSFW content').catch(() => {});
                        } else if (action === 'kick') {
                            await message.member?.kick('NSFW content').catch(() => {});
                        } else if (action === 'ban') {
                            await message.member?.ban({ reason: 'NSFW content' }).catch(() => {});
                        }
                        console.log(`[antiNSFW] Detected NSFW image in guild ${message.guild.id} - action: ${action}`);
                        return;
                    }
                }
            } catch (e) {
                console.error('[antiNSFW] Error:', e.message);
            }
        }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // ─── Character AI Channel Check ───────────────────────────────────────────
    // إذا الرسالة في قناة character AI، تعامل معها بشخصية الـ AI المخصصة
    {
        const charData = loadJSON(CHAR_DATA_PATH, {});
        const guildChar = charData[message.guild.id];
        if (guildChar && Array.isArray(guildChar.channels) && guildChar.channels.includes(message.channel.id)) {
            // تأكد من اشتراك MAX نشط
            let isMaxActive = false;
            try {
                if (fs.existsSync(SUBS_PATH)) {
                    const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
                    isMaxActive = (subsData.subscriptions || []).some(
                        s => s.guildId === message.guild.id && s.status === 'active' && s.plan === 'max_monthly' && new Date(s.expiresAt) > new Date()
                    );
                }
            } catch {}
            if (isMaxActive) {
                await handleCharacterAI(message, guildChar);
                return;
            }
        }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // --- Limit Check ---
    const memoryDir = path.join(CORE_MEMORY, message.guild.id);
    const flytPath = path.join(memoryDir, 'flyt.json');
    const flytData = loadJSON(flytPath, { actionsCount: 0, stats: { daily: {} } });
    
    // Update isPro in flyt.json if it doesn't match settings
    const isProOrMax = serverSettings.plan === 'PRO' || serverSettings.plan === 'MAX';
    if (flytData.isPro !== isProOrMax) {
        flytData.isPro = isProOrMax;
        saveJSON(flytPath, flytData);
    }

    // --- Daily limit check — لكل الباقات ما عدا MAX (لا نهائي) ---
    if (serverSettings.plan !== 'MAX') {
        const limitStatus = getDailyLimitStatus(message.guild.id, serverSettings.plan);
        if (limitStatus.isReached) {
            const timeLeft = formatTimeRemaining(limitStatus.msUntilReset);
            const limitLabel = serverSettings.plan === 'free' ? 'المجانية' : 'PRO';
            const limitCount = serverSettings.plan === 'free' ? FREE_DAILY_LIMIT : PRO_DAILY_LIMIT;
            return await message.reply(
                `⚠️ **وصلت للحد اليومي للباقة ${limitLabel} (${limitCount} إجراء/يوم)**\n` +
                `سيتجدد الليمت غداً — الوقت المتبقي: **${timeLeft}** ⏳\n` +
                (serverSettings.plan === 'free'
                    ? `يمكنك الترقية إلى باقة PRO للحصول على ${PRO_DAILY_LIMIT} إجراء/يوم أو MAX لا نهائي! 🚀`
                    : `يمكنك الترقية إلى باقة MAX للحصول على استخدام لا نهائي! 🚀`)
            );
        }
    }
    // MAX plan: unlimited — no limit check needed
    // Free plan: only admin actions count towards limit (30/day)

    let shouldRespond = false;
    if (serverSettings.Response === 'mention') {
        // Only respond if the bot itself is mentioned (not everyone or roles)
        shouldRespond = message.mentions.users.has(client.user.id);
    } else if (serverSettings.Response === 'channel') {
        shouldRespond = message.channel.id === serverSettings.responseChannel;
    } else if (serverSettings.Response === 'nickname') {
        const trigger = serverSettings.responseNickname?.toLowerCase();
        if (trigger && message.content.toLowerCase().includes(trigger)) {
            shouldRespond = true;
        }
    }

    // ── Allowed / Blocked Channel Filters (for mention & nickname modes) ──────
    if (shouldRespond && (serverSettings.Response === 'mention' || serverSettings.Response === 'nickname')) {
        const channelId = message.channel.id;
        // Blocked channels take priority: never respond in these
        const blockedChannels = serverSettings.blockedChannels || [];
        if (blockedChannels.length > 0 && blockedChannels.includes(channelId)) {
            shouldRespond = false;
        }
        // Allowed channels: only respond in these (if list is non-empty)
        if (shouldRespond) {
            const allowedChannels = serverSettings.allowedChannels || [];
            if (allowedChannels.length > 0 && !allowedChannels.includes(channelId)) {
                shouldRespond = false;
            }
        }
    }
    // ─────────────────────────────────────────────────────────────────────────

    if (!shouldRespond) return;

    // ── Voice AI Trigger ─────────────────────────────────────────────────────
    const rawText = message.content || '';

    // Leave trigger — works in any plan
    if (voiceAI.sessions.has(message.guild.id) && voiceAI.isLeaveTrigger(rawText)) {
        await voiceAI.stopVoiceAI(message.guild.id, message.channel);
        return;
    }

    // Join trigger
    if (voiceAI.isVoiceTrigger(rawText)) {
        await voiceAI.startVoiceAI(message);
        return;
    }
    // ─────────────────────────────────────────────────────────────────────────

    try {
        await message.channel.sendTyping();

        // --- Detailed Server Context for AI ---
        const channels = message.guild.channels.cache;
        const categories = channels.filter(c => c.type === ChannelType.GuildCategory);
        const textChannels = channels.filter(c => c.type === ChannelType.GuildText);
        const voiceChannels = channels.filter(c => c.type === ChannelType.GuildVoice);
        
        const detailedChannels = channels.map(c => ({
            id: c.id,
            name: c.name,
            type: c.type === ChannelType.GuildCategory ? 'category' : (c.type === ChannelType.GuildText ? 'text' : 'voice'),
            parentId: c.parentId,
            position: c.position
        }));

        const roles = message.guild.roles.cache.map(r => ({ id: r.id, name: r.name, color: r.hexColor }));

        // جلب بيانات الأعضاء للـ AI (يناديك باسمك ويعرف الآخرين)
        let membersInfo = [];
        try {
            const fetchedMembers = message.guild.members.cache;
            membersInfo = fetchedMembers.map(m => ({
                id: m.id,
                username: m.user.username,
                displayName: m.displayName,
                tag: m.user.tag || m.user.username,
                bot: m.user.bot,
                roles: m.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.name).slice(0, 5)
            })).filter(m => !m.bot).slice(0, 50);
        } catch {}

        const memberIsAdmin = message.member?.permissions.has(PermissionFlagsBits.Administrator) || message.member?.permissions.has(PermissionFlagsBits.ManageGuild);

        const serverContext = {
            name: message.guild.name,
            guildId: message.guild.id,
            guildOwnerId: message.guild.ownerId,
            memberCount: message.guild.memberCount,
            currentChannelId: message.channel.id,
            currentChannelName: message.channel.name,
            currentUserId: message.author.id,
            currentUserName: message.author.username,
            currentUserDisplayName: message.member?.displayName || message.author.username,
            botHasAdmin: message.guild.members.me?.permissions.has(PermissionFlagsBits.Administrator) ?? false,
            currentUserIsAdmin: memberIsAdmin,
            categories: categories.map(c => ({ id: c.id, name: c.name, childrenCount: channels.filter(child => child.parentId === c.id).size })),
            channelsWithoutCategory: channels.filter(c => !c.parentId && c.type !== ChannelType.GuildCategory).map(c => ({ id: c.id, name: c.name, type: c.type })),
            allChannelsSummary: detailedChannels,
            roles: roles.slice(0, 30),
            members: membersInfo
        };

        // دعم قراءة الصور (Vision) — إذا أرسل المستخدم صورة
        const imageAttachments = message.attachments.filter(att =>
            att.contentType && att.contentType.startsWith('image/')
        );

        // إزالة منشن البوت من نص الرسالة حتى لا يخلط الـ AI بين البوت والمستخدم
        const cleanMessageContent = message.content
            .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
            .trim();

        let userMsg;
        if (imageAttachments.size > 0) {
            const attUrls = [...imageAttachments.values()].map(a => a.url);
            const contextWithUrls = { ...serverContext, attachmentUrls: attUrls };
            const contentParts = [
                {
                    type: 'text',
                    text: `[SERVER_DATA: ${JSON.stringify(contextWithUrls)}]\n[ATTACHMENT_URLS: ${attUrls.join(' | ')}]\n${cleanMessageContent || 'حلل هذه الصورة وصفها بالتفصيل'}`
                }
            ];
            for (const [, att] of imageAttachments) {
                contentParts.push({
                    type: 'image_url',
                    image_url: { url: att.url }
                });
            }
            userMsg = { role: 'user', content: contentParts };
        } else {
            userMsg = {
                role: 'user',
                content: `[SERVER_DATA: ${JSON.stringify(serverContext)}]\n${cleanMessageContent}`
            };
        }
        
        const history = conversationHistory.get(message.author.id) || [];
        history.push(userMsg);
        if (history.length > 15) history.shift();

        let currentPlan = serverSettings.plan || 'free';

        // تحقق لحظي: إذا كان PRO أو MAX، تأكد من أن الاشتراك لا يزال نشطاً
        if (currentPlan === 'PRO' || currentPlan === 'MAX') {
            try {
                if (fs.existsSync(SUBS_PATH)) {
                    const subsData = JSON.parse(fs.readFileSync(SUBS_PATH, 'utf8'));
                    const activeSub = (subsData.subscriptions || []).find(
                        (s) => s.guildId === message.guild.id && s.status === 'active' && new Date(s.expiresAt) > new Date()
                    );
                    if (!activeSub) {
                        // لا يوجد اشتراك نشط — خفّض فوراً
                        currentPlan = 'free';
                        serverSettings.plan = 'free';
                        const allSettings = loadJSON(PATHS.settings);
                        if (allSettings[message.guild.id]) {
                            allSettings[message.guild.id].plan = 'free';
                            saveJSON(PATHS.settings, allSettings);
                            console.log(`[SubsGuard] ⚡ Real-time downgrade: guild ${message.guild.id} → free`);
                        }
                    }
                }
            } catch (e) {
                console.error('[SubsGuard] Real-time check error:', e.message);
            }
        }

        const isPro = currentPlan === 'PRO' || currentPlan === 'MAX';

        const serverLang = serverSettings.language || 'ar';
        const aiMsg = await askAI(history, message, currentPlan, serverLang);
        console.log(`[AI Response] Length: ${aiMsg.content?.length || 0} | Plan: ${currentPlan}`);
        
        // Track usage and log activity
        trackUsage(message.guild.id, message.author.id, 'agent_use');

        const aiContent = aiMsg.content || "";

        // --- وضع المجاني: دردشة فقط + إجراء الفترة التجريبية ---
        if (!isPro) {
            // استثناء خاص: create_free_trial مسموح حتى في الوضع المجاني
            const freeTrialMatch = aiContent.match(/\[create_free_trial:\s*([^\]]+)\]/);
            if (freeTrialMatch) {
                // تنفيذ إجراء الفترة التجريبية فقط
                const paramsStr = freeTrialMatch[1];
                const params = {};
                const paramRegex = /(\w+)\s*=\s*([^,\]]+)/g;
                let pm;
                while ((pm = paramRegex.exec(paramsStr)) !== null) {
                    params[pm[1].trim()] = pm[2].trim();
                }
                try {
                    const trialAction = ActionTools['create_free_trial'];
                    if (trialAction) {
                        const result = await trialAction(message, params);
                        const cleanChat = aiContent.replace(/\[create_free_trial:\s*[^\]]+\]/g, '').trim();
                        const finalReply = (cleanChat ? cleanChat + '\n\n' : '') + result;
                        await message.reply(finalReply);
                        logActivity(message.guild.id, 'FREE_TRIAL', null, message.author.username);
                        history.push({ role: 'assistant', content: aiContent });
                        conversationHistory.set(message.author.id, history);
                        return;
                    }
                } catch (e) {
                    console.error('[FreeTrial Error]', e.message);
                }
            }

            const chatReply = aiContent.replace(/\[\w+:\s*[^\]]+\]/g, '').trim() 
                || "مرحباً! أنا هنا للدردشة والمساعدة 😊";
            await message.reply(chatReply);
            logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
            history.push({ role: 'assistant', content: aiContent });
            conversationHistory.set(message.author.id, history);
            return;
        }

        // --- وضع PRO: تنفيذ كامل للأوامر ---
        
        // Detailed logging for overviewserver.json
        const actionsInMsg = aiContent.match(/\[(\w+):\s*([^\]]+)\]/g);
        if (actionsInMsg) {
            console.log(`[Actions Found] Count: ${actionsInMsg.length}`);
            incrementDailyCount(message.guild.id);
            actionsInMsg.forEach(match => {
                logActivity(message.guild.id, 'ACTION_EXECUTION', match, message.author.username);
            });
        } else {
            logActivity(message.guild.id, 'AI_CHAT', null, message.author.username);
        }

        // ── generate_image: intercept ─────────────────────────────────────
        // الـ AI يقرر متى يولد صورة — نكشف الأكشن ونتعامل معه مباشرة
        const imageGenMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
        if (imageGenMatch) {
            // الـ prompt قد يحتوي فواصل — نستخرج size أولاً ثم prompt
            const rawImgParams = imageGenMatch[1].trim();
            const sizeExtract  = rawImgParams.match(/,?\s*size\s*=\s*([\d\sx]+)\s*$/i);
            const imgSize      = sizeExtract ? sizeExtract[1].trim() : '1024x1024';
            const withoutSize  = sizeExtract
                ? rawImgParams.slice(0, rawImgParams.lastIndexOf(sizeExtract[0])).trim()
                : rawImgParams;
            const promptExtract = withoutSize.match(/prompt\s*=\s*(.+)/si);
            const imgPrompt     = promptExtract ? promptExtract[1].trim() : 'beautiful artistic image, high quality, 4K';

            // رسالة واحدة تجمع رد الـ AI + الصورة (لا رسالتين)
            const chatPart = aiContent.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
            await handleImageGeneration(message, imgPrompt, imgSize, chatPart);

            history.push({ role: 'assistant', content: aiMsg.content });
            conversationHistory.set(message.author.id, history);
            return;
        }
        // ─────────────────────────────────────────────────────────────────

        // Use AI content as the ONLY response
        const cleanContent = aiContent.replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
        
        // منع الردود التلقائية عند وجود أداة التيكت أو دروكسي
        const isTicketSetup  = aiContent.includes('[ticket:');
        const isDroxyDesign  = aiContent.includes('[droxy_generate:');
        const baseResponse = cleanContent || (actionsInMsg ? "جاري معالجة طلبك..." : "لم أتمكن من صياغة رد مناسب.");
        const initialResponse = (isTicketSetup || isDroxyDesign) ? null : (actionsInMsg ? `${baseResponse}\n-# thinking...` : baseResponse);
        
        let sentMessage;
        if (initialResponse) {
            sentMessage = await message.reply(initialResponse);
        }
        
        // --- Permission Check for Actions ---
        if (actionsInMsg) {
            const actionNames = actionsInMsg.map(a => { const m = a.match(/\[(\w+):/); return m ? m[1] : ''; });
            if (!isUserAllowed(actionNames.map(name => ({ action: name })), message.member)) {
                const permError = "عذراً يا صديقي، طلبك يحتوي على إجراءات إدارية وصلاحياتك الحالية لا تسمح لي بتنفيذها. يرجى طلب شيء يناسب صلاحياتك.";
                if (sentMessage) await sentMessage.edit(permError);
                else await message.reply(permError);
                return;
            }
        }

        try {
            if (actionsInMsg) {
                const extractedActionNames = actionsInMsg.map(m => {
                    const match = m.match(/\[(\w+):/);
                    return match ? match[1] : 'action';
                });

                // حامل مؤقت للملفات والأزرار التي تولّدها الأكشنز داخل نفس الرسالة
                message._actionResult = { files: [], embeds: [], components: [] };

                const report = await executeDeployment(message, aiContent, sentMessage);
                if (report && report.error) {
                    if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n⚠️ ${report.error}`, components: [] });
                    else await message.reply(`⚠️ ${report.error}`);
                } else if (!report) {
                    const hasDangerous = actionsInMsg.some(a => a.includes('delete_all_channels'));
                    if (!hasDangerous) {
                        if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n⚠️ لم أتمكن من فهم صيغة الأوامر بشكل صحيح، يرجى تبسيط الطلب.`, components: [] });
                        else await message.reply(`⚠️ لم أتمكن من فهم صيغة الأوامر بشكل صحيح.`);
                    }
                } else {
                    // الرسالة النهائية = نص AI + ملخص الإجراءات (-# lines)
                    const summary   = buildExecutionSummary(report, extractedActionNames, actionsInMsg || []);
                    // displayContent: نتائج مطوّلة مثل إحصائيات الدعوات تُحقن مباشرة
                    const displayExtra = message._actionResult?.displayContent || '';
                    const baseWithSummary = summary
                        ? `${baseResponse}\n${summary}`
                        : (baseResponse || '✅ تم تنفيذ الإجراءات بنجاح');
                    const finalText = displayExtra
                        ? `${baseWithSummary}\n\n${displayExtra}`
                        : baseWithSummary;

                    // ── لوحة تحكم الموسيقى — تُدمج في نفس الرسالة ──────────
                    const hasMusicAction = extractedActionNames.some(a => a === 'play_music');
                    if (hasMusicAction && report.steps.some(s => s.status === 'success')) {
                        try {
                            const { buildMusicPanel } = require('./music_panel');
                            const { getQueue }        = require('./music_lavalink');
                            const q = getQueue(message.guild.id);
                            const track = q?.current;
                            if (track) {
                                const panel = await buildMusicPanel(message.guild.id, message.author.id, track, false);
                                if (panel) {
                                    if (panel.attachment) message._actionResult.files.push(panel.attachment);
                                    if (panel.embed)      message._actionResult.embeds.push(panel.embed);
                                    if (panel.components?.length) message._actionResult.components = panel.components;
                                }
                            }
                        } catch (e) {
                            console.error('[MusicPanel] Error:', e.message);
                        }
                    }

                    // بناء الرسالة النهائية الموحدة
                    const ar = message._actionResult;
                    const hasFiles = ar.files.length > 0;

                    let finalSentMsg;
                    if (hasFiles) {
                        // إذا في ملفات/صور: احذف رسالة "thinking" وأرسل رسالة جديدة بالكل معاً
                        if (sentMessage) await sentMessage.delete().catch(() => {});
                        finalSentMsg = await message.reply({
                            content:    finalText,
                            files:      ar.files,
                            embeds:     ar.embeds,
                            components: ar.components,
                        }).catch(() => null);
                    } else {
                        // بدون ملفات: عدّل الرسالة الأولى
                        const editOpts = {
                            content:    finalText,
                            embeds:     ar.embeds,
                            components: ar.components,
                        };
                        if (sentMessage) {
                            await sentMessage.edit(editOpts).catch(() => {});
                            finalSentMsg = sentMessage;
                        } else {
                            finalSentMsg = await message.reply(editOpts);
                        }
                    }

                    // احفظ مرجع رسالة الموسيقى للتحديث لاحقاً
                    if (hasMusicAction && finalSentMsg) {
                        try {
                            const { getQueue } = require('./music_lavalink');
                            const q = getQueue(message.guild.id);
                            if (q) {
                                q.panelMessage = finalSentMsg;
                                q.panelUserId  = message.author.id;
                                q.panelGuildId = message.guild.id;
                            }
                        } catch {}
                    }

                    // إذا كان create_giveaway ناجحاً — احذف رد AI ورسالة طلب المستخدم
                    const hasSuccessfulGiveaway = extractedActionNames.some((name, idx) =>
                        name === 'create_giveaway' && report.steps[idx]?.status === 'success'
                    );
                    if (hasSuccessfulGiveaway) {
                        try { if (finalSentMsg) await finalSentMsg.delete().catch(() => {}); } catch {}
                        try { await message.delete().catch(() => {}); } catch {}
                    }
                }
            }
        } catch (err) {
            console.error('[Execution Error]', err);
            const errMsg = `⚠️ حدث خطأ أثناء التنفيذ: ${err.message}`;
            if (sentMessage) await sentMessage.edit({ content: `${baseResponse}\n\n${errMsg}`, components: [] });
            else await message.reply(errMsg);
        }
        
        if (aiMsg.content) {
            history.push({ role: 'assistant', content: aiMsg.content });
            conversationHistory.set(message.author.id, history);
        }

    } catch (e) {
        console.error('[Msg Error]', e);
    }
});

client.on('interactionCreate', async (interaction) => {
    // ── أزرار نظام الأونر (اشتراكات / أكواد) ─────────────────────────────────
    if (interaction.isButton() && interaction.customId && (interaction.customId.startsWith('ownersubs_') || interaction.customId.startsWith('ownercodes_'))) {
        try {
            const ownerDm = require('./owner_dm');
            await ownerDm.handleButton(interaction);
        } catch (e) {
            console.error('[OwnerDM Button Error]', e.message);
            await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
        }
        return;
    }

    // إعداد نظام التذاكر
    const ticket = require('./ActionTools/ticket');
    
    // فتح التذاكر والإجراءات داخلها (يجب أن تسبق handleInteraction لتجنب التداخل)
    if (ticket && typeof ticket.handleTicketActions === 'function') {
        await ticket.handleTicketActions(interaction);
    }

    if (ticket && typeof ticket.handleInteraction === 'function') {
        await ticket.handleInteraction(interaction);
    }
    
    // ── أزرار لوحة الموسيقى 🎵 ──────────────────────────────
    if (interaction.customId && interaction.customId.startsWith('mp_')) {
        try {
            const { handleMusicButton, handleMusicSelect } = require('./music_panel');
            if (interaction.isButton()) {
                await handleMusicButton(interaction);
            } else if (interaction.isStringSelectMenu()) {
                await handleMusicSelect(interaction);
            }
        } catch (e) {
            console.error('[MusicPanel Button Error]', e.message);
        }
        return;
    }

    if (!interaction.isButton()) return;

    // ── أزرار Top Level Leaderboard ──────────────────────────
    if (interaction.customId.startsWith('toplvl_')) {
        try {
            const parts = interaction.customId.split('_');
            const direction = parts[1]; // prev | next
            const guildId   = parts[2];
            const curPage   = parseInt(parts[3]) || 1;
            const newPage   = direction === 'next' ? curPage + 1 : curPage - 1;

            const { getUserData } = require('./level-system');
            const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
            const PAGE_SIZE = 5;

            const { all } = getUserData(guildId, interaction.user.id);
            const allUsers = all[guildId] || {};
            const sorted = Object.entries(allUsers)
                .map(([uid, d]) => ({ userId: uid, textXp: d.textXp || 0, textLevel: d.textLevel || 0, voiceXp: d.voiceXp || 0, voiceLevel: d.voiceLevel || 0 }))
                .sort((a, b) => (b.textXp + b.voiceXp) - (a.textXp + a.voiceXp));

            const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
            const page = Math.min(Math.max(1, newPage), totalPages);
            const slice = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

            const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
            const lines = [];
            for (let i = 0; i < slice.length; i++) {
                const { userId, textLevel, voiceLevel, textXp, voiceXp } = slice[i];
                const globalRank = (page - 1) * PAGE_SIZE + i + 1;
                const medal = medals[globalRank - 1] || `**${globalRank}.**`;
                let name = `<@${userId}>`;
                try {
                    const m = await interaction.guild.members.fetch(userId).catch(() => null);
                    if (m) name = m.displayName || m.user.username;
                } catch {}
                lines.push(`${medal} **${name}** — 💬 LVL ${textLevel} (${textXp} XP) | 🎙️ LVL ${voiceLevel} (${voiceXp} XP)`);
            }

            const leaderboardContainer = new ContainerBuilder()
                .setAccentColor(0xFF6B00)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🏆 أعلى المستويات في ${interaction.guild.name}\n` +
                        (lines.length ? lines.join('\n') : 'لا يوجد بيانات بعد.')
                    )
                )
                .addSeparatorComponents(s => s.setSpacing(1))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# 📄 صفحة ${page} من ${totalPages} | إجمالي الأعضاء: ${sorted.length}`
                    )
                );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`toplvl_prev_${guildId}_${page}`)
                    .setLabel('◀ السابقة')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page <= 1),
                new ButtonBuilder()
                    .setCustomId(`toplvl_next_${guildId}_${page}`)
                    .setLabel('التالية ▶')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(page >= totalPages)
            );

            await interaction.update({ embeds: [], components: [leaderboardContainer, row], flags: MessageFlags.IsComponentsV2 });
        } catch (e) {
            console.error('[TopLevel Button Error]', e.message);
            await interaction.reply({ content: '❌ حدث خطأ.', ephemeral: true }).catch(() => {});
        }
        return;
    }

    // ── أزرار التحقق (Verification System) ✅ ────────────────
    if (interaction.customId === 'verify_me') {
        try {
            const verifyRole = interaction.guild.roles.cache.find(r => r.name === '👤 عضو');
            if (verifyRole) {
                await interaction.member.roles.add(verifyRole);
                await interaction.reply({ content: '✅ **تم التحقق بنجاح!** مرحباً بك في السيرفر 🎉', ephemeral: true });
            } else {
                await interaction.reply({ content: '✅ تم التحقق!', ephemeral: true });
            }
        } catch (e) {
            console.error('[Verify Button Error]', e.message);
            await interaction.reply({ content: '❌ حدث خطأ في التحقق.', ephemeral: true }).catch(() => {});
        }
        return;
    }

    // ── أزرار دروكسي 🖌 ──────────────────────────────────────
    if (interaction.customId.startsWith('droxy_')) {
        try {
            const droxy = require('./ActionTools/droxy');
            await droxy.handleButton(interaction);
        } catch (e) {
            console.error('[Droxy Button Error]', e.message);
            await interaction.reply({ content: `❌ خطأ في دروكسي: ${e.message}`, ephemeral: true }).catch(() => {});
        }
        return;
    }

    const [action, id] = interaction.customId.split('_');
    const data = pendingActions.get(id);

    if (!data) {
        // If data is missing but it's a known button, it might be due to a restart or expiration
        if (action === 'approve' || action === 'cancel') {
            return interaction.reply({ content: '❌ هذا الطلب انتهت صلاحيته. يرجى طلب الإجراء مرة أخرى.', ephemeral: true });
        }
        return;
    }

    if (interaction.user.id !== data.userId) {
        return interaction.reply({ content: '❌ هذا الزر مخصص لصاحب الطلب فقط.', ephemeral: true });
    }

    // Acknowledge immediately to avoid "Interaction Failed" errors
    try {
        const cleanInitial = (data.initialContent || "").replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
        
        if (action === 'approve') {
            await interaction.update({ content: `${cleanInitial}\n\n⏳ جاري تنفيذ الإجراء المعتمد...`, components: [] });
            try {
                const executor = new Executor(data.message, client);
                await executor.execute({ plan: data.actions, mode: 'update' });
                await interaction.editReply({ content: `${cleanInitial}\n\n✅ تم تنفيذ الإجراء بنجاح.`, components: [] });
                // Clear memory after success
                conversationHistory.delete(data.userId);
                pendingActions.delete(id);
            } catch (err) {
                await interaction.editReply({ content: `${cleanInitial}\n\n❌ فشل التنفيذ: ${err.message}`, components: [] });
            }
        } else {
            pendingActions.delete(id);
            await interaction.update({ content: `${cleanInitial}\n\n❌ تم إلغاء الإجراء.`, components: [] });
        }
    } catch (e) {
        console.error('[Interaction Error]', e);
    }
});

// ─── Lavalink Music System ────────────────────────────────────
try {
    const { initLavalink } = require('./music_lavalink');
    initLavalink(client);
} catch (e) {
    console.error('[Lavalink] Failed to initialize:', e.message);
}

if (config.discordToken) {
    client.login(config.discordToken);
} else {
    console.error('❌ Token is missing!');
}
