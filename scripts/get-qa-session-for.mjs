// QA session for a SPECIFIC discord user (default: the user-agent allowlist).
// Reuses an active session if one exists, otherwise mints a short-lived QA
// session row so agent-browser can inject auth_session like a real login.
import { readFileSync } from "node:fs";
import pg from "pg";

const TARGET = process.argv[2] || "1170686818224705607";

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

const u = (
  await pool.query(
    `SELECT id, discord_id, username, avatar_hash, created_at FROM users WHERE discord_id = $1 LIMIT 1`,
    [TARGET],
  )
).rows[0];
if (!u) {
  console.error(JSON.stringify({ error: "user not found", discord_id: TARGET }));
  process.exit(1);
}

let token = (
  await pool.query(
    `SELECT s.id AS token FROM sessions s WHERE s.user_id = $1 AND s.expires_at > now()
     ORDER BY s.expires_at DESC LIMIT 1`,
    [u.id],
  )
).rows[0]?.token;

if (!token) {
  token = `qa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 18)}`;
  await pool.query(
    `INSERT INTO sessions (id, user_id, access_token, expires_at, created_at)
     VALUES ($1, $2, NULL, now() + interval '2 hours', now())`,
    [token, u.id],
  );
  console.error("[qa] minted fresh 2h session");
}

const session = {
  user: {
    id: u.discord_id,
    username: u.username,
    email: "",
    avatar: u.avatar_hash || undefined,
    discordId: u.discord_id,
    createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at),
  },
  token,
  selectedGuildId: "960872371441532939",
};
console.log(JSON.stringify(session));
await pool.end();
