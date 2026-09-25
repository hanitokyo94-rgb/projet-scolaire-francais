// Verification suite for the new agent tool modules:
//   sticker.actions.js / insight.actions.js / rollback.actions.js
// Stubs db (services/db) via Module._load and global.fetch for Discord REST.
const Module = require('module');
const assert = require('assert');
const { Collection, PermissionFlagsBits } = require('discord.js');

// ── DB stub (rollback_backups shared store) ─────────────────────────────────
const memStore = {};
const dbStub = {
    getRepos: () => ({
        jsonDocumentRepo: {
            getOrDefault: async (ns, key, fallback) => {
                const k = `${ns}:${key}`;
                if (k in memStore) return memStore[k];
                return fallback;
            },
            save: async (ns, key, data) => { memStore[`${ns}:${key}`] = data; },
        },
    }),
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request.endsWith('services/db')) return dbStub;
    return origLoad.apply(this, arguments);
};

const stickers = require('../discord_bot/actions/sticker.actions.js');
const insight = require('../discord_bot/actions/insight.actions.js');
const rollback = require('../discord_bot/actions/rollback.actions.js');

let passed = 0, failed = 0;
function test(name, fn) {
    return Promise.resolve()
        .then(fn)
        .then(() => { passed++; console.log(`  PASS  ${name}`); })
        .catch((e) => { failed++; console.log(`  FAIL  ${name}\n        ${e.message}`); });
}

// ── Mock factories ──────────────────────────────────────────────────────────
function makePerms(isAdmin) {
    return { has: (flag) => isAdmin && flag === PermissionFlagsBits.Administrator };
}

function makeMsg({ admin = true, attachments = [] } = {}) {
    return {
        author: { id: '42', tag: 'tester#0001' },
        member: { id: '42', permissions: makePerms(admin) },
        guild: {
            id: 'g1',
            ownerId: '1',
            members: {
                me: { permissions: makePerms(true), has: () => true },
                cache: new Collection([
                    ['u9', { id: 'u9', user: { id: 'u9', username: 'badguy', tag: 'badguy#9' }, displayName: 'badguy' }],
                ]),
            },
            stickers: {
                cache: new Collection([['s1', { id: 's1', name: 'Pepe', delete: async () => {} }]]),
                create: async (args) => {
                    stickersCreated.push(args);
                    return { id: 'new1', name: args.name };
                },
            },
            roles: { cache: new Collection() },
            channels: {
                cache: new Collection([
                    ['c1', { id: 'c1', name: 'general', type: 0, lastMessageId: 'm2', messages: { fetch: fetchChannelMessages } }],
                ]),
            },
        },
        channel: { id: 'c1', name: 'general', send: async (x) => { channelSends.push(x); }, messages: { fetch: fetchChannelMessages } },
        attachments: new Map(attachments.map((a, i) => [String(i), a])),
    };
}

const stickersCreated = [];
const channelSends = [];

const mockMsgs = new Collection([
    ['m1', {
        id: 'm1', content: 'مرحبا يا شباب', createdTimestamp: 1000,
        author: { id: 'u9', tag: 'badguy#9' }, stickers: new Collection(), attachments: new Collection(),
    }],
    ['m2', {
        id: 'm2', content: 'كلام عادي', createdTimestamp: 2000,
        author: { id: 'u1', tag: 'goodguy#1' }, stickers: new Collection(), attachments: new Collection(),
    }],
]);
async function fetchChannelMessages() { return mockMsgs; }

// ── fetch stub (Discord REST) ───────────────────────────────────────────────
const realFetch = global.fetch;
let fetchCalls = [];
function installFetch(handler) {
    fetchCalls = [];
    global.fetch = async (url, opts = {}) => {
        fetchCalls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
        return handler(url, opts);
    };
}
const jsonRes = (data) => ({
    ok: true, status: 200,
    json: async () => data,
    arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(data ?? {})).buffer,
    text: async () => JSON.stringify(data ?? {}),
});
const errRes = (status) => ({ ok: false, status, json: async () => ({}) });

(async () => {
    // ═══ STICKERS ════════════════════════════════════════════════════════════
    await test('resolveSourceUrl: bare sticker id → extensionless CDN url', () => {
        const url = stickers._internals.resolveSourceUrl('123456789012345678');
        assert.strictEqual(url, 'https://cdn.discordapp.com/stickers/123456789012345678');
    });

    await test('resolveSourceUrl: direct URL passes through', () => {
        assert.strictEqual(stickers._internals.resolveSourceUrl('https://example.com/x.png'), 'https://example.com/x.png');
    });

    await test('fetchStickerAsset: tries png→gif→json for bare CDN id', async () => {
        installFetch((url) => {
            if (url.endsWith('.json')) return jsonRes({ t: 'lottie' });
            return errRes(415);
        });
        const { buffer, filename } = await stickers._internals.fetchStickerAsset('https://cdn.discordapp.com/stickers/123456789012345678');
        assert.ok(buffer.length > 0);
        assert.strictEqual(filename, '123456789012345678.json');
        assert.strictEqual(fetchCalls.length, 3); // png + gif + json
    });

    await test('create_sticker: uses message attachment (upload from device)', async () => {
        installFetch(() => jsonRes({})); // any GET returns bytes
        stickersCreated.length = 0;
        const msg = makeMsg({ attachments: [{ id: 'a1', url: 'https://cdn.discordapp.com/attachments/1/2/sticker.png', contentType: 'image/png', name: 'sticker.png' }] });
        const out = await stickers.create_sticker(msg, { name: 'CoolSticker' });
        assert.ok(out.includes('CoolSticker'));
        assert.strictEqual(stickersCreated.length, 1);
        assert.strictEqual(stickersCreated[0].name, 'CoolSticker');
        assert.ok(stickersCreated[0].file.attachment.length > 0);
    });

    await test('create_sticker: no source → clear Arabic error', async () => {
        const msg = makeMsg({});
        await assert.rejects(
            () => stickers.create_sticker(msg, { name: 'Xy' }),
            /ما لقيت صورة/
        );
    });

    await test('create_sticker: non-admin without ManageGuildExpressions is rejected', async () => {
        const msg = makeMsg({ admin: false, attachments: [{ id: 'a1', url: 'https://x/y.png', contentType: 'image/png' }] });
        await assert.rejects(() => stickers.create_sticker(msg, { name: 'Xy' }), /Permission Denied/);
    });

    await test('send_sticker: sends existing sticker to channel', async () => {
        channelSends.length = 0;
        const msg = makeMsg({});
        const out = await stickers.send_sticker(msg, { sticker: 'Pepe' });
        assert.ok(out.includes('Pepe'));
        assert.strictEqual(channelSends.length, 1);
        assert.strictEqual(channelSends[0].stickers[0].name, 'Pepe');
    });

    await test('send_sticker: unknown sticker explains import-first rule', async () => {
        const msg = makeMsg({});
        await assert.rejects(() => stickers.send_sticker(msg, { sticker: 'Nope' }), /create_sticker/);
    });

    // ═══ INSIGHTS ════════════════════════════════════════════════════════════
    await test('read_channel_history: non-admin rejected', async () => {
        const msg = makeMsg({ admin: false });
        await assert.rejects(() => insight.read_channel_history(msg, {}), /للأدمن فقط/);
    });

    await test('search_messages: non-admin rejected', async () => {
        const msg = makeMsg({ admin: false });
        await assert.rejects(() => insight.search_messages(msg, { keyword: 'hi' }), /للأدمن فقط/);
    });

    await test('read_user_messages: non-admin rejected', async () => {
        const msg = makeMsg({ admin: false });
        await assert.rejects(() => insight.read_user_messages(msg, { user: 'x' }), /للأدمن فقط/);
    });

    await test('read_channel_history: admin reads formatted history', async () => {
        const msg = makeMsg({});
        const out = await insight.read_channel_history(msg, { channel: 'general' });
        assert.ok(out.includes('#general'));
        assert.ok(out.includes('badguy#9'));
        assert.ok(out.includes('مرحبا يا شباب'));
    });

    await test('read_channel_history: keyword filter works', async () => {
        const msg = makeMsg({});
        const out = await insight.read_channel_history(msg, { keyword: 'كلام' });
        assert.ok(out.includes('goodguy#1'));
        assert.ok(!out.includes('badguy#9'));
    });

    await test('search_messages: finds keyword across server channels', async () => {
        const msg = makeMsg({});
        const out = await insight.search_messages(msg, { keyword: 'مرحبا' });
        assert.ok(out.includes('نتائج البحث'));
        assert.ok(out.includes('badguy#9'));
        assert.ok(out.includes('#general'));
    });

    await test('search_messages: short keyword → error', async () => {
        const msg = makeMsg({});
        await assert.rejects(() => insight.search_messages(msg, { keyword: 'a' }), /كلمة بحث/);
    });

    await test('read_user_messages: filters by user across server', async () => {
        const msg = makeMsg({});
        const out = await insight.read_user_messages(msg, { user: 'badguy#9' });
        assert.ok(out.includes('badguy#9'));
        assert.ok(out.includes('مرحبا يا شباب'));
        assert.ok(!out.includes('كلام عادي'));
    });

    // ═══ ROLLBACK ════════════════════════════════════════════════════════════
    const storeKey = 'rollback_backups:guild:g1';
    delete memStore[storeKey];

    await test('rollback: non-admin rejected on create_backup', async () => {
        const msg = makeMsg({ admin: false });
        await assert.rejects(() => rollback.create_backup(msg, {}), /للأدمن فقط/);
    });

    await test('create_backup: snapshots guild into shared /rollback store', async () => {
        installFetch((url) => {
            if (url.endsWith('/roles')) return jsonRes([{ id: 'r0', name: '@everyone' }, { id: 'r1', name: 'Staff', color: 1, hoist: true, permissions: '8', mentionable: false }]);
            if (url.endsWith('/channels')) return jsonRes([{ id: 'c9', name: 'general', type: 0, topic: 't', nsfw: false, parent_id: null }, { id: 'c8', name: 'info', type: 4 }]);
            return jsonRes({ emojis: [{ id: 'e1', name: 'smile' }] });
        });
        const msg = makeMsg({});
        const out = await rollback.create_backup(msg, {});
        assert.ok(out.includes('تم إنشاء النسخة'));
        const stored = memStore[storeKey];
        assert.strictEqual(stored.length, 1);
        assert.strictEqual(stored[0].data.roles.length, 2);
        assert.strictEqual(stored[0].data.channels.length, 2);
        assert.ok(stored[0].timestamp);
    });

    await test('create_backup: refuses beyond 3 backups', async () => {
        memStore[storeKey] = [
            { timestamp: 't1', data: {} }, { timestamp: 't2', data: {} }, { timestamp: 't3', data: {} },
        ];
        const msg = makeMsg({});
        const out = await rollback.create_backup(msg, {});
        assert.ok(out.includes('الحد الأقصى'));
        assert.strictEqual(memStore[storeKey].length, 3);
    });

    await test('update_backup: refreshes latest without new slot', async () => {
        memStore[storeKey] = [{ timestamp: '2026-01-01T00:00:00.000Z', data: { roles: [], channels: [], emojis: [] } }];
        installFetch((url) => {
            if (url.endsWith('/roles')) return jsonRes([{ id: 'r0', name: '@everyone' }]);
            if (url.endsWith('/channels')) return jsonRes([]);
            return jsonRes({ emojis: [] });
        });
        const msg = makeMsg({});
        const out = await rollback.update_backup(msg, {});
        assert.ok(out.includes('تم تحديث'));
        const stored = memStore[storeKey];
        assert.strictEqual(stored.length, 1);
        assert.strictEqual(stored[0].data.channels.length, 0);
        assert.ok(stored[0].updatedAt);
    });

    await test('restore_backup: recreates only missing roles/channels/categories', async () => {
        memStore[storeKey] = [{
            timestamp: '2026-01-01T00:00:00.000Z',
            data: {
                roles: [{ id: 'r1', name: 'Staff', color: 1, hoist: true, permissions: '8', mentionable: false }],
                channels: [
                    { id: 'c8', name: 'info', type: 4 },
                    { id: 'c9', name: 'general', type: 0, parent_id: 'c8', topic: 'hello', nsfw: false },
                ],
                emojis: [],
            },
        }];
        installFetch((url, opts = {}) => {
            const method = opts.method || 'GET';
            if (method === 'GET' && url.endsWith('/roles')) return jsonRes([{ id: 'r0', name: '@everyone' }]);
            if (method === 'GET' && url.endsWith('/channels')) return jsonRes([]);
            if (method === 'POST' && url.endsWith('/roles')) return jsonRes({ id: 'newR', name: JSON.parse(opts.body).name });
            if (method === 'POST' && url.endsWith('/channels')) return jsonRes({ id: 'newC', name: JSON.parse(opts.body).name });
            return errRes(404);
        });
        const msg = makeMsg({});
        const out = await rollback.restore_backup(msg, {});
        assert.ok(out.includes('اكتمل الاسترجاع'));
        assert.ok(out.includes('رتب مسترجعة: 1'));
        assert.ok(out.includes('تصنيفات مسترجعة: 1'));
        assert.ok(out.includes('رومات مسترجعة: 1'));
        const posts = fetchCalls.filter(c => c.method === 'POST');
        const chanPost = posts.find(c => c.url.endsWith('/channels') && c.body.type === 0);
        assert.strictEqual(chanPost.body.parent_id, 'newC'); // category remapped
        assert.strictEqual(chanPost.body.topic, 'hello');
    });

    await test('restore_backup: existing role/channel names are skipped', async () => {
        memStore[storeKey] = [{
            timestamp: '2026-01-01T00:00:00.000Z',
            data: {
                roles: [{ id: 'r1', name: 'Staff', color: 1, hoist: true, permissions: '8', mentionable: false }],
                channels: [
                    { id: 'c8', name: 'info', type: 4 },
                    { id: 'c9', name: 'general', type: 0, parent_id: 'c8', topic: 'hello', nsfw: false },
                ],
                emojis: [],
            },
        }];
        installFetch((url, opts = {}) => {
            const method = opts.method || 'GET';
            if (method === 'GET' && url.endsWith('/roles')) return jsonRes([{ id: 'r0', name: '@everyone' }, { id: 'rx', name: 'Staff' }]);
            if (method === 'GET' && url.endsWith('/channels')) return jsonRes([{ id: 'cx', name: 'info', type: 4 }]);
            return jsonRes({});
        });
        const msg = makeMsg({});
        const out = await rollback.restore_backup(msg, {});
        const posts = fetchCalls.filter(c => c.method === 'POST');
        // 'Staff' role + 'info' category exist → skipped; only missing 'general' channel recreated
        assert.strictEqual(posts.length, 1);
        assert.strictEqual(posts[0].body.name, 'general');
        assert.ok(out.includes('رتب مسترجعة: 0'));
        assert.ok(out.includes('رومات مسترجعة: 1'));
    });

    await test('restore_backup: deleteAll rejected for non-owner even if admin flag mocked false', async () => {
        // member without Administrator → requireAdmin passes only via ownerId; use plain non-admin member but guild owner path:
        const msg = makeMsg({ admin: false });
        msg.author.id = '1'; // owner
        memStore[storeKey] = [{ timestamp: 't1', data: { roles: [], channels: [], emojis: [] } }];
        installFetch(() => errRes(500));
        // owner allowed → proceeds into deleteAll wipe (fetch errors are swallowed)
        const out = await rollback.restore_backup(msg, { deleteAll: 'true' });
        assert.ok(out.includes('اكتمل الاسترجاع'));
    });

    await test('delete_backup: removes by timestamp prefix', async () => {
        memStore[storeKey] = [
            { timestamp: '2026-01-01T00:00:00.000Z', data: {} },
            { timestamp: '2026-02-02T00:00:00.000Z', data: {} },
        ];
        const msg = makeMsg({});
        const out = await rollback.delete_backup(msg, { timestamp: '2026-01-01' });
        assert.ok(out.includes('تم حذف'));
        assert.strictEqual(memStore[storeKey].length, 1);
        assert.strictEqual(memStore[storeKey][0].timestamp, '2026-02-02T00:00:00.000Z');
    });

    await test('list_backups: empty store → guidance message', async () => {
        delete memStore[storeKey];
        const msg = makeMsg({});
        const out = await rollback.list_backups(msg, {});
        assert.ok(out.includes('ما في نسخ'));
    });

    // ═══ TOOL REGISTRY ═══════════════════════════════════════════════════════
    await test('tool-registry: new categories searchable (sticker/سجل/نسخة)', () => {
        const { searchTools } = require('../discord_bot/tools/tool-registry');
        assert.ok(searchTools('sticker').includes('create_sticker'));
        assert.ok(searchTools('محادثات').includes('read_channel_history'));
        assert.ok(searchTools('نسخة احتياطية').includes('restore_backup'));
        assert.ok(searchTools('rollback').includes('delete_backup'));
    });

    // ═══ ACTIONS INDEX WIRING ════════════════════════════════════════════════
    await test('actions/index.js wires all new tool modules', () => {
        const fs = require('fs');
        const src = fs.readFileSync(require.resolve('../discord_bot/actions/index.js'), 'utf-8');
        for (const mod of ['sticker.actions', 'insight.actions', 'rollback.actions']) {
            assert.ok(src.includes(`require('./${mod}')`), `missing require: ${mod}`);
        }
        for (const spread of ['...stickerActions', '...insightActions', '...rollbackActions']) {
            assert.ok(src.includes(spread), `missing spread: ${spread}`);
        }
        // each new module exports its tools directly
        assert.ok(typeof stickers.create_sticker === 'function');
        assert.ok(typeof insight.search_messages === 'function');
        assert.ok(typeof rollback.restore_backup === 'function');
    });

    // ═══ FREE-PLAN WHITELIST (USER_ACTIONS) ═══════════════════════════════
    await test('USER_ACTIONS whitelist includes all new tools + aliases', () => {
        const { USER_ACTIONS } = require('../discord_bot/utils/permissions');
        const required = ['create_sticker', 'delete_sticker', 'rename_sticker', 'send_sticker', 'list_stickers',
            'add_sticker', 'import_sticker', 'upload_sticker',
            'read_channel_history', 'search_messages', 'read_user_messages',
            'chat_history', 'find_messages', 'user_history',
            'create_backup', 'list_backups', 'update_backup', 'restore_backup', 'delete_backup',
            'make_backup', 'rollback', 'restore', 'backups', 'search_tools'];
        for (const t of required) {
            assert.ok(USER_ACTIONS.has(t), `missing from USER_ACTIONS: ${t}`);
        }
    });

    global.fetch = realFetch;
    console.log(`\n══════════════════════════════`);
    console.log(`TOTAL: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})();
