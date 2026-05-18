const DISCORD_API_URL = "https://discord.com/api/v10";

function getBotToken(): string {
  return process.env.DISCORD_BOT_TOKEN || "";
}

function getHeaders(token?: string): Record<string, string> {
  return {
    Authorization: `Bot ${token || getBotToken()}`,
    "Content-Type": "application/json",
  };
}

export async function getGuild(guildId: string): Promise<any> {
  const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to fetch guild ${guildId}: ${res.status}`);
  return res.json();
}

export async function getMember(guildId: string, userId: string): Promise<any> {
  const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${userId}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to fetch member ${userId}: ${res.status}`);
  return res.json();
}

export async function getGuildRoles(guildId: string): Promise<any[]> {
  const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to fetch roles: ${res.status}`);
  return res.json();
}

export async function assignRole(guildId: string, userId: string, roleId: string): Promise<void> {
  const res = await fetch(
    `${DISCORD_API_URL}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    { method: "PUT", headers: getHeaders() }
  );
  if (!res.ok) throw new Error(`Failed to assign role: ${res.status}`);
}

export async function removeRole(guildId: string, userId: string, roleId: string): Promise<void> {
  const res = await fetch(
    `${DISCORD_API_URL}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    { method: "DELETE", headers: getHeaders() }
  );
  if (!res.ok && res.status !== 404) throw new Error(`Failed to remove role: ${res.status}`);
}

export async function sendDM(userId: string, content: string): Promise<void> {
  const dm = await fetch(`${DISCORD_API_URL}/users/@me/channels`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ recipient_id: userId }),
  });
  if (!dm.ok) throw new Error("Failed to create DM channel");
  const { id } = await dm.json();
  const msg = await fetch(`${DISCORD_API_URL}/channels/${id}/messages`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ content }),
  });
  if (!msg.ok) throw new Error("Failed to send DM");
}

export async function getUserGuilds(oauthToken: string): Promise<any[]> {
  const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
    headers: { Authorization: `Bearer ${oauthToken}` },
  });
  if (!res.ok) throw new Error("Failed to fetch user guilds");
  return res.json();
}

export async function getUser(oauthToken: string): Promise<any> {
  const res = await fetch(`${DISCORD_API_URL}/users/@me`, {
    headers: { Authorization: `Bearer ${oauthToken}` },
  });
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}
