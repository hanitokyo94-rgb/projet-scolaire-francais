const axios = require('axios');
const { getRepos } = require('../services/db');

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
async function loadSecurityLogs(guildId) {
    const repos = getRepos();
    return await repos.serverMemoryRepo.get(guildId, 'security_log') || { userWarnings: {} };
}

async function saveSecurityLogs(guildId, logs) {
    const repos = getRepos();
    await repos.serverMemoryRepo.save(guildId, 'security_log', logs);
}

// ══════════════════════════════════════════════════════════════
//  AI: التحليل الذكي للرسالة
// ══════════════════════════════════════════════════════════════
async function analyzeMessage(content, context) {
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
            const duration = Math.min(warnCount * 5, 60) * 60 * 1000;
            await member.timeout(duration, `[Security] ${reason}`);
            actionDone = `timeout ${Math.min(warnCount * 5, 60)}m`;
        }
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
    const logs     = await loadSecurityLogs(guildId);
    const repos    = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
    const lang     = settings.language === 'en' ? 'en' : 'ar';

    if (!logs.userWarnings[userId]) logs.userWarnings[userId] = { count: 0, history: [] };
    logs.userWarnings[userId].count++;
    logs.userWarnings[userId].history.push({
        reason:    aiResult.reason,
        severity:  aiResult.severity,
        category:  aiResult.category,
        timestamp: new Date().toISOString(),
        content:   message.content,
    });
    await saveSecurityLogs(guildId, logs);

    const warnCount = logs.userWarnings[userId].count;
    await message.delete().catch(() => {});
    const actionDone = await punish(message.guild, userId, aiResult.reason, aiResult.severity, warnCount);

    const warningText = await generateWarningMessage({
        userMention: `<@${userId}>`,
        reason:      aiResult.reason,
        category:    aiResult.category,
        severity:    aiResult.severity,
        warnCount,
        action:      actionDone,
        lang,
    });

    await message.channel.send(warningText).catch(() => {});

    if (settings.securityLogChannel) {
        const ch = message.guild.channels.cache.get(settings.securityLogChannel);
        if (ch) {
            const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
            const logContainer = new ContainerBuilder()
                .setAccentColor(0xdc2626)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🛡️ سجل مخالفة أمنية`)
                )
                .addSeparatorComponents(s => s.setSpacing(1))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**العضو:** <@${userId}> (${userId})\n` +
                        `**النوع:** ${aiResult.category}\n` +
                        `**الشدة:** ${aiResult.severity}\n` +
                        `**السبب:** ${aiResult.reason}\n` +
                        `**الإجراء:** ${actionDone}\n` +
                        `**المحتوى:**\n\`\`\`\n${message.content}\n\`\`\``
                    )
                );
            ch.send({ components: [logContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
        }
    }
    return actionDone;
}

// ══════════════════════════════════════════════════════════════
//  Check Message (Entry Point)
// ══════════════════════════════════════════════════════════════
async function checkMessage(message) {
    if (!message.guild || message.author.bot) return;

    const repos = getRepos();
    const guildProtection = await repos.protectionRepo.getByGuildId(message.guild.id);
    if (!guildProtection?.enabled) return;

    if (message.author.id === message.guild.ownerId) return;
    if (guildProtection.whitelistedUsers?.includes(message.author.id)) return;
    if (guildProtection.whitelistedRoles?.some(r => message.member?.roles.cache.has(r))) return;

    const content = message.content?.trim();
    if (!content) return;

    const hasLink = /(https?:\/\/[^\s]+)/i.test(content);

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

    const logs = await loadSecurityLogs(message.guild.id);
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

    const aiResult = await analyzeMessage(content, context);

    if (aiResult.violation) {
        await handleViolation(message, aiResult);
    }
}

// ══════════════════════════════════════════════════════════════
//  Audit Log Violations (Channel/Role Delete-Create)
// ══════════════════════════════════════════════════════════════
async function handleAuditLogViolation(guild, protectionKey) {
    const repos = getRepos();
    const guildProtection = await repos.protectionRepo.getByGuildId(guild.id);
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
            const secLogs = await loadSecurityLogs(guild.id);
            if (!secLogs.userWarnings[executor.id]) secLogs.userWarnings[executor.id] = { count: 0, history: [] };
            secLogs.userWarnings[executor.id].count++;
            await saveSecurityLogs(guild.id, secLogs);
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
        const repos = getRepos();
        const guildProtection = await repos.protectionRepo.getByGuildId(member.guild.id);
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
    const repos = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};

    if (args[0] === 'log') {
        const channel = message.mentions.channels.first();
        if (!channel) return 'mention a channel. Example: `security log #channel`';
        settings.securityLogChannel = channel.id;
        await repos.guildSettingsRepo.save(guildId, settings);
        return `✅ سيتم إرسال سجلات الأمان إلى ${channel}.`;
    }
    return '🛡️ نظام الحماية الذكي نشط. استخدم `security log #channel` لتحديد قناة السجلات.';
}

module.exports = { checkMessage, execute, init };
