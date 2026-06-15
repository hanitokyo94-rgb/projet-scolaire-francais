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
  return ADMIN_IDS.has(discordId);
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

