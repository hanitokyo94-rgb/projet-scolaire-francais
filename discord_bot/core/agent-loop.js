'use strict';

/**
 * FLYT Agentic ReAct Loop
 * ──────────────────────────────────────────────────────────────────────────
 * نظام ReAct (Reason + Act): الـ AI ينفذ أداة، يرى النتيجة، يقرر الخطوة التالية.
 *
 * Flow:
 *   1. AI يفكر ويختار أداة
 *   2. النظام ينفذ الأداة
 *   3. النتيجة ترجع للـ AI
 *   4. AI يقرر: هل انتهت المهمة؟ أم يستدعي أداة أخرى؟
 *   5. تكرار حتى الرد النهائي أو MAX_ITERATIONS
 */

const MAX_ITERATIONS = 8;
const SEARCH_ACTION = 'search_tools';
const { neutralizeMassMentions } = require('../utils/ai-sanitize');

// ─────────────────────────────────────────────────────────────────────────────
// Utility — Parser
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Removes tool call syntax from AI content, returning only human-readable text.
 * @param {string} content
 * @returns {string}
 */
function stripToolSyntax(content) {
  if (!content) return '';
  return content
    .replace(/\[\w+(?::\s*[^\]]*)?\]/g, '')
    .replace(/(?:```json\s*)?\{[\s\S]*?"action"\s*:\s*"\w+"[\s\S]*?\}(?:\s*```)?/g, '')
    .trim();
}

/**
 * Parses all tool calls from AI content.
 * Supports: [action_name: param1=val1, param2="val2"] and JSON fallback.
 * @param {string} aiContent
 * @returns {Array<{ action: string, params: Object, raw: string }>}
 */
function parseToolCalls(aiContent) {
  if (!aiContent) return [];
  const calls = [];

  // ── Bracket syntax ───────────────────────────────────────────────────────
  const bracketRegex = /\[(\w+)(?::\s*([^\]]*))?\]/g;
  let m;
  while ((m = bracketRegex.exec(aiContent)) !== null) {
    const params = {};
    // Match both quoted values param="value with spaces" and unquoted param=value
    const paramRegex = /(\w+)\s*=\s*(?:"([^"]*)"|((?:[^,\]"\\]|\\.)*))/g;
    let pm;
    if (m[2]) {
      while ((pm = paramRegex.exec(m[2])) !== null) {
        const key = pm[1].trim();
        const val = (pm[2] !== undefined ? pm[2] : pm[3]).trim();
        if (key) params[key] = val;
      }
    }
    calls.push({ action: m[1], params, raw: m[0] });
  }

  // ── JSON fallback (for models that output JSON instead of brackets) ───────
  if (calls.length === 0) {
    const jsonRegex = /(?:```json\s*)?\{[\s\S]*?"action"\s*:\s*"(\w+)"[\s\S]*?\}(?:\s*```)?/g;
    while ((m = jsonRegex.exec(aiContent)) !== null) {
      try {
        const start = m[0].indexOf('{');
        const end = m[0].lastIndexOf('}') + 1;
        const obj = JSON.parse(m[0].slice(start, end));
        const { action, ...params } = obj;
        if (action) calls.push({ action, params, raw: m[0] });
      } catch { /* invalid JSON — skip */ }
    }
  }

  return calls;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function buildParamStr(params) {
  return Object.entries(params || {}).map(([k, v]) => `${k}=${v}`).join(', ');
}

async function safeUpdateStatus(statusMsg, text) {
  if (!statusMsg || !text) return;
  try { await statusMsg.edit(text); } catch { /* message may have been deleted */ }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Loop
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Runs the ReAct agentic loop.
 *
 * @param {Object} opts
 * @param {Array}  opts.history         - Conversation history (userMsg included, no first AI response yet)
 * @param {Object} opts.message         - Discord Message object
 * @param {string} opts.plan            - Subscription plan: 'free' | 'PRO' | 'MAX'
 * @param {string} opts.language        - Response language code
 * @param {Object} [opts.statusMsg]     - Discord Message to edit with progress updates (nullable)
 * @param {string} [opts.firstAIContent]- First AI response already obtained (to avoid extra API call)
 *
 * @returns {Promise<{ finalContent: string, history: Array, report: Object|null }>}
 */
async function runAgentLoop({ history, message, plan, language, statusMsg = null, firstAIContent = null }) {
  const { askAI } = require('../services/ai.service');
  const { searchTools } = require('../tools/tool-registry');
  const InfrastructureExecutor = require('./executor');

  const loopHistory = [...history];   // working copy — we'll push to this
  let iteration = 0;
  let lastReport = null;
  const executed = [];                // accumulated tool outcomes across ALL iterations
  let pendingContent = firstAIContent; // Iteration 1 uses this if provided

  // ─── Loop ─────────────────────────────────────────────────────────────────
  while (iteration < MAX_ITERATIONS) {
    iteration++;
    console.log(`[AgentLoop] ── Iteration ${iteration}/${MAX_ITERATIONS} ──`);

    // ── Step 1: Get AI response ──────────────────────────────────────────────
    let aiContent;
    if (pendingContent !== null) {
      aiContent = pendingContent;
      pendingContent = null; // only use once
      console.log(`[AgentLoop] Using pre-fetched response (${aiContent.length} chars)`);
    } else {
      try {
        const aiMsg = await askAI(loopHistory, message, plan, language);
        aiContent = aiMsg?.content || '';
      } catch (err) {
        const { isInsufficientCreditsError } = require('../services/pricing.service');
        if (isInsufficientCreditsError(err)) {
          // Credit drained mid-task (e.g. iteration 4/8). Stop gracefully with a
          // recharge message instead of the generic connection-error text.
          console.warn(`[AgentLoop] Out of credits at iteration ${iteration}; stopping.`);
          return {
            finalContent: require('../lib/error-notes').aiCreditsExhaustedMessage(),
            history: loopHistory,
            report: lastReport,
            executed,
          };
        }
        console.error(`[AgentLoop] askAI error at iteration ${iteration}:`, err.message);
        // Friendly message only — raw provider/connection errors (HTTP codes,
        // axios dumps) must never reach the chat. Details live in the console.
        const isAr = String(language || 'ar').toLowerCase().startsWith('ar');
        return {
          finalContent: isAr
            ? '⚠️ صارت مشكلة تقنية بسيطة أثناء التفكير. جرب مرة ثانية بعد شوي.'
            : '⚠️ I hit a small technical hiccup while thinking. Please try again in a moment.',
          history: loopHistory,
          report: lastReport,
          executed,
        };
      }
    }

    // ── Step 2: Parse tool calls ─────────────────────────────────────────────
    const toolCalls = parseToolCalls(aiContent);
    const textPart = stripToolSyntax(aiContent);

    console.log(`[AgentLoop] Detected ${toolCalls.length} tool call(s): ${toolCalls.map(t => t.action).join(', ') || 'none'}`);

    // ── Step 3: No tools → Final response ───────────────────────────────────
    if (toolCalls.length === 0) {
      loopHistory.push({ role: 'assistant', content: aiContent });
      console.log(`[AgentLoop] Final response at iteration ${iteration}`);
      return { finalContent: aiContent, history: loopHistory, report: lastReport, executed };
    }

    // ── Step 3.5: Agent self-defense tags (internal mute system) ─────────────
    // [agent_mute]/[agent_unmute] are NOT executor actions — apply them here
    // and remove them from the plan so the executor never sees them.
    const defenseCalls = toolCalls.filter(t => t.action === 'agent_mute' || t.action === 'agent_unmute');
    if (defenseCalls.length > 0) {
      const { applyMute, removeMute, isMuted } = require('../utils/agent-defense');
      const isGuildOwner = message.guild && message.author.id === message.guild.ownerId;
      const lines = [];
      for (const call of defenseCalls) {
        const target = String(call.params.userId || call.params.user || '').replace(/[<@!>]/g, '');
        if (call.action === 'agent_mute') {
          if (!message.guild || !/^\d{5,}$/.test(target)) { lines.push('❌ agent_mute → invalid or missing userId'); continue; }
          if (target === message.guild.ownerId) { lines.push(`❌ agent_mute(${target}) → the server owner is immune`); continue; }
          if (isMuted(message.guild.id, target)) { lines.push(`⚠️ agent_mute(${target}) → already muted`); continue; }
          const r = applyMute(message.guild.id, target, call.params.duration, call.params.reason || 'قلة احترام');
          lines.push(`✅ agent_mute(${target}) → muted from talking to the agent for ${r.minutes}m`);
          executed.push({ action: 'agent_mute', params: { userId: target, duration: r.minutes }, status: 'success', detail: `internal mute ${r.minutes}m` });
        } else {
          if (!isGuildOwner) { lines.push(`❌ agent_unmute(${target}) → only the server owner may forgive`); continue; }
          const ok = removeMute(message.guild.id, target);
          lines.push(ok ? `✅ agent_unmute(${target}) → forgiven, can talk to the agent again` : `⚠️ agent_unmute(${target}) → was not muted`);
          executed.push({ action: 'agent_unmute', params: { userId: target }, status: ok ? 'success' : 'failed', detail: ok ? 'forgiven' : 'was not muted' });
        }
      }
      const remainingCalls = toolCalls.filter(t => t.action !== 'agent_mute' && t.action !== 'agent_unmute');
      loopHistory.push({ role: 'assistant', content: aiContent });
      loopHistory.push({
        role: 'user',
        content: [
          `[TOOL_RESULTS] defense`,
          ...lines,
          `[/TOOL_RESULTS]`,
          remainingCalls.length
            ? 'Continue with the remaining task.'
            : 'Give the final short reply to the user now.',
        ].join('\n'),
      });
      if (remainingCalls.length === 0) continue;
      toolCalls.length = 0;
      toolCalls.push(...remainingCalls);
    }

    // ── Step 4: Handle search_tools ─────────────────────────────────────────
    const searchCall = toolCalls.find(t => t.action === SEARCH_ACTION);
    if (searchCall) {
      const query = searchCall.params.query
        || searchCall.params.category
        || searchCall.params.q
        || '';
      console.log(`[AgentLoop] search_tools("${query}")`);

      const searchResult = searchTools(query);
      await safeUpdateStatus(
        statusMsg,
        `${neutralizeMassMentions(textPart) || '<a:loading_tik:1519369614067499160> جاري البحث...'}\n-# 🔍 searching tools for: ${query}`
      );

      // Feed results back to AI
      loopHistory.push({ role: 'assistant', content: aiContent });
      loopHistory.push({
        role: 'user',
        content: [
          `[TOOL_RESULT: search_tools(query=${query})]`,
          searchResult,
          `[/TOOL_RESULT]`,
          `Now use the appropriate tools from the results above to complete the user's request.`,
          `Do NOT call search_tools again unless you need a completely different category.`
        ].join('\n'),
      });
      continue; // Back to AI
    }

    // ── Step 5: Execute regular tools ───────────────────────────────────────
    const regularCalls = toolCalls.filter(t => t.action !== SEARCH_ACTION);
    if (regularCalls.length === 0) {
      // Edge case: no regular tools left
      loopHistory.push({ role: 'assistant', content: aiContent });
      return { finalContent: aiContent, history: loopHistory, report: lastReport, executed };
    }

    // Update progress indicator (aggregate duplicate actions with a counter)
    const actionCounts = new Map();
    for (const c of regularCalls) {
      const label = (c.action || '').replace(/_/g, ' ');
      actionCounts.set(label, (actionCounts.get(label) || 0) + 1);
    }
    const actionLabel = Array.from(actionCounts.entries())
      .map(([name, count]) => (count > 1 ? `${name} (x${count})` : name))
      .join(' + ');

    await safeUpdateStatus(
      statusMsg,
      `${textPart ? neutralizeMassMentions(textPart) + '\n' : ''}-# <a:loading_tik:1519369614067499160> executing: ${actionLabel}...`
    );

    // Build executor plan
    const plan_steps = regularCalls.map((c, i) => ({
      id: `loop${iteration}_s${i + 1}`,
      action: c.action,
      params: c.params,
    }));

    // Execute
    let report = null;
    let resultText = '';

    try {
      const executor = new InfrastructureExecutor(message, message.client);
      report = await executor.execute({ plan: plan_steps, mode: 'agent' });
      lastReport = report;

      const successCount = report.steps.filter(s => s.status === 'success').length;
      const allOk = successCount === report.steps.length;

      // Build result text for AI + accumulate structured outcomes
      const resultLines = report.steps.map((step, i) => {
        const call = regularCalls[i];
        const ok = step.status === 'success';
        const ps = buildParamStr(call?.params);
        const outcome = step.result || step.error || (ok ? 'done' : 'unknown error');
        executed.push({
          action: call?.action || step.id,
          params: call?.params || {},
          status: ok ? 'success' : 'failed',
          detail: typeof outcome === 'string' ? outcome.slice(0, 300) : String(outcome).slice(0, 300),
        });
        return `${ok ? '✅' : '❌'} ${call?.action}(${ps}) → ${outcome}`;
      });

      resultText = [
        `[TOOL_RESULTS] ${successCount}/${report.steps.length} succeeded`,
        ...resultLines,
        `[/TOOL_RESULTS]`,
        allOk
          ? `All done. If the task is fully complete, give a brief final confirmation to the user in Arabic. If more steps are needed, continue.`
          : `Some steps failed. Review and decide: retry, use alternative approach, or inform the user.`,
      ].join('\n');

      console.log(`[AgentLoop] Executed ${successCount}/${report.steps.length} successfully`);

    } catch (err) {
      console.error(`[AgentLoop] Executor error at iteration ${iteration}:`, err.message);
      for (const c of regularCalls) {
        executed.push({ action: c.action, params: c.params || {}, status: 'failed', detail: err.message?.slice(0, 300) || 'error' });
      }
      resultText = [
        `[TOOL_RESULTS] 0/${regularCalls.length} succeeded`,
        `❌ ${regularCalls.map(c => c.action).join('+')} → Error: ${err.message}`,
        `[/TOOL_RESULTS]`,
        `Execution threw an error. Inform the user or try a different approach.`,
      ].join('\n');
    }

    // Push this iteration to history
    loopHistory.push({ role: 'assistant', content: aiContent });
    loopHistory.push({ role: 'user', content: resultText });

  } // end while

  // ── Max iterations reached ───────────────────────────────────────────────
  console.warn(`[AgentLoop] Max iterations (${MAX_ITERATIONS}) reached`);
  return {
    finalContent: '✅ تم تنفيذ المهام!',
    history: loopHistory,
    report: lastReport,
    executed,
  };
}

module.exports = { runAgentLoop, parseToolCalls, stripToolSyntax };
