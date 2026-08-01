import { describe, it, expect, vi } from 'vitest';
import { SubscriptionService } from './subscription.service.js';

vi.mock('../repositories/index.js', () => ({
  repos: {
    subscriptionRepo: {
      getAll: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    },
    guildSettingsRepo: {
      getByGuildId: vi.fn(),
      save: vi.fn(),
    }
  },
  pgJsonDocuments: {
    getByPath: vi.fn(),
    save: vi.fn()
  }
}));

describe('SubscriptionService', () => {
  it('should have checkExpiredSubs and loadFreeTrials functions', () => {
    expect(typeof SubscriptionService.checkExpiredSubs).toBe('function');
    expect(typeof SubscriptionService.loadFreeTrials).toBe('function');
  });
});
