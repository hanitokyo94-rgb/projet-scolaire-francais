'use strict';
// ─── scripts/test-agent-sanitize.cjs ─────────────────────────────────────────
// Regression tests for the AI agent safety overhaul:
//   1. ai-sanitize: mass-mention neutralization, repeated-line collapse,
//      provider-error detection, full sanitize pass.
//   2. notice-cooldown: credits/limit notices fire once per window.
//   3. message.handler: credit/limit gate sits AFTER the response gate.
//   4. Client-level allowedMentions = users-only (hard no-mass-mention layer).
//   5. Prompts carry the communication_safety block (free + pro/max + owner).
// Run: node scripts/test-agent-sanitize.cjs

const assert = require('assert');
const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e.message });
    console.error(`  ✗ ${name}\n    ${e.message}`);
  }
}

// Bot code is CommonJS under a package.json with type:module — require via
// absolute path works because these files use module.exports directly.
const BOT = path.join(__dirname, '..', 'discord_bot');
const sanitize = require(path.join(BOT, 'utils', 'ai-sanitize.js'));
const notices = require(path.join(BOT, 'utils', 'notice-cooldown.js'));

console.log('\n── ai-sanitize · neutralizeMassMentions ──');

test('plain @everyone / @here (any casing) neutralized with a dot', () => {
  assert.strictEqual(sanitize.neutralizeMassMentions('hi @everyone'), 'hi @.everyone');
  assert.strictEqual(sanitize.neutralizeMassMentions('hi @EVERYONE'), 'hi @.everyone');
  assert.strictEqual(sanitize.neutralizeMassMentions('hi @Here'), 'hi @.here');
  assert.strictEqual(sanitize.neutralizeMassMentions('@HERE @everyone'), '@.here @.everyone');
});

test('spaced / zero-width disguised mentions also neutralized', () => {
  assert.strictEqual(sanitize.neutralizeMassMentions('hi @ everyone'), 'hi @.everyone');
  assert.strictEqual(sanitize.neutralizeMassMentions('\u200b@everyone'), '\u200b@.everyone');
  assert.strictEqual(sanitize.neutralizeMassMentions('@\u200beveryone'), '@.everyone');
  assert.strictEqual(sanitize.neutralizeMassMentions('@ here'), '@.here');
});

test('specific user mentions stay untouched', () => {
  assert.strictEqual(sanitize.neutralizeMassMentions('ping <@123> and <@!456> now'), 'ping <@123> and <@!456> now');
  assert.strictEqual(sanitize.neutralizeMassMentions('welcome <@987654321>'), 'welcome <@987654321>');
});

test('normal words containing "here" are NOT touched', () => {
  assert.strictEqual(sanitize.neutralizeMassMentions('come here please'), 'come here please');
  assert.strictEqual(sanitize.neutralizeMassMentions('there and everywhere'), 'there and everywhere');
});

console.log('\n── ai-sanitize · collapseRepeatedLines ──');

test('walls of identical lines collapse to 2', () => {
  const wall = Array.from({ length: 50 }, () => 'spam line').join('\n');
  const out = sanitize.collapseRepeatedLines(wall);
  const count = out.split('\n').filter((l) => l === 'spam line').length;
  assert.strictEqual(count, 2);
});

test('distinct consecutive lines are preserved', () => {
  const text = 'a\nb\nc\na\nb';
  assert.strictEqual(sanitize.collapseRepeatedLines(text), text);
});

test('run of 3+ identical lines keeps exactly 2', () => {
  assert.strictEqual(sanitize.collapseRepeatedLines('x\nx\nx\nx\ny'), 'x\nx\ny');
});

test('blank line resets the run', () => {
  assert.strictEqual(sanitize.collapseRepeatedLines('a\n\na\nb'), 'a\n\na\nb');
});

console.log('\n── ai-sanitize · looksLikeProviderError ──');

test('505 no have credits (the exact reported message) detected', () => {
  const msg = '505 no have credits\nSee that on the documents page.\n-# For more details, please visit the page [Expired balance](https://droxbot.online/docs/errors#err-505)';
  assert.strictEqual(sanitize.looksLikeProviderError(msg), true);
});

test('other provider error signatures detected', () => {
  assert.strictEqual(sanitize.looksLikeProviderError('{"error":"model_not_found"}'), true);
  assert.strictEqual(sanitize.looksLikeProviderError('401 Unauthorized'), true);
  assert.strictEqual(sanitize.looksLikeProviderError('Insufficient balance'), true);
  assert.strictEqual(sanitize.looksLikeProviderError('Rate limit exceeded, try again'), true);
});

test('normal replies and innocent numbers are NOT flagged', () => {
  assert.strictEqual(sanitize.looksLikeProviderError('مرحبا! كيف أقدر أساعدك اليوم؟'), false);
  assert.strictEqual(sanitize.looksLikeProviderError('444 is just a number'), false);
  assert.strictEqual(sanitize.looksLikeProviderError('The HTTP status 201 means created.'), false);
  assert.strictEqual(sanitize.looksLikeProviderError(''), false);
  assert.strictEqual(sanitize.looksLikeProviderError(null), false);
});

console.log('\n── ai-sanitize · sanitizeAIReply end-to-end ──');

test('mass mention + repeat wall + length cap in one pass', () => {
  const wall = ['@Everyone', ...Array.from({ length: 30 }, () => 'hi'), 'end'].join('\n');
  const out = sanitize.sanitizeAIReply(wall);
  assert.ok(!/@everyone/i.test(out), 'mass mention must be neutralized');
  assert.ok(out.includes('@.everyone'), 'neutralized form present');
  const hiCount = out.split('\n').filter((l) => l === 'hi').length;
  assert.strictEqual(hiCount, 2, 'repeat wall collapsed to 2');
});

test('length hard cap keeps output under Discord limits', () => {
  const long = 'x'.repeat(5000);
  const out = sanitize.sanitizeAIReply(long);
  assert.ok(out.length <= sanitize.MAX_REPLY_CHARS + 2, `len=${out.length}`);
});

test('non-string / empty input passes through safely', () => {
  assert.strictEqual(sanitize.sanitizeAIReply(''), '');
  assert.strictEqual(sanitize.sanitizeAIReply(null), null);
});

console.log('\n── notice-cooldown ──');

test('first notice allowed, immediate repeat blocked', () => {
  notices.resetNoticeCooldowns();
  assert.strictEqual(notices.shouldSendNotice('credits:g1'), true);
  assert.strictEqual(notices.shouldSendNotice('credits:g1'), false);
  assert.strictEqual(notices.shouldSendNotice('credits:g2'), true, 'different key unaffected');
});

test('window expiry re-arms the notice', () => {
  notices.resetNoticeCooldowns();
  assert.strictEqual(notices.shouldSendNotice('dailylimit:g1', 30), true);
  assert.strictEqual(notices.shouldSendNotice('dailylimit:g1', 30), false);
  const synced = (() => {
    // wait past the tiny window
    const until = Date.now() + 40;
    while (Date.now() < until) { /* busy */ }
    return true;
  })();
  assert.ok(synced);
  assert.strictEqual(notices.shouldSendNotice('dailylimit:g1', 30), true);
});

console.log('\n── message.handler · gate ordering (structural regression) ──');

test('credit/limit gate is placed AFTER the response gate', () => {
  const src = fs.readFileSync(path.join(BOT, 'handlers', 'message.handler.js'), 'utf8');
  const responseGate = src.indexOf("if (!shouldRespond) return;");
  const creditGate = src.indexOf("shouldSendNotice(`credits:");
  const limitGate = src.indexOf("dailylimit:");
  assert.ok(responseGate > -1, 'response gate missing');
  assert.ok(creditGate > -1, 'credit gate missing');
  assert.ok(limitGate > -1, 'limit gate missing');
  assert.ok(creditGate > responseGate, 'credit gate must run only after the response gate');
  assert.ok(limitGate > responseGate, 'limit gate must run only after the response gate');
  // The old pre-gate (replies before shouldRespond) must be gone:
  assert.strictEqual(
    src.indexOf("aiCreditsExhaustedMessage()") < responseGate,
    false,
    'no credits reply may appear before the response gate',
  );
});

test('empty channel/nickname configs fall back to mention mode', () => {
  const src = fs.readFileSync(path.join(BOT, 'handlers', 'message.handler.js'), 'utf8');
  assert.ok(src.includes("if (!cfgChannel && !isReplyToBot) shouldRespond = message.mentions.users.has(client.user.id);"),
    'channel-mode empty fallback missing');
  assert.ok(src.includes("if (!trigger && !isReplyToBot) shouldRespond = message.mentions.users.has(client.user.id);"),
    'nickname-mode empty fallback missing');
});

console.log('\n── Client-level hard no-mass-mention layer ──');

test('Discord Client options pin allowedMentions to users-only', () => {
  const src = fs.readFileSync(path.join(BOT, 'index.js'), 'utf8');
  const m = src.match(/allowedMentions:\s*\{[^}]*\}/);
  assert.ok(m, 'allowedMentions option missing from Client constructor');
  assert.ok(m[0].includes("parse: ['users']"), 'parse must be users-only');
  assert.ok(!m[0].includes('everyone') || m[0].includes('@.everyone'), 'must not allow everyone');
});

console.log('\n── Prompt hardening (communication_safety) ──');

test('pro/max system prompt carries the safety block', () => {
  const src = fs.readFileSync(path.join(BOT, 'prompts', 'system.js'), 'utf8');
  assert.ok(src.includes('<communication_safety>'), 'block missing');
  assert.ok(/Rule B[^\n]*mass mentions/i.test(src), 'mass-mention rule missing');
  assert.ok(/Rule A[^\n]*mass-repeat/i.test(src), 'anti-repeat rule missing');
  assert.ok(src.includes('@.everyone'), 'neutralized form documented');
});

test('free chat prompt carries the safety block', () => {
  const src = fs.readFileSync(path.join(BOT, 'prompts', 'chat.js'), 'utf8');
  assert.ok(src.includes('<communication_safety>'), 'block missing');
  assert.ok(src.includes('</communication_safety>'), 'block not closed');
});

test('owner DM prompt carries the safety block (even owner cannot override)', () => {
  const src = fs.readFileSync(path.join(BOT, 'prompts', 'owner-dm.js'), 'utf8');
  assert.ok(src.includes('<communication_safety>'), 'block missing');
  assert.ok(/even on the owner's request/i.test(src), 'owner-override refusal missing');
});

console.log('\n── agent-loop · friendly provider errors ──');

test('connection errors return a friendly message, not a raw dump', () => {
  const src = fs.readFileSync(path.join(BOT, 'core', 'agent-loop.js'), 'utf8');
  assert.ok(!src.includes('حدث خطأ في الاتصال بالنموذج: ${err.message}'), 'raw err.message still surfaced');
  assert.ok(src.includes('مشكلة تقنية بسيطة'), 'friendly message missing');
});

test('ai.service discards provider-error model output instead of replying with it', () => {
  const src = fs.readFileSync(path.join(BOT, 'services', 'ai.service.js'), 'utf8');
  assert.ok(src.includes('looksLikeProviderError(msg.content)'), 'detection not wired into model loop');
  assert.ok(src.includes("provider-error content from"), 'skip path missing');
});

console.log(`\n════════════════════════════════════════`);
console.log(`RESULT: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f.name}: ${f.error}`);
  process.exit(1);
}
