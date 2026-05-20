/**
 * Backfill: tickets (ticket-store.json → MongoDB tickets)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-tickets.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonTicketRepo } from "../../shared/repos/json/json-ticket.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("tickets");
  await col.createIndex({ guildId: 1 }, { background: true }).catch(() => {});
  await col.createIndex({ "ticket.channelId": 1 }, { background: true }).catch(() => {});

  const repo = new JsonTicketRepo();
  const all = await repo.getAll();
  const guildIds = Object.keys(all);

  const stats = { label: "tickets", total: 0, inserted: 0, skipped: 0, errors: 0 };

  for (const guildId of guildIds) {
    const guildData = all[guildId] as Record<string, unknown>;
    const activeTickets = (guildData.activeTickets || {}) as Record<string, unknown>;
    const closedTickets = (guildData.lastClosedTickets || []) as unknown[];

    for (const [channelId, ticketData] of Object.entries(activeTickets)) {
      stats.total++;
      if (DRY_RUN) { log.info({ guildId, channelId }, "dry_run_ticket"); stats.inserted++; continue; }
      const result = await upsertDoc(col, { guildId, channelId }, {
        guildId, channelId, status: "active",
        ticket: ticketData,
      });
      stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
    }

    for (const ticketData of closedTickets) {
      const td = ticketData as Record<string, unknown>;
      const channelId = td.channelId as string | undefined;
      stats.total++;
      if (DRY_RUN) { stats.inserted++; continue; }
      const result = await upsertDoc(col, { guildId, channelId, status: "closed" }, {
        guildId, channelId, status: "closed", ticket: td,
      });
      stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
    }
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
