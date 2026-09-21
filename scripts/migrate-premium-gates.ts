import "dotenv/config";
import fs from "fs";
import path from "path";
import { pgJsonDocuments } from "../server/db/postgres/repos/pg-json-document.repo.js";
import { cacheDel, cacheGet } from "../shared/redis/cache.js";
import { PremiumGatesService, PremiumGatesConfig } from "../server/services/premium-gates.service.js";

async function main() {
  console.log("🚀 Starting Premium Gates Migration from JSON to PostgreSQL & Redis...");

  const jsonFilePath = path.resolve(process.cwd(), "data", "premium-gates.json");
  if (!fs.existsSync(jsonFilePath)) {
    console.log("ℹ️ No data/premium-gates.json file found to migrate.");
    process.exit(0);
  }

  const raw = fs.readFileSync(jsonFilePath, "utf-8");
  if (!raw.trim()) {
    console.log("⚠️ data/premium-gates.json is empty.");
    process.exit(0);
  }

  const config = JSON.parse(raw);
  console.log(`📄 Read ${Object.keys(config.pages || {}).length} pages, ${(config.locks || []).length} locks from JSON.`);

  // Save to PostgreSQL (cloud_json_documents)
  console.log("💾 Saving to PostgreSQL under namespace 'premium_gates', key 'global'...");
  const saved = await PremiumGatesService.saveConfig(config, "migration-script");

  // Invalidate Redis cache
  await cacheDel("premium:gates:global");
  console.log("🧹 Redis cache invalidated ('premium:gates:global').");

  // Verify by reading back through PremiumGatesService (which hits Redis / PostgreSQL)
  console.log("🔍 Verifying retrieval via PremiumGatesService.getConfig()...");
  const retrieved = await PremiumGatesService.getConfig();
  const effective = await PremiumGatesService.getEffective();

  console.log("✅ Verification successful!");
  console.log(`   - Saved Pages: ${Object.keys(retrieved.pages).length}`);
  console.log(`   - Saved Features: ${Object.keys(retrieved.features).length}`);
  console.log(`   - Saved Locks: ${(retrieved.locks || []).length}`);
  console.log(`   - Effective Locks: ${(effective.locks || []).length}`);
  console.log(`   - Default MAX Badge: ${JSON.stringify(retrieved.defaultMaxBadge)}`);

  console.log("\n🎉 Migration to PostgreSQL & Redis completed successfully!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
