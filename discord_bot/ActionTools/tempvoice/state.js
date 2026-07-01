'use strict';

// In-memory registry of active temp rooms.
//   channelId -> { guildId, ownerId, createdAt }
// Lives only while the bot process runs; rooms are auto-deleted when empty so
// state does not need to survive restarts. On restart, orphan empty rooms are
// cleaned by the voice handler's sweep.
const activeRooms = new Map();

function addRoom(channelId, data) {
    activeRooms.set(channelId, { ...data, createdAt: Date.now() });
}

function getRoom(channelId) {
    return activeRooms.get(channelId) || null;
}

function isTempRoom(channelId) {
    return activeRooms.has(channelId);
}

function removeRoom(channelId) {
    activeRooms.delete(channelId);
}

function setOwner(channelId, ownerId) {
    const r = activeRooms.get(channelId);
    if (r) r.ownerId = ownerId;
}

function getOwner(channelId) {
    return activeRooms.get(channelId)?.ownerId || null;
}

module.exports = { activeRooms, addRoom, getRoom, isTempRoom, removeRoom, setOwner, getOwner };
