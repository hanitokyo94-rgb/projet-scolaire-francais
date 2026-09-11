const DISCORD_API_URL = "https://discord.com/api/v10";
function getBotToken() {
    return process.env.DISCORD_BOT_TOKEN || "";
}
function getHeaders(token) {
    return {
        Authorization: `Bot ${token || getBotToken()}`,
        "Content-Type": "application/json",
    };
}
export async function getGuild(guildId) {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}`, {
        headers: getHeaders(),
    });
    if (!res.ok)
        throw new Error(`Failed to fetch guild ${guildId}: ${res.status}`);
    return res.json();
}
export async function getMember(guildId, userId) {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${userId}`, {
        headers: getHeaders(),
    });
    if (!res.ok)
        throw new Error(`Failed to fetch member ${userId}: ${res.status}`);
    return res.json();
}
export async function getGuildRoles(guildId) {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: getHeaders(),
    });
    if (!res.ok)
        throw new Error(`Failed to fetch roles: ${res.status}`);
    return res.json();
}
export async function assignRole(guildId, userId, roleId) {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${userId}/roles/${roleId}`, { method: "PUT", headers: getHeaders() });
    if (!res.ok)
        throw new Error(`Failed to assign role: ${res.status}`);
}
export async function removeRole(guildId, userId, roleId) {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${userId}/roles/${roleId}`, { method: "DELETE", headers: getHeaders() });
    if (!res.ok && res.status !== 404)
        throw new Error(`Failed to remove role: ${res.status}`);
}
export async function sendDM(userId, content) {
    const dm = await fetch(`${DISCORD_API_URL}/users/@me/channels`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ recipient_id: userId }),
    });
    if (!dm.ok)
        throw new Error("Failed to create DM channel");
    const { id } = await dm.json();
    const msg = await fetch(`${DISCORD_API_URL}/channels/${id}/messages`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ content }),
    });
    if (!msg.ok)
        throw new Error("Failed to send DM");
}
export async function getUserGuilds(oauthToken) {
    const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
        headers: { Authorization: `Bearer ${oauthToken}` },
    });
    if (!res.ok)
        throw new Error("Failed to fetch user guilds");
    return res.json();
}
export async function getUser(oauthToken) {
    const res = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${oauthToken}` },
    });
    if (!res.ok)
        throw new Error("Failed to fetch user");
    return res.json();
}
