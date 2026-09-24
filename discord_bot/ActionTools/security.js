const axios = require('axios');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getRepos } = require('../services/db');
const { getActiveModelsList, LANGUAGE_INSTRUCTIONS } = require('../services/ai.service');

// ──────────────────────────────────────────────────────────────
//  In-Memory Trackers
// ──────────────────────────────────────────────────────────────
const actionCounters        = new Map(); // guild → user → key → count
const spamTrackers          = new Map(); // guild → userId → { count, lastMsg }
const pendingChannelDeletes = new Map(); // guild → { items: [], meta, timer }
const pendingRoleDeletes    = new Map(); // guild → { items: [], meta, timer }

const RESTORE_DEBOUNCE_MS = 2500; // batch mass-deletions so categories restore before children

// Placeholder words shipped in the dashboard defaults — never enforce them.
const PLACEHOLDER_WORDS = new Set(['كلمة1', 'كلمة2', 'word1', 'word2']);

const ACTION_TYPES = {
    antiChannelDelete: 12,
    antiChannelCreate: 10,
    antiRoleDelete:    32,
    antiRoleCreate:    30,
};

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

async function loadSettings(guildId) {
    try {
        return await getRepos().guildSettingsRepo.getByGuildId(guildId) || {};
    } catch {
        return {};
    }
}

function serverLanguage(settings) {
    const lang = String(settings?.language || 'ar');
    return { lang, isAr: lang.toLowerCase().startsWith('ar') };
}

// Remove every emoji / pictograph — generated texts must be plain.
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}]/gu;
function stripEmojis(text) {
    return String(text || '')
        .replace(EMOJI_RE, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
}

function langDirective(lang) {
    const key = String(lang || 'ar');
    if (LANGUAGE_INSTRUCTIONS[key]) return LANGUAGE_INSTRUCTIONS[key];
    const base = key.split('-')[0].toLowerCase();
    const names = {
        ar: 'Arabic', en: 'English', fr: 'French', es: 'Spanish', de: 'German',
        tr: 'Turkish', ur: 'Urdu', id: 'Indonesian', pt: 'Portuguese', ru: 'Russian', hi: 'Hindi',
    };
    return `You must always respond in ${names[base] || 'English'}.`;
}

// Human word for an enforcement action, used inside AI prompts and fallbacks.
function friendlyAction(action, lang) {
    const ar = String(lang || 'ar').toLowerCase().startsWith('ar');
    const a = String(action || 'warn');
    if (a === 'warn')                                     return ar ? 'تحذير' : 'a warning';
    if (a === 'ban')                                      return ar ? 'حظر دائم من السيرفر' : 'a permanent ban';
    if (a === 'kick')                                     return ar ? 'طرد من السيرفر' : 'a kick from the server';
    if (a === 'delete')                                   return ar ? 'حذف المحتوى' : 'content deletion';
    if (a.startsWith('timeout')) {
        const minutes = parseInt(a.replace('timeout', '').trim(), 10) || 0;
        const hours   = minutes % 60 === 0 ? minutes / 60 : 0;
        let dur;
        if (ar) {
            if (hours === 1)      dur = 'ساعة واحدة';
            else if (hours === 2) dur = 'ساعتين';
            else if (hours)       dur = `${hours} ساعات`;
            else                  dur = `${minutes} دقيقة`;
        } else {
            dur = hours ? `${hours} hour${hours > 1 ? 's' : ''}` : `${minutes} minute${minutes !== 1 ? 's' : ''}`;
        }
        return ar ? `إسكات مؤقت لمدة ${dur}` : `a timeout of ${dur}`;
    }
    if (a === 'skipped-owner')                            return ar ? 'لا إجراء (المالك)' : 'no action (server owner)';
    if (a.startsWith('skipped') || a === 'unknown')       return ar ? 'لا إجراء لعدم كفاية الصلاحيات' : 'no action (insufficient permissions)';
    return a;
}

// ══════════════════════════════════════════════════════════════
//  Graduated punishment ladder — starts lenient, escalates with
//  every recorded repetition. Severity shifts the starting step.
// ══════════════════════════════════════════════════════════════
const ESCALATION_LADDER = [
    { step: 1, action: 'warn' },
    { step: 2, action: 'timeout', minutes: 10 },
    { step: 3, action: 'timeout', minutes: 30 },
    { step: 4, action: 'timeout', minutes: 60 },
    { step: 5, action: 'timeout', minutes: 360 },
    { step: 6, action: 'kick' },
    { step: 7, action: 'ban' },
];
const ESCALATION_MAX = ESCALATION_LADDER.length;

function escalationStep(warnCount, severity) {
    if (severity === 'critical') return ESCALATION_MAX;
    const offset = severity === 'high' ? 2 : severity === 'medium' ? 1 : 0;
    return Math.min(ESCALATION_MAX, Math.max(1, (Number(warnCount) || 0) + offset));
}

function escalationAction(warnCount, severity) {
    const step = escalationStep(warnCount, severity);
    let chosen = ESCALATION_LADDER[0];
    for (const rung of ESCALATION_LADDER) if (step >= rung.step) chosen = rung;
    return chosen.minutes ? `timeout ${chosen.minutes}m` : chosen.action;
}

// ══════════════════════════════════════════════════════════════
//  AI core — uses the live model registry (same source as the main
//  bot brain) with static fallbacks. Independent of user credits:
//  a security system must never go down.
// ══════════════════════════════════════════════════════════════
async function askSecurityAI(messages, { maxTokens = 450, temperature = 0.6 } = {}) {
    const legacyKey = process.env.OPENROUTER_API_KEY || process.env.KTAI_API_KEY || '';

    const candidates = [];
    try {
        const models = await getActiveModelsList();
        for (const m of models || []) {
            if (m?.status === 'Offline') continue;
            if (!m?.modelId || !m?.apiUrl) continue;
            candidates.push({ modelId: m.modelId, apiUrl: m.apiUrl, apiKey: m.apiKey || legacyKey });
        }
    } catch { /* registry unavailable — static fallbacks below */ }

    if (process.env.AI_BASE_URL && process.env.AI_MODEL) {
        candidates.push({
            modelId: process.env.AI_MODEL,
            apiUrl:  process.env.AI_BASE_URL,
            apiKey:  process.env.AI_API_KEY || legacyKey,
        });
    }
    candidates.push({ modelId: 'google/gemini-2.5-flash-lite', apiUrl: 'https://cli-proxy-api-gg3f.onrender.com/v1', apiKey: legacyKey });
    candidates.push({ modelId: 'goa/gemini-3.1-flash-lite',    apiUrl: 'https://cli-proxy-api-gg3f.onrender.com/v1', apiKey: legacyKey });

    for (const c of candidates) {
        try {
            const res = await axios.post(`${String(c.apiUrl).replace(/\/$/, '')}/chat/completions`, {
                model: c.modelId,
                messages,
                temperature,
                max_tokens: maxTokens,
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    ...(c.apiKey ? { Authorization: `Bearer ${c.apiKey}` } : {}),
                },
                timeout: 14000,
            });
            const text = res.data?.choices?.[0]?.message?.content;
            if (text && text.trim()) return stripEmojis(text);
        } catch (e) {
            console.warn(`[Security AI] ${c.modelId} failed: ${e.response?.data?.error?.message || e.message}`);
        }
    }
    return null;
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

    const raw = await askSecurityAI([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `رسالة للتحليل: "${content}"` },
    ], { maxTokens: 250, temperature: 0.1 });

    if (raw) {
        try {
            const jsonMatch = raw.match(/\{[\s\S]*\}/);
            if (jsonMatch) return JSON.parse(jsonMatch[0]);
        } catch { /* fall through to safe default */ }
    }
    return { violation: false, severity: 'low', reason: '', category: 'none' };
}

// ══════════════════════════════════════════════════════════════
//  AI: توليد رسالة التحذير (بدون إيموجيات — بلغة السيرفر)
// ══════════════════════════════════════════════════════════════
async function generateWarningMessage(data) {
    const system = `You are the security system of the Discord server "${data.guildName}".
Write the moderation announcement that will be posted in the chat channel about a member who just broke the rules.

Hard rules:
- ${langDirective(data.lang)} — no other language at all.
- ABSOLUTELY NO emojis, NO emoticons, NO symbols decoration. Plain text only.
- Between 1 and 3 short sentences. Direct, firm, professional.
- Include the member mention string "${data.userMention}" exactly as-is somewhere in the message.
- State what the member did, that this is violation number ${data.warnCount} for them, and the action taken against them (${data.actionLabel}).
- Make clear that penalties escalate with every repeat: this is punishment level ${data.escalationStep} of ${ESCALATION_MAX} on the server ladder (starts at a warning, ends at a permanent ban).
- Vary the wording and sentence structure every time. Never reuse a fixed template.
- No headings, no bullet lists, no markdown tables.`;

    const user = `violation_category: ${data.category}
severity: ${data.severity}
reason: ${data.reason}
total_violations_for_member: ${data.warnCount}
action_taken: ${data.actionLabel}`;

    const text = await askSecurityAI([
        { role: 'system', content: system },
        { role: 'user', content: user },
    ], { maxTokens: 220, temperature: 0.75 });

    if (text) return text;

    // Emoji-free localized fallback (only reached if every model failed).
    if (data.isAr) {
        return `تنبيه أمني ${data.userMention}: تم رصد مخالفة (${data.reason}). هذه المخالفة رقم ${data.warnCount} المسجلة عليك، والإجراء المتخذ: ${data.actionLabel}. التزم بقوانين السيرفر تفادياً لعقوبات أشد.`;
    }
    return `Security notice ${data.userMention}: a violation was detected (${data.reason}). This is violation number ${data.warnCount} recorded on you, and the action taken: ${data.actionLabel}. Follow the server rules to avoid harsher penalties.`;
}

// ══════════════════════════════════════════════════════════════
//  AI: توليد سجل الحماية (بدون إيموجيات — بلغة السيرفر)
// ══════════════════════════════════════════════════════════════
async function generateSecurityLog(data) {
    const memberLine = data.userMention
        ? `- Always include the member mention "${data.userMention}" exactly as-is (this is the executor/actor).`
        : `- The executor could not be identified: say so naturally (e.g. "لم يتم التعرف على المنفذ" / "the executor could not be identified"). NEVER write the word "unknown" or a fake mention.`;
    const channelLine = Array.isArray(data.channelMentions) && data.channelMentions.length
        ? `- Include these channel mentions exactly as-is where relevant: ${data.channelMentions.join(' ')}.`
        : '';
    const restoredLine = Array.isArray(data.restoredMentions) && data.restoredMentions.length
        ? `- Deleted items were automatically restored. Include EVERY restored channel mention exactly as-is so admins can jump to them: ${data.restoredMentions.join(' ')}.`
        : '';
    const escalationLine = data.escalationNote
        ? `- Include the punishment escalation fact: "${data.escalationNote}" (reword it naturally).`
        : '';
    const system = `You are the security log writer of the Discord server "${data.guildName}".
Write a detailed security log entry that will be posted in the private security-log channel so admins instantly understand what happened, who did it, and what was done about it.

Hard rules:
- ${langDirective(data.lang)} — no other language at all.
- ABSOLUTELY NO emojis. Plain text only.
- 3 to 7 short lines, factual and professional, no bullet symbols.
${memberLine}
${channelLine}
${restoredLine}
${escalationLine}
- Cover: what happened (the event), where it happened (channel mention when given), why, the action taken against the actor, and — when told — that deleted items were automatically restored (or which restores failed and why).
- When extra facts are provided, weave them all in naturally (violation totals, account age, join date, offending message excerpt, restore results).`; 

    const facts = [
        `member: ${data.userMention || (data.isAr ? 'غير معروف' : 'not identified')}`,
        `reason: ${data.reason}`,
        `action_taken: ${data.actionLabel}`,
        ...(Array.isArray(data.extraFacts) ? data.extraFacts.filter(Boolean).map(f => `- ${f}`) : []),
        data.details ? `details: ${data.details}` : '',
        data.content ? `offending_message: "${String(data.content).slice(0, 200)}"` : '',
    ].filter(Boolean).join('\n');

    const user = `event: ${data.event}\n${facts}`;

    const text = await askSecurityAI([
        { role: 'system', content: system },
        { role: 'user', content: user },
    ], { maxTokens: 300, temperature: 0.55 });

    if (text) return text;

    if (data.isAr) {
        const lines = [
            `سجل حماية`,
            `الحدث: ${data.event}`,
            `العضو: ${data.userMention || 'لم يتم التعرف على المنفذ'}`,
            ...(Array.isArray(data.channelMentions) && data.channelMentions.length ? [`المكان: ${data.channelMentions.join(' ')}`] : []),
            `السبب: ${data.reason}`,
            `الإجراء: ${data.actionLabel}${data.escalationNote ? ` (${data.escalationNote})` : ''}`,
        ];
        if (Array.isArray(data.restoredMentions) && data.restoredMentions.length) lines.push(`تم استرجاع تلقائياً: ${data.restoredMentions.join(' ')}`);
        if (Array.isArray(data.extraFacts)) for (const f of data.extraFacts.filter(Boolean)) lines.push(f);
        if (data.details) lines.push(`تفاصيل: ${data.details}`);
        return lines.join('\n');
    }
    const lines = [
        `Security log`,
        `Event: ${data.event}`,
        `Member: ${data.userMention || 'executor not identified'}`,
        ...(Array.isArray(data.channelMentions) && data.channelMentions.length ? [`Location: ${data.channelMentions.join(' ')}`] : []),
        `Reason: ${data.reason}`,
        `Action: ${data.actionLabel}${data.escalationNote ? ` (${data.escalationNote})` : ''}`,
    ];
    if (Array.isArray(data.restoredMentions) && data.restoredMentions.length) lines.push(`Auto-restored: ${data.restoredMentions.join(' ')}`);
    if (Array.isArray(data.extraFacts)) for (const f of data.extraFacts.filter(Boolean)) lines.push(f);
    if (data.details) lines.push(`Details: ${data.details}`);
    return lines.join('\n');
}

// ══════════════════════════════════════════════════════════════
//  Security log channel — the dashboard saves logChannelId inside
//  the protection config; the old bot-side command saves
//  securityLogChannel in guild settings. Accept BOTH.
// ══════════════════════════════════════════════════════════════
async function resolveSecurityLogChannel(guild, protectionCfg) {
    let channelId = protectionCfg?.logChannelId;
    if (!channelId) {
        const settings = await loadSettings(guild.id);
        channelId = settings.securityLogChannel;
    }
    if (!channelId) return null;
    const ch = guild.channels.cache.get(String(channelId).replace(/[<#>]/g, ''));
    if (!ch || typeof ch.send !== 'function') return null;
    const perms = ch.permissionsFor?.(guild.members.me);
    if (perms && (!perms.has('ViewChannel') || !perms.has('SendMessages'))) return null;
    return ch;
}

async function sendSecurityLog(guild, protectionCfg, payload) {
    try {
        const ch = await resolveSecurityLogChannel(guild, protectionCfg);
        if (!ch) return;
        const { isAr } = serverLanguage({ language: payload.language });
        const text = await generateSecurityLog({
            ...payload,
            guildName: guild.name,
            isAr,
            // No attributable executor — never render a fake "unknown" mention.
            userMention: payload.userMention || (payload.userId ? `<@${payload.userId}>` : null),
        });
        // Plain chat text — the user explicitly does NOT want embeds / Components V2 here.
        const options = { content: text };
        // "View profile" button — a link button that opens the member's Discord profile.
        const profileId = payload.userId && /^\d+$/.test(String(payload.userId)) ? String(payload.userId) : null;
        if (profileId) {
            options.components = [new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel(isAr ? 'عرض الملف الشخصي' : 'View profile')
                    .setStyle(ButtonStyle.Link)
                    .setURL(`https://discord.com/users/${profileId}`),
            )];
        }
        await ch.send(options);
    } catch (e) {
        console.warn('[Security] log send failed:', e.message);
    }
}

// ══════════════════════════════════════════════════════════════
//  Punishment Engine
// ══════════════════════════════════════════════════════════════
async function punish(guild, userId, reason, severity, warnCount, forcedAction = null) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (!member) return 'unknown';

    if (userId === guild.ownerId) return 'skipped-owner';
    const botMember = guild.members.me;
    if (botMember && member.roles.highest.position >= botMember.roles.highest.position) return 'skipped-role';
    // NOTE: administrators are NOT exempt — if the bot's role outranks them,
    // they get punished like anyone else (Discord still enforces hierarchy).

    // Explicit action configured in the dashboard wins; otherwise the
    // graduated ladder decides: lenient at first, escalating with every
    // recorded repetition of the member's violations.
    const actionDone = forcedAction || escalationAction(warnCount, severity);
    try {
        if (actionDone === 'ban') {
            await member.ban({ reason: `[Security] ${reason}` });
        } else if (actionDone === 'kick') {
            await member.kick(`[Security] ${reason}`);
        } else if (actionDone.startsWith('timeout')) {
            const minutes = parseInt(actionDone.replace('timeout', '').trim(), 10) || 10;
            await member.timeout(minutes * 60 * 1000, `[Security] ${reason}`);
        }
        // 'warn' — recorded and announced only; the ladder escalates next time.
    } catch (e) {
        console.error('[Security] Punish error:', e.message);
    }
    return actionDone;
}

// ══════════════════════════════════════════════════════════════
//  Auto Restore (AI) — recreate deleted channels / roles from the
//  deleted objects themselves (works even with no manual backup).
// ══════════════════════════════════════════════════════════════
function serializeChannel(c) {
    try {
        return {
            id: c.id,
            name: c.name,
            type: c.type,
            topic: c.topic ?? null,
            nsfw: !!c.nsfw,
            parentId: c.parentId ?? null,
            position: typeof c.position === 'number' ? c.position : null,
            rateLimitPerUser: c.rateLimitPerUser ?? 0,
            overwrites: c.permissionOverwrites?.cache?.map(o => ({
                id: o.id,
                type: o.type,
                allow: String(o.allow?.bitfield ?? o.allow ?? 0n),
                deny: String(o.deny?.bitfield ?? o.deny ?? 0n),
            })) || [],
        };
    } catch {
        return null;
    }
}

function serializeRole(r) {
    try {
        return {
            id: r.id,
            name: r.name,
            color: r.color,
            hoist: r.hoist,
            mentionable: r.mentionable,
            unicodeEmoji: r.unicodeEmoji || null,
            permissions: String(r.permissions?.bitfield ?? 0n),
            position: r.rawPosition ?? null,
        };
    } catch {
        return null;
    }
}

function autoRestoreWants(protectionCfg, kind) {
    const cfg = protectionCfg?.autoRestore;
    if (!cfg?.enabled) return false;
    if (kind === 'channel') return cfg.restoreChannels !== false;
    if (kind === 'role')    return cfg.restoreRoles !== false;
    return false;
}

function queueRestore(map, guild, item, protectionCfg, meta) {
    if (!map.has(guild.id)) map.set(guild.id, { items: [], meta: null, timer: null });
    const bucket = map.get(guild.id);
    bucket.items.push(item);
    bucket.meta = { ...(bucket.meta || {}), ...meta };
    if (bucket.timer) clearTimeout(bucket.timer);
    bucket.timer = setTimeout(async () => {
        map.delete(guild.id);
        try {
            if (map === pendingChannelDeletes) await restoreChannelsBatch(guild, bucket);
            else await restoreRolesBatch(guild, bucket);
        } catch (e) {
            console.error('[Security] Auto restore batch failed:', e.message);
        }
    }, RESTORE_DEBOUNCE_MS);
}

async function restoreChannelsBatch(guild, bucket) {
    const items = bucket.items.filter(Boolean);
    if (!items.length) return;

    // Categories first so children can be re-attached to the recreated parent.
    const ordered = [...items].sort((a, b) => (a.type === 4 ? 0 : 1) - (b.type === 4 ? 0 : 1));
    const parentMap = new Map();
    const restored = [];
    const restoredMentions = [];
    const restoredTypes = [];
    const failed = [];

    const clampSlowmode = (v) => Math.max(0, Math.min(Number(v) || 0, 21600));
    const typeName = (t) => ({ 4: 'category', 0: 'text', 2: 'voice', 5: 'announcement', 13: 'stage', 15: 'forum' }[t] || 'channel');

    for (const d of ordered) {
        // 1) Parent resolution: recreated earlier in this batch, or still alive.
        let parent = undefined;
        if (d.parentId) {
            const mapped = parentMap.get(d.parentId);
            if (mapped) parent = mapped;
            else if (guild.channels.cache.has(d.parentId)) parent = d.parentId;
        }

        // 2) Full option set — categories must NOT receive topic/nsfw/slowmode
        //    (Discord 400s on those), other types get sanitized values.
        const isCategory = d.type === 4;
        const full = {
            name: d.name || 'restored-channel',
            type: d.type,
            reason: 'Auto Restore (AI)',
        };
        if (!isCategory) {
            if (d.topic) full.topic = String(d.topic).slice(0, 1024);
            full.nsfw = !!d.nsfw;
            full.rateLimitPerUser = clampSlowmode(d.rateLimitPerUser);
        }
        if (parent) full.parent = parent;

        // 3) Minimal fallback — name+type(+parent) only; guarantees the channel
        //    comes back even when a rich option is rejected.
        const minimal = { name: full.name, type: d.type, reason: 'Auto Restore (AI)' };
        if (parent) minimal.parent = parent;

        let created = null;
        try {
            try {
                created = await guild.channels.create(full);
            } catch (fullErr) {
                console.warn(`[Security] rich create failed for "${d.name}" (${fullErr.message}) — retrying minimal`);
                created = await guild.channels.create(minimal);
            }
            // Map the DELETED channel's own old id → its new recreation, so
            // children deleted in the same burst re-attach to the recreated
            // parent (not to a sibling).
            parentMap.set(d.id, created.id);

            if (Array.isArray(d.overwrites) && d.overwrites.length) {
                await created.permissionOverwrites.set(
                    d.overwrites.map(o => ({
                        id: o.id,
                        type: o.type,
                        allow: BigInt(o.allow || 0n),
                        deny: BigInt(o.deny || 0n),
                    })),
                    'Auto Restore (AI)',
                ).catch(() => {});
            }
            if (typeof d.position === 'number' && d.position > 0) {
                await created.setPosition(d.position).catch(() => {});
            }
            restored.push(d.name);
            restoredMentions.push(`<#${created.id}>`);
            restoredTypes.push(typeName(d.type));
        } catch (e) {
            console.warn(`[Security] restore channel "${d.name}" failed:`, e.message);
            failed.push(`${d.name} (${e.message?.slice(0, 80) || 'error'})`);
        }
        // Small spacing keeps big nukes away from REST bursts.
        await new Promise(r => setTimeout(r, 200));
    }

    if (restored.length || failed.length) {
        const { isAr, lang } = serverLanguage({ language: bucket.meta?.language });
        await sendSecurityLog(guild, bucket.meta?.protectionCfg, {
            event: isAr ? 'استرجاع تلقائي (Auto Restore)' : 'Auto Restore',
            userId: bucket.meta?.executorId,
            language: lang,
            accent: 0x16a34a,
            reason: isAr
                ? `حذف ${items.length} عنصر من هيكل السيرفر`
                : `${items.length} item(s) deleted from the server structure`,
            actionLabel: isAr ? 'استرجاع تلقائي' : 'automatic restore',
            restoredMentions,
            details: isAr
                ? `تم استرجاع: ${restored.map((n, i) => `${n} (${restoredTypes[i] || 'channel'})`).join('، ') || '—'}${failed.length ? ` | تعذر استرجاع: ${failed.join('، ')}` : ''}`
                : `Restored: ${restored.map((n, i) => `${n} (${restoredTypes[i] || 'channel'})`).join(', ') || '—'}${failed.length ? ` | Could not restore: ${failed.join(', ')}` : ''}`,
        });
    }
}

async function restoreRolesBatch(guild, bucket) {
    const items = bucket.items.filter(Boolean);
    if (!items.length) return;

    // Highest position first so restored positions do not collide.
    const ordered = [...items].sort((a, b) => (b.position ?? 0) - (a.position ?? 0));
    const restored = [];
    const failed = [];

    for (const d of ordered) {
        try {
            await guild.roles.create({
                name: d.name || 'restored-role',
                color: d.color || 0,
                hoist: !!d.hoist,
                mentionable: !!d.mentionable,
                unicodeEmoji: d.unicodeEmoji || undefined,
                permissions: BigInt(d.permissions || 0n),
                position: d.position || undefined,
                reason: 'Auto Restore (AI)',
            });
            restored.push(d.name);
        } catch (e) {
            console.warn(`[Security] restore role "${d.name}" failed:`, e.message);
            failed.push(d.name);
        }
    }

    if (restored.length || failed.length) {
        const { isAr, lang } = serverLanguage({ language: bucket.meta?.language });
        await sendSecurityLog(guild, bucket.meta?.protectionCfg, {
            event: isAr ? 'استرجاع تلقائي للرتب (Auto Restore)' : 'Auto Restore (roles)',
            userId: bucket.meta?.executorId,
            language: lang,
            accent: 0x16a34a,
            reason: isAr
                ? `حذف ${items.length} رتبة من السيرفر`
                : `${items.length} role(s) deleted from the server`,
            actionLabel: isAr ? 'استرجاع تلقائي' : 'automatic restore',
            details: isAr
                ? `تم استرجاع الرتب: ${restored.join('، ') || '—'}${failed.length ? ` | فشل استرجاع: ${failed.join('، ')}` : ''}`
                : `Roles restored: ${restored.join(', ') || '—'}${failed.length ? ` | Failed: ${failed.join(', ')}` : ''}`,
        });
    }
}

// ══════════════════════════════════════════════════════════════
//  Handle Violation (message-based)
// ══════════════════════════════════════════════════════════════
async function handleViolation(message, aiResult) {
    const guildId  = message.guild.id;
    const userId   = message.author.id;
    const logs     = await loadSecurityLogs(guildId);
    const repos    = getRepos();
    const settings = await loadSettings(guildId);
    const { lang, isAr } = serverLanguage(settings);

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

    const guildProtection = await repos.protectionRepo.getByGuildId(guildId);

    // AI-generated warning in the channel where it happened — it is
    // transient: auto-deleted 20 seconds after being posted.
    const warningText = await generateWarningMessage({
        userMention: `<@${userId}>`,
        reason:      aiResult.reason,
        category:    aiResult.category,
        severity:    aiResult.severity,
        warnCount,
        escalationStep: escalationStep(warnCount, aiResult.severity),
        action:      actionDone,
        actionLabel: friendlyAction(actionDone, lang),
        lang,
        isAr,
        guildName:   message.guild.name,
    });
    const sentWarning = await message.channel.send(warningText).catch(() => null);
    if (sentWarning && typeof sentWarning.delete === 'function') {
        setTimeout(() => { sentWarning.delete().catch(() => {}); }, 20000).unref?.();
    }

    // Detailed AI log entry for the security-log channel.
    const member = await message.guild.members.fetch(userId).catch(() => null);
    const accountAgeDays = member ? Math.floor((Date.now() - member.user.createdTimestamp) / 86400000) : null;
    const joinedDate = member?.joinedTimestamp ? new Date(member.joinedTimestamp).toISOString().slice(0, 10) : null;
    const step = escalationStep(warnCount, aiResult.severity);
    const actionLabel = friendlyAction(actionDone, lang);

    await sendSecurityLog(message.guild, guildProtection, {
        event:     isAr ? 'مخالفة في الرسائل' : 'Message violation',
        userId,
        language:  lang,
        accent:    0xdc2626,
        reason:    aiResult.reason,
        actionLabel,
        channelMentions: [`<#${message.channel.id}>`],
        escalationNote: isAr
            ? `المستوى ${step} من ${ESCALATION_MAX} على سلم العقوبات — العقوبات تتصاعد مع كل تكرار`
            : `Punishment level ${step} of ${ESCALATION_MAX} — penalties escalate with every repeat`,
        extraFacts: [
            isAr ? `عدد المخالفات الكلي: ${warnCount}` : `Total recorded violations: ${warnCount}`,
            accountAgeDays !== null ? (isAr ? `عمر الحساب: ${accountAgeDays} يوم` : `Account age: ${accountAgeDays} days`) : null,
            joinedDate ? (isAr ? `تاريخ الانضمام للسيرفر: ${joinedDate}` : `Joined the server: ${joinedDate}`) : null,
            isAr ? `معرف العضو: ${userId}` : `Member ID: ${userId}`,
        ].filter(Boolean),
        content:   message.content,
    });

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

    const settings = await loadSettings(message.guild.id);
    const { lang, isAr } = serverLanguage(settings);
    const R = {
        spam:    isAr ? 'إرسال رسائل متكررة بسرعة (سبام)' : 'Sending repeated messages quickly (spam)',
        link:    isAr ? 'مشاركة روابط غير مسموحة' : 'Posting a forbidden link',
        word:    isAr ? 'استخدام كلمات محظورة' : 'Using banned words',
        mention: isAr ? 'منشن جماعي مزعج' : 'Mass mentioning members',
    };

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
                violation: true, severity: 'medium', reason: R.spam, category: 'spam',
            });
            return;
        }
    }

    // Deterministic antiLink — no AI round-trip needed.
    if (guildProtection.antiLink?.enabled && hasLink) {
        await handleViolation(message, {
            violation: true, severity: 'low', reason: R.link, category: 'link',
        });
        return;
    }

    // Deterministic banned-words (antiWords + antiSwear custom lists).
    const bannedWords = [
        ...(guildProtection.antiWords?.enabled && guildProtection.antiWords?.words || []),
        ...(guildProtection.antiSwear?.enabled && guildProtection.antiSwear?.words || []),
    ].filter(Boolean).map(w => String(w).toLowerCase()).filter(w => !PLACEHOLDER_WORDS.has(w));
    if (bannedWords.length) {
        const norm = content.toLowerCase();
        if (bannedWords.some(w => norm.includes(w))) {
            await handleViolation(message, {
                violation: true, severity: 'low', reason: R.word, category: 'word',
            });
            return;
        }
    }

    // antiMassMention — was configured in the dashboard but never enforced.
    const mm = guildProtection.antiMassMention;
    if (mm?.enabled) {
        const mentionCount = message.mentions.users.size + message.mentions.roles.size
            + (message.mentions.everyone ? (mm.limit || 5) : 0);
        if (mentionCount >= (mm.limit || 5)) {
            await handleViolation(message, {
                violation: true, severity: 'medium', reason: R.mention, category: 'mass_mention',
            });
            return;
        }
    }

    // AI analysis only when a content rule actually needs it.
    const contentRulesActive =
        guildProtection.antiSwear?.enabled ||
        guildProtection.antiWords?.enabled ||
        (Array.isArray(guildProtection.bannedTopics) && guildProtection.bannedTopics.length > 0);
    if (!contentRulesActive) return;

    const logs = await loadSecurityLogs(message.guild.id);
    const userWarnCount = logs.userWarnings[message.author.id]?.count || 0;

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
//  Shared: record a structural violation + punish + AI security log
// ══════════════════════════════════════════════════════════════
const STRUCTURE_LABELS = (isAr) => ({
    antiChannelDelete: isAr ? 'حذف قنوات السيرفر' : 'Deleting server channels',
    antiChannelCreate: isAr ? 'إنشاء قنوات بشكل مفرط' : 'Mass creating channels',
    antiRoleDelete:    isAr ? 'حذف رتب السيرفر' : 'Deleting server roles',
    antiRoleCreate:    isAr ? 'إنشاء رتب بشكل مفرط' : 'Mass creating roles',
});

async function recordAndPunish(guild, guildProtection, executor, protectionKey, lang, isAr, severity = 'medium', forcedAction = null) {
    const secLogs = await loadSecurityLogs(guild.id);
    if (!secLogs.userWarnings[executor.id]) secLogs.userWarnings[executor.id] = { count: 0, history: [] };
    secLogs.userWarnings[executor.id].count++;
    secLogs.userWarnings[executor.id].history.push({
        reason:    protectionKey,
        severity:  severity || 'high',
        category:  protectionKey,
        timestamp: new Date().toISOString(),
    });
    await saveSecurityLogs(guild.id, secLogs);
    const warnCount = secLogs.userWarnings[executor.id].count;

    const actionDone = await punish(guild, executor.id, protectionKey, severity, warnCount, forcedAction);
    console.log(`[Security] Audit violation: ${executor.tag} | ${protectionKey} | action: ${actionDone}`);

    const R = STRUCTURE_LABELS(isAr);
    const step = escalationStep(warnCount, severity);
    const actionLabel = friendlyAction(actionDone, lang);
    const member = await guild.members.fetch(executor.id).catch(() => null);
    const accountAgeDays = member ? Math.floor((Date.now() - member.user.createdTimestamp) / 86400000) : null;
    const joinedDate = member?.joinedTimestamp ? new Date(member.joinedTimestamp).toISOString().slice(0, 10) : null;

    await sendSecurityLog(guild, guildProtection, {
        event:       R[protectionKey] || protectionKey,
        userId:      executor.id,
        language:    lang,
        accent:      0xdc2626,
        reason:      R[protectionKey] || protectionKey,
        actionLabel,
        escalationNote: isAr
            ? `المستوى ${step} من ${ESCALATION_MAX} على سلم العقوبات — العقوبات تتصاعد مع كل تكرار`
            : `Punishment level ${step} of ${ESCALATION_MAX} — penalties escalate with every repeat`,
        extraFacts: [
            isAr ? `عدد المخالفات الكلي: ${warnCount}` : `Total recorded violations: ${warnCount}`,
            accountAgeDays !== null ? (isAr ? `عمر الحساب: ${accountAgeDays} يوم` : `Account age: ${accountAgeDays} days`) : null,
            joinedDate ? (isAr ? `تاريخ الانضمام للسيرفر: ${joinedDate}` : `Joined the server: ${joinedDate}`) : null,
            isAr ? `معرف العضو: ${executor.id}` : `Member ID: ${executor.id}`,
        ].filter(Boolean),
    });
    return actionDone;
}

async function isTrustedExecutor(guild, guildProtection, executorId) {
    if (executorId === guild.ownerId) return true;
    if (guildProtection.whitelistedUsers?.includes(executorId)) return true;
    const member = await guild.members.fetch(executorId).catch(() => null);
    if (member && guildProtection.whitelistedRoles?.some(r => member.roles.cache.has(r))) return true;
    return false;
}

// ══════════════════════════════════════════════════════════════
//  Audit Log Violations (Channel/Role Delete-Create) + Auto Restore
// ══════════════════════════════════════════════════════════════
async function handleAuditLogViolation(guild, protectionKey, deletedInfo = null) {
    const repos = getRepos();
    const guildProtection = await repos.protectionRepo.getByGuildId(guild.id);
    if (!guildProtection?.enabled) return;

    const rule    = guildProtection[protectionKey];
    const ruleOn  = !!rule?.enabled;
    const restoreOn = autoRestoreWants(
        guildProtection,
        protectionKey.includes('Channel') ? 'channel' : 'role',
    );
    // Nothing to enforce and nothing to restore — leave immediately.
    if (!ruleOn && !restoreOn) return;

    const settings = await loadSettings(guild.id);
    const { lang, isAr } = serverLanguage(settings);

    await new Promise(r => setTimeout(r, 1600));

    // Resolve the executor first — the bot must never restore its own
    // deletions (temp-voice cleanup, ticket close, etc.).
    let executor = null;
    let auditFailed = false;
    try {
        const logs = await guild.fetchAuditLogs({ limit: 6, type: ACTION_TYPES[protectionKey] });
        const entry = logs.entries
            .filter(e => e.action === ACTION_TYPES[protectionKey] && Date.now() - e.createdTimestamp < 60000)
            .sort((a, b) => b.createdTimestamp - a.createdTimestamp)[0] || null;
        // entry.executor can be null even when executorId is present — resolve
        // the user explicitly so the log never ends up with "unknown".
        executor = entry?.executor || null;
        if (!executor && entry?.executorId) {
            executor = await guild.client.users.fetch(entry.executorId).catch(() => null);
        }
    } catch (e) {
        auditFailed = true;
        console.warn(`[Security] Audit fetch failed (${protectionKey}):`, e.message);
    }
    if (executor?.bot) return; // bot's own operations are intentional

    // Trusted executors (owner / whitelist): no restore, no punishment —
    // matches the promise made in the dashboard UI.
    const trusted = executor ? await isTrustedExecutor(guild, guildProtection, executor.id) : false;

    // Queue the restore (debounced batching) for non-trusted deletions while
    // Auto Restore is enabled — even below the punish limit.
    if (restoreOn && deletedInfo && !trusted) {
        const queueMeta = {
            executorId: executor?.id || null,
            language: lang,
            protectionCfg: guildProtection,
        };
        if (deletedInfo.kind === 'channel') {
            queueRestore(pendingChannelDeletes, guild, deletedInfo.data, guildProtection, queueMeta);
        } else if (deletedInfo.kind === 'role') {
            queueRestore(pendingRoleDeletes, guild, deletedInfo.data, guildProtection, queueMeta);
        }
    }

    // Restore-only mode: no anti-* rule active, but Auto Restore (AI) still
    // holds whoever destroyed the server structure accountable.
    if (!ruleOn) {
        if (executor && deletedInfo && !trusted) {
            await recordAndPunish(guild, guildProtection, executor, protectionKey, lang, isAr, 'medium');
        }
        return;
    }

    // Punishment needs an attributable human executor.
    if (!executor) {
        if (auditFailed) console.log(`[Security] ${protectionKey}: cannot attribute (audit log unavailable)`);
        return;
    }
    if (trusted) return;

    if (!actionCounters.has(guild.id)) actionCounters.set(guild.id, {});
    const gc = actionCounters.get(guild.id);
    if (!gc[executor.id]) gc[executor.id] = {};
    gc[executor.id][protectionKey] = (gc[executor.id][protectionKey] || 0) + 1;

    const limit  = rule.limit || 1;
    const action = rule.action || 'kick';

    if (gc[executor.id][protectionKey] >= limit) {
        gc[executor.id][protectionKey] = 0;
        await recordAndPunish(guild, guildProtection, executor, protectionKey, lang, isAr, 'high', action);
    }
}

// ══════════════════════════════════════════════════════════════
//  Init — Discord Events
// ══════════════════════════════════════════════════════════════
function init(client) {
    client.on('channelDelete', (c) => {
        if (!c?.guild || typeof c.isThread === 'function' && c.isThread()) return;
        handleAuditLogViolation(c.guild, 'antiChannelDelete', { kind: 'channel', data: serializeChannel(c) });
    });
    client.on('channelCreate', c => c.guild && handleAuditLogViolation(c.guild, 'antiChannelCreate'));
    client.on('roleDelete',    r => r.guild && handleAuditLogViolation(r.guild, 'antiRoleDelete', { kind: 'role', data: serializeRole(r) }));
    client.on('roleCreate',    r => r.guild && handleAuditLogViolation(r.guild, 'antiRoleCreate'));

    client.on('guildMemberAdd', async (member) => {
        const repos = getRepos();
        const guildProtection = await repos.protectionRepo.getByGuildId(member.guild.id);
        if (!guildProtection?.enabled) return;

        const settings = await loadSettings(member.guild.id);
        const { lang, isAr } = serverLanguage(settings);

        if (guildProtection.antiBot?.enabled && member.user.bot) {
            await member.kick('Anti-Bot Protection').catch(() => {});
            await sendSecurityLog(member.guild, guildProtection, {
                event:       isAr ? 'حماية من البوتات' : 'Anti-Bot protection',
                userId:      member.id,
                language:    lang,
                accent:      0xd97706,
                reason:      isAr ? 'إضافة بوت غير مصرح به' : 'An unauthorized bot tried to join',
                actionLabel: friendlyAction('kick', lang),
                extraFacts: [
                    isAr ? `معرف البوت: ${member.id}` : `Bot ID: ${member.id}`,
                    isAr ? `اسم البوت: ${member.user.tag}` : `Bot tag: ${member.user.tag}`,
                ],
            });
            return;
        }

        if (guildProtection.antiRaid?.enabled) {
            const minAge = guildProtection.antiRaid.minAccountAgeDays || 7;
            const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
            if (ageDays < minAge) {
                await member.kick(`Anti-Raid: Account age < ${minAge} days`).catch(() => {});
                await sendSecurityLog(member.guild, guildProtection, {
                    event:       isAr ? 'حماية من الغزو (Anti-Raid)' : 'Anti-Raid protection',
                    userId:      member.id,
                    language:    lang,
                    accent:      0xd97706,
                    reason:      isAr ? `حساب جديد عمره أقل من ${minAge} يوم` : `Account younger than ${minAge} days`,
                    actionLabel: friendlyAction('kick', lang),
                    extraFacts: [
                        isAr ? `عمر الحساب الفعلي: ${Math.floor(ageDays)} يوم` : `Actual account age: ${Math.floor(ageDays)} days`,
                        isAr ? `معرف العضو: ${member.id}` : `Member ID: ${member.id}`,
                    ],
                });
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
        return `سيتم إرسال سجلات الأمان إلى ${channel}.`;
    }
    return 'نظام الحماية الذكي نشط. استخدم `security log #channel` لتحديد قناة السجلات.';
}

module.exports = { checkMessage, execute, init };
// Test/verification hooks (not used by handlers).
module.exports._internals = {
    stripEmojis, langDirective, friendlyAction, serverLanguage,
    serializeChannel, serializeRole, autoRestoreWants,
    queueRestore, restoreChannelsBatch, restoreRolesBatch,
    generateWarningMessage, generateSecurityLog, askSecurityAI,
    sendSecurityLog, resolveSecurityLogChannel,
    escalationAction, escalationStep, ESCALATION_LADDER, ESCALATION_MAX,
    punish, pendingChannelDeletes, pendingRoleDeletes, RESTORE_DEBOUNCE_MS,
};
