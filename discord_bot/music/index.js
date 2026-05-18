'use strict';

const { buildMusicPanel, buildMusicButtons, buildPlaylistSelect } = require('./components');
const { handleMusicButton, handleMusicSelect, updatePanelMessage } = require('./interactions');
const { addToFavorites, addToPlaylist, getUserPlaylists } = require('./storage');
const { generateSongCard } = require('./canvas');

module.exports = {
    buildMusicPanel,
    buildMusicButtons,
    buildPlaylistSelect,
    handleMusicButton,
    handleMusicSelect,
    updatePanelMessage,
    addToFavorites,
    addToPlaylist,
    getUserPlaylists,
    generateSongCard,
};
