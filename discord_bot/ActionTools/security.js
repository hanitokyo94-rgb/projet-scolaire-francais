const fs = require('fs');
const path = require('path');
const axios = require('axios');

const PROTECTION_FILE = path.join(__dirname, '..', 'data', 'protection.json');
const MEMORY_BASE_DIR  = path.join(__dirname, '..', 'memory');
const SETTINGS_FILE    = path.join(__dirname, '..', 'data', 'settings.json');

// ──────────────────────────────────────────────────────────────
//  AI Config — أقوى موديل
// ──────────────────────────────────────────────────────────────
const AI = {
    key:   process.env.OPENROUTER_API_KEY || process.env.KTAI_API_KEY || '',
    base:  'https://ktai.koyeb.app/v1',
    model: 'minimaxai/minimax-m2.5',
};

// ──────────────────────────────────────────────────────────────
//  In-Memory Trackers
// ──────────────────────────────────────────────────────────────
const actionCounters = new Map(); // guild → user → key → count
const spamTrackers   = new Map(); // guild → userId → { count, lastMsg }

// ══════════════════════════════════════════════════════════════
//  Helpers
// ══════════════════════════════════════════════════════════════
function loadJSON(filePath, fallback = {}) {
    try {
        if (!fs.existsSync(filePath)) return fallback;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch { return fallback; }
}

function saveJSON(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getLogPath(guildId) {
    const dir = path.join(MEMORY_BASE_DIR, guildId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, 'security-log.json');
}

// ══════════════════════════════════════════════════════════════
//  AI: التحليل الذكي للرسالة
// ══════════════════════════════════════════════════════════════
async function analyzeMessage(content, context) {
    /*
     * context = {
     *   bannedWords: string[],    // كلمات محددة من الأدمن
     *   bannedTopics: string[],   // مواضيع محظورة
     *   userHistory: number,      // عدد مخالفات العضو السابقة
     *   antiSwear: boolean,
     *   antiLink: boolean,
     *   hasLink: boolean,
     * }
     *
     * الموديل يعيد JSON:
     * {
     *   violation: boolean,
     *   severity: "low" | "medium" | "high" | "critical",
     *   reason: string,
     *   category: "spam"|"link"|"swear"|"hate"|"threat"|"banned_word"|"other"|"none"
     * }
     */

    const bannedList = context.bannedWords?.length
        ? `الكلمات والمواضيع المحظورة في هذا السيرفر:\n${[...context.bannedWords, ...(context.bannedTopics || [])].map(w => `- "${w}"`).join('\n')}`
        : 'لا توجد كلمات محظورة محددة.';

    const systemPrompt = `أنت محلل أمني ذكي لسيرفرات Discord. مهمتك تحليل رسائل المستخدمين وتحديد إذا كانت تحتوي على مخالفات حقيقية.

قواعد التحليل:
1. لا تعاقب على أي كلمة عادية أو حديث طبيعي
2. فقط اعتبر مخالفة إذا كانت الرسالة:
   - تحتوي على كلمة من قائمة الكلمات المحظورة المحددة (مطابقة تقريبية مقبولة)
   - أو شتيمة/إهانة/كلام بذيء واضح (إذا كان antiSwear مفعل)
   - أو رابط خارجي (إذا كان antiLink مفعل)
   - أو تهديد حقيقي أو كلام عنصري أو تحرش
3. الحديث العادي، النقاش، المزاح البسيط = ليس مخالفة
4. تفهم السياق: "وين رايح" ليست مخالفة، "كس أمك" مخالفة واضحة
5. قيّم شدة المخالفة بدقة:
   - low: كلمة بسيطة أو رابط (حذف الرسالة فقط)
   - medium: شتيمة أو مخالفة متكررة (timeout)
   - high: تهديد أو إهانة شديدة (kick)
   - critical: كلام عنصري شديد أو هجوم ممنهج (ban)

${bannedList}

antiSwear مفعّل: ${context.antiSwear ? 'نعم' : 'لا'}
antiLink مفعّل: ${context.antiLink ? 'نعم' : 'لا'}
الرسالة تحتوي رابط: ${context.hasLink ? 'نعم' : 'لا'}
عدد المخالفات السابقة للمستخدم: ${context.userHistory || 0}

أعد JSON فقط بدون أي نص إضافي:
{"violation":false,"severity":"low","reason":"","category":"none"}`;

    try {
        const res = await axios.post(`${AI.base}/chat/completions`, {
            model: AI.model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: `رسالة للتحليل: "${content}"` },
            ],
            temperature: 0.1,
            max_tokens: 200,
        }, {
            headers: { Authorization: `Bearer ${AI.key}` },
            timeout: 8000,
        });

        const raw = res.data.choices[0].message.content
            .replace(/```json|```/g, '')
            .trim();
        return JSON.parse(raw);
    } catch (e) {
        console.warn('[Security AI] Analysis failed:', e.message);
        return { violation: false, severity: 'low', reason: '', category: 'none' };
    }
}

// ══════════════════════════════════════════════════════════════
//  AI: توليد رسالة التحذير
// ══════════════════════════════════════════════════════════════
async function generateWarningMessage(data) {
    /*
     * data = { userMention, reason, category, severity, warnCount, action, lang }
     */
    const systemPrompt = `أنت نظام حماية احترافي لسيرفر Discord. اكتب رسالة تحذير رسمية ومنظمة.
الرسالة يجب أن:
- تكون باللغة ${data.lang === 'en' ? 'الإنجليزية' : 'العربية'}
- تذكر المستخدم وسبب التحذير وعدد مخالفاته
- تذكر الإجراء المتخذ ضده
- تكون نصاً عادياً (بدون إيمبد)
- حازمة وواضحة لكن احترافية
- لا تتجاوز 5 أسطر`;

    const userPrompt = `المستخدم: ${data.userMention}
السبب: ${data.reason}
نوع المخالفة: ${data.category}
الخطورة: ${data.severity}
عدد المخالفات الكلية: ${data.warnCount}
الإجراء المتخذ: ${data.action}
الوقت: ${new Date().toLocaleString('ar-EG')}`;

    try {
        const res = await axios.post(`${AI.base}/chat/completions`, {
            model: AI.model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
            ],
            temperature: 0.3,
            max_tokens: 300,
        }, {
            headers: { Authorization: `Bearer ${AI.key}` },
            timeout: 8000,
        });
        return res.data.choices[0].message.content.trim();
    } catch {
        const sev = { low: '🟡', medium: '🟠', high: '🔴', critical: '⛔' }[data.severity] || '⚠️';
        return `${sev} **تحذير أمني** | ${data.userMention}\n📌 السبب: ${data.reason}\n📊 المخالفات: ${data.warnCount}\n⚖️ الإجراء: ${data.action}`;
    }
}

// ══════════════════════════════════════════════════════════════
//  Punishment Engine
// ══════════════════════════════════════════════════════════════
async function punish(guild, userId, reason, severity, warnCount) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (!member) return 'unknown';

    // إذا كان أدمن أو أعلى رتبة من البوت — تجاهل
    if (member.permissions.has('Administrator')) return 'skipped';
    const botMember = guild.members.me;
    if (member.roles.highest.position >= botMember.roles.highest.position) return 'skipped';

    let actionDone = 'warn';
    try {
        if (severity === 'critical' || warnCount >= 10) {
            await member.ban({ reason: `[Security] ${reason}` });
            actionDone = 'ban';
        } else if (severity === 'high' || warnCount >= 6) {
            await member.kick(`[Security] ${reason}`);
            actionDone = 'kick';
        } else if (severity === 'medium' || warnCount >= 3) {
            const duration = Math.min(warnCount * 5, 60) * 60 * 1000; // 5–60 دقيقة
            await member.timeout(duration, `[Security] ${reason}`);
            actionDone = `timeout ${Math.min(warnCount * 5, 60)}m`;
        }
        // low → حذف الرسالة فقط بدون عقوبة إضافية
    } catch (e) {
        console.error('[Security] Punish error:', e.message);
    }
    return actionDone;
}

// ══════════════════════════════════════════════════════════════
//  Handle Violation
// ══════════════════════════════════════════════════════════════
async function handleViolation(message, aiResult) {
    const guildId  = message.guild.id;
    const userId   = message.author.id;
    const logPath  = getLogPath(guildId);
    const logs     = loadJSON(logPath, { userWarnings: {} });
    const settings = loadJSON(SETTINGS_FILE);
    const lang     = settings[guildId]?.language === 'en' ? 'en' : 'ar';

    if (!logs.userWarnings[userId]) logs.userWarnings[userId] = { count: 0, history: [] };
    logs.userWarnings[userId].count++;
    logs.userWarnings[userId].history.push({
        reason:    aiResult.reason,
        severity:  aiResult.severity,
        category:  aiResult.category,
        timestamp: new Date().toISOString(),
        content:   message.content,
    });
    saveJSON(logPath, logs);

    const warnCount = logs.userWarnings[userId].count;

    // حذف الرسالة
    await message.delete().catch(() => {});

    // عقوبة
    const actionDone = await punish(message.guild, userId, aiResult.reason, aiResult.severity, warnCount);

    // رسالة التحذير بالذكاء الاصطناعي
    const warningText = await generateWarningMessage({
        userMention: `<@${userId}>`,
        reason:      aiResult.reason,
        category:    aiResult.category,
        severity:    aiResult.severity,
        warnCount,
        action:      actionDone,
        lang,
    });

    // قناة اللوق
    const logChannelId = settings[guildId]?.securityLogChannel;
    let logChannel = logChannelId
        ? message.guild.channels.cache.get(logChannelId)
        : message.guild.channels.cache.find(c =>
            c.type === 0 && (
                c.name.includes('security') || c.name.includes('log') ||
                c.name.includes('حماية')   || c.name.includes('سجل') ||
                c.name.includes('admin')   || c.name.includes('ادارة')
            )
        );

    await (logChannel || message.channel).send(warningText).catch(() => {});

    // DM للمستخدم
    message.author.createDM()
        .then(dm => dm.send(`🛡️ **Security Alert**\n${warningText}`))
        .catch(() => {});

    // سجل الكونسول
    console.log(`[Security] ✅ ${aiResult.severity.toUpperCase()} | ${message.author.tag} | ${aiResult.category} | ${actionDone}`);
}

// ══════════════════════════════════════════════════════════════
//  Check Message (Entry Point)
// ══════════════════════════════════════════════════════════════
async function checkMessage(message) {
    if (!message.guild || message.author.bot) return;

    const protection     = loadJSON(PROTECTION_FILE);
    const guildProtection = protection[message.guild.id];
    if (!guildProtection?.enabled) return;

    // تجاهل المالك والقائمة البيضاء
    if (message.author.id === message.guild.ownerId) return;
    if (guildProtection.whitelistedUsers?.includes(message.author.id)) return;
    if (guildProtection.whitelistedRoles?.some(r => message.member?.roles.cache.has(r))) return;

    const content = message.content?.trim();
    if (!content) return;

    const hasLink = /(https?:\/\/[^\s]+)/i.test(content);

    // ── فحص سريع للسبام قبل الذكاء الاصطناعي ──
    if (guildProtection.antiSpam?.enabled) {
        if (!spamTrackers.has(message.guild.id)) spamTrackers.set(message.guild.id, new Map());
        const gs   = spamTrackers.get(message.guild.id);
        const ud   = gs.get(message.author.id) || { count: 0, lastMsg: 0 };
        const now  = Date.now();
        ud.count   = now - ud.lastMsg < 2500 ? ud.count + 1 : 1;
        ud.lastMsg = now;
        gs.set(message.author.id, ud);

        if (ud.count >= (guildProtection.antiSpam.limit || 5)) {
            ud.count = 0;
            await handleViolation(message, {
                violation: true, severity: 'medium',
                reason: 'الإرسال المتكرر (سبام)', category: 'spam',
            });
            return;
        }
    }

    // ── تجميع سياق الفحص ──
    const logPath   = getLogPath(message.guild.id);
    const logs      = loadJSON(logPath, { userWarnings: {} });
    const userWarnCount = logs.userWarnings[message.author.id]?.count || 0;

    const bannedWords = [
        ...(guildProtection.antiWords?.words  || []),
        ...(guildProtection.antiSwear?.words  || []),
    ];

    const context = {
        bannedWords,
        bannedTopics:  guildProtection.bannedTopics || [],
        userHistory:   userWarnCount,
        antiSwear:     !!guildProtection.antiSwear?.enabled,
        antiLink:      !!guildProtection.antiLink?.enabled,
        hasLink,
    };

    // ── تحليل الذكاء الاصطناعي ──
    const aiResult = await analyzeMessage(content, context);

    if (aiResult.violation) {
        await handleViolation(message, aiResult);
    }
}

// ══════════════════════════════════════════════════════════════
//  Audit Log Violations (Channel/Role Delete-Create)
// ══════════════════════════════════════════════════════════════
async function handleAuditLogViolation(guild, protectionKey) {
    const protection      = loadJSON(PROTECTION_FILE);
    const guildProtection = protection[guild.id];
    if (!guildProtection?.enabled || !guildProtection[protectionKey]?.enabled) return;

    const actionTypeMap = {
        antiChannelDelete: 12,
        antiChannelCreate: 10,
        antiRoleDelete:    32,
        antiRoleCreate:    30,
    };

    try {
        await new Promise(r => setTimeout(r, 2000));
        const logs  = await guild.fetchAuditLogs({ limit: 5 });
        const entry = logs.entries.find(e => e.action === actionTypeMap[protectionKey]);
        if (!entry) return;

        const executor = entry.executor;
        if (!executor || executor.bot || executor.id === guild.ownerId) return;
        if (guildProtection.whitelistedUsers?.includes(executor.id)) return;

        const member = await guild.members.fetch(executor.id).catch(() => null);
        if (member && guildProtection.whitelistedRoles?.some(r => member.roles.cache.has(r))) return;

        if (!actionCounters.has(guild.id)) actionCounters.set(guild.id, {});
        const gc = actionCounters.get(guild.id);
        if (!gc[executor.id]) gc[executor.id] = {};
        gc[executor.id][protectionKey] = (gc[executor.id][protectionKey] || 0) + 1;

        const limit  = guildProtection[protectionKey].limit  || 1;
        const action = guildProtection[protectionKey].action || 'kick';

        if (gc[executor.id][protectionKey] >= limit) {
            gc[executor.id][protectionKey] = 0;
            const logPath = getLogPath(guild.id);
            const secLogs = loadJSON(logPath, { userWarnings: {} });
            if (!secLogs.userWarnings[executor.id]) secLogs.userWarnings[executor.id] = { count: 0, history: [] };
            secLogs.userWarnings[executor.id].count++;
            saveJSON(logPath, secLogs);
            const warnCount = secLogs.userWarnings[executor.id].count;
            await punish(guild, executor.id, `${protectionKey} Limit Exceeded`, 'high', warnCount);
            console.log(`[Security] Audit violation: ${executor.tag} | ${protectionKey} | action: ${action}`);
        }
    } catch (e) {
        console.error(`[Security] Audit error (${protectionKey}):`, e.message);
    }
}

// ══════════════════════════════════════════════════════════════
//  Init — Discord Events
// ══════════════════════════════════════════════════════════════
function init(client) {
    client.on('channelDelete', c => c.guild && handleAuditLogViolation(c.guild, 'antiChannelDelete'));
    client.on('channelCreate', c => c.guild && handleAuditLogViolation(c.guild, 'antiChannelCreate'));
    client.on('roleDelete',    r => r.guild && handleAuditLogViolation(r.guild, 'antiRoleDelete'));
    client.on('roleCreate',    r => r.guild && handleAuditLogViolation(r.guild, 'antiRoleCreate'));

    client.on('guildMemberAdd', async (member) => {
        const protection      = loadJSON(PROTECTION_FILE);
        const guildProtection = protection[member.guild.id];
        if (!guildProtection?.enabled) return;

        if (guildProtection.antiBot?.enabled && member.user.bot) {
            await member.kick('Anti-Bot Protection').catch(() => {});
            return;
        }

        if (guildProtection.antiRaid?.enabled) {
            const minAge = guildProtection.antiRaid.minAccountAgeDays || 7;
            const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
            if (ageDays < minAge) {
                await member.kick(`Anti-Raid: Account age < ${minAge} days`).catch(() => {});
            }
        }
    });
}

// ══════════════════════════════════════════════════════════════
//  Execute Command
// ══════════════════════════════════════════════════════════════
async function execute(message, args) {
    const guildId = message.guild.id;
    const settings = loadJSON(SETTINGS_FILE);
    if (!settings[guildId]) settings[guildId] = {};

    if (args[0] === 'log') {
        const channel = message.mentions.channels.first();
        if (!channel) return 'mention a channel. Example: `security log #channel`';
        settings[guildId].securityLogChannel = channel.id;
        saveJSON(SETTINGS_FILE, settings);
        return `✅ سيتم إرسال سجلات الأمان إلى ${channel}.`;
    }
    return '🛡️ نظام الحماية الذكي نشط. استخدم `security log #channel` لتحديد قناة السجلات.';
}

module.exports = { checkMessage, execute, init };
