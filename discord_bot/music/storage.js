'use strict';

const { getRepos } = require('../services/db');

async function loadPlaylists() {
    return getRepos().jsonDocumentRepo.getOrDefault('music_playlists', 'all', {});
}

async function savePlaylists(data) {
    await getRepos().jsonDocumentRepo.save('music_playlists', 'all', data);
}

async function getUserPlaylists(userId) {
    const all = await loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    return all[userId];
}

async function addToFavorites(userId, track) {
    const all = await loadPlaylists();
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
    await savePlaylists(all);
}

async function addToPlaylist(userId, listName, track) {
    const all = await loadPlaylists();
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
    await savePlaylists(all);
    return all[userId].lists[listName].length;
}

async function createPlaylist(userId, listName) {
    const all = await loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    if (!all[userId].lists[listName]) all[userId].lists[listName] = [];
    await savePlaylists(all);
}

module.exports = {
    loadPlaylists,
    savePlaylists,
    getUserPlaylists,
    addToFavorites,
    addToPlaylist,
    createPlaylist,
};
