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
    
    const kimiId = "6f3c376f-250d-4883-8cbc-81bb2f88886d";
    
    // Try to delete Kimi model
    console.log(`Attempting to delete model ${kimiId}...`);
    const res = await client.query("DELETE FROM ai_models WHERE id = $1;", [kimiId]);
    console.log("Delete result:", res);
  } catch (err) {
    console.error("DELETE FAILED ERROR:", err);
  } finally {
    await client.end();
  }
}

run();
