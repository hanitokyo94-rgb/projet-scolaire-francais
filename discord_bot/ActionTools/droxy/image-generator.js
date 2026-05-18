'use strict';

const axios = require('axios');
const { KTAI_BASE, KTAI_KEY, MODEL_ID_MAP, IMG_MODEL } = require('./utils');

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

module.exports = { generateImage };
