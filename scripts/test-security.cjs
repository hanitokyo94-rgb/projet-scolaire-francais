// Verification suite for ActionTools/security.js (stubs db/ai/axios via Module._load).
const Module = require('module');
const assert = require('assert');

let memStore = {};
const dbStub = {
    getRepos: () => ({
        serverMemoryRepo: {
            get: async (g, k) => memStore[`${g}:${k}`] || null,
            save: async (g, k, v) => { memStore[`${g}:${k}`] = v; },
        },
        protectionRepo: { getByGuildId: async () => ({ enabled: true }) },
        guildSettingsRepo: { getByGuildId: async () => ({ language: 'ar' }), save: async () => {} },
    }),
};
const aiStub = {
    getActiveModelsList: async () => [],
    LANGUAGE_INSTRUCTIONS: {
        ar: 'You must always respond in Arabic.',
        en: 'You must always respond in English.',
    },
};
let axiosMode = 'ok'; // 'ok' | 'fail'
const axiosCalls = [];
const axiosStub = {
    post: async (url, body) => {
        axiosCalls.push({ url, body });
        if (axiosMode === 'fail') throw new Error('stub down');
        return { data: { choices: [{ message: { content: 'AI_OK generated response' } }] } };
    },
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === 'axios') return axiosStub;
    if (request.endsWith('services/db')) return dbStub;
    if (request.endsWith('services/ai.service')) return aiStub;
    return origLoad.apply(this, arguments);
};

const security = require('../discord_bot/ActionTools/security.js');
const I = security._internals;

let passed = 0, failed = 0;
function test(name, fn) {
    return Promise.resolve()
        .then(fn)
        .then(() => { passed++; console.log(`  PASS  ${name}`); })
        .catch((e) => { failed++; console.log(`  FAIL  ${name}\n        ${e.message}`); });
}

(async () => {
    // ── stripEmojis ──
    await test('stripEmojis removes emojis, keeps text', () => {
        assert.strictEqual(I.stripEmojis('🟠 تحذير أمني ⚠️ hi 👍'), 'تحذير أمني hi');
        assert.strictEqual(I.stripEmojis('plain text'), 'plain text');
        assert.strictEqual(I.stripEmojis(null), '');
    });

    // ── langDirective ──
    await test('langDirective known + unknown fallback', () => {
        assert.match(I.langDirective('ar'), /Arabic/);
        assert.match(I.langDirective('en-US'), /English/);
        assert.match(I.langDirective('xx'), /English/);
    });

    // ── friendlyAction duration localization ──
    await test('friendlyAction localizes timeout durations (ar/en)', () => {
        assert.strictEqual(I.friendlyAction('timeout 10m', 'ar'), 'إسكات مؤقت لمدة 10 دقيقة');
        assert.strictEqual(I.friendlyAction('timeout 60m', 'ar'), 'إسكات مؤقت لمدة ساعة واحدة');
        assert.strictEqual(I.friendlyAction('timeout 360m', 'ar'), 'إسكات مؤقت لمدة 6 ساعات');
        assert.strictEqual(I.friendlyAction('timeout 30m', 'en'), 'a timeout of 30 minutes');
        assert.strictEqual(I.friendlyAction('warn', 'ar'), 'تحذير');
        assert.strictEqual(I.friendlyAction('ban', 'en'), 'a permanent ban');
    });

    // ── escalation ladder ──
    await test('escalation ladder: lenient start, escalates with repeats', () => {
        assert.strictEqual(I.escalationAction(1, 'low'), 'warn');
        assert.strictEqual(I.escalationAction(2, 'low'), 'timeout 10m');
        assert.strictEqual(I.escalationAction(3, 'low'), 'timeout 30m');
        assert.strictEqual(I.escalationAction(4, 'low'), 'timeout 60m');
        assert.strictEqual(I.escalationAction(5, 'low'), 'timeout 360m');
        assert.strictEqual(I.escalationAction(6, 'low'), 'kick');
        assert.strictEqual(I.escalationAction(7, 'low'), 'ban');
    });
    await test('escalation ladder: severity shifts the starting step', () => {
        assert.strictEqual(I.escalationAction(1, 'medium'), 'timeout 10m');   // step 2
        assert.strictEqual(I.escalationAction(2, 'medium'), 'timeout 30m');   // step 3
        assert.strictEqual(I.escalationAction(1, 'high'), 'timeout 30m');     // step 3
        assert.strictEqual(I.escalationAction(5, 'high'), 'ban');             // step 7
        assert.strictEqual(I.escalationAction(1, 'critical'), 'ban');         // instant
    });
    await test('escalationStep clamps 1..7', () => {
        assert.strictEqual(I.escalationStep(100, 'high'), 7);
        assert.strictEqual(I.escalationStep(0, 'low'), 1);
        assert.strictEqual(I.ESCALATION_MAX, 7);
    });

    // ── punish() applies the ladder with real Discord calls ──
    function makePunishGuild(userId) {
        const calls = { ban: 0, kick: 0, timeout: [] };
        const member = {
            id: userId,
            roles: { highest: { position: 1 } },
            ban: async () => { calls.ban++; },
            kick: async () => { calls.kick++; },
            timeout: async (ms) => { calls.timeout.push(ms); },
        };
        const guild = {
            id: 'g1', ownerId: 'owner-1',
            members: { me: { roles: { highest: { position: 5 } } }, fetch: async () => member },
        };
        return { guild, calls };
    }
    await test('punish: first low-severity violation = warning only (no Discord action)', async () => {
        const { guild, calls } = makePunishGuild('u1');
        const action = await I.punish(guild, 'u1', 'banned word', 'low', 1);
        assert.strictEqual(action, 'warn');
        assert.strictEqual(calls.ban + calls.kick + calls.timeout.length, 0);
    });
    await test('punish: ladder applies timeouts scaled by repeats', async () => {
        const a = makePunishGuild('u2');
        assert.strictEqual(await I.punish(a.guild, 'u2', 'spam', 'low', 2), 'timeout 10m');
        assert.deepStrictEqual(a.calls.timeout, [10 * 60 * 1000]);
        const b = makePunishGuild('u3');
        assert.strictEqual(await I.punish(b.guild, 'u3', 'spam', 'medium', 3), 'timeout 60m'); // step 4
        assert.deepStrictEqual(b.calls.timeout, [60 * 60 * 1000]);
    });
    await test('punish: forcedAction wins + critical bans + owner skipped', async () => {
        const a = makePunishGuild('u4');
        assert.strictEqual(await I.punish(a.guild, 'u4', 'nuke', 'low', 1, 'ban'), 'ban');
        assert.strictEqual(a.calls.ban, 1);
        const b = makePunishGuild('u5');
        assert.strictEqual(await I.punish(b.guild, 'u5', 'racial slur', 'critical', 1), 'ban');
        assert.strictEqual(b.calls.ban, 1);
        const c = makePunishGuild('owner-1');
        assert.strictEqual(await I.punish(c.guild, 'owner-1', 'x', 'critical', 9), 'skipped-owner');
    });

    // ── generateWarningMessage ──
    await test('generateWarningMessage: AI path used, no emoji, prompt carries facts', async () => {
        axiosMode = 'ok'; axiosCalls.length = 0;
        const text = await I.generateWarningMessage({
            userMention: '<@123>', reason: 'سبام', category: 'spam', severity: 'medium',
            warnCount: 2, escalationStep: 3, action: 'timeout 30m', actionLabel: 'إسكات مؤقت لمدة 30 دقيقة',
            lang: 'ar', isAr: true, guildName: 'Flyt Cli',
        });
        assert.strictEqual(text, 'AI_OK generated response');
        const sys = axiosCalls[0].body.messages[0].content;
        assert.match(sys, /<@123>/);
        assert.match(sys, /violation number 2/);
        assert.match(sys, /punishment level 3 of 7/);
        assert.match(sys, /30 دقيقة/);
        assert.match(sys, /NO emojis/);
    });
    await test('generateWarningMessage: emoji-free localized fallback when AI dead', async () => {
        axiosMode = 'fail';
        const text = await I.generateWarningMessage({
            userMention: '<@123>', reason: 'سبام', category: 'spam', severity: 'medium',
            warnCount: 2, escalationStep: 3, action: 'timeout 30m', actionLabel: 'إسكات مؤقت لمدة 30 دقيقة',
            lang: 'ar', isAr: true, guildName: 'Flyt Cli',
        });
        assert.ok(!/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text), 'fallback must be emoji-free');
        assert.ok(text.includes('<@123>') && text.includes('2') && text.includes('30 دقيقة'));
    });

    // ── generateSecurityLog ──
    await test('generateSecurityLog: AI path prompt carries mentions + escalation + facts', async () => {
        axiosMode = 'ok'; axiosCalls.length = 0;
        const text = await I.generateSecurityLog({
            event: 'Auto Restore', userMention: '<@42>', lang: 'en', isAr: false, guildName: 'G',
            reason: 'channels deleted', actionLabel: 'automatic restore',
            channelMentions: ['<#100>'], restoredMentions: ['<#200>', '<#300>'],
            escalationNote: 'Punishment level 3 of 7',
            extraFacts: ['Total recorded violations: 3', 'Account age: 40 days'],
            details: 'Restored: general (text)',
        });
        assert.strictEqual(text, 'AI_OK generated response');
        const sys = axiosCalls[0].body.messages[0].content;
        assert.match(sys, /<@42>/);
        assert.match(sys, /<#100>/);
        assert.match(sys, /<#200> <#300>/);
        assert.match(sys, /Punishment level 3 of 7/);
        assert.match(sys, /NO emojis/);
        const user = axiosCalls[0].body.messages[1].content;
        assert.match(user, /Total recorded violations: 3/);
        assert.match(user, /Account age: 40 days/);
    });
    await test('generateSecurityLog: fallback includes every mention + escalation', async () => {
        axiosMode = 'fail';
        const text = await I.generateSecurityLog({
            event: 'Auto Restore', userMention: '<@42>', lang: 'ar', isAr: true, guildName: 'G',
            reason: 'حذف قنوات', actionLabel: 'استرجاع تلقائي',
            channelMentions: ['<#100>'], restoredMentions: ['<#200>'],
            escalationNote: 'المستوى 3 من 7',
            extraFacts: ['عدد المخالفات الكلي: 3'],
        });
        assert.ok(!/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text), 'fallback must be emoji-free');
        for (const token of ['<@42>', '<#100>', '<#200>', 'المستوى 3 من 7', 'عدد المخالفات الكلي: 3']) {
            assert.ok(text.includes(token), `fallback missing: ${token}`);
        }
    });

    // ── sendSecurityLog: profile button ──
    function makeLogGuild(logChannelId) {
        const sent = [];
        const logChannel = { send: async (o) => { sent.push(o); return { id: 'm1' }; } };
        const guild = {
            id: 'g1', name: 'Flyt Cli', ownerId: 'owner-1',
            channels: { cache: new Map([[logChannelId, logChannel]]) },
            client: { users: { fetch: async () => null } },
            members: { me: { id: 'bot' } },
        };
        return { guild, sent };
    }
    await test('sendSecurityLog: plain text + View-profile link button (ar label)', async () => {
        axiosMode = 'fail'; // deterministic fallback text
        const { guild, sent } = makeLogGuild('logchan');
        await I.sendSecurityLog(guild, { logChannelId: 'logchan' }, {
            event: 'مخالفة في الرسائل', userId: '111222333444555666', language: 'ar',
            reason: 'سبام', actionLabel: 'إسكات مؤقت لمدة 10 دقيقة',
            channelMentions: ['<#555>'],
        });
        assert.strictEqual(sent.length, 1);
        const msg = sent[0];
        assert.ok(typeof msg.content === 'string' && msg.content.length > 10);
        assert.strictEqual(msg.embeds, undefined, 'no embeds');
        const row = msg.components[0].toJSON();
        const btn = row.components[0];
        assert.strictEqual(btn.style, 5, 'link button');
        assert.strictEqual(btn.url, 'https://discord.com/users/111222333444555666');
        assert.strictEqual(btn.label, 'عرض الملف الشخصي');
    });
    await test('sendSecurityLog: en label + no button when no userId', async () => {
        axiosMode = 'fail';
        const { guild, sent } = makeLogGuild('logchan');
        await I.sendSecurityLog(guild, { logChannelId: 'logchan' }, {
            event: 'Auto Restore', language: 'en', reason: 'x', actionLabel: 'y',
        });
        assert.strictEqual(sent[0].components, undefined);
        assert.ok(sent[0].content.includes('executor not identified'));
    });

    // ── Auto Restore batch: mentions + parent re-link ──
    function makeRestoreGuild() {
        let seq = 0;
        const created = [];
        const guild = {
            id: 'g1', name: 'G', ownerId: 'owner-1',
            channels: {
                cache: new Map(),
                create: async (opts) => {
                    const id = `new${++seq}`;
                    created.push({ id, opts });
                    return {
                        id, name: opts.name, type: opts.type,
                        permissionOverwrites: { set: async () => {} },
                        setPosition: async () => {},
                    };
                },
            },
            client: { users: { fetch: async () => null } },
            members: { me: { id: 'bot' } },
        };
        return { guild, created };
    }
    await test('restoreChannelsBatch: logs every restored channel as <#id> mention', async () => {
        axiosMode = 'fail';
        const { guild, created } = makeRestoreGuild();
        const sent = [];
        guild.channels.cache.set('logchan', { send: async (o) => { sent.push(o); } });
        await I.restoreChannelsBatch(guild, {
            items: [
                { id: 'old1', name: 'general', type: 0, parentId: null, overwrites: [] },
                { id: 'old2', name: 'lobby', type: 2, parentId: null, overwrites: [] },
            ],
            meta: { executorId: '777', language: 'ar', protectionCfg: { logChannelId: 'logchan' } },
        });
        assert.strictEqual(created.length, 2);
        const row = sent[0].components[0].toJSON();
        assert.strictEqual(row.components[0].url, 'https://discord.com/users/777');
        assert.ok(sent[0].content.includes('<#new1>') && sent[0].content.includes('<#new2>'),
            `log must mention restored channels, got: ${sent[0].content}`);
        assert.ok(sent[0].content.includes('general') && sent[0].content.includes('lobby'));
    });
    await test('restoreChannelsBatch: categories restore first, children re-attached', async () => {
        axiosMode = 'fail';
        const { guild, created } = makeRestoreGuild();
        guild.channels.cache.set('logchan', { send: async () => {} });
        await I.restoreChannelsBatch(guild, {
            items: [
                { id: 'txt1', name: 'chat', type: 0, parentId: 'cat1', overwrites: [] },
                { id: 'txt2', name: 'talk', type: 0, parentId: 'cat1', overwrites: [] },
                { id: 'cat1', name: 'Section', type: 4, parentId: null, overwrites: [] },
            ],
            meta: { executorId: '777', language: 'en', protectionCfg: { logChannelId: 'logchan' } },
        });
        assert.strictEqual(created[0].opts.type, 4, 'category created first');
        assert.strictEqual(created[1].opts.parent, 'new1', 'child 1 re-attached to recreated parent');
        assert.strictEqual(created[2].opts.parent, 'new1', 'child 2 re-attached to recreated parent (not to sibling)');
    });
    await test('restoreChannelsBatch: total failure still logs minimal-opts retry success', async () => {
        axiosMode = 'fail';
        let seq = 0;
        const attempts = [];
        const sent = [];
        const guild = {
            id: 'g1', name: 'G',
            channels: {
                cache: new Map([['logchan', { send: async (o) => { sent.push(o); } }]]),
                create: async (opts) => {
                    attempts.push(opts);
                    if (Object.keys(opts).length > 3) throw new Error('rich rejected');
                    return {
                        id: `min${++seq}`, name: opts.name, type: opts.type,
                        permissionOverwrites: { set: async () => {} }, setPosition: async () => {},
                    };
                },
            },
            client: { users: { fetch: async () => null } },
            members: { me: { id: 'bot' } },
        };
        await I.restoreChannelsBatch(guild, {
            items: [{ id: 'old1', name: 'fortnite', type: 0, parentId: null, overwrites: [], topic: 'x', nsfw: false, rateLimitPerUser: 0 }],
            meta: { executorId: '888', language: 'ar', protectionCfg: { logChannelId: 'logchan' } },
        });
        assert.strictEqual(attempts.length, 2, 'rich attempt then minimal retry');
        assert.ok(sent[0].content.includes('<#min1>'), 'restored mention present');
        assert.ok(!sent[0].content.includes('تعذر'), 'no failed section when retry saved it');
    });

    // ── queueRestore debounce ──
    await test('queueRestore batches rapid deletes into one restore pass', async () => {
        axiosMode = 'fail';
        const { guild, created } = makeRestoreGuild();
        guild.channels.cache.set('logchan', { send: async () => {} });
        const cfg = { logChannelId: 'logchan' };
        const meta = { executorId: '999', language: 'ar', protectionCfg: cfg };
        I.queueRestore(I.pendingChannelDeletes, guild, { id: 'a', name: 'one', type: 0, parentId: null }, cfg, meta);
        I.queueRestore(I.pendingChannelDeletes, guild, { id: 'b', name: 'two', type: 0, parentId: null }, cfg, meta);
        await new Promise(r => setTimeout(r, I.RESTORE_DEBOUNCE_MS + 500));
        assert.strictEqual(created.length, 2, 'both restored in one pass');
        assert.strictEqual(I.pendingChannelDeletes.has('g1'), false, 'bucket cleared');
    });

    // ── serializers ──
    await test('serializeChannel / serializeRole null-safety', () => {
        assert.strictEqual(I.serializeChannel(null), null);
        assert.strictEqual(I.serializeRole(null), null);
        const ch = I.serializeChannel({ id: '1', name: 'x', type: 0, permissionOverwrites: { cache: [] } });
        assert.strictEqual(ch.overwrites.length, 0);
    });

    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})();
