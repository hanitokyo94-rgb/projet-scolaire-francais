const axios = require('axios');
const path = require('path');
const fs = require('fs');
const { config, MODEL, MODEL_TIMEOUT, CHAR_CHAT_DIR, CHAR_DATA_PATH } = require('../config');
const { cleanAIResponse, loadJSON, saveJSON, trackUsage } = require('./usage.service');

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
  assistant: "You are a neutral, helpful, and task-oriented AI assistant. Focus on understanding user needs and providing accurate, useful responses. Balance professionalism with approachability.",
};

function getCharChatPath(guildId, userId) {
  const dir = path.join(CHAR_CHAT_DIR, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${userId}.json`);
}

function loadCharUserData(guildId, userId) {
  const p = getCharChatPath(guildId, userId);
  return loadJSON(p, { userId, facts: [], history: [] });
}

function saveCharUserData(guildId, userId, data) {
  saveJSON(getCharChatPath(guildId, userId), data);
}

function _updateCharUsage(guildId, tokens, requests, model, isImage = false) {
  try {
    const charData = loadJSON(CHAR_DATA_PATH, {});
    if (!charData[guildId]) charData[guildId] = {};
    const g = charData[guildId];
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
    saveJSON(CHAR_DATA_PATH, charData);
  } catch {}
}

async function askAI(messages, context, plan = 'free', language = 'ar') {
  const guildId = context.guild?.id;
  const userId = context.author?.id;
  if (guildId && userId) trackUsage(guildId, userId);
  const { systemPrompt } = require('../prompts');
  const { systemPromptChat } = require('../promptschat');
  const selectedPrompt = (plan === 'PRO' || plan === 'MAX') ? systemPrompt : systemPromptChat;
  const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS['ar'];
  const fullPrompt = `${selectedPrompt}\n\n══════════════════════════════════════════════════════════\n⚠️ تعليمات اللغة — أعلى أولوية\n══════════════════════════════════════════════════════════\n${langInstruction}\nهذا القيد مطلق — لا استثناء أبداً. ردودك كلها بهذه اللغة فقط.`;
  const maxTokens = (plan === 'PRO' || plan === 'MAX') ? 7000 : 5000;
  try {
    const response = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
      model: MODEL,
      messages: [{ role: 'system', content: fullPrompt }, ...messages],
      temperature: 0.2, max_tokens: maxTokens, top_p: 0.9,
    }, {
      headers: { 'Authorization': `Bearer ${config.openRouterKey}`, 'Content-Type': 'application/json' },
      timeout: MODEL_TIMEOUT,
    });
    const msg = response.data.choices[0].message;
    if (msg && msg.content) {
      msg.content = cleanAIResponse(msg.content);
      return msg;
    }
  } catch (e) {
    console.error(`[AI] فشل:`, e.response?.data || e.message);
  }
  return { content: "يا صديقي، يبدو أن هناك مشكلة فنية بسيطة في عقلي الآن. جرب مرة أخرى بعد قليل." };
}

async function askOwnerDmAI(messages) {
  const { systemPromptOwnerDm } = require('../owner_dm');
  try {
    const response = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
      model: MODEL,
      messages: [{ role: 'system', content: systemPromptOwnerDm }, ...messages],
      temperature: 0.2, max_tokens: 4096, top_p: 0.9,
    }, {
      headers: { 'Authorization': `Bearer ${config.openRouterKey}`, 'Content-Type': 'application/json' },
      timeout: MODEL_TIMEOUT,
    });
    const msg = response.data.choices[0].message;
    if (msg && msg.content) {
      msg.content = cleanAIResponse(msg.content);
      return msg;
    }
  } catch (e) {
    console.error(`[OwnerDM AI] فشل:`, e.response?.data || e.message);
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
    const userData = loadCharUserData(guildId, userId);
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
    try {
      const aiRes = await axios.post('https://ktai.koyeb.app/v1/chat/completions', {
        model: modelToUse,
        messages: [{ role: 'system', content: systemPromptFull }, ...recentHistory],
        temperature: 0.7, max_tokens: 1024,
      }, {
        headers: { 'Authorization': `Bearer ${config.openRouterKey}`, 'Content-Type': 'application/json' },
      });
      const msg = aiRes.data.choices[0].message;
      aiContent = msg?.content || '';
      tokensUsed = aiRes.data.usage?.total_tokens || Math.ceil(aiContent.length / 4);
    } catch (e) {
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
    saveCharUserData(guildId, userId, userData);
    _updateCharUsage(guildId, tokensUsed, 1, modelToUse, false);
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
          _updateCharUsage(guildId, 0, 0, imgModel, true);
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
