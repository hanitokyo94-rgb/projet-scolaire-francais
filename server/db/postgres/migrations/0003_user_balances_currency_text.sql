ALTER TABLE "user_balances" ALTER COLUMN "currency" DROP DEFAULT;
ALTER TABLE "user_balances" ALTER COLUMN "currency" TYPE text USING (
  CASE WHEN "currency"::text IN ('0', '0.000000') THEN 'USD' ELSE "currency"::text END
);
ALTER TABLE "user_balances" ALTER COLUMN "currency" SET DEFAULT 'USD';
