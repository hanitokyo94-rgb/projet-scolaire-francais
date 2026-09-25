import { JsonUserRepo, JsonGuildSettingsRepo, JsonLevelRepo, JsonTicketRepo, JsonProtectionRepo, JsonWelcomeRepo, JsonSubscriptionRepo, JsonCustomActionRepo, JsonAutoroleRepo, JsonWarnRepo, JsonRedeemCodeRepo, JsonCharacterPersonaRepo, JsonStreamingSubscriptionRepo, JsonAIConversationRepo, JsonServerMemoryRepo, JsonUsageRepo, JsonTransactionRepo, JsonTempVoiceConfigRepo, } from "./json/index.js";
// Cloud repos — imported lazily so the server DB modules only load on the server
import { PgUserRepo, PgGuildSettingsRepo, PgLevelRepo, PgTicketRepo, PgProtectionRepo, PgWelcomeRepo, PgSubscriptionRepo, PgCustomActionRepo, PgAutoroleRepo, PgWarnRepo, PgRedeemCodeRepo, PgCharacterPersonaRepo, PgStreamingSubscriptionRepo, PgTransactionRepo, PgJsonDocumentRepo, PgGuildBalanceRepo, PgPricingConfigRepo, PgDiscountCodeRepo, PgTopupPackageRepo, PgDataTransferRepo, PgInvitesRepo, PgAfkRepo, PgWordFilterRepo, } from "../../server/db/postgres/repos/index.js";
import { MongoAIConversationRepo, MongoServerMemoryRepo, MongoUsageRepo, MongoTempVoiceConfigRepo, } from "../../server/db/mongo/repos/index.js";
import { createMigratingRepo } from "../migration/migrating-repo.factory.js";
import { applyEnvOverrides } from "../migration/migration.js";
// Apply any MIGRATION_STAGE_* env overrides before building the registry
applyEnvOverrides();
class RepoRegistry {
    jsonDocumentRepo = new PgJsonDocumentRepo();
    // Billing / credit domain (Phase 2). Direct Pg — NOT wrapped in
    // createMigratingRepo: money movement needs SELECT FOR UPDATE + idempotency
    // (Postgres only), and the migrating proxy's write-heuristic would misclassify
    // credit()/debit() as reads. Mirrors the jsonDocumentRepo precedent above.
    guildBalanceRepo = new PgGuildBalanceRepo();
    pricingConfigRepo = new PgPricingConfigRepo();
    discountCodeRepo = new PgDiscountCodeRepo();
    topupPackageRepo = new PgTopupPackageRepo();
    dataTransferRepo = new PgDataTransferRepo();
    userRepo = createMigratingRepo("users", new JsonUserRepo(), new PgUserRepo());
    guildSettingsRepo = createMigratingRepo("guild_settings", new JsonGuildSettingsRepo(), new PgGuildSettingsRepo());
    levelRepo = createMigratingRepo("levels", new JsonLevelRepo(), new PgLevelRepo());
    ticketRepo = createMigratingRepo("tickets", new JsonTicketRepo(), new PgTicketRepo());
    protectionRepo = createMigratingRepo("protection", new JsonProtectionRepo(), new PgProtectionRepo());
    welcomeRepo = createMigratingRepo("welcome", new JsonWelcomeRepo(), new PgWelcomeRepo());
    subscriptionRepo = createMigratingRepo("subscriptions", new JsonSubscriptionRepo(), new PgSubscriptionRepo());
    customActionRepo = createMigratingRepo("custom_actions", new JsonCustomActionRepo(), new PgCustomActionRepo());
    autoroleRepo = createMigratingRepo("autorole", new JsonAutoroleRepo(), new PgAutoroleRepo());
    warnRepo = createMigratingRepo("warns", new JsonWarnRepo(), new PgWarnRepo());
    redeemCodeRepo = createMigratingRepo("redeem_codes", new JsonRedeemCodeRepo(), new PgRedeemCodeRepo());
    characterPersonaRepo = createMigratingRepo("character_personas", new JsonCharacterPersonaRepo(), new PgCharacterPersonaRepo());
    streamingSubscriptionRepo = createMigratingRepo("streaming_subscriptions", new JsonStreamingSubscriptionRepo(), new PgStreamingSubscriptionRepo());
    aiConversationRepo = createMigratingRepo("ai_conversations", new JsonAIConversationRepo(), new MongoAIConversationRepo());
    serverMemoryRepo = createMigratingRepo("server_memory", new JsonServerMemoryRepo(), new MongoServerMemoryRepo());
    usageRepo = createMigratingRepo("usage", new JsonUsageRepo(), new MongoUsageRepo());
    transactionRepo = createMigratingRepo("transactions", new JsonTransactionRepo(), new PgTransactionRepo());
    tempVoiceConfigRepo = createMigratingRepo("temp_voice_config", new JsonTempVoiceConfigRepo(), new MongoTempVoiceConfigRepo());
    invitesRepo = new PgInvitesRepo();
    afkRepo = new PgAfkRepo();
    wordFilterRepo = new PgWordFilterRepo();
}
export const repos = new RepoRegistry();
