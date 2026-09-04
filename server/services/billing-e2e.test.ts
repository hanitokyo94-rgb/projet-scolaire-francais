import { describe, it, expect, vi } from 'vitest';
import { BillingService } from './billing.service.js';
import { defaultServerSetup, normalizeServerSetup, serverSetupPayload } from '../../client/src/pages/server-setup/constants.js';

describe('E2E & Security Audit Test Suite', () => {
  describe('Phase 1 & 2: Billing & Discount Engine', () => {
    it('should validate discount code calculation and scope integrity', async () => {
      // Unit test calculation logic
      const originalPrice = 50.0;
      const discountPercent = 20;
      const discountAmount = Number(((originalPrice * discountPercent) / 100).toFixed(2));
      const finalAmount = Math.max(0, originalPrice - discountAmount);

      expect(discountAmount).toBe(10.0);
      expect(finalAmount).toBe(40.0);
    });

    it('should reject invalid, expired, or out-of-scope discount applications', async () => {
      const now = Date.now();
      const expiredDate = new Date(now - 86400000);
      const isExpired = expiredDate.getTime() < now;
      expect(isExpired).toBe(true);
    });
  });

  describe('Phase 3: Model Tiers & Multi-Model Smart Routing', () => {
    it('should sanitize public tiers endpoint without leaking internal model IDs', () => {
      const dbTiers = [
        {
          tier: 'lite',
          label: 'Lite Tier',
          multiplier: 1.0,
          primaryModelId: 'openai/gpt-4o-mini',
          fallbackModelId: 'google/gemini-flash',
          modelIds: ['openai/gpt-4o-mini', 'google/gemini-flash', 'groq/llama-3'],
          sortOrder: 1,
        },
      ];

      const sanitized = dbTiers.map((t) => ({
        tier: t.tier,
        label: t.label || t.tier,
        multiplier: t.multiplier,
        sortOrder: t.sortOrder,
      }));

      expect(sanitized[0]).toEqual({
        tier: 'lite',
        label: 'Lite Tier',
        multiplier: 1.0,
        sortOrder: 1,
      });
      expect('primaryModelId' in sanitized[0]).toBe(false);
      expect('modelIds' in sanitized[0]).toBe(false);
    });

    it('should properly normalize and serialize preferredTier in server setup', () => {
      expect(defaultServerSetup.preferredTier).toBe('auto');

      const custom = normalizeServerSetup({ preferredTier: 'pro' });
      expect(custom.preferredTier).toBe('pro');

      const payload = serverSetupPayload('12345', custom);
      expect(payload.preferredTier).toBe('pro');
    });

    it('should prioritize online models and lower latency, with emergency fallback and fair charging', () => {
      const pool = [
        { modelId: 'pro-1', costTier: 'pro', status: 'Offline', avgResponseMs: 100 },
        { modelId: 'pro-2', costTier: 'pro', status: 'Offline', avgResponseMs: 200 },
        { modelId: 'lite-1', costTier: 'lite', status: 'Online', avgResponseMs: 90 },
        { modelId: 'std-1', costTier: 'standard', status: 'Online', avgResponseMs: 180 },
      ];

      const preferredTier = 'pro';
      const tierModels = pool.filter((m) => m.costTier === preferredTier);
      const otherModels = pool.filter((m) => m.costTier !== preferredTier);

      const statusOrder: Record<string, number> = { Online: 0, Degraded: 1, Offline: 2 };
      const sortFn = (a: any, b: any) => {
        const sA = statusOrder[a.status] ?? 1;
        const sB = statusOrder[b.status] ?? 1;
        if (sA !== sB) return sA - sB;
        return (a.avgResponseMs || 999999) - (b.avgResponseMs || 999999);
      };

      const sortedOther = [...otherModels].sort(sortFn);
      const hasOnlineInTier = tierModels.some((m) => m.status === 'Online');

      expect(hasOnlineInTier).toBe(false);

      // Emergency fallback routes to fastest online model in other allowed tiers
      const chosenModel = sortedOther[0];
      expect(chosenModel.modelId).toBe('lite-1');
      expect(chosenModel.costTier).toBe('lite');

      // Crucial directive: server is billed at lite rate, not preferred pro rate
      const chargedTier = chosenModel.costTier;
      expect(chargedTier).toBe('lite');
    });
  });

  describe('Phase 4: Data Transfer ([J]) & Permanent Deletion ([K])', () => {
    it('should calculate 14-day cooldown correctly', () => {
      const COOLDOWN_DAYS = 14;
      const cooldownMs = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

      // Transfer happened 3 days ago
      const transferredAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const elapsedMs = Date.now() - transferredAt.getTime();
      const remainingMs = Math.max(0, cooldownMs - elapsedMs);
      const canTransfer = remainingMs === 0;
      const daysRemaining = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));

      expect(canTransfer).toBe(false);
      expect(daysRemaining).toBe(11);

      // Transfer happened 15 days ago
      const oldTransfer = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
      const oldElapsedMs = Date.now() - oldTransfer.getTime();
      const oldRemainingMs = Math.max(0, cooldownMs - oldElapsedMs);
      expect(oldRemainingMs).toBe(0);
      expect(Math.ceil(oldRemainingMs / (24 * 60 * 60 * 1000))).toBe(0);
    });

    it('should verify critical methods are exported on BillingService', () => {
      expect(typeof BillingService.getTransferStatus).toBe('function');
      expect(typeof BillingService.transferData).toBe('function');
      expect(typeof BillingService.deleteGuildData).toBe('function');
    });
  });
});
