import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";

/**
 * word_filter_lists
 * Stores categorized banned words per guild with severity tiers:
 * - "mild": logged only in security logs or ignored depending on sensitivity
 * - "profanity": standard curses / insults (warn / mute / delete)
 * - "slur": severe slurs, hate speech, extreme profanity (heavy punishment)
 */
export const wordFilterLists = pgTable(
  "word_filter_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    word: text("word").notNull(),
    severity: text("severity").notNull(), // 'mild' | 'profanity' | 'slur'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    guildSeverityIdx: index("word_filter_guild_severity_idx").on(t.guildId, t.severity),
    guildWordIdx: index("word_filter_guild_word_idx").on(t.guildId, t.word),
  })
);
