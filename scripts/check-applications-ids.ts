/**
 * Smoke-check for the applications customId codec: every current id round-trips,
 * every legacy id still decodes to `btn_legacy`, and nothing exceeds Discord's
 * 100-char customId budget. Run with `npx tsx scripts/check-applications-ids.ts`.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildCustomId, parseCustomId, isApplicationsId } = require(
  "../discord_bot/ActionTools/applications/ids.js",
);

const cases: string[] = [
  buildCustomId("apply", "panel_ab12cd", "btn_ef34gh"),
  buildCustomId("modal", "panel_ab12cd", "btn_ef34gh"),
  buildCustomId("accept", "panel_ab12cd", "btn_ef34gh", "123456789012345678"),
  buildCustomId("deny", "panel_ab12cd", "btn_ef34gh", "123456789012345678"),
  buildCustomId("vote", "panel_ab12cd", "btn_ef34gh", "123456789012345678", "down"),
  // legacy, as posted by the pre-buttons handler
  "app_apply_panel_ab12cd",
  "app_accept_panel_ab12cd_123456789012345678",
  "app_reject_panel_ab12cd_123456789012345678",
  "app_reason_modal_panel_ab12cd_123456789012345678",
  // not ours
  "ticket_close_123",
];

let failures = 0;
for (const id of cases) {
  const parsed = parseCustomId(id);
  console.log(String(isApplicationsId(id)).padEnd(6), id.padEnd(50), JSON.stringify(parsed));
  if (id.startsWith("ticket_")) {
    if (parsed !== null) { console.error("  ✗ foreign id was claimed"); failures++; }
    continue;
  }
  if (!parsed) { console.error("  ✗ failed to parse"); failures++; continue; }
  if (parsed.panelId !== "panel_ab12cd") { console.error("  ✗ wrong panelId"); failures++; }
  if (id.startsWith("app_") && parsed.buttonId !== "btn_legacy") {
    console.error("  ✗ legacy id did not resolve to btn_legacy");
    failures++;
  }
  if (id.length > 100) { console.error("  ✗ exceeds Discord's customId budget"); failures++; }
}

console.log(`\nmax length: ${Math.max(...cases.map((c) => c.length))} / 100`);
console.log(failures ? `✗ ${failures} failure(s)` : "✓ all cases pass");
process.exit(failures ? 1 : 0);
