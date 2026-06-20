'use strict';

/**
 * ═══════════════════════════════════════════════════════════════
 *  FLYT — Voice AI System
 *  محادثة صوتية ذكية في قنوات الديسكورد الصوتية
 *  STT → AI → TTS pipeline
 * ═══════════════════════════════════════════════════════════════
 */

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  entersState,
  EndBehaviorType,
  VoiceConnectionStatus,
  AudioPlayerStatus,
  StreamType
} = require('@discordjs/voice');

const prism  = require('prism-media');
const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');
const FormData = require('form-data');
const { Readable } = require('stream');

// ── Configuration ────────────────────────────────────────────────────────────
const AI_API   = 'https://ktai.koyeb.app/v1';
const AI_KEY   = process.env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const AI_MODEL = 'ktai-inc-provider1/gpt-5.3-codex';

// TTS — Brian: lazy British male voice (StreamElements, free)
const TTS_VOICE = 'Brian';
const TTS_URL   = 'https://api.streamelements.com/kappa/v2/speech';

// ── Session Storage ──────────────────────────────────────────────────────────
// Map<guildId, VoiceSession>
const sessions = new Map();

// ── Trigger Detection ────────────────────────────────────────────────────────
const VOICE_TRIGGERS = [
  'تعال فويس', 'تعال نتكلم', 'روح فويس', 'ادخل فويس', 'دخل فويس',
  'خش فويس', 'نتكلم صوتي', 'نتكلم بالفويس', 'انضم فويس', 'اجي فويس',
  'تعال الفويس', 'come voice', 'join voice', 'join vc', 'come vc'
];

const LEAVE_TRIGGERS = [
  'اخرج من الفويس', 'اخرج من فويس', 'غادر الفويس', 'طلع من الفويس',
  'طلع من فويس', 'اخرج', 'leave voice', 'leave vc', 'انتهينا', 'وداع'
];

function isVoiceTrigger(text) {
  const lower = text.toLowerCase();
  return VOICE_TRIGGERS.some(t => lower.includes(t.toLowerCase()));
}

function isLeaveTrigger(text) {
  const lower = text.toLowerCase();
  return LEAVE_TRIGGERS.some(t => lower.includes(t.toLowerCase()));
}

// ── Audio Helpers ────────────────────────────────────────────────────────────

function pcmToWav(pcmBuffer, sampleRate = 48000, channels = 2) {
  const bitDepth   = 16;
  const byteRate   = sampleRate * channels * (bitDepth / 8);
  const blockAlign = channels * (bitDepth / 8);
  const dataSize   = pcmBuffer.length;
  const header     = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// ── TTS — Text → Audio Buffer ────────────────────────────────────────────────

async function generateTTS(text) {
  // Clean text: strip markdown, action codes, emojis sequences
  const clean = text
    .replace(/\[\w+:\s*[^\]]+\]/g, '')
    .replace(/[*_`~>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 450);

  if (!clean) return null;

  const url = `${TTS_URL}?voice=${TTS_VOICE}&text=${encodeURIComponent(clean)}`;
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000 });
  return Buffer.from(res.data);
}

// ── STT — Audio Buffer → Text ─────────────────────────────────────────────────

async function transcribeAudio(wavBuffer) {
  const tmpPath = path.join(global.BOT_ROOT || path.join(__dirname, '..'), `tmp_va_${Date.now()}.wav`);
  fs.writeFileSync(tmpPath, wavBuffer);

  try {
    const form = new FormData();
    form.append('file', fs.createReadStream(tmpPath), {
      filename: 'audio.wav',
      contentType: 'audio/wav'
    });
    form.append('model', 'whisper-1');
    form.append('language', 'ar');

    const res = await axios.post(`${AI_API}/audio/transcriptions`, form, {
      headers: {
        ...form.getHeaders(),
        'Authorization': `Bearer ${AI_KEY}`
      },
      timeout: 30000
    });

    return (res.data?.text || '').trim();
  } finally {
    try { fs.unlinkSync(tmpPath); } catch {}
  }
}

// ── AI — Text → Reply ─────────────────────────────────────────────────────────

const VOICE_SYSTEM = `أنت Flyt، وكيل ديسكورد ذكي بشخصية قوية ومميزة.
[وضع المحادثة الصوتية — قواعد خاصة]
- أنت تتحدث مع المستخدم بالصوت مباشرة
- اجعل ردودك قصيرة وطبيعية مناسبة للكلام الشفهي (2-3 جمل فقط)
- لا تستخدم الماركداون أو أكواد الإجراءات في ردودك الصوتية
- إذا طلب المستخدم تنفيذ إجراء على السيرفر، اشرح ما ستفعله بجملة واحدة وقصيرة
- تحدث بلغة عربية طبيعية محادثاتية، مع لمسة من الحماس والشخصية`;

async function getVoiceAIReply(transcript, history, guildName) {
  const messages = [
    { role: 'system', content: VOICE_SYSTEM },
    ...history,
    { role: 'user', content: `[السيرفر: ${guildName}]\n${transcript}` }
  ];

  const res = await axios.post(`${AI_API}/chat/completions`, {
    model: AI_MODEL,
    messages,
    temperature: 0.75,
    max_tokens: 150
  }, {
    headers: {
      'Authorization': `Bearer ${AI_KEY}`,
      'Content-Type': 'application/json'
    },
    timeout: 20000
  });

  return (res.data.choices[0].message.content || '').trim();
}

// ── Audio Playback ────────────────────────────────────────────────────────────

async function playBuffer(connection, audioBuffer) {
  return new Promise((resolve) => {
    const player = createAudioPlayer();

    const readable = new Readable({ read() {} });
    readable.push(audioBuffer);
    readable.push(null);

    const resource = createAudioResource(readable, {
      inputType: StreamType.Arbitrary,
      inlineVolume: false
    });

    connection.subscribe(player);
    player.play(resource);

    player.once(AudioPlayerStatus.Idle, () => resolve());
    player.once('error', (e) => {
      console.error('[VoiceAI] Player error:', e.message);
      resolve();
    });

    // Safety timeout: 30s
    const t = setTimeout(resolve, 30000);
    player.once(AudioPlayerStatus.Idle, () => clearTimeout(t));
  });
}

// ── Speech Capture ────────────────────────────────────────────────────────────
// Waits for the target user to start speaking, then captures their full utterance

function captureNextUtterance(connection, targetUserId, waitTimeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    let done = false;

    // Timeout waiting for user to speak
    const waitTimeout = setTimeout(() => {
      if (!done) { done = true; reject(new Error('WAIT_TIMEOUT')); }
    }, waitTimeoutMs);

    function onSpeakingStart(speakerId) {
      if (speakerId !== targetUserId || done) return;
      done = true;
      clearTimeout(waitTimeout);
      connection.receiver.speaking.off('start', onSpeakingStart);

      // Subscribe to their audio stream
      const audioStream = connection.receiver.subscribe(targetUserId, {
        end: {
          behavior: EndBehaviorType.AfterSilence,
          duration: 900
        }
      });

      const opusDecoder = new prism.opus.Decoder({
        rate: 48000,
        channels: 2,
        frameSize: 960
      });

      const chunks = [];
      let streaming = false;

      // Timeout if stream hangs (max 30s speaking)
      const streamTimeout = setTimeout(() => {
        audioStream.destroy();
      }, 30000);

      audioStream.pipe(opusDecoder)
        .on('data', (chunk) => {
          chunks.push(chunk);
          streaming = true;
        })
        .on('end', () => {
          clearTimeout(streamTimeout);
          if (chunks.length === 0) {
            reject(new Error('EMPTY_AUDIO'));
            return;
          }
          const pcm = Buffer.concat(chunks);
          resolve(pcmToWav(pcm));
        })
        .on('error', (e) => {
          clearTimeout(streamTimeout);
          reject(e);
        });

      audioStream.on('error', (e) => {
        clearTimeout(streamTimeout);
        reject(e);
      });
    }

    connection.receiver.speaking.on('start', onSpeakingStart);
  });
}

// ── Main API ──────────────────────────────────────────────────────────────────

async function startVoiceAI(message) {
  const guild       = message.guild;
  const userId      = message.author.id;
  const textChannel = message.channel;

  // Must be in a voice channel
  const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
  const voiceChannel = member?.voice?.channel;

  if (!voiceChannel) {
    await message.reply('🎤 ادخل قناة صوتية أول، وبعدين قلي تعال فويس!');
    return;
  }

  // Already in session?
  if (sessions.has(guild.id)) {
    const existing = sessions.get(guild.id);
    if (existing.voiceChannelId === voiceChannel.id) {
      await message.reply('🔊 أنا أصلاً معك في الفويس! تكلم...');
    } else {
      await message.reply('🔊 أنا في فويس ثانية حالياً. قل "اخرج" أول.');
    }
    return;
  }

  // Join voice channel
  let connection;
  try {
    connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
  } catch (err) {
    console.error('[VoiceAI] Join failed:', err.message);
    try { connection?.destroy(); } catch {}
    await message.reply('❌ ما قدرت أدخل الفويس! تأكد إني عندي صلاحية **Connect** في القناة.');
    return;
  }

  const session = {
    connection,
    textChannel,
    userId,
    voiceChannelId: voiceChannel.id,
    active: true
  };
  sessions.set(guild.id, session);

  await textChannel.send(
    `🎤 دخلت **${voiceChannel.name}** — تكلم وبرد عليك!\n` +
    `-# قول "اخرج من الفويس" أو أرسل \`اخرج\` لإنهاء الجلسة.`
  );

  // ── Conversation Loop ──────────────────────────────────────────────────────
  const history = [];

  ;(async () => {
    while (session.active) {
      try {
        // Wait for user to speak
        let wavBuffer;
        try {
          wavBuffer = await captureNextUtterance(connection, userId, 25_000);
        } catch (e) {
          if (!session.active) break;
          if (e.message === 'WAIT_TIMEOUT') continue; // idle, keep waiting
          console.error('[VoiceAI] Capture error:', e.message);
          continue;
        }

        if (!session.active) break;

        // STT
        let transcript;
        try {
          transcript = await transcribeAudio(wavBuffer);
        } catch (e) {
          console.error('[VoiceAI] STT error:', e.message);
          await textChannel.send('-# 🔴 ما فهمت، جرب مرة ثانية').catch(() => {});
          continue;
        }

        if (!transcript || transcript.length < 2) continue;

        // Leave trigger check (voice)
        if (isLeaveTrigger(transcript)) {
          session.active = false;
          break;
        }

        // Show transcript
        await textChannel.send(`🎤 **أنت:** ${transcript}`).catch(() => {});

        // AI reply
        let reply;
        try {
          reply = await getVoiceAIReply(transcript, history, guild.name);
        } catch (e) {
          console.error('[VoiceAI] AI error:', e.message);
          reply = 'عندي مشكلة تقنية بسيطة، جرب مرة ثانية.';
        }

        if (!reply) continue;

        // Update history (keep last 10 turns = 20 entries)
        history.push({ role: 'user', content: transcript });
        history.push({ role: 'assistant', content: reply });
        if (history.length > 20) history.splice(0, 2);

        // Show AI reply
        await textChannel.send(`🤖 **Flyt:** ${reply}`).catch(() => {});

        // TTS → Play
        try {
          const audio = await generateTTS(reply);
          if (audio) await playBuffer(connection, audio);
        } catch (e) {
          console.error('[VoiceAI] TTS/Play error:', e.message);
          // Continue loop even if TTS fails — text reply still works
        }

      } catch (err) {
        if (!session.active) break;
        console.error('[VoiceAI] Loop error:', err.message);
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    // Cleanup
    await _cleanup(guild.id, textChannel);
  })();
}

async function stopVoiceAI(guildId, textChannel) {
  const session = sessions.get(guildId);
  if (!session) return;
  session.active = false;
  await _cleanup(guildId, textChannel || session.textChannel);
}

async function _cleanup(guildId, textChannel) {
  const session = sessions.get(guildId);
  if (session) {
    session.active = false;
    try { session.connection.destroy(); } catch {}
  }
  sessions.delete(guildId);

  if (textChannel) {
    await textChannel.send('👋 طلعت من الفويس — وداعاً! 🎤').catch(() => {});
  }
}

module.exports = {
  isVoiceTrigger,
  isLeaveTrigger,
  startVoiceAI,
  stopVoiceAI,
  sessions
};
