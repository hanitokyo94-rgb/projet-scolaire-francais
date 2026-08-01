-- Phase 2: guild-scoped credit debits (bot AI usage) have no dashboard user.
-- Relax transactions.user_id NOT NULL so server-scoped ledger rows can omit it.
ALTER TABLE "transactions" ALTER COLUMN "user_id" DROP NOT NULL;
