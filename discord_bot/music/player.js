'use strict';
// ─── Music · player.js — Components V2 player card for /play ─────────────────
// The /play command answers with a V2 card showing the current track plus
// control buttons (pause/resume · skip · stop all · volume ± · loop). The
// buttons use their own `pp_` customId prefix so they never collide with the
// legacy canvas music panel (`mp_`): pressing them rebuilds THIS card in V2
// instead of swapping it back to the old panel.
//
// CustomIds: pp_<action>_<guildId>  (action: pause | skip | stop | vup | vdn | loop)

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { ACCENT } = require('../commands/v2');

const PREFIX = 'pp_';

function parseCustomId(customId) {
  const m = /^pp_([a-z]+)_(\d{10,21})$/.exec(String(customId || ''));
  if (!m) return null;
  return { action: m[1], guildId: m[2] };
}

/** Row 1: pause/resume · skip · stop-all. Row 2: volume ± · loop. */
function controlRows(guildId, { lang, paused, loop }) {
  const isAr = lang === 'ar';
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}pause_${guildId}`)
      .setLabel(paused ? (isAr ? '▶️ استمرار' : '▶️ Resume') : (isAr ? '⏸️ إيقاف مؤقت' : '⏸️ Pause'))
      .setStyle(paused ? ButtonStyle.Success : ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`${PREFIX}skip_${guildId}`)
      .setLabel(isAr ? '⏭️ التالية' : '⏭️ Skip')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${PREFIX}stop_${guildId}`)
      .setLabel(isAr ? '⏹️ إيقاف كلي' : '⏹️ Stop all')
      .setStyle(ButtonStyle.Danger),
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}vup_${guildId}`)
      .setLabel(isAr ? '🔊 رفع الصوت' : '🔊 Volume up')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${PREFIX}vdn_${guildId}`)
      .setLabel(isAr ? '🔉 خفض الصوت' : '🔉 Volume down')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${PREFIX}loop_${guildId}`)
      .setLabel(loop ? (isAr ? '🔁 التكرار: مفعل' : '🔁 Loop: on') : (isAr ? '➡️ التكرار: مغلق' : '➡️ Loop: off'))
      .setStyle(loop ? ButtonStyle.Success : ButtonStyle.Secondary),
  );
  return [row1, row2];
}

/** Minimal "stopped" card (after Stop all). */
function buildStoppedContainer(lang) {
  const isAr = lang === 'ar';
  const container = new ContainerBuilder().setAccentColor(ACCENT);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(isAr ? '## ⏹️ توقف التشغيل' : '## ⏹️ Playback stopped'),
    new TextDisplayBuilder().setContent(isAr
      ? 'تم إيقاف الموسيقى ومسح القائمة — استخدم `/play` أو اكتب اسم الأغنية لتشغيل شيء جديد.'
      : 'Music stopped and the queue was cleared — use `/play` or just type a track name to start something new.'),
  );
  return container;
}

/** The full now-playing card. */
function buildPlayerContainer(guildId, {
  lang = 'ar',
  track,
  paused = false,
  volume = 100,
  loop = false,
  queueLength = 0,
  guildIcon = null,
} = {}) {
  if (!track) return buildStoppedContainer(lang);
  const isAr = lang === 'ar';
  const container = new ContainerBuilder().setAccentColor(ACCENT);

  const title = track.title || (isAr ? 'مقطع' : 'Track');
  const headTexts = [
    new TextDisplayBuilder().setContent(`## 🎵 ${isAr ? 'يُشغَّل الآن' : 'Now Playing'}`),
    new TextDisplayBuilder().setContent(`**${title}**\n${track.author || '—'} · ${track.durationStr || '?'}`),
  ];
  // Section NEEDS an accessory on Discord — only use it when we actually
  // have cover art (track artwork first, guild icon as fallback).
  const art = track.artworkUrl || guildIcon || null;
  if (art) {
    container.addSectionComponents(
      new SectionBuilder().addTextDisplayComponents(...headTexts)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(art)),
    );
  } else {
    container.addTextDisplayComponents(...headTexts);
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# 👤 ${track.requester || '—'}  •  🔊 ${volume}%  •  ${loop ? '🔁' : '➡️'} ${isAr ? (loop ? 'تكرار' : 'بدون تكرار') : (loop ? 'loop' : 'no loop')}  •  📋 ${queueLength} ${isAr ? 'في القائمة' : 'queued'}`,
    ),
  );

  for (const row of controlRows(guildId, { lang, paused, loop })) {
    container.addActionRowComponents(row);
  }
  return container;
}

/** Rebuild + edit the card from live queue state. */
async function refreshCard(interaction, guildId, lang) {
  const { getQueue } = require('../lavalink');
  const q = getQueue(guildId);
  const container = (q && (q.current || q.tracks?.length))
    ? buildPlayerContainer(guildId, {
        lang,
        track: q.current || q.tracks[0],
        paused: Boolean(q.player?.paused),
        volume: q.volume ?? 100,
        loop: Boolean(q.loop),
        queueLength: q.tracks?.length || 0,
        guildIcon: interaction.guild?.iconURL?.({ size: 256 }) || null,
      })
    : buildStoppedContainer(lang);
  await interaction.message.edit({ components: [container] }).catch(() => {});
}

/** Button dispatcher (interaction.handler.js routes `pp_` here). */
async function handlePlayerButton(interaction) {
  const parsed = parseCustomId(interaction.customId);
  if (!parsed) return false;
  const { action, guildId } = parsed;
  const { getRepos } = require('../services/db');
  const { getGuildLang } = require('../commands/i18n');
  const { pauseMusic, resumeMusic, skipTrack, stopMusic, setVolume, toggleLoop, getQueue } = require('../lavalink');

  let repos = null;
  try { repos = getRepos(); } catch { /* not ready */ }
  const lang = await getGuildLang(repos, guildId);

  await interaction.deferUpdate().catch(() => {});
  try {
    const q = getQueue(guildId);
    if (action === 'pause') {
      if (q?.player?.paused) await resumeMusic(guildId);
      else await pauseMusic(guildId);
    } else if (action === 'skip') {
      await skipTrack(guildId);
    } else if (action === 'stop') {
      await stopMusic(guildId);
    } else if (action === 'vup') {
      await setVolume(guildId, Math.min(100, (q?.volume ?? 100) + 10));
    } else if (action === 'vdn') {
      await setVolume(guildId, Math.max(0, (q?.volume ?? 100) - 10));
    } else if (action === 'loop') {
      toggleLoop(guildId);
    }

    if (action === 'skip') {
      // playNext fires from the player 'end' event — give it a beat so the
      // refreshed card shows the NEW track, not the skipped one.
      await new Promise((r) => setTimeout(r, 1500));
    }
    await refreshCard(interaction, guildId, lang);
  } catch (e) {
    console.error('[PlayerButton] action failed:', e.message);
  }
  return true;
}

module.exports = { PREFIX, parseCustomId, buildPlayerContainer, buildStoppedContainer, handlePlayerButton };
