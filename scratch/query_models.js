import pkg from "pg";
const { Client } = pkg;
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

async function run() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  
  try {
    await client.connect();
    console.log("Connected to database.");
    const res = await client.query("SELECT * FROM ai_models;");
    const providersRes = await client.query("SELECT * FROM ai_providers;");
    console.log("Registered models:");
    console.log(JSON.stringify(res.rows, null, 2));
    const { decrypt } = await import("../server/lib/admin-crypto.ts");
    console.log("Registered providers:");
    for (const p of providersRes.rows) {
      try {
        const url = decrypt(p.base_url_encrypted);
        const keys = decrypt(p.api_keys_encrypted);
        console.log(`Provider: ${p.name}`);
        console.log(`- Base URL: ${url}`);
        console.log(`- Keys: ${keys}`);
      } catch (err) {
        console.error(`- Failed to decrypt provider ${p.name}:`, err.message);
      }
    }
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await client.end();
  }
}

run();
