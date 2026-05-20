'use strict';

const axios = require('axios');
const { KTAI_BASE, KTAI_KEY, MODEL_ID_MAP, IMG_MODEL } = require('./utils');

// ── Cloud DB Migration: image queue dispatch ─────────────────────────────────
let imageGenerationQueue = null;
try {
    imageGenerationQueue = require('../../../server/queues/setup.js').imageGenerationQueue;
} catch { /* not yet available */ }

/**
 * Enqueue image generation as a BullMQ job (fire-and-forget).
 * Returns job id, or null if queue not available.
 */
async function enqueueImageGeneration(prompt, size, guildId, channelId, userId, modelOverride = null) {
    if (!imageGenerationQueue) return null;
    try {
        const job = await imageGenerationQueue.add('generate', {
            prompt, size, guildId, channelId, userId, modelOverride,
        }, { attempts: 2, removeOnComplete: { age: 3600 } });
        return job.id;
    } catch {
        return null;
    }
}

async function generateImage(prompt, size = '1024x1024', attempt = 1, modelOverride = null) {
    const rawModel  = modelOverride || IMG_MODEL;
    const modelToUse = MODEL_ID_MAP[rawModel] || rawModel;
    try {
        const res = await axios.post(
            `${KTAI_BASE}/images/generations`,
            { model: modelToUse, prompt, n: 1, size },
            {
                headers: { Authorization: `Bearer ${KTAI_KEY}`, 'Content-Type': 'application/json' },
                timeout: 180000,
            }
        );
        const item = res.data?.data?.[0];
        if (!item) throw new Error('empty API response');
        if (item.b64_json) return { type: 'b64', value: Buffer.from(item.b64_json, 'base64') };
        if (item.url) {
            const imgRes = await axios.get(item.url, { responseType: 'arraybuffer', timeout: 60000 });
            return { type: 'b64', value: Buffer.from(imgRes.data) };
        }
        throw new Error(`unexpected response: ${JSON.stringify(item)}`);
    } catch (e) {
        const msg = e.response?.data?.error?.message || e.message || '';
        if ((msg.includes('No available keys') || msg.includes('overloaded') || msg.includes('503') || e.code === 'ECONNRESET') && attempt < 3) {
            await new Promise(r => setTimeout(r, attempt * 4000));
            return generateImage(prompt, size, attempt + 1, modelOverride);
        }
        throw e;
    }
}

module.exports = { generateImage, enqueueImageGeneration };
