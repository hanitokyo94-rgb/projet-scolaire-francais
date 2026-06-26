import type { ITicketRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";
import { pgJsonDocuments } from "./pg-json-document.repo.js";

// Dashboard "tickets" are panel-config blobs (embeds, options, mode, etc.)
// keyed by a free-form id (guildId or a Date.now() string), NOT ticket
// instances. They do not fit the `tickets` table (uuid id, status enum), so
// they are stored as JSON documents under the "tickets" namespace — mirroring
// JsonTicketRepo's contract (id -> blob, filtered by blob.guildId).
const NAMESPACE = "tickets";

export class PgTicketRepo implements ITicketRepo {
  async getAll(): Promise<Record<string, unknown>> {
    const docs = await pgJsonDocuments.getByNamespace(NAMESPACE);
    return docs;
  }

  async getById(id: string): Promise<unknown | null> {
    return (await pgJsonDocuments.get(NAMESPACE, id)) ?? null;
  }

  async getByGuildId(guildId: GuildId): Promise<Record<string, unknown>> {
    const all = await this.getAll();
    const filtered: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(all)) {
      if ((v as Record<string, unknown>)?.guildId === guildId) filtered[k] = v;
    }
    return filtered;
  }

  async save(id: string, ticket: unknown): Promise<void> {
    await pgJsonDocuments.save(NAMESPACE, id, ticket);
  }

  async delete(id: string): Promise<void> {
    await pgJsonDocuments.delete(NAMESPACE, id);
  }
}
