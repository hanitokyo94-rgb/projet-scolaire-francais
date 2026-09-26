import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { wordFilterLists } from "../schema/word-filter.js";
class PgWordFilterRepo {
  get db() {
    return getDb();
  }
  /**
   * Get all custom words for a guild categorized by severity tier.
   */
  async getByGuildId(guildId) {
    const rows = await this.db.select().from(wordFilterLists).where(eq(wordFilterLists.guildId, guildId));
    const result = {
      mild: [],
      profanity: [],
      slur: []
    };
    for (const r of rows) {
      if (r.severity === "mild") result.mild.push(r.word);
      else if (r.severity === "profanity") result.profanity.push(r.word);
      else if (r.severity === "slur") result.slur.push(r.word);
    }
    return result;
  }
  /**
   * Add a single word with a severity tier.
   */
  async addWord(guildId, word, severity) {
    const trimmed = word.trim();
    if (!trimmed) return;
    await this.removeWord(guildId, trimmed);
    await this.db.insert(wordFilterLists).values({
      guildId,
      word: trimmed,
      severity
    });
  }
  /**
   * Remove a word from any severity tier in this guild.
   */
  async removeWord(guildId, word) {
    const trimmed = word.trim();
    if (!trimmed) return;
    await this.db.delete(wordFilterLists).where(
      and(
        eq(wordFilterLists.guildId, guildId),
        eq(wordFilterLists.word, trimmed)
      )
    );
  }
  /**
   * Replace words for a specific severity tier.
   */
  async setWords(guildId, severity, words) {
    await this.db.delete(wordFilterLists).where(
      and(
        eq(wordFilterLists.guildId, guildId),
        eq(wordFilterLists.severity, severity)
      )
    );
    const cleanWords = Array.from(
      new Set(words.map((w) => w.trim()).filter(Boolean))
    );
    if (cleanWords.length > 0) {
      await this.db.insert(wordFilterLists).values(
        cleanWords.map((word) => ({
          guildId,
          word,
          severity
        }))
      );
    }
  }
  /**
   * Sync all three severity tiers at once.
   */
  async syncAll(guildId, lists) {
    await this.setWords(guildId, "mild", lists.mild || []);
    await this.setWords(guildId, "profanity", lists.profanity || []);
    await this.setWords(guildId, "slur", lists.slur || []);
  }
  /**
   * Delete all custom words for a guild.
   */
  async clear(guildId) {
    await this.db.delete(wordFilterLists).where(eq(wordFilterLists.guildId, guildId));
  }
}
export {
  PgWordFilterRepo
};
