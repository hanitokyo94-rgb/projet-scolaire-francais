/**
 * TEMP visual-test seed: level rows for the preview user + 5 dummy members
 * so the dashboard Level/Rank/XP cards show meaningful data.
 * Run with --delete to remove exactly the rows this script created.
 * Usage: npx tsx scripts/seed-preview-level.ts [--delete]
 */
import { Client } from "pg";

const PREVIEW_ID = "1268500000000000001";
const DUMMIES = ["999999999999999901", "999999999999999902", "999999999999999903", "999999999999999904", "999999999999999905"];
const GLOBAL_GUILD = "__global__";

/* Mee6 curve — mirrors discord_bot/level/global.js */
const xpForLevel = (l: number) => 5 * l * l + 50 * l + 100;
const levelFromXp = (xp: number) => {
  let level = 0;
  let rest = xp;
  while (level < 100 && rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return level;
};

import "dotenv/config";
const cs = (process.env.DATABASE_URL || "").replace(/[?&]sslmode=require/, "");
if (!cs) throw new Error("DATABASE_URL is not set");
const c = new Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();

if (process.argv[2] === "--delete") {
  const ids = [PREVIEW_ID, ...DUMMIES];
  const res = await c.query("DELETE FROM levels WHERE guild_id = $1 AND user_id = ANY($2::text[]) RETURNING user_id", [
    GLOBAL_GUILD,
    ids,
  ]);
  console.log("deleted level rows:", res.rows.length);
  await c.end();
  process.exit(0);
}

// preview user: level ~7 with partial progress; dummies spread around it
const rows: { userId: string; xp: number }[] = [
  { userId: DUMMIES[0], xp: 12000 },
  { userId: PREVIEW_ID, xp: 2718 },
  { userId: DUMMIES[1], xp: 4100 },
  { userId: DUMMIES[2], xp: 1800 },
  { userId: DUMMIES[3], xp: 500 },
  { userId: DUMMIES[4], xp: 90 },
];

// idempotent: clear any previous seed rows first
await c.query("DELETE FROM levels WHERE guild_id = $1 AND user_id = ANY($2::text[])", [
  GLOBAL_GUILD,
  [PREVIEW_ID, ...DUMMIES],
]);

for (const r of rows) {
  const level = levelFromXp(r.xp);
  const textXp = Math.round(r.xp * 0.72);
  const voiceXp = r.xp - textXp;
  await c.query(
    `INSERT INTO levels (guild_id, user_id, xp, level, text_xp, text_level, voice_xp, voice_level, last_message_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
    [GLOBAL_GUILD, r.userId, r.xp, level, textXp, level, voiceXp, level]
  );
}

const preview = rows.find((r) => r.userId === PREVIEW_ID)!;
console.log(
  `seeded 6 level rows — preview: xp=${preview.xp} level=${levelFromXp(preview.xp)} inLevel=${preview.xp - (() => { let s = 0; for (let i = 0; i < levelFromXp(preview.xp); i++) s += xpForLevel(i); return s; })()}`
);
await c.end();
