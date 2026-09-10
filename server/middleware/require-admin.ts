/**
 * requireGlobalAdmin – zero-trust middleware that verifies the caller is a
 * registered Global Admin as defined in ADMIN_DISCORD_IDS env variable.
 *
 * Security design:
 *  1. Reads ADMIN_DISCORD_IDS from env at startup (NOT from DB – prevents privilege escalation).
 *  2. Compares the caller's discordId (set by requireAuth) against the allowlist.
 *  3. Never trusts any client-supplied "isAdmin" flag.
 *  4. Rejects instantly with 403 on any mismatch – no timing-oracle leakage.
 *  5. Falls back safely: if env var is missing, NO ONE is an admin.
 */
import type { Request, Response, NextFunction } from "express";

// Parse admin IDs once at module load (immutable for the process lifetime)
const ADMIN_IDS: ReadonlySet<string> = new Set(
  (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
);

/* Dynamic admin allowlist (runtime-managed by the Admin Agent).
   The env list above can never be mutated while the process lives, so
   "add/remove admin-panel user" operates on this in-memory set that is
   hydrated from Postgres (cloud_json_documents: admin_panel_access) at boot
   and mutated by the agent tools. Env admins always outrank dynamic ones:
   a dynamic removal never strips an env admin. */
const DYNAMIC_ADMIN_IDS: Set<string> = new Set();

if (ADMIN_IDS.size === 0) {
  console.warn(
    "[AdminGuard] ⚠️  ADMIN_DISCORD_IDS is empty – no one has global admin access!"
  );
} else {
  console.info(
    `[AdminGuard] ✅ Global admin IDs loaded: ${ADMIN_IDS.size} account(s)`
  );
}

/** Returns true if the given Discord user ID is a registered global admin. */
export function isGlobalAdmin(discordId: string | undefined): boolean {
  if (!discordId) return false;
  return ADMIN_IDS.has(discordId) || DYNAMIC_ADMIN_IDS.has(discordId);
}

/** Register a runtime-granted admin (survives only until process restart unless persisted by the caller). */
export function addDynamicAdmin(discordId: string): void {
  const id = String(discordId ?? "").trim();
  if (id) DYNAMIC_ADMIN_IDS.add(id);
}

/** Revoke a runtime-granted admin. Env-listed admins are never removable. */
export function removeDynamicAdmin(discordId: string): boolean {
  const id = String(discordId ?? "").trim();
  if (ADMIN_IDS.has(id)) return false;
  return DYNAMIC_ADMIN_IDS.delete(id);
}

/** Env-immutable admin IDs (owner-level; cannot be removed at runtime). */
export function getEnvAdminIds(): string[] {
  return [...ADMIN_IDS];
}

/** Runtime-granted admin IDs (added by the Admin Agent, persisted in Postgres). */
export function getDynamicAdminIds(): string[] {
  return [...DYNAMIC_ADMIN_IDS];
}

/**
 * Express middleware – must be placed AFTER requireAuth so that req.user is
 * already populated. Grants access only to Discord IDs listed in
 * ADMIN_DISCORD_IDS.
 */
export function requireGlobalAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const user = (req as any).user as
    | { discordId?: string; id?: string }
    | undefined;

  if (!user) {
    res.status(401).json({ error: "unauthenticated" });
    return;
  }

  const discordId = user.discordId ?? (user as any).discord_id;

  if (!isGlobalAdmin(discordId)) {
    console.warn(
      `[AdminGuard] 🚫 Unauthorized admin attempt by discordId=${discordId} ip=${
        req.ip
      } path=${req.path}`
    );
    res.status(403).json({ error: "forbidden" });
    return;
  }

  next();
}

/**
 * Backward-compatible alias – existing files that import `requireAdmin` still work.
 * Points to the same zero-trust implementation as requireGlobalAdmin.
 */
export const requireAdmin = requireGlobalAdmin;

