import { getDb } from "../../server/db/postgres/client.js";
import { getLogger } from "../../shared/log/index.js";
import { sql } from "drizzle-orm";

// Matches a plaintext Discord bot/user token pattern
const DISCORD_TOKEN_RE =
  /^[A-Za-z0-9_-]{24,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}$/;

interface TokenRow {
  id: string;
  access_token_enc: string | null;
  refresh_token_enc: string | null;
}

function isPlaintext(value: string | null): boolean {
  if (!value) return false;
  return DISCORD_TOKEN_RE.test(value);
}

async function main(): Promise<void> {
  const log = getLogger();
  log.info("Sampling 10 random user_tokens rows to verify encryption");

  try {
    const db = getDb();
    const result = await db.execute<TokenRow>(
      sql`SELECT id, access_token_enc, refresh_token_enc
          FROM user_tokens
          ORDER BY random()
          LIMIT 10`
    );

    let plainCount = 0;
    for (const row of result.rows) {
      const accessPlain = isPlaintext(row.access_token_enc);
      const refreshPlain = isPlaintext(row.refresh_token_enc);

      if (accessPlain || refreshPlain) {
        plainCount++;
        log.error(
          { id: row.id, accessPlain, refreshPlain },
          "PLAINTEXT_TOKEN_DETECTED"
        );
      } else {
        log.info({ id: row.id }, "token_encrypted_ok");
      }
    }

    if (plainCount > 0) {
      log.error(
        { plainCount },
        "CRITICAL: plaintext tokens found — run encryption migration immediately"
      );
      process.exit(1);
    }

    log.info({ checked: result.rows.length }, "all_sampled_tokens_encrypted");
    process.exit(0);
  } catch (err: unknown) {
    log.error({ err }, "token_verification_failed");
    process.exit(1);
  }
}

main();
