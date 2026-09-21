import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before importing PremiumGatesService
vi.mock("../db/postgres/repos/pg-json-document.repo.js", () => {
  let docStore: Record<string, any> = {};
  return {
    pgJsonDocuments: {
      get: vi.fn(async (ns: string, key: string) => {
        return docStore[`${ns}:${key}`] ?? null;
      }),
      save: vi.fn(async (ns: string, key: string, data: any) => {
        docStore[`${ns}:${key}`] = data;
        return { id: 1, namespace: ns, key, data, updatedAt: new Date() };
      }),
      delete: vi.fn(async (ns: string, key: string) => {
        delete docStore[`${ns}:${key}`];
      }),
      _reset: () => { docStore = {}; },
    },
  };
});

let mockCache: Record<string, any> = {};
vi.mock("../../shared/redis/cache.js", () => ({
  cacheGet: vi.fn(async (key: string, fn: () => Promise<any>, _ttl?: number) => {
    if (mockCache[key] !== undefined) {
      return mockCache[key];
    }
    const val = await fn();
    mockCache[key] = val;
    return val;
  }),
  cacheDel: vi.fn(async (key: string) => {
    delete mockCache[key];
  }),
}));

vi.mock("./admin-panel.service.js", () => ({
  AdminPanelService: vi.fn().mockImplementation(() => ({
    audit: vi.fn().mockResolvedValue(true),
  })),
}));

import { PremiumGatesService, GATE_PAGES, GATE_FEATURES } from "./premium-gates.service.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { cacheGet, cacheDel } from "../../shared/redis/cache.js";

describe("PremiumGatesService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (pgJsonDocuments as any)._reset();
    mockCache = {};
  });

  describe("getConfig", () => {
    it("returns stored config from database and uses Redis cache", async () => {
      await (pgJsonDocuments as any).save("premium_gates", "global", {
        version: 1,
        pages: { welcome: "max", tickets: "free" },
        features: { "welcome.image": "max" },
        limits: { "tickets.panels": 5 },
        events: [],
        locks: [{ pageId: "welcome", locked: true }],
      });

      const config = await PremiumGatesService.getConfig();
      expect(config.pages.welcome).toBe("max");
      expect(config.pages.tickets).toBe("free");
      expect(config.features["welcome.image"]).toBe("max");
      expect(config.limits["tickets.panels"]).toBe(5);
      expect(config.locks).toEqual([{ pageId: "welcome", locked: true }]);
      expect(cacheGet).toHaveBeenCalledWith("premium:gates:global", expect.any(Function), 60);
    });

    it("self-heals and seeds database when PostgreSQL document is missing", async () => {
      // Document does not exist in DB initially
      const config = await PremiumGatesService.getConfig();
      expect(config).toBeDefined();
      expect(config.version).toBe(1);
      // It read legacy file and seeded it
      const inDb = await pgJsonDocuments.get("premium_gates", "global");
      expect(inDb).toBeDefined();
    });

    it("filters out invalid page and feature ids", async () => {
      await (pgJsonDocuments as any).save("premium_gates", "global", {
        version: 1,
        pages: { welcome: "max", "non-existent-page": "free" },
        features: { "invalid.feature": "free" },
        limits: {},
        events: [],
      });

      const config = await PremiumGatesService.getConfig();
      expect(config.pages.welcome).toBe("max");
      expect(config.pages["non-existent-page"]).toBeUndefined();
      expect(config.features["invalid.feature"]).toBeUndefined();
    });
  });

  describe("saveConfig", () => {
    it("persists sanitized configuration and invalidates Redis cache", async () => {
      const payload = {
        version: 1,
        pages: { welcome: "pro" as const, protection: "free" as const },
        features: { "welcome.image": "free" as const },
        limits: { "welcome.boost": 10 },
        locks: [{ pageId: "welcome", locked: true, badge: { label: "PRO", color: "purple" as const } }],
        defaultMaxBadge: { label: "MAX", color: "purple" as const },
        events: [],
      };

      const result = await PremiumGatesService.saveConfig(payload, "admin_user");

      expect(pgJsonDocuments.save).toHaveBeenCalledWith("premium_gates", "global", expect.objectContaining({
        version: 1,
        pages: { welcome: "pro", protection: "free" },
      }));
      expect(cacheDel).toHaveBeenCalledWith("premium:gates:global");
      expect(result.pages.welcome).toBe("pro");
      expect(result.defaultMaxBadge).toEqual({ label: "MAX", color: "purple" });
    });
  });

  describe("getEffective", () => {
    it("returns base config when there are no active events", async () => {
      await PremiumGatesService.saveConfig({
        version: 1,
        pages: { welcome: "max" },
        features: { "welcome.image": "max" },
        limits: {},
        events: [],
        locks: [{ pageId: "welcome", locked: true }],
      });

      const effective = await PremiumGatesService.getEffective();
      expect(effective.pages.welcome).toBe("max");
      expect(effective.locks).toEqual([{ pageId: "welcome", locked: true }]);
      expect(effective.activeEvent).toBeNull();
    });

    it("overlays 'all' active event to free everything and lifts all locks", async () => {
      const now = Date.now();
      await PremiumGatesService.saveConfig({
        version: 1,
        pages: { welcome: "max", protection: "pro" },
        features: { "welcome.image": "max" },
        limits: {},
        locks: [{ pageId: "welcome", locked: true }, { pageId: "protection", locked: true }],
        events: [
          {
            id: "anniversary",
            name: "Dorx Anniversary",
            startAt: new Date(now - 3600000).toISOString(),
            endAt: new Date(now + 3600000).toISOString(),
            enabled: true,
            scope: { mode: "all" },
          },
        ],
      });

      const effective = await PremiumGatesService.getEffective();
      expect(effective.activeEvent).not.toBeNull();
      expect(effective.activeEvent?.id).toBe("anniversary");
      expect(effective.pages.welcome).toBe("free");
      expect(effective.pages.protection).toBe("free");
      // All locks are lifted (array is cleared)
      expect(effective.locks).toEqual([]);
    });

    it("overlays 'custom' active event to free only selected pages/features and lift their locks", async () => {
      const now = Date.now();
      await PremiumGatesService.saveConfig({
        version: 1,
        pages: { welcome: "max", protection: "pro" },
        features: { "welcome.image": "max" },
        limits: {},
        locks: [{ pageId: "welcome", locked: true }, { pageId: "protection", locked: true }],
        events: [
          {
            id: "welcome-promo",
            name: "Welcome Promo",
            startAt: new Date(now - 3600000).toISOString(),
            endAt: new Date(now + 3600000).toISOString(),
            enabled: true,
            scope: { mode: "custom", pages: ["welcome"], features: ["welcome.image"] },
          },
        ],
      });

      const effective = await PremiumGatesService.getEffective();
      expect(effective.pages.welcome).toBe("free");
      expect(effective.features["welcome.image"]).toBe("free");
      // protection should remain unchanged
      expect(effective.pages.protection).toBe("pro");
      // welcome lock should be lifted from the array, protection lock remains
      const welcomeLock = effective.locks?.find((l) => l.pageId === "welcome");
      const protLock = effective.locks?.find((l) => l.pageId === "protection");
      expect(welcomeLock).toBeUndefined();
      expect(protLock?.locked).toBe(true);
    });

    it("ignores expired or disabled events", async () => {
      const now = Date.now();
      await PremiumGatesService.saveConfig({
        version: 1,
        pages: { welcome: "max" },
        features: {},
        limits: {},
        locks: [{ pageId: "welcome", locked: true }],
        events: [
          {
            id: "past-event",
            name: "Past Event",
            startAt: new Date(now - 7200000).toISOString(),
            endAt: new Date(now - 3600000).toISOString(),
            enabled: true,
            scope: { mode: "all" },
          },
          {
            id: "future-event",
            name: "Future Event",
            startAt: new Date(now + 3600000).toISOString(),
            endAt: new Date(now + 7200000).toISOString(),
            enabled: true,
            scope: { mode: "all" },
          },
          {
            id: "disabled-event",
            name: "Disabled Event",
            startAt: new Date(now - 3600000).toISOString(),
            endAt: new Date(now + 3600000).toISOString(),
            enabled: false,
            scope: { mode: "all" },
          },
        ],
      });

      const effective = await PremiumGatesService.getEffective();
      expect(effective.activeEvent).toBeNull();
      expect(effective.pages.welcome).toBe("max");
      expect(effective.locks?.find((l) => l.pageId === "welcome")?.locked).toBe(true);
    });
  });

  describe("isFreed", () => {
    it("correctly identifies freed pages and features", async () => {
      await PremiumGatesService.saveConfig({
        version: 1,
        pages: { tickets: "free", welcome: "max" },
        features: { "welcome.image": "free", "welcome.boost": "max" },
        limits: {},
        events: [],
      });

      expect(await PremiumGatesService.isFreed("tickets")).toBe(true);
      expect(await PremiumGatesService.isFreed("welcome")).toBe(false);
      expect(await PremiumGatesService.isFreed("welcome", "welcome.image")).toBe(true);
      expect(await PremiumGatesService.isFreed("welcome", "welcome.boost")).toBe(false);
    });
  });
});
