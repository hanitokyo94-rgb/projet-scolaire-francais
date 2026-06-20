'use strict';

const fs   = require('fs');
const path = require('path');

const PLAYLISTS_PATH = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'playlists.json');

function loadPlaylists() {
    try {
        if (!fs.existsSync(PLAYLISTS_PATH)) return {};
        return JSON.parse(fs.readFileSync(PLAYLISTS_PATH, 'utf8'));
    } catch { return {}; }
}

function savePlaylists(data) {
    try {
        fs.mkdirSync(path.dirname(PLAYLISTS_PATH), { recursive: true });
        fs.writeFileSync(PLAYLISTS_PATH, JSON.stringify(data, null, 2));
    } catch (e) { console.error('[Playlists] Save error:', e.message); }
}

function getUserPlaylists(userId) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    return all[userId];
}

function addToFavorites(userId, track) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    const existing = all[userId].favorites.find(t => t.title === track.title);
    if (!existing) {
        all[userId].favorites.unshift({
            title:      track.title,
            author:     track.author     || null,
            duration:   track.durationStr || '?',
            artworkUrl: track.artworkUrl  || null,
        });
    }
    savePlaylists(all);
}

function addToPlaylist(userId, listName, track) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    if (!all[userId].lists[listName]) all[userId].lists[listName] = [];
    const existing = all[userId].lists[listName].find(t => t.title === track.title);
    if (!existing) {
        all[userId].lists[listName].push({
            title:      track.title,
            author:     track.author     || null,
            duration:   track.durationStr || '?',
            artworkUrl: track.artworkUrl  || null,
        });
    }
    savePlaylists(all);
    return all[userId].lists[listName].length;
}

function createPlaylist(userId, listName) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    if (!all[userId].lists[listName]) all[userId].lists[listName] = [];
    savePlaylists(all);
}

module.exports = {
    loadPlaylists,
    savePlaylists,
    getUserPlaylists,
    addToFavorites,
    addToPlaylist,
    createPlaylist,
};
