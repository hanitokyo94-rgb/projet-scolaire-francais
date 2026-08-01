const axios = require('axios');
const { getRepos } = require('./db');
const Redis = require('ioredis');
const { config, MODEL, MODEL_TIMEOUT } = require('../config');
const { cleanAIResponse, trackUsage } = require('./usage.service');

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const redis = new Redis(redisUrl);

redis.on('error', (err) => {
  console.error('[AI Service Redis] Error:', err.message);
});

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

async function getActiveModelsList() {
  try {
    const rawResolved = await redis.get('ai:models:resolved');
    if (!rawResolved) return [];
    const resolved = JSON.parse(rawResolved);
    if (!Array.isArray(resolved)) return [];

    let statusMap = {};
    try {
      const rawStatus = await redis.get('ai:models:status');
      if (rawStatus) {
        const parsedStatus = JSON.parse(rawStatus);
        statusMap = parsedStatus.models || {};
      }
    } catch (e) {
      console.error('[AI Service] Failed to parse model statuses from Redis:', e.message);
    }

    return resolved.map(m => {
      const stats = statusMap[m.modelId];
      return {
        ...m,
        status: stats ? (stats.currentStatus || 'Online') : 'Online',
        avgResponseMs: stats ? stats.avgResponseMs : 0,
        uptimePercent: stats ? stats.uptimePercent : 100
      };
    });
  } catch (err) {
    console.error('[AI Service] Error fetching models from Redis:', err.message);
    return [];
  }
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
      // Use the best (last) tier available for tier model lookup
      useCostTier = allowedTiers[allowedTiers.length - 1];
    }
  }

  // ── Try tier-specific models first (primary + fallback) ──────────────────
  // If the plan has a specific tier and that tier has configured models,
  // prioritize those models before falling back to the general model list.
  let targetModels = [];

  if (useCostTier && !preferredModelId) {
    try {
      const tierModels = await pricing.getTierModels(useCostTier);
      if (tierModels && (tierModels.primary || tierModels.fallback)) {
        // Build tier-specific model list from configured IDs
        const tierModelIds = [tierModels.primary, tierModels.fallback].filter(Boolean);
        const tierSpecificModels = tierModelIds
          .map(id => allowedModels.find(m => m.id === id))
          .filter(Boolean);

        if (tierSpecificModels.length > 0) {
          console.log(`[AI] Using tier-specific models for ${useCostTier}: ${tierSpecificModels.map(m => m.modelId).join(' → ')}`);
          targetModels = [...tierSpecificModels, ...allowedModels.filter(m => !tierModelIds.includes(m.id))];
        }
      }
    } catch (err) {
      console.warn(`[AI] Failed to load tier models for ${useCostTier}, using default fallback:`, err.message);
    }
  }

  // If no tier models or preferredModelId was given, use standard priority
  if (targetModels.length === 0) {
    targetModels = allowedModels;
    if (preferredModelId) {
      const idx = allowedModels.findIndex(m => m.modelId === preferredModelId);
      if (idx > -1) {
        targetModels = [
          allowedModels[idx],
          ...allowedModels.slice(0, idx),
          ...allowedModels.slice(idx + 1)
        ];
      }
    }
  }

  let lastError = null;
  const startedAt = Date.now();

  // Charge after a successful completion. Non-fatal unless enforcement rejects
  // (chargeGuild re-throws InsufficientCreditsError only when enforcement is on).
  const chargeOnSuccess = async (usedModelId, usage) => {
    if (!guildId) return;
    const usedTier = (targetModels.find(m => m.modelId === usedModelId)?.costTier) || 'lite';
    await pricing.chargeGuild(guildId, {
      userId, opType, costTier: usedTier, model: usedModelId, usage,
      durationMs: Date.now() - startedAt, success: true, reference,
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

  // Absolute fallback to original default endpoint
  try {
    console.warn(`[AI Fallback] Attempting absolute fallback to default endpoint with model ${MODEL}...`);
    const response = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
      model: MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
      top_p: topP,
    }, {
      headers: {
        'Authorization': `Bearer ${config.openRouterKey}`,
        'Content-Type': 'application/json'
      },
      timeout: MODEL_TIMEOUT,
    });

    const msg = response.data.choices?.[0]?.message;
    if (msg && msg.content) {
      msg.content = cleanAIResponse(msg.content);
      await chargeOnSuccess(MODEL, response.data.usage);
      return {
        msg,
        usedModel: MODEL,
        usage: response.data.usage,
      };
    }
  } catch (err) {
    if (pricing.isInsufficientCreditsError(err)) throw err;
    console.error(`[AI Fallback] Absolute fallback failed:`, err.response?.data || err.message);
    lastError = err;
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
  return { content: "يا صديقي، يبدو أن هناك مشكلة فنية بسيطة في عقلي الآن. جرب مرة أخرى بعد قليل." };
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
        await message.reply('⚠️ انتهى رصيد الذكاء الاصطناعي لهذا السيرفر. يرجى شحن الرصيد أو ترقية الاشتراك للمتابعة. 🔋');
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
        const imgModel = charConfig.imageModel || config.imageModel;
        const { AttachmentBuilder } = require('discord.js');
        const statusMsg = await message.reply(chatPart ? `${chatPart}\n-# 🖼️ Generating...` : '🖼️ **Generating...**');
        try {
          const genRes = await axios.post(config.imageGenApi, {
            model: config.imageModel, prompt: imgPrompt, n: 1, size: imgSize,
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
          await statusMsg.edit(`${chatPart || ''}\n❌ فشل توليد الصورة: ${imgErr.message}`.trim());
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
};
