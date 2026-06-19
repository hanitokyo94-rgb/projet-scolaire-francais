import { getDb } from "../server/db/postgres/client.js";
import { sql } from "drizzle-orm";

async function main() {
  const db = getDb();
  try {
    const res = await db.execute(sql`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'levels'
    `);
    console.log("Columns of levels table:");
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (err) {
    console.error("Error query levels columns:", err);
  } finally {
    process.exit(0);
  }
}

main();
