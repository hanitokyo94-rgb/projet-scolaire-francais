// Load dotenv first to load env vars
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  try {
    console.log("Importing shared/repos/registry.ts...");
    const { repos } = await import('../shared/repos/registry.js');
    console.log("Successfully imported registry.");
    
    // Check Postgres
    console.log("--- POSTGRES CHECKS ---");
    try {
      const users = await repos.userRepo.getAll();
      console.log("Postgres Users:", users.length);
    } catch (e) { console.error("Postgres Users error:", e.message); }

    try {
      const settings = await repos.guildSettingsRepo.getAll();
      console.log("Postgres Guild Settings:", Object.keys(settings).length);
    } catch (e) { console.error("Postgres Guild Settings error:", e.message); }

    try {
      const subs = await repos.subscriptionRepo.getAll();
      console.log("Postgres Subscriptions:", subs.subscriptions.length);
    } catch (e) { console.error("Postgres Subscriptions error:", e.message); }

    try {
      const codes = await repos.redeemCodeRepo.getAll();
      console.log("Postgres Redeem Codes:", Object.keys(codes).length);
    } catch (e) { console.error("Postgres Redeem Codes error:", e.message); }

    // Check MongoDB
    console.log("--- MONGO CHECKS ---");
    const mongoose = await import('mongoose');
    if (process.env.MONGO_URI) {
      await mongoose.connect(process.env.MONGO_URI);
      const db = mongoose.connection.db;
      const collections = await db.listCollections().toArray();
      for (const col of collections) {
        const count = await db.collection(col.name).countDocuments();
        console.log(`Mongo Collection "${col.name}":`, count);
      }
      await mongoose.disconnect();
    }
    
    process.exit(0);
  } catch (err) {
    console.error("Test failed with error:", err);
    process.exit(1);
  }
}

run();
