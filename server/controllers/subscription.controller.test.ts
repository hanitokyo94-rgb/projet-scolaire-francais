import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SubscriptionController } from './subscription.controller.js';
import { SubscriptionService } from '../services/subscription.service.js';
import { repos } from '../../shared/repos/registry.js';

vi.mock('../services/subscription.service.js', () => ({
  SubscriptionService: {
    checkExpiredSubs: vi.fn().mockResolvedValue(undefined),
    loadFreeTrials: vi.fn().mockResolvedValue({ trials: { g1: { code: 'TESTCODE' } } }),
    grantSubscriptionCredit: vi.fn(),
    syncDiscordRoles: vi.fn()
  }
}));

vi.mock('../lib/dashboard-permissions.js', () => ({
  fetchGuildOwnerId: vi.fn()
}));

vi.mock('../../shared/repos/registry.js', () => ({
  repos: {
    subscriptionRepo: {
      getByGuildId: vi.fn(),
      getAll: vi.fn().mockResolvedValue({ subscriptions: [] }),
      save: vi.fn(),
      remove: vi.fn(),
    },
    guildSettingsRepo: {
      getByGuildId: vi.fn(),
      save: vi.fn(),
    },
    redeemCodeRepo: {
      getByCode: vi.fn(),
      save: vi.fn(),
    }
  }
}));

vi.mock('../db/postgres/repos/pg-json-document.repo.js', () => ({
  pgJsonDocuments: {
    save: vi.fn()
  }
}));

describe('SubscriptionController', () => {
  let mockReq: any;
  let mockRes: any;

  beforeEach(() => {
    mockReq = {
      params: {},
      body: {},
      user: { id: 'u1', discordId: 'u1', username: 'testuser' }
    };
    mockRes = {
      json: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis()
    };
    vi.clearAllMocks();
  });

  it('should have getFreeTrialByCode, getSubscription, listSubscriptions functions', () => {
    expect(typeof SubscriptionController.getFreeTrialByCode).toBe('function');
    expect(typeof SubscriptionController.getSubscription).toBe('function');
    expect(typeof SubscriptionController.listSubscriptions).toBe('function');
  });

  describe('getFreeTrialByCode', () => {
    it('returns trial data successfully', async () => {
      mockReq.params.code = 'TESTCODE';
      await SubscriptionController.getFreeTrialByCode(mockReq, mockRes);
      expect(mockRes.json).toHaveBeenCalledWith({ trial: { code: 'TESTCODE' } });
    });
  });

  describe('getSubscription', () => {
    it('returns subscription data', async () => {
      mockReq.params.guildId = 'g1';
      vi.mocked(repos.subscriptionRepo.getByGuildId).mockResolvedValue({ status: 'active', id: 's1' });

      await SubscriptionController.getSubscription(mockReq, mockRes);
      expect(SubscriptionService.checkExpiredSubs).toHaveBeenCalled();
      expect(mockRes.json).toHaveBeenCalledWith({ subscription: { status: 'active', id: 's1' } });
    });
  });

  describe('listSubscriptions', () => {
    it('returns subscriptions for user', async () => {
      vi.mocked(repos.subscriptionRepo.getAll).mockResolvedValue({
        subscriptions: [{ id: 's1', userId: 'u1' }, { id: 's2', userId: 'u2' }]
      });

      await SubscriptionController.listSubscriptions(mockReq, mockRes);
      expect(mockRes.json).toHaveBeenCalledWith({
        subscriptions: [{ id: 's1', userId: 'u1' }]
      });
    });
  });
});
