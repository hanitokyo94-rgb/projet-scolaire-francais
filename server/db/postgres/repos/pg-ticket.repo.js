import { pgJsonDocuments } from "./pg-json-document.repo.js";
// Dashboard "tickets" are panel-config blobs (embeds, options, mode, etc.)
// keyed by a free-form id (guildId or a Date.now() string), NOT ticket
// instances. They do not fit the `tickets` table (uuid id, status enum), so
// they are stored as JSON documents under the "tickets" namespace — mirroring
// JsonTicketRepo's contract (id -> blob, filtered by blob.guildId).
const NAMESPACE = "tickets";
export class PgTicketRepo {
    async getAll() {
        const docs = await pgJsonDocuments.getByNamespace(NAMESPACE);
        return docs;
    }
    async getById(id) {
        return (await pgJsonDocuments.get(NAMESPACE, id)) ?? null;
    }
    async getByGuildId(guildId) {
        const all = await this.getAll();
        const filtered = {};
        for (const [k, v] of Object.entries(all)) {
            if (v?.guildId === guildId)
                filtered[k] = v;
        }
        return filtered;
    }
    async save(id, ticket) {
        await pgJsonDocuments.save(NAMESPACE, id, ticket);
    }
    async delete(id) {
        await pgJsonDocuments.delete(NAMESPACE, id);
    }
}
