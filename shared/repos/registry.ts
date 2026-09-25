import {
  JsonUserRepo,
  JsonGuildSettingsRepo,
  JsonLevelRepo,
  JsonTicketRepo,
  JsonProtectionRepo,
  JsonWelcomeRepo,
  JsonSubscriptionRepo,
  JsonCustomActionRepo,
  JsonAutoroleRepo,
  JsonWarnRepo,
  JsonRedeemCodeRepo,
  JsonCharacterPersonaRepo,
  JsonStreamingSubscriptionRepo,
  JsonAIConversationRepo,
  JsonServerMemoryRepo,
  JsonUsageRepo,
  JsonTransactionRepo,
  JsonTempVoiceConfigRepo,
} from "./json/index.js";

// Cloud repos — imported lazily so the server DB modules only load on the server
import {
  PgUserRepo,
  PgGuildSettingsRepo,
  PgLevelRepo,
  PgTicketRepo,
  PgProtectionRepo,
  PgWelcomeRepo,
  PgSubscriptionRepo,
  PgCustomActionRepo,
  PgAutoroleRepo,
  PgWarnRepo,
  PgRedeemCodeRepo,
  PgCharacterPersonaRepo,
  PgStreamingSubscriptionRepo,
  PgTransactionRepo,
  PgJsonDocumentRepo,
  PgGuildBalanceRepo,
  PgPricingConfigRepo,
  PgDiscountCodeRepo,
  PgTopupPackageRepo,
  PgDataTransferRepo,
  PgInvitesRepo,
  PgAfkRepo,
  PgWordFilterRepo,
} from "../../server/db/postgres/repos/index.js";

import {
  MongoAIConversationRepo,
  MongoServerMemoryRepo,
  MongoUsageRepo,
  MongoTempVoiceConfigRepo,
} from "../../server/db/mongo/repos/index.js";

import { createMigratingRepo } from "../migration/migrating-repo.factory.js";
import { applyEnvOverrides } from "../migration/migration.js";

import type {
  IUserRepo,
  IGuildSettingsRepo,
  ILevelRepo,
  ITicketRepo,
  IProtectionRepo,
  IWelcomeRepo,
  ISubscriptionRepo,
  ICustomActionRepo,
  IAutoroleRepo,
  IWarnRepo,
  IRedeemCodeRepo,
  ICharacterPersonaRepo,
  IStreamingSubscriptionRepo,
  IAIConversationRepo,
  IServerMemoryRepo,
  IUsageRepo,
  ITransactionRepo,
  ITempVoiceConfigRepo,
  IGuildBalanceRepo,
  IPricingConfigRepo,
  IDiscountCodeRepo,
  ITopupPackageRepo,
  IDataTransferRepo,
} from "./interfaces.js";

// Apply any MIGRATION_STAGE_* env overrides before building the registry
applyEnvOverrides();

class RepoRegistry {
  readonly jsonDocumentRepo = new PgJsonDocumentRepo();

  // Billing / credit domain (Phase 2). Direct Pg — NOT wrapped in
  // createMigratingRepo: money movement needs SELECT FOR UPDATE + idempotency
  // (Postgres only), and the migrating proxy's write-heuristic would misclassify
  // credit()/debit() as reads. Mirrors the jsonDocumentRepo precedent above.
  readonly guildBalanceRepo: IGuildBalanceRepo = new PgGuildBalanceRepo();
  readonly pricingConfigRepo: IPricingConfigRepo = new PgPricingConfigRepo();
  readonly discountCodeRepo: IDiscountCodeRepo = new PgDiscountCodeRepo();
  readonly topupPackageRepo: ITopupPackageRepo = new PgTopupPackageRepo();
  readonly dataTransferRepo: IDataTransferRepo = new PgDataTransferRepo();

  readonly userRepo: IUserRepo = createMigratingRepo<IUserRepo>(
    "users",
    new JsonUserRepo(),
    new PgUserRepo()
  );

  readonly guildSettingsRepo: IGuildSettingsRepo = createMigratingRepo<IGuildSettingsRepo>(
    "guild_settings",
    new JsonGuildSettingsRepo(),
    new PgGuildSettingsRepo()
  );

  readonly levelRepo: ILevelRepo = createMigratingRepo<ILevelRepo>(
    "levels",
    new JsonLevelRepo(),
    new PgLevelRepo()
  );

  readonly ticketRepo: ITicketRepo = createMigratingRepo<ITicketRepo>(
    "tickets",
    new JsonTicketRepo(),
    new PgTicketRepo()
  );

  readonly protectionRepo: IProtectionRepo = createMigratingRepo<IProtectionRepo>(
    "protection",
    new JsonProtectionRepo(),
    new PgProtectionRepo()
  );

  readonly welcomeRepo: IWelcomeRepo = createMigratingRepo<IWelcomeRepo>(
    "welcome",
    new JsonWelcomeRepo(),
    new PgWelcomeRepo()
  );

  readonly subscriptionRepo: ISubscriptionRepo = createMigratingRepo<ISubscriptionRepo>(
    "subscriptions",
    new JsonSubscriptionRepo(),
    new PgSubscriptionRepo()
  );

  readonly customActionRepo: ICustomActionRepo = createMigratingRepo<ICustomActionRepo>(
    "custom_actions",
    new JsonCustomActionRepo(),
    new PgCustomActionRepo()
  );

  readonly autoroleRepo: IAutoroleRepo = createMigratingRepo<IAutoroleRepo>(
    "autorole",
    new JsonAutoroleRepo(),
    new PgAutoroleRepo()
  );

  readonly warnRepo: IWarnRepo = createMigratingRepo<IWarnRepo>(
    "warns",
    new JsonWarnRepo(),
    new PgWarnRepo()
  );

  readonly redeemCodeRepo: IRedeemCodeRepo = createMigratingRepo<IRedeemCodeRepo>(
    "redeem_codes",
    new JsonRedeemCodeRepo(),
    new PgRedeemCodeRepo()
  );

  readonly characterPersonaRepo: ICharacterPersonaRepo = createMigratingRepo<ICharacterPersonaRepo>(
    "character_personas",
    new JsonCharacterPersonaRepo(),
    new PgCharacterPersonaRepo()
  );

  readonly streamingSubscriptionRepo: IStreamingSubscriptionRepo = createMigratingRepo<IStreamingSubscriptionRepo>(
    "streaming_subscriptions",
    new JsonStreamingSubscriptionRepo(),
    new PgStreamingSubscriptionRepo()
  );

  readonly aiConversationRepo: IAIConversationRepo = createMigratingRepo<IAIConversationRepo>(
    "ai_conversations",
    new JsonAIConversationRepo(),
    new MongoAIConversationRepo()
  );

  readonly serverMemoryRepo: IServerMemoryRepo = createMigratingRepo<IServerMemoryRepo>(
    "server_memory",
    new JsonServerMemoryRepo(),
    new MongoServerMemoryRepo()
  );

  readonly usageRepo: IUsageRepo = createMigratingRepo<IUsageRepo>(
    "usage",
    new JsonUsageRepo(),
    new MongoUsageRepo()
  );

  readonly transactionRepo: ITransactionRepo = createMigratingRepo<ITransactionRepo>(
    "transactions",
    new JsonTransactionRepo(),
    new PgTransactionRepo()
  );

  readonly tempVoiceConfigRepo: ITempVoiceConfigRepo = createMigratingRepo<ITempVoiceConfigRepo>(
    "temp_voice_config",
    new JsonTempVoiceConfigRepo(),
    new MongoTempVoiceConfigRepo()
  );

  readonly invitesRepo: PgInvitesRepo = new PgInvitesRepo();

  readonly afkRepo: PgAfkRepo = new PgAfkRepo();

  readonly wordFilterRepo: PgWordFilterRepo = new PgWordFilterRepo();
}

export const repos = new RepoRegistry();
