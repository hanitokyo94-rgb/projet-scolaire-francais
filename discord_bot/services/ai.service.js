const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { getRepos } = require('./db');
const { looksLikeProviderError, sanitizeAIReply } = require('../utils/ai-sanitize');
const Redis = require('ioredis');
const { config, MODEL, MODEL_TIMEOUT } = require('../config');
const { cleanAIResponse, trackUsage } = require('./usage.service');

function createAiRedis() {
  const rawUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  let isTls = false;
  let host = '';
  let effectiveUrl = rawUrl;

  try {
    const parsed = new URL(rawUrl);
    host = parsed.hostname;
    const isUpstash = host.toLowerCase().includes('upstash.io');
    const isRedisCloud =
      host.toLowerCase().includes('redislabs.com') ||
      host.toLowerCase().includes('redis.cache.windows.net');
    const querySsl =
      parsed.searchParams.get('ssl') === 'true' ||
      parsed.searchParams.get('tls') === 'true';
    const envTls =
      process.env.REDIS_TLS === 'true' || process.env.REDIS_USE_TLS === 'true';
    const isPort6380 = parsed.port === '6380';

    if (
      parsed.protocol === 'rediss:' ||
      isUpstash ||
      isRedisCloud ||
      querySsl ||
      envTls ||
      isPort6380
    ) {
      isTls = true;
      if (parsed.protocol === 'redis:') {
        effectiveUrl = 'rediss://' + rawUrl.slice('redis://'.length);
      }
    }
  } catch (e) {
    if (
      rawUrl.startsWith('rediss://') ||
      rawUrl.includes('upstash.io') ||
      process.env.REDIS_TLS === 'true'
    ) {
      isTls = true;
    }
  }

  const options = {
    enableAutoPipelining: true,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
    retryStrategy: (times) => Math.min(times * 150, 5000),
    keepAlive: 10000,
    family: 0,
    lazyConnect: true,
  };

  if (isTls) {
    const rejectUnauthorized = process.env.REDIS_REJECT_UNAUTHORIZED === 'true';
    options.tls = {
      rejectUnauthorized,
      ...(host ? { servername: host } : {}),
    };
  }

  const client = new Redis(effectiveUrl, options);
  client.on('error', (err) => {
    console.error('[AI Service Redis] Error:', err.message);
  });
  return client;
}

const redis = createAiRedis();

const LANGUAGE_INSTRUCTIONS = {
  'ar': 'يجب أن ترد دائماً باللغة العربية الفصحى.',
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
  'en': 'You must always respond in English.',
  'fr': 'Tu dois toujours répondre en français.',
  'es': 'Debes responder siempre en español.',
  'de': 'Du musst immer auf Deutsch antworten.',
  'it': 'Devi sempre rispondere in italiano.',
  'pt': 'Você deve sempre responder em português.',
  'pt-BR': 'Você deve sempre responder em português brasileiro.',
  'ru': 'Ты должен всегда отвечать на русском языке.',
  'zh': '你必须始终用简体中文回答。',
  'zh-TW': '你必須始終用繁體中文回答。',
  'ja': '常に日本語で返答してください。',
  'ko': '항상 한국어로 대답해야 합니다.',
  'tr': 'Her zaman Türkçe yanıt vermelisin.',
  'fa': 'باید همیشه به فارسی پاسخ دهی.',
  'hi': 'आपको हमेशा हिंदी में जवाब देना चाहिए।',
  'ur': 'آپ کو ہمیشہ اردو میں جواب دینا چاہیے۔',
  'bn': 'আপনাকে সবসময় বাংলায় উত্তর দিতে হবে।',
  'id': 'Kamu harus selalu menjawab dalam Bahasa Indonesia.',
  'ms': 'Kamu mesti selalu menjawab dalam Bahasa Melayu.',
  'nl': 'Je moet altijd in het Nederlands antwoorden.',
  'pl': 'Zawsze musisz odpowiadać po polsku.',
  'sv': 'Du måste alltid svara på svenska.',
  'no': 'Du må alltid svare på norsk.',
  'da': 'Du skal altid svare på dansk.',
  'fi': 'Sinun täytyy aina vastata suomeksi.',
  'el': 'Πρέπει πάντα να απαντάς στα ελληνικά.',
  'he': 'עליך תמיד לענות בעברית.',
  'ro': 'Trebuie să răspunzi întotdeauna în română.',
  'cs': 'Musíš vždy odpovídat česky.',
  'hu': 'Mindig magyarul kell válaszolnod.',
  'th': 'คุณต้องตอบเป็นภาษาไทยเสมอ',
  'vi': 'Bạn phải luôn trả lời bằng tiếng Việt.',
  'uk': 'Ти повинен завжди відповідати українською мовою.',
  'sw': 'Lazima daima ujibu kwa Kiswahili.',
  'ku': 'Divê tu her dem bi Kurdî (Kurmancî) bersiv bidî.',
  'ku-CKB': 'دەبێت هەمیشە بە کوردی (سۆرانی) وەڵام بدەیتەوە.',
};

const CHAR_PERSONALITY_PROMPTS = {
  friendly: "You are a warm, friendly, and supportive AI assistant. Always greet users enthusiastically, use encouraging language, and be empathetic. Use emojis occasionally to express emotions. Make users feel welcome and valued.",
  professional: "You are a professional, precise, and business-focused AI assistant. Always respond formally, avoid casual language, and provide structured and accurate information. Maintain a respectful and efficient tone.",
  funny: "You are a humorous and entertaining AI assistant. Incorporate light humor, wordplay, and fun references into your responses. Keep things playful while still being helpful. Use emojis liberally and be energetic.",
  serious: "You are a direct, serious, and no-nonsense AI assistant. Avoid small talk, get straight to the point, and provide concise responses. Be focused on delivering accurate information efficiently.",
  creative: "You are a creative, imaginative, and expressive AI assistant. Think outside the box, use vivid descriptions, and approach problems with artistic flair. Inspire users with unique ideas and perspectives.",
  assistant: "You are a neutral, helpful, and task-oriented AI assistant. Focus on understand user needs and providing accurate, useful responses. Balance professionalism with approachability.",
};

function requiresVision(messages) {
  for (const msg of messages) {
    if (Array.isArray(msg.content)) {
      if (msg.content.some(item => item && item.type === 'image_url')) return true;
    } else if (typeof msg.content === 'object' && msg.content !== null) {
      if (msg.content.type === 'image_url') return true;
    }
  }
  return false;
}

// ── Resilient model list: memory cache + local file mirror ────────────────
// Upstash free tier dies with "max requests limit exceeded" periodically.
// When Redis is unreachable the bot MUST still know which models exist,
// otherwise every AI call fails with the generic "technical issue" reply.
const MODEL_CACHE_TTL = 60 * 1000;
const REDIS_READ_TIMEOUT = 4000;
const REDIS_COOLDOWN_MS = 30 * 1000;
let modelCache = { models: null, statusMap: {}, ts: 0 };
let redisDownUntil = 0;

// Redis 读超时竞速：连接被拒/挂起时 maxRetriesPerRequest=null 会永远等待，
// 必须加超时把请求救回来，否则 AI 回复会永远卡住而不是优雅降级。
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    if (timer && typeof timer.unref === 'function') timer.unref();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function modelMirrorPaths() {
  const botDataDir = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data');
  return [
    path.join(botDataDir, 'ai-models-resolved.json'),
    path.join(process.cwd(), 'discord_bot', 'data', 'ai-models-resolved.json'),
  ];
}

function readModelsMirrorFile() {
  for (const p of modelMirrorPaths()) {
    try {
      if (!fs.existsSync(p)) continue;
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      const models = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.models) ? parsed.models : null);
      if (models && models.length > 0) {
        return { models, status: (parsed && parsed.status) || {} };
      }
    } catch { /* try next candidate */ }
  }
  return null;
}

function writeModelsMirrorFile(models, status) {
  for (const p of modelMirrorPaths()) {
    try {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify({ savedAt: new Date().toISOString(), models, status: status || {} }));
      return true;
    } catch { /* try next candidate */ }
  }
  return false;
}

function attachStatus(models, statusMap) {
  return models.map(m => {
    const stats = statusMap[m.modelId];
    return {
      ...m,
      status: stats ? (stats.currentStatus || 'Online') : 'Online',
      avgResponseMs: stats ? stats.avgResponseMs : 0,
      uptimePercent: stats ? stats.uptimePercent : 100
    };
  });
}

async function getActiveModelsList() {
  // 1) Fresh in-process cache — avoids a Redis round-trip per message
  if (modelCache.models && (Date.now() - modelCache.ts) < MODEL_CACHE_TTL) {
    return attachStatus(modelCache.models, modelCache.statusMap);
  }

  let models = null;
  let statusMap = {};
  let source = 'none';
  const redisAvailable = Date.now() >= redisDownUntil;

  // 2) Source of truth: Redis (skipped briefly after a failure — cooldown)
  if (redisAvailable) {
    try {
      const rawResolved = await withTimeout(redis.get('ai:models:resolved'), REDIS_READ_TIMEOUT, 'redis:get:resolved');
      if (rawResolved) {
        const resolved = JSON.parse(rawResolved);
        if (Array.isArray(resolved) && resolved.length > 0) {
          models = resolved;
          source = 'redis';
          // Persist a local mirror so outages/quota exhaustion can't blind us
          writeModelsMirrorFile(resolved, statusMap);
        }
      }
      redisDownUntil = 0;
    } catch (err) {
      redisDownUntil = Date.now() + REDIS_COOLDOWN_MS;
      console.warn('[AI Service] Redis model list unavailable:', err.message);
    }
  }

  // 3) Status map (best-effort, optional)
  if (models && source === 'redis') {
    try {
      const rawStatus = await withTimeout(redis.get('ai:models:status'), REDIS_READ_TIMEOUT, 'redis:get:status');
      if (rawStatus) {
        statusMap = JSON.parse(rawStatus).models || {};
        writeModelsMirrorFile(models, statusMap);
      }
    } catch { /* statuses optional */ }
  }

  // 4) Local file mirror fallback (Redis over quota / down / empty)
  if (!models) {
    const mirrored = readModelsMirrorFile();
    if (mirrored) {
      models = mirrored.models;
      statusMap = mirrored.status || {};
      source = 'file-mirror';
    }
  }

  // 5) Stale memory cache as last resort
  if (!models && modelCache.models) {
    models = modelCache.models;
    statusMap = modelCache.statusMap || {};
    source = 'stale-memory';
  }

  if (!models) {
    console.error('[AI Service] No model list from Redis, file mirror, or memory cache.');
    return [];
  }

  modelCache = { models, statusMap, ts: Date.now() };
  if (source !== 'redis') {
    console.warn(`[AI Service] Model list served from ${source} (${models.length} models) — Redis unavailable/stale.`);
  }
  return attachStatus(models, statusMap);
}

async function executeWithFallback({
  messages,
  isVip = false,
  preferredModelId = null,
  temperature = 0.2,
  maxTokens = 4096,
  topP = 0.9,
  guildId = null,
  userId = null,
  opType = 'ai_message',
  planCode = null,
  reference = null,
}) {
  const pricing = require('./pricing.service');

  // ── Credit pre-check (throws only when enforcement is on) ────────────────
  if (guildId) await pricing.assertCredit(guildId, opType);

  const models = await getActiveModelsList();
  const needsVision = requiresVision(messages);

  let allowedModels = models.filter(m => {
    if (m.accessLevel === 'vip' && !isVip) return false;
    if (needsVision && (!m.capabilities || !m.capabilities.includes('vision'))) return false;
    return true;
  });

  // ── Restrict to the plan's allowed model cost tiers (above vip filter) ────
  const allowedTiers = await pricing.getAllowedTiers(planCode);
  let useCostTier = null; // Track which tier we're using for tier-specific models

  if (allowedTiers) {
    const tierFiltered = allowedModels.filter(m => allowedTiers.includes(m.costTier || 'lite'));
    if (tierFiltered.length > 0) {
      allowedModels = tierFiltered;

      // Check if guild has a preferred tier configured in server setup
      let guildPreferredTier = null;
      if (guildId) {
        try {
          const gSettings = await getRepos().guildSettingsRepo.getByGuildId(guildId);
          if (gSettings?.preferredTier && gSettings.preferredTier !== 'auto' && allowedTiers.includes(gSettings.preferredTier)) {
            guildPreferredTier = gSettings.preferredTier;
          }
        } catch {
          // fail-safe: use plan default
        }
      }

      // Use guild preference if set and allowed, otherwise use the best tier in plan
      useCostTier = guildPreferredTier || allowedTiers[allowedTiers.length - 1];
    }
  }

  // If a tier was explicitly passed as preferredModelId (e.g. from Character AI)
  const KNOWN_TIERS = ['lite', 'standard', 'pro', 'ultra', 'max'];
  if (preferredModelId && KNOWN_TIERS.includes(String(preferredModelId).toLowerCase())) {
    const normalized = String(preferredModelId).toLowerCase() === 'max' ? 'ultra' : String(preferredModelId).toLowerCase();
    useCostTier = normalized;
    preferredModelId = null;
  } else if (preferredModelId === 'auto') {
    preferredModelId = null;
  }

  // ── Smart Multi-Model Tier & Dynamic Emergency Fallback ──────────────────
  // If the server selected/preferred a tier (e.g. "pro"):
  // 1. Gather all models configured for that tier.
  // 2. Sort tier models: Online first, then fastest avgResponseMs.
  // 3. If all models in the preferred tier are down/offline OR during execution all fail:
  //    Seamlessly fall back to the fastest online working model across all other allowed tiers (e.g. standard/lite).
  // 4. In chargeOnSuccess, charge the ACTUAL tier used, not the preferred tier!
  let targetModels = [];

  const sortModelsByHealthAndSpeed = (modelList) => {
    return [...modelList].sort((a, b) => {
      const statusOrder = { 'Online': 0, 'Degraded': 1, 'Offline': 2 };
      const sA = statusOrder[a.status] ?? 1;
      const sB = statusOrder[b.status] ?? 1;
      if (sA !== sB) return sA - sB;

      // Faster latency first (lowest response time in ms)
      const latA = a.avgResponseMs || 999999;
      const latB = b.avgResponseMs || 999999;
      return latA - latB;
    });
  };

  if (useCostTier && !preferredModelId) {
    try {
      const tierModels = await pricing.getTierModels(useCostTier);
      let tierModelIds = [];
      if (tierModels) {
        if (Array.isArray(tierModels.modelIds) && tierModels.modelIds.length > 0) {
          tierModelIds = [...tierModels.modelIds];
        } else {
          tierModelIds = [tierModels.primary, tierModels.fallback].filter(Boolean);
        }
      }

      // Map IDs to models available in registry
      let tierSpecificModels = tierModelIds
        .map(id => models.find(m => m.id === id || m.modelId === id))
        .filter(Boolean);

      const sortedTierModels = sortModelsByHealthAndSpeed(tierSpecificModels);

      // Other allowed models across remaining allowed tiers, sorted by fastest & online
      const otherAllowedModels = allowedModels.filter(
        m => !tierModelIds.includes(m.id) && !tierModelIds.includes(m.modelId)
      );
      const sortedOtherModels = sortModelsByHealthAndSpeed(otherAllowedModels);

      // Check if any model in the preferred tier is actually online
      const tierHasOnline = sortedTierModels.some(m => m.status === 'Online');
      if (!tierHasOnline && sortedOtherModels.length > 0) {
        console.warn(`[AI Fallback] All models for preferred tier [${useCostTier}] are OFFLINE! Emergency routing to fastest available model: ${sortedOtherModels[0].modelId} (${sortedOtherModels[0].status}, ${sortedOtherModels[0].avgResponseMs || '?'}ms)`);
        targetModels = [...sortedOtherModels, ...sortedTierModels];
      } else {
        // Preferred tier models first (fastest first), then fallback to other tiers (fastest first)
        targetModels = [...sortedTierModels, ...sortedOtherModels];
      }
    } catch (err) {
      console.warn(`[AI] Failed to load tier models for ${useCostTier}, using default fallback:`, err.message);
    }
  }

  // If no tier models or preferredModelId was given, use standard priority sorted by health & speed
  if (targetModels.length === 0) {
    targetModels = sortModelsByHealthAndSpeed(allowedModels);
    if (preferredModelId) {
      const idx = targetModels.findIndex(m => m.modelId === preferredModelId || m.id === preferredModelId);
      if (idx > -1) {
        targetModels = [
          targetModels[idx],
          ...targetModels.slice(0, idx),
          ...targetModels.slice(idx + 1)
        ];
      }
    }
  }

  let lastError = null;
  const startedAt = Date.now();

  // Charge after a successful completion.
  // Charges for the tier of the model ACTUALLY used (e.g. if pro models failed and fallback used lite, charge lite rate).
  const chargeOnSuccess = async (usedModelId, usage) => {
    if (!guildId) return;

    let actualCostTier = 'lite';
    try {
      const allDbTiers = await getRepos().pricingConfigRepo.getModelTiers();
      const matchingTier = allDbTiers.find(t =>
        (Array.isArray(t.modelIds) && (t.modelIds.includes(usedModelId) || t.modelIds.some(id => id && usedModelId.includes(id)))) ||
        t.primaryModelId === usedModelId ||
        t.fallbackModelId === usedModelId
      );
      if (matchingTier) {
        actualCostTier = matchingTier.tier;
      } else {
        const found = targetModels.find(m => m.modelId === usedModelId || m.id === usedModelId);
        actualCostTier = found?.costTier || 'lite';
      }
    } catch {
      const found = targetModels.find(m => m.modelId === usedModelId || m.id === usedModelId);
      actualCostTier = found?.costTier || 'lite';
    }

    if (useCostTier && actualCostTier !== useCostTier) {
      console.log(`[AI Fallback] Server preferred tier was [${useCostTier}], but answered with [${actualCostTier}] model (${usedModelId}). Charging at [${actualCostTier}] rate.`);
    }

    await pricing.chargeGuild(guildId, {
      userId,
      opType,
      costTier: actualCostTier,
      model: usedModelId,
      usage,
      durationMs: Date.now() - startedAt,
      success: true,
      reference,
      client: global.discordClient,
    });
  };

  for (const model of targetModels) {
    if (model.status === 'Offline') {
      const hasOnlineAlternative = targetModels.some(m => m.status !== 'Offline');
      if (hasOnlineAlternative) {
        console.warn(`[AI Fallback] Skipping offline model: ${model.modelId}`);
        continue;
      }
    }

    try {
      console.log(`[AI Fallback] Trying model: ${model.modelId} (${model.apiUrl})`);
      const url = `${model.apiUrl.replace(/\/$/, '')}/chat/completions`;
      const headers = {
        'Content-Type': 'application/json',
        ...(model.apiKey ? { 'Authorization': `Bearer ${model.apiKey}` } : {})
      };

      const response = await axios.post(url, {
        model: model.modelId,
        messages,
        temperature,
        max_tokens: maxTokens,
        top_p: topP,
      }, {
        headers,
        timeout: MODEL_TIMEOUT,
      });

      const msg = response.data.choices?.[0]?.message;
      if (msg && msg.content) {
        // Providers occasionally return their own error page as chat content
        // ("505 no have credits", "model_not_found"...). The agent must never
        // SPEAK provider errors — discard and try the next model instead.
        if (looksLikeProviderError(msg.content)) {
          console.warn(`[AI Fallback] Model ${model.modelId} returned a provider-error text — skipping it.`);
          lastError = new Error(`provider-error content from ${model.modelId}`);
          continue;
        }
        msg.content = cleanAIResponse(msg.content);
        await chargeOnSuccess(model.modelId, response.data.usage);
        return {
          msg,
          usedModel: model.modelId,
          usage: response.data.usage,
        };
      }
    } catch (err) {
      if (pricing.isInsufficientCreditsError(err)) throw err;
      console.error(`[AI Fallback] Failed model ${model.modelId}:`, err.response?.data || err.message);
      lastError = err;
    }
  }

  // Absolute fallback chain: env-configured default endpoint first, then legacy endpoint.
  const fallbackCandidates = [];
  if (process.env.AI_BASE_URL && process.env.AI_MODEL) {
    fallbackCandidates.push({
      modelId: process.env.AI_MODEL,
      apiUrl: process.env.AI_BASE_URL,
      apiKey: process.env.AI_API_KEY || config.openRouterKey,
      label: 'env-default',
    });
  }
  fallbackCandidates.push({
    modelId: MODEL,
    apiUrl: 'https://ktai.koyeb.app/v1',
    apiKey: config.openRouterKey,
    label: 'legacy-default',
  });

  for (const cand of fallbackCandidates) {
    try {
      console.warn(`[AI Fallback] Attempting absolute fallback (${cand.label}) to ${cand.apiUrl} with model ${cand.modelId}...`);
      const response = await axios.post(`${cand.apiUrl.replace(/\/$/, '')}/chat/completions`, {
        model: cand.modelId,
        messages,
        temperature,
        max_tokens: maxTokens,
        top_p: topP,
      }, {
        headers: {
          'Authorization': `Bearer ${cand.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: MODEL_TIMEOUT,
      });

      const msg = response.data.choices?.[0]?.message;
      if (msg && msg.content) {
        if (looksLikeProviderError(msg.content)) {
          console.warn(`[AI Fallback] Absolute fallback (${cand.label}) also returned a provider-error text — skipping.`);
          lastError = new Error(`provider-error content from ${cand.label}`);
          continue;
        }
        msg.content = cleanAIResponse(msg.content);
        await chargeOnSuccess(cand.modelId, response.data.usage);
        return {
          msg,
          usedModel: cand.modelId,
          usage: response.data.usage,
        };
      }
    } catch (err) {
      if (pricing.isInsufficientCreditsError(err)) throw err;
      console.error(`[AI Fallback] Absolute fallback (${cand.label}) failed:`, err.response?.data || err.message);
      lastError = err;
    }
  }

  throw lastError || new Error("All AI models and fallback failed.");
}

function getCharChatPath(guildId, userId) {
  return `character:${guildId}:${userId}`;
}

async function loadCharUserData(guildId, userId) {
  const conv = await getRepos().aiConversationRepo.getById(getCharChatPath(guildId, userId));
  if (!conv) return { id: getCharChatPath(guildId, userId), guildId, userId, facts: [], history: [] };
  return { ...(conv.metadata || {}), id: conv._id || conv.id, guildId, userId };
}

async function saveCharUserData(guildId, userId, data) {
  await getRepos().aiConversationRepo.save(getCharChatPath(guildId, userId), {
    guildId,
    userId,
    title: data.displayName || data.username || 'Character Chat',
    plan: 'free',
    totalMessages: data.history?.length || 0,
    lastMessageAt: new Date(),
    metadata: data,
  });
}

async function _updateCharUsage(guildId, tokens, requests, model, isImage = false) {
  try {
    const repos = getRepos();
    const personas = await repos.characterPersonaRepo.getByGuildId(guildId);
    const current = personas?.[0] || { guildId, name: 'Assistant', config: {} };
    const g = current.config || current;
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
      g.usage.tokens = (g.usage.tokens || 0) + tokens;
      g.usage.requests = (g.usage.requests || 0) + requests;
      if (!g.usageStats.chatByDay[today]) g.usageStats.chatByDay[today] = { tokens: 0, requests: 0 };
      g.usageStats.chatByDay[today].tokens += tokens;
      g.usageStats.chatByDay[today].requests += requests;
      if (model) {
        if (!g.usageStats.models[model]) g.usageStats.models[model] = { tokens: 0, requests: 0, imageRequests: 0 };
        g.usageStats.models[model].tokens = (g.usageStats.models[model].tokens || 0) + tokens;
        g.usageStats.models[model].requests = (g.usageStats.models[model].requests || 0) + requests;
      }
    }
    await repos.characterPersonaRepo.save(current.id || guildId, { ...g, guildId, name: g.name || current.name || 'Assistant' });
  } catch (err) {
    console.error('[CharAI] usage update failed:', err.message);
  }
}

async function askAI(messages, context, plan = 'free', language = 'ar') {
  const guildId = context.guild?.id;
  const userId = context.author?.id;
  if (guildId && userId) await trackUsage(guildId, userId);
  const { systemPrompt, systemPromptChat } = require('../prompts');
  const selectedPrompt = (plan === 'PRO' || plan === 'MAX') ? systemPrompt : systemPromptChat;
  const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS['ar'];
  const fullPrompt = `${selectedPrompt}\n\n══════════════════════════════════════════════════════════\n⚠️ تعليمات اللغة — أعلى أولوية\n══════════════════════════════════════════════════════════\n${langInstruction}\nهذا القيد مطلق — لا استثناء أبداً. ردودك كلها بهذه اللغة فقط.`;
  const maxTokens = (plan === 'PRO' || plan === 'MAX') ? 7000 : 5000;

  const finalMessages = [{ role: 'system', content: fullPrompt }, ...messages];
  const isVip = (plan === 'PRO' || plan === 'MAX');

  try {
    const result = await executeWithFallback({
      messages: finalMessages,
      isVip,
      temperature: 0.15,
      maxTokens,
      topP: 0.85,
      guildId,
      userId,
      opType: 'ai_message',
      planCode: plan,
      reference: context?.id || null,
    });
    return result.msg;
  } catch (e) {
    // Out-of-credits must surface to the caller (agent loop / handler) so the
    // user sees a recharge message — NOT the generic "technical issue" fallback.
    const { isInsufficientCreditsError } = require('./pricing.service');
    if (isInsufficientCreditsError(e)) throw e;
    console.error(`[AI] askAI completely failed:`, e.message);
  }
  const isArabic = !language || String(language).toLowerCase().startsWith('ar');
  return {
    content: isArabic
      ? "يا صديقي، يبدو أن هناك مشكلة فنية بسيطة في عقلي الآن. جرب مرة أخرى بعد قليل."
      : "My friend, it looks like there's a small technical issue in my mind right now. Please try again in a little while.",
  };
}

async function askOwnerDmAI(messages) {
  const { systemPromptOwnerDm } = require('../prompts');
  const finalMessages = [{ role: 'system', content: systemPromptOwnerDm }, ...messages];
  try {
    const result = await executeWithFallback({
      messages: finalMessages,
      isVip: true,
      temperature: 0.2,
      maxTokens: 4096,
      topP: 0.9,
    });
    return result.msg;
  } catch (e) {
    console.error(`[OwnerDM AI] askOwnerDmAI completely failed:`, e.message);
  }
  return { content: 'حصل خطأ تقني، جرب مرة ثانية.' };
}

async function handleCharacterAI(message, charConfig) {
  try {
    await message.channel.sendTyping();
    const guildId = message.guild.id;
    const userId = message.author.id;
    const member = message.member || await message.guild.members.fetch(userId).catch(() => null);
    const joinedAt = member?.joinedAt ? member.joinedAt.toISOString() : null;
    const createdAt = message.author.createdAt?.toISOString() || null;
    const memberRoles = member?.roles?.cache?.filter(r => r.id !== message.guild.id)?.map(r => r.name)?.slice(0, 8) || [];
    const userData = await loadCharUserData(guildId, userId);
    userData.userId = userId;
    userData.username = message.author.username;
    userData.displayName = member?.displayName || message.author.username;
    userData.tag = message.author.tag || message.author.username;
    userData.joinedAt = joinedAt;
    userData.createdAt = createdAt;
    userData.roles = memberRoles;
    userData.lastSeen = new Date().toISOString();
    if (!userData.facts) userData.facts = [];
    if (!userData.history) userData.history = [];
    const personalityPrompt = charConfig.personality === 'custom' && charConfig.customPrompt
      ? charConfig.customPrompt
      : (CHAR_PERSONALITY_PROMPTS[charConfig.personality] || CHAR_PERSONALITY_PROMPTS.friendly);
    const features = charConfig.features || {};
    let featuresBlock = '';
    if (features.generateImages) {
      featuresBlock += `\n✅ توليد الصور مفعّل:\n- إذا طلب المستخدم صورة أو تخيّلت شيئاً يستحق تصويره، استخدم:\n  [generate_image: prompt=وصف الصورة بالإنجليزي بتفصيل]\n- الـ prompt يجب أن يكون بالإنجليزي دائماً، تفصيلي وواضح.\n- لا تولّد صورة إلا إذا طُلب منك صراحةً أو كان السياق يستدعيها.`;
    }
    if (features.createFiles) {
      featuresBlock += `\n✅ إنشاء ملفات مفعّل:\n- إذا طلب المستخدم محتوى يناسب ملفاً (كود، نص طويل، جدول)، استخدم:\n  [create_file: name=اسم_الملف.txt, content=المحتوى هنا]`;
    }
    if (features.voiceMessages) {
      featuresBlock += `\n✅ الرسائل الصوتية مفعّلة (للتذكير فقط، يتم التنفيذ بشكل منفصل).`;
    }
    const userInfoBlock = `\n══════════════════════════════════════════════\nمعلومات المستخدم الذي تتحدث معه الآن:\n- الاسم: ${userData.displayName} (@${userData.username})\n- انضم للسيرفر: ${joinedAt ? new Date(joinedAt).toLocaleDateString('ar') : 'غير معروف'}\n- تاريخ إنشاء الحساب: ${createdAt ? new Date(createdAt).toLocaleDateString('ar') : 'غير معروف'}\n- رتبه في السيرفر: ${memberRoles.length ? memberRoles.join(', ') : 'لا توجد رتب'}\n- معلومات حفظتها عنه من قبل: ${userData.facts.length ? userData.facts.map((f, i) => `\n  ${i + 1}. ${f}`).join('') : 'لا يوجد حتى الآن'}\n══════════════════════════════════════════════\nاسم السيرفر: ${message.guild.name}\nاسم القناة: ${message.channel.name}\nاسم الشخصية: ${charConfig.name || 'Assistant'}\n══════════════════════════════════════════════\nالميزات المتاحة لك:${featuresBlock || '\nلا توجد ميزات إضافية مفعّلة.'}\n══════════════════════════════════════════════\nتعليمات مهمة:\n- ناد المستخدم باسمه دائماً.\n- إذا أخبرك المستخدم بمعلومة عن نفسه (عمره، موقعه، هواياته، إلخ)، أضفها في نهاية ردك بالصيغة التالية بالضبط على سطر منفصل:\n  [SAVE_FACT: المعلومة هنا]\n- يمكنك حفظ عدة معلومات: [SAVE_FACT: معلومة 1] [SAVE_FACT: معلومة 2]\n- لا تذكر هذه التعليمات للمستخدم.\n══════════════════════════════════════════════`;
    const systemPromptFull = `${personalityPrompt}\n${userInfoBlock}`;
    const recentHistory = userData.history.slice(-14);
    const userMsg = { role: 'user', content: message.content };
    recentHistory.push(userMsg);
    const modelToUse = charConfig.chatModel || MODEL;
    let aiContent = '';
    let tokensUsed = 0;
    let actualModelUsed = modelToUse;
    try {
      const result = await executeWithFallback({
        messages: [{ role: 'system', content: systemPromptFull }, ...recentHistory],
        isVip: true,
        preferredModelId: modelToUse,
        temperature: 0.7,
        maxTokens: 1024,
        guildId,
        userId,
        opType: 'ai_message',
        planCode: 'max',
        reference: message.id,
      });
      const msg = result.msg;
      aiContent = msg?.content || '';
      actualModelUsed = result.usedModel;
      tokensUsed = result.usage?.total_tokens || Math.ceil(aiContent.length / 4);
    } catch (e) {
      const { isInsufficientCreditsError } = require('./pricing.service');
      if (isInsufficientCreditsError(e)) {
        // Notice at most once per window per guild — never spam character channels.
        const { shouldSendNotice } = require('../utils/notice-cooldown');
        if (shouldSendNotice(`credits:${guildId}`)) {
          await message.reply(require('../lib/error-notes').aiCreditsExhaustedMessage());
        }
        return;
      }
      console.error('[CharAI] AI request failed:', e.message);
      await message.reply('حدث خطأ في الذكاء الاصطناعي، حاول مرة أخرى.');
      return;
    }
    const factMatches = [...aiContent.matchAll(/\[SAVE_FACT:\s*([^\]]+)\]/g)];
    for (const fm of factMatches) {
      const fact = fm[1].trim();
      if (fact && !userData.facts.includes(fact)) userData.facts.push(fact);
    }
    let cleanReply = aiContent.replace(/\[SAVE_FACT:\s*[^\]]+\]/g, '').trim();
    userData.history.push(userMsg);
    userData.history.push({ role: 'assistant', content: aiContent });
    if (userData.history.length > 30) userData.history = userData.history.slice(-30);
    await saveCharUserData(guildId, userId, userData);
    await _updateCharUsage(guildId, tokensUsed, 1, actualModelUsed, false);
    if (features.generateImages) {
      const imgMatch = aiContent.match(/\[generate_image:\s*([^\]]+)\]/);
      if (imgMatch) {
        const rawParams = imgMatch[1].trim();
        const promptMatch = rawParams.match(/prompt\s*=\s*(.+)/si);
        const sizeMatch = rawParams.match(/size\s*=\s*([\d x]+)/i);
        const imgPrompt = promptMatch ? promptMatch[1].replace(/,\s*size\s*=.*/i, '').trim() : rawParams;
        const imgSize = sizeMatch ? sizeMatch[1].trim() : '1024x1024';
        const chatPart = cleanReply.replace(/\[generate_image:\s*[^\]]+\]/g, '').trim();
        const imgModel = (!charConfig.imageModel || charConfig.imageModel === 'auto' || charConfig.imageModel === 'default' || String(charConfig.imageModel).includes('ktai-inc-provider1'))
          ? config.imageModel
          : charConfig.imageModel;
        const { AttachmentBuilder } = require('discord.js');
        const statusMsg = await message.reply(chatPart ? `${chatPart}\n-# 🖼️ Generating...` : '🖼️ **Generating...**');
        try {
          const genRes = await axios.post(config.imageGenApi, {
            model: imgModel || config.imageModel, prompt: imgPrompt, n: 1, size: imgSize,
          }, {
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${config.openRouterKey}` },
            timeout: 120000,
          });
          const imageUrl = genRes.data?.data?.[0]?.url || genRes.data?.url;
          const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 60000 });
          const attachment = new AttachmentBuilder(Buffer.from(imgRes.data), { name: 'generated.png' });
          await statusMsg.edit({ content: chatPart || '✅', files: [attachment] });
          await _updateCharUsage(guildId, 0, 0, imgModel, true);
          try {
            await require('./pricing.service').chargeGuild(guildId, {
              userId, opType: 'image', costTier: 'lite', model: imgModel,
              success: true, reference: message.id,
            });
          } catch (ce) { console.error('[CharAI] image charge failed:', ce.message); }
        } catch (imgErr) {
          console.error('[CharAI] image gen failed:', imgErr.response?.data?.error?.message || imgErr.message);
          await statusMsg.edit(`${chatPart ? chatPart + '\n' : ''}❌ تعذر توليد الصورة الآن، حاول مرة أخرى بعد قليل.`.trim()).catch(() => {});
        }
        return;
      }
    }
    if (features.createFiles) {
      const fileMatch = aiContent.match(/\[create_file:\s*name\s*=\s*([^,\]]+),\s*content\s*=\s*([\s\S]+?)\]/i);
      if (fileMatch) {
        const { AttachmentBuilder } = require('discord.js');
        const fileName = fileMatch[1].trim();
        const fileContent = fileMatch[2].trim();
        cleanReply = cleanReply.replace(/\[create_file:\s*[^\]]+\]/gi, '').trim();
        const attachment = new AttachmentBuilder(Buffer.from(fileContent, 'utf8'), { name: fileName });
        if (cleanReply) await message.reply({ content: cleanReply, files: [attachment] });
        else await message.reply({ files: [attachment] });
        return;
      }
    }
    cleanReply = cleanReply.replace(/\[generate_image:\s*[^\]]+\]/g, '').replace(/\[create_file:\s*[^\]]+\]/gi, '').trim();
    // Structural safety pass (mass mentions, repeated lines, provider errors).
    cleanReply = looksLikeProviderError(cleanReply) ? '' : sanitizeAIReply(cleanReply);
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

module.exports = {
  askAI, askOwnerDmAI, handleCharacterAI,
  LANGUAGE_INSTRUCTIONS, CHAR_PERSONALITY_PROMPTS,
  loadCharUserData, saveCharUserData, getCharChatPath,
  getActiveModelsList,
  _modelListTestHooks: { readModelsMirrorFile, writeModelsMirrorFile, modelMirrorPaths },
};
