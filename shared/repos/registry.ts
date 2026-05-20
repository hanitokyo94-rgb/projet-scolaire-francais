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
} from "./json/index.js";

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
} from "./interfaces.js";

class RepoRegistry {
  readonly userRepo: IUserRepo = new JsonUserRepo();
  readonly guildSettingsRepo: IGuildSettingsRepo = new JsonGuildSettingsRepo();
  readonly levelRepo: ILevelRepo = new JsonLevelRepo();
  readonly ticketRepo: ITicketRepo = new JsonTicketRepo();
  readonly protectionRepo: IProtectionRepo = new JsonProtectionRepo();
  readonly welcomeRepo: IWelcomeRepo = new JsonWelcomeRepo();
  readonly subscriptionRepo: ISubscriptionRepo = new JsonSubscriptionRepo();
  readonly customActionRepo: ICustomActionRepo = new JsonCustomActionRepo();
  readonly autoroleRepo: IAutoroleRepo = new JsonAutoroleRepo();
  readonly warnRepo: IWarnRepo = new JsonWarnRepo();
  readonly redeemCodeRepo: IRedeemCodeRepo = new JsonRedeemCodeRepo();
  readonly characterPersonaRepo: ICharacterPersonaRepo = new JsonCharacterPersonaRepo();
  readonly streamingSubscriptionRepo: IStreamingSubscriptionRepo = new JsonStreamingSubscriptionRepo();
  readonly aiConversationRepo: IAIConversationRepo = new JsonAIConversationRepo();
  readonly serverMemoryRepo: IServerMemoryRepo = new JsonServerMemoryRepo();
  readonly usageRepo: IUsageRepo = new JsonUsageRepo();
  readonly transactionRepo: ITransactionRepo = new JsonTransactionRepo();
}

export const repos = new RepoRegistry();
