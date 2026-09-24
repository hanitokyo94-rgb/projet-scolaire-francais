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
let axiosReply = null; // when set, returned verbatim as the model content
const axiosCalls = [];
const axiosStub = {
    post: async (url, body) => {
        axiosCalls.push({ url, body });
        if (axiosMode === 'fail') throw new Error('stub down');
        return { data: { choices: [{ message: { content: axiosReply != null ? axiosReply : 'AI_OK generated response' } }] } };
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

    // ── normalize + smart banned-words matching ──
    await test('normalizeWord: Arabic-aware normalization', () => {
        assert.strictEqual(I.normalizeWord('أَلْسُ ذُكْرَى'), 'الس ذكري');
        assert.strictEqual(I.normalizeWord('المدرّسة'), 'المدرسه');
        assert.strictEqual(I.normalizeWord('Hello, World!'), 'hello world');
        assert.strictEqual(I.normalizeWord(null), '');
    });
    await test('matchBannedWords: exact standalone word punishes, innocent container goes to judge', () => {
        const entries = ['ذكر', 'كس'].map(raw => ({ raw, norm: I.normalizeWord(raw) }));
        // "ذكرى" contains "ذكر" → embedded, NOT exact; "كس أمك" → exact
        const a = I.matchBannedWords('نتذكر الذكرى الجميلة', entries);
        assert.strictEqual(a.exact.length, 0, 'ذكرى must not be an exact hit for ذكر');
        assert.deepStrictEqual(a.embedded.map(e => e.raw), ['ذكر']);
        const b = I.matchBannedWords('كس أمك يا حمار', entries);
        assert.deepStrictEqual(b.exact.map(e => e.raw), ['كس']);
        assert.strictEqual(b.embedded.length, 0);
        // "مكسب" contains "كس" → embedded only
        const c = I.matchBannedWords('هذا مكسب كبير للفريق', entries);
        assert.strictEqual(c.exact.length, 0);
        assert.deepStrictEqual(c.embedded.map(e => e.raw), ['كس']);
        // latin: "class" contains "ass" → embedded only
        const d = I.matchBannedWords('we have a class today', [{ raw: 'ass', norm: 'ass' }]);
        assert.strictEqual(d.exact.length, 0);
        assert.deepStrictEqual(d.embedded.map(e => e.raw), ['ass']);
        // multi-word phrase exact hit
        const e2 = I.matchBannedWords('احترم نفسك يا صاحي', [{ raw: 'احترم نفسك', norm: 'احترم نفسك' }]);
        assert.strictEqual(e2.exact.length, 1);
        // normalization makes alef/hamza variants match: أذكار has no consecutive ذكر letters at all
        const f = I.matchBannedWords('أذكار', entries);
        assert.strictEqual(f.exact.length, 0, 'أذكار is not the standalone word ذكر');
        assert.strictEqual(f.embedded.length, 0, 'أذكار does not even contain the ذكر letter sequence');
        // morphology: يتذكر contains ذكر consecutively → embedded (AI judge decides)
        const g = I.matchBannedWords('يتذكر الماضي', entries);
        assert.strictEqual(g.exact.length, 0);
        assert.deepStrictEqual(g.embedded.map(e => e.raw), ['ذكر']);
    });
    await test('judgeWordUsage: AI confirms real usage → violation', async () => {
        axiosMode = 'ok'; axiosReply = '{"violation":true,"severity":"medium","reason":"استخدم الكلمة بمعناها السيئ","matched":"كسك"}';
        const v = await I.judgeWordUsage('وشو كسك انت', [{ raw: 'كس', norm: 'كس' }], { isAr: true });
        assert.strictEqual(v.violation, true);
        assert.strictEqual(v.severity, 'medium');
        assert.match(v.reason, /السيئ/);
        const sys = axiosCalls[axiosCalls.length - 1].body.messages[0].content;
        assert.match(sys, /innocent word/);
        assert.match(sys, /NOT a violation/);
        axiosReply = null;
    });
    await test('judgeWordUsage: AI says innocent / AI down / garbage JSON → no punishment', async () => {
        axiosMode = 'ok'; axiosReply = '{"violation":false,"severity":"low","reason":"كلمة بريئة","matched":""}';
        let v = await I.judgeWordUsage('الذكرى جميلة', [{ raw: 'ذكر', norm: 'ذكر' }], { isAr: true });
        assert.strictEqual(v.violation, false);
        axiosReply = 'not json at all';
        v = await I.judgeWordUsage('مكسب كبير', [{ raw: 'كس', norm: 'كس' }], { isAr: true });
        assert.strictEqual(v.violation, false, 'garbage JSON must fail safe');
        axiosMode = 'fail';
        v = await I.judgeWordUsage('مكسب كبير', [{ raw: 'كس', norm: 'كس' }], { isAr: true });
        assert.strictEqual(v.violation, false, 'AI outage must fail safe (never punish)');
        axiosMode = 'ok'; axiosReply = null;
    });

    // ── buildFactsBlock — deterministic details ──
    await test('buildFactsBlock: prints member, restored channels with mentions, failures', () => {
        const block = I.buildFactsBlock({
            userMention: '<@777>', event: 'استرجاع تلقائي (Auto Restore)',
            reason: 'حذف 2 عنصر', actionLabel: 'استرجاع تلقائي',
            escalationNote: 'المستوى 3 من 7',
            restoredChannels: [
                { mention: '<#111>', name: 'general', type: 'text' },
                { mention: '<#222>', name: 'lobby', type: 'voice' },
            ],
            failedNames: ['fortnite (error)'],
            extraFacts: ['عدد المخالفات الكلي: 3'],
        }, true);
        for (const token of ['العضو: <@777>', 'الحدث: استرجاع تلقائي (Auto Restore)', 'الإجراء: استرجاع تلقائي — المستوى 3 من 7', '<#111> general (text)', '<#222> lobby (voice)', 'تعذر استرجاع: fortnite (error)', 'عدد المخالفات الكلي: 3']) {
            assert.ok(block.includes(token), `facts block missing: ${token}`);
        }
        assert.ok(!/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(block));
    });

    // ── generateSecurityLog: short narrative only ──
    await test('generateSecurityLog: narrator told NOT to print data (code prints facts)', async () => {
        axiosMode = 'ok'; axiosCalls.length = 0;
        const text = await I.generateSecurityLog({
            event: 'Auto Restore', userMention: '<@42>', lang: 'en', isAr: false, guildName: 'G',
            reason: 'channels deleted', actionLabel: 'automatic restore',
            restoredChannels: [{ mention: '<#200>', name: 'x', type: 'text' }],
            escalationNote: 'Punishment level 3 of 7',
        });
        assert.strictEqual(text, 'AI_OK generated response');
        const sys = axiosCalls[0].body.messages[0].content;
        assert.match(sys, /facts block/);
        assert.match(sys, /NEVER print mention strings/);
        assert.match(sys, /English/);
        const user = axiosCalls[0].body.messages[1].content;
        assert.match(user, /event: Auto Restore/);
        assert.match(user, /actor: <@42>/);
    });
    await test('generateSecurityLog: AI down → empty narrative (facts block carries everything)', async () => {
        axiosMode = 'fail';
        const text = await I.generateSecurityLog({ event: 'x', lang: 'ar', isAr: true, guildName: 'G', reason: 'y', actionLabel: 'z' });
        assert.strictEqual(text, '');
        axiosMode = 'ok';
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
    await test('sendSecurityLog: EVEN with AI up, facts block guarantees mentions/details', async () => {
        axiosMode = 'ok'; axiosReply = 'Incident handled by the security team.'; // narrative that contains NO mentions
        const { guild, sent } = makeLogGuild('logchan');
        await I.sendSecurityLog(guild, { logChannelId: 'logchan' }, {
            event: 'استرجاع تلقائي (Auto Restore)', userId: '111222333444555666', language: 'ar',
            reason: 'حذف 2 عنصر', actionLabel: 'استرجاع تلقائي',
            escalationNote: 'المستوى 3 من 7 على سلم العقوبات',
            restoredChannels: [
                { mention: '<#444>', name: 'general', type: 'text' },
                { mention: '<#555>', name: 'lobby', type: 'voice' },
            ],
            extraFacts: ['عدد المخالفات الكلي: 3', 'عمر الحساب: 40 يوم'],
        });
        assert.strictEqual(sent.length, 1);
        const c = sent[0].content;
        // narrative first, facts after
        assert.ok(c.startsWith('Incident handled by the security team.'));
        for (const token of ['العضو: <@111222333444555666>', 'الحدث: استرجاع تلقائي (Auto Restore)', 'السبب: حذف 2 عنصر', 'الإجراء: استرجاع تلقائي — المستوى 3 من 7', 'تم استرجاع تلقائياً: <#444> general (text)، <#555> lobby (voice)', 'عدد المخالفات الكلي: 3', 'عمر الحساب: 40 يوم']) {
            assert.ok(c.includes(token), `guaranteed detail missing: ${token}`);
        }
        const row = sent[0].components[0].toJSON();
        assert.strictEqual(row.components[0].url, 'https://discord.com/users/111222333444555666');
        axiosReply = null;
    });
    await test('sendSecurityLog: AI down → pure facts block, still complete + profile button', async () => {
        axiosMode = 'fail';
        const { guild, sent } = makeLogGuild('logchan');
        await I.sendSecurityLog(guild, { logChannelId: 'logchan' }, {
            event: 'مخالفة في الرسائل', userId: '111222333444555666', language: 'ar',
            reason: 'سبام', actionLabel: 'إسكات مؤقت لمدة 10 دقيقة',
            channelMentions: ['<#555>'],
            extraFacts: ['عدد المخالفات الكلي: 1'],
            content: 'hello hello hello',
        });
        const c = sent[0].content;
        for (const token of ['العضو: <@111222333444555666>', 'المكان: <#555>', 'الإجراء: إسكات مؤقت لمدة 10 دقيقة', 'عدد المخالفات الكلي: 1', 'الرسالة: "hello hello hello"']) {
            assert.ok(c.includes(token), `facts missing: ${token}`);
        }
        assert.strictEqual(sent[0].embeds, undefined, 'no embeds');
    });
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
        assert.ok(sent[0].content.includes('<#new1> general (text)'), `mention+name+type line, got: ${sent[0].content}`);
        assert.ok(sent[0].content.includes('<#new2> lobby (voice)'));
        assert.ok(sent[0].content.includes('العضو: <@777>'));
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
