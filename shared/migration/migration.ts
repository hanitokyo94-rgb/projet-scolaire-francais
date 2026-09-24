/**
 * Phase 6 — Migration Stage Enum & Config
 * Controls the dual-write behaviour per repo type.
 *
 * Stages (in order):
 *   JSON_ONLY      → reads/writes to JSON only (default, unchanged)
 *   DUAL_WRITE     → writes to both JSON + cloud DB; reads from JSON (shadow mode)
 *   CLOUD_READS    → writes to both; reads from cloud DB (validation stage)
 *   CLOUD_ONLY     → reads/writes cloud DB only; JSON writes archived
 */

export enum MigrationStage {
  JSON_ONLY   = "json_only",
  DUAL_WRITE  = "dual_write",
  CLOUD_READS = "cloud_reads",
  CLOUD_ONLY  = "cloud_only",
}

export interface MigrationConfig {
  /** Current active stage for a repo type */
  stage: MigrationStage;
  /**
   * If true, cloud-write errors are swallowed and logged (shadow mode).
   * Set to false only in CLOUD_ONLY to make cloud writes the critical path.
   */
  shadowWrite: boolean;
  /** Human-readable label for logging */
  label: string;
}

// Per-repo migration configs. The cloud DB is now the single source of truth,
// so every repo defaults to CLOUD_ONLY (reads + writes hit the DB only). JSON
// is retained solely as a one-off migration source via the backfill scripts.
// A specific repo can still be pinned back via MIGRATION_STAGE_<KEY> env override.
const CONFIGS: Record<string, MigrationConfig> = {
  guild_settings:         { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "GuildSettings" },
  tickets:                { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Tickets" },
  levels:                 { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Levels" },
  subscriptions:          { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Subscriptions" },
  custom_actions:         { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "CustomActions" },
  autorole:               { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Autorole" },
  warns:                  { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Warns" },
  redeem_codes:           { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "RedeemCodes" },
  character_personas:     { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "CharacterPersonas" },
  streaming_subscriptions:{ stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "StreamingSubs" },
  ai_conversations:       { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "AIConversations" },
  server_memory:          { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "ServerMemory" },
  usage:                  { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Usage" },
  transactions:           { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Transactions" },
  welcome:                { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Welcome" },
  temp_voice_config:      { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "TempVoiceConfig" },
  protection:             { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Protection" },
  users:                  { stage: MigrationStage.CLOUD_ONLY,  shadowWrite: false, label: "Users" },
};

export function getMigrationConfig(repoKey: string): MigrationConfig {
  return CONFIGS[repoKey] ?? {
    stage: MigrationStage.JSON_ONLY,
    shadowWrite: true,
    label: repoKey,
  };
}

/** Override a config at runtime (e.g. for gradual cutover via env var) */
export function setMigrationStage(repoKey: string, stage: MigrationStage): void {
  if (!CONFIGS[repoKey]) {
    CONFIGS[repoKey] = { stage, shadowWrite: true, label: repoKey };
  } else {
    CONFIGS[repoKey].stage = stage;
  }
}

const REPO_KEY_ALIASES: Record<string, string> = {
  // Historical env names kept the dashboard in DUAL_WRITE because they did not
  // exactly match registry keys. Accept them so existing deployments cut over.
  autoroles: "autorole",
  servermemory: "server_memory",
};

function normalizeRepoKey(rawKey: string): string {
  const lower = rawKey.toLowerCase();
  return REPO_KEY_ALIASES[lower] ?? lower;
}

/** Read migration stage from env override: MIGRATION_STAGE_<KEY>=cloud_reads */
export function applyEnvOverrides(): void {
  const prefix = "MIGRATION_STAGE_";
  for (const [envKey, value] of Object.entries(process.env)) {
    if (!envKey.startsWith(prefix)) continue;
    const repoKey = normalizeRepoKey(envKey.slice(prefix.length));
    const stage = String(value).toLowerCase() as MigrationStage;
    if (Object.values(MigrationStage).includes(stage)) {
      setMigrationStage(repoKey, stage);
    }
  }
}
