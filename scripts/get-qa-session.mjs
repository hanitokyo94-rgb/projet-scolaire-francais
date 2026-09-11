// Get a valid QA session token + full user info from Postgres,
// formatted exactly as the client's auth_session localStorage shape.
import { readFileSync } from "node:fs";
import pg from "pg";

const env = Object.fromEntries(
  readFileSync("/home/z/my-project/dorx-agent-discord/.env", "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    }),
);

const cs = env.DATABASE_URL.replace(/sslmode=[^&?]*/g, "").replace(/[?&]$/, "");
const pool = new pg.Pool({ connectionString: cs, ssl: { rejectUnauthorized: false } });

const r = (
  await pool.query(
    `SELECT s.id AS token, s.access_token, u.discord_id, u.username,
            u.avatar_hash, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.expires_at > now()
     ORDER BY s.expires_at DESC LIMIT 1`,
  )
).rows[0];

const session = {
  user: {
    id: r.discord_id,
    username: r.username,
    email: "",
    avatar: r.avatar_hash || undefined,
    discordId: r.discord_id,
    discordToken: r.access_token || undefined,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  },
  token: r.token,
  selectedGuildId: "960872371441532939",
};
console.log(JSON.stringify(session));
await pool.end();
