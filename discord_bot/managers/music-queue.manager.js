const musicQueues = new Map();
global.musicQueues = musicQueues;

function getMusicQueue(guildId) {
    if (!musicQueues.has(guildId)) {
        musicQueues.set(guildId, {
            tracks: [],
            current: null,
            loop: false,
            volume: 100,
            connection: null,
            player: null,
            isPlaying: false
        });
    }
    return musicQueues.get(guildId);
}

function clearMusicQueue(guildId) {
    musicQueues.delete(guildId);
}

function removeMusicQueue(guildId) {
    musicQueues.delete(guildId);
}

module.exports = { getMusicQueue, getQueue: getMusicQueue, clearMusicQueue, removeMusicQueue, musicQueues };
