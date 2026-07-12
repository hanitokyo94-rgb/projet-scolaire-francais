import fetch from "node-fetch";

const token = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.TEST_GUILD_ID;

async function test() {
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${token}` }
    });
    console.log("Status:", res.status);
    const text = await res.text();
    console.log("Body length:", text.length);
    if (res.status === 200) {
      const chans = JSON.parse(text);
      console.log("Channels count:", chans.length);
      console.log("First 3 channels:", chans.slice(0, 3).map(c => ({ id: c.id, name: c.name, type: c.type })));
    } else {
      console.log("Error details:", text);
    }
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
