import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import { registerUserRoutes } from '../../server/routes/user.routes.js';
import { registerSettingsRoutes } from '../../server/routes/settings.routes.js';
import { repos } from '../../shared/repos/registry.js';

// Mock dependencies
vi.mock('../../shared/repos/registry.js', () => ({
  repos: {
    userRepo: {
      getByDiscordId: vi.fn(),
      save: vi.fn(),
      getAll: vi.fn(),
    },
    transactionRepo: {
      getByUserId: vi.fn(),
    },
    guildSettingsRepo: {
      getAll: vi.fn(),
      getByGuildId: vi.fn(),
      save: vi.fn(),
    }
  }
}));

vi.mock('../../server/routes/helpers.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { discordId: '123' };
    next();
  },
  requireGuildAccess: (req: any, res: any, next: any) => next(),
  getDiscordToken: vi.fn().mockResolvedValue('fake_discord_token'),
}));

vi.mock('../../server/middleware/require-admin.js', () => ({
  requireGlobalAdmin: (req: any, res: any, next: any) => next(),
}));

vi.mock('../../server/middleware/require-dashboard-permission.js', () => ({
  requireDashboardPermission: () => (req: any, res: any, next: any) => next(),
}));

vi.mock('../../server/lib/auth.js', () => ({
  fetchUserGuilds: vi.fn().mockResolvedValue([{ id: 'guild1', permissions: '8' }]),
}));

const mockReq = (overrides = {}) => ({
  ...overrides,
  user: { discordId: '123' }
});

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

// We manually test the route handlers
// To do this we need to extract the handlers. Since they are registered inline:
let transactionsHandler: any;
let userPrefHandler: any;
let settingsUpdateHandler: any;

const app = {
  get: (path: string, ...middlewares: any[]) => {
    if (path === '/api/transactions') transactionsHandler = middlewares[middlewares.length - 1];
  },
  post: (path: string, ...middlewares: any[]) => {
    if (path === '/api/user/preferences') userPrefHandler = middlewares[middlewares.length - 1];
    if (path === '/api/settings/update') settingsUpdateHandler = middlewares[middlewares.length - 1];
  }
};

registerUserRoutes(app as any);
registerSettingsRoutes(app as any);

describe('API Tests', () => {
  it('GET /api/transactions returns transactions', async () => {
    repos.transactionRepo.getByUserId.mockResolvedValue([{ id: 1, amount: 100 }]);
    const req = mockReq();
    const res = mockRes();
    
    await transactionsHandler(req, res);
    
    expect(res.json).toHaveBeenCalledWith([{ id: 1, amount: 100 }]);
  });

  it('POST /api/user/preferences updates tourFinished', async () => {
    repos.userRepo.getByDiscordId.mockResolvedValue({ id: 1, discordId: '123', tourFinished: false });
    const req = mockReq({ body: { tourFinished: true } });
    const res = mockRes();
    
    await userPrefHandler(req, res);
    
    expect(repos.userRepo.save).toHaveBeenCalledWith({ id: 1, discordId: '123', tourFinished: true });
    expect(res.json).toHaveBeenCalledWith({ message: "Preferences saved", theme: undefined, language: undefined, tourFinished: true });
  });
  
  it('POST /api/settings/update updates wizardSteps', async () => {
    repos.guildSettingsRepo.getByGuildId.mockResolvedValue({ customSettings: {} });
    const req = mockReq({ body: { guildId: 'guild1', customSettings: { wizardSteps: ['step1'] } } });
    const res = mockRes();
    
    await settingsUpdateHandler(req, res);
    
    expect(repos.guildSettingsRepo.save).toHaveBeenCalledWith('guild1', { guildId: 'guild1', customSettings: { wizardSteps: ['step1'] } });
    expect(res.json).toHaveBeenCalledWith({ success: true, settings: { guildId: 'guild1', customSettings: { wizardSteps: ['step1'] } } });
  });
});
