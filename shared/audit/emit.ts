import { getLogger } from "../log/index.js";

export interface AuditEvent {
  action: string;
  guildId?: string;
  userId?: string;
  actorId?: string;
  ip?: string;
  meta?: Record<string, unknown>;
  timestamp?: Date;
}

type MongoCollection = { insertOne: (doc: unknown) => Promise<unknown> };

let _auditCollection: MongoCollection | null = null;
let _connectAttempted = false;

async function getAuditCollection(): Promise<MongoCollection | null> {
  if (_auditCollection) return _auditCollection;
  if (_connectAttempted) return null;
  _connectAttempted = true;
  try {
    const { connectMongo } = await import(
      "../../server/db/mongo/client.js"
    );
    const mongoose = await connectMongo();
    _auditCollection = mongoose.connection.db.collection(
      "audit_logs"
    ) as unknown as MongoCollection;
    return _auditCollection;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget audit log insert.
 * Never throws — failures are logged as warnings.
 */
export function auditLog(event: AuditEvent): void {
  const log = getLogger();
  const doc = { ...event, timestamp: event.timestamp ?? new Date() };

  getAuditCollection()
    .then((col) => col?.insertOne(doc))
    .catch((err: unknown) =>
      log.warn({ err, action: event.action }, "audit_log_insert_failed")
    );

  log.info({ audit: doc }, "audit_event");
}
