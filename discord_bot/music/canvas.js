'use strict';

const { createCanvas, loadImage } = require('canvas');

function rrPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function drawWaveform(ctx, x, y, width, paused) {
    const bars    = 32;
    const barW    = 5;
    const totalSp = width - bars * barW;
    const gap     = totalSp / (bars - 1);
    const maxH    = 24;

    for (let i = 0; i < bars; i++) {
        const wave  = 0.4 + Math.sin(i * 0.55) * 0.28 + Math.sin(i * 1.3) * 0.18 + Math.sin(i * 2.2) * 0.08;
        const h     = Math.max(3, Math.round(maxH * Math.min(1, Math.abs(wave))));
        const bx    = x + i * (barW + gap);
        const by    = y - h / 2;
        const ratio = i / bars;

        if (paused) {
            ctx.fillStyle = '#2A2A2A';
        } else if (ratio < 0.35) {
            ctx.fillStyle = '#FF6600';
        } else if (ratio < 0.68) {
            ctx.fillStyle = '#FF8833';
        } else {
            ctx.fillStyle = '#FFAA55';
        }

        rrPath(ctx, bx, by, barW, h, 2);
        ctx.fill();
    }
}

async function drawArtwork(ctx, artworkUrl, x, y, size) {
    if (artworkUrl) {
        try {
            const img = await loadImage(artworkUrl);
            ctx.save();
            rrPath(ctx, x, y, size, size, 14);
            ctx.clip();
            ctx.drawImage(img, x, y, size, size);
            ctx.restore();
            return;
        } catch {}
    }
    const grad = ctx.createRadialGradient(x + size / 2, y + size / 2, 0, x + size / 2, y + size / 2, size / 2);
    grad.addColorStop(0, '#2A1800');
    grad.addColorStop(1, '#0D0D0D');
    ctx.fillStyle = grad;
    rrPath(ctx, x, y, size, size, 14);
    ctx.fill();

    ctx.fillStyle      = '#FF6600';
    ctx.font           = `${Math.round(size * 0.42)}px Arial`;
    ctx.textAlign      = 'center';
    ctx.textBaseline   = 'middle';
    ctx.fillText('♪', x + size / 2, y + size / 2 + 6);
    ctx.textAlign      = 'left';
    ctx.textBaseline   = 'alphabetic';
}

async function generateSongCard(trackInfo, paused = false) {
    const W = 720, H = 240;
    const canvas = createCanvas(W, H);
    const ctx    = canvas.getContext('2d');

    const { title, author, requester, durationStr, artworkUrl } = trackInfo;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0,   '#0F0F0F');
    bgGrad.addColorStop(0.5, '#131210');
    bgGrad.addColorStop(1,   '#1A1105');
    ctx.fillStyle = bgGrad;
    rrPath(ctx, 0, 0, W, H, 18);
    ctx.fill();

    const accentGrad = ctx.createLinearGradient(0, 0, 0, H);
    accentGrad.addColorStop(0,   '#FF6600');
    accentGrad.addColorStop(0.5, '#FF8833');
    accentGrad.addColorStop(1,   'rgba(255,102,0,0.15)');
    ctx.fillStyle = accentGrad;
    rrPath(ctx, 0, 0, 5, H, 3);
    ctx.fill();

    const artX = 22, artY = 24, artSize = 192;
    await drawArtwork(ctx, artworkUrl, artX, artY, artSize);

    ctx.save();
    ctx.shadowColor = '#FF6600';
    ctx.shadowBlur  = 18;
    ctx.strokeStyle = 'rgba(255,102,0,0.75)';
    ctx.lineWidth   = 2;
    rrPath(ctx, artX, artY, artSize, artSize, 14);
    ctx.stroke();
    ctx.restore();

    const TX = artX + artSize + 22;
    const TW = W - TX - 20;

    const isPlay  = !paused;
    const badge   = isPlay ? '▶   يُشغَّل الآن' : '⏸   موقوف';
    const badgeW  = isPlay ? 135 : 95;
    ctx.fillStyle = isPlay ? '#FF6600' : '#3A3A3A';
    rrPath(ctx, TX, 26, badgeW, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 12px Arial';
    ctx.fillText(badge, TX + 10, 43);

    const t = (title || 'أغنية');
    const shortTitle = t.length > 38 ? t.slice(0, 38) + '…' : t;
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 22px Arial';
    ctx.fillText(shortTitle, TX, 93);

    if (author) {
        const a = author.length > 46 ? author.slice(0, 46) + '…' : author;
        ctx.fillStyle = '#BBBBBB';
        ctx.font      = '15px Arial';
        ctx.fillText(a, TX, 118);
    }

    ctx.fillStyle = '#777777';
    ctx.font      = '13px Arial';
    ctx.fillText(`طُلبت بواسطة: ${requester || 'مجهول'}`, TX, 143);

    ctx.fillStyle = '#FF6600';
    ctx.font      = 'bold 14px Arial';
    ctx.fillText(`⏱  ${durationStr || '?'}`, TX, 167);

    drawWaveform(ctx, TX, 196, TW, paused);

    const lineGrad = ctx.createLinearGradient(TX, 0, W - 18, 0);
    lineGrad.addColorStop(0,   '#FF6600');
    lineGrad.addColorStop(0.6, '#FF8833');
    lineGrad.addColorStop(1,   'rgba(255,102,0,0.05)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth   = 2;
    ctx.beginPath();
    ctx.moveTo(TX, H - 8);
    ctx.lineTo(W - 18, H - 8);
    ctx.stroke();

    return canvas.toBuffer('image/png');
}

module.exports = {
    generateSongCard,
};
