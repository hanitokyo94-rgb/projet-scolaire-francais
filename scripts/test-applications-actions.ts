import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runActions, runOne, resolveValidRoles, validRoles } from '../discord_bot/ActionTools/applications/actions.js';
import { mergeApplicationsConfig, normalizeButton, normalizePanel } from '../shared/config/applications-defaults.js';

describe('Applications System & Role Assignment Tests', () => {
  it('1. resolveValidRoles normalizes array of strings, single string, and objects', async () => {
    const mockGuild: any = {
      id: 'g1',
      name: 'Test Server',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 50 } },
          permissions: { has: (perm: any) => true },
        },
      },
      roles: {
        cache: new Map([
          ['role_1', { id: 'role_1', name: 'Role 1', position: 10, managed: false }],
          ['role_2', { id: 'role_2', name: 'Role 2', position: 20, managed: false }],
        ]),
        fetch: async (id: string) => null,
      },
    };

    // Array of strings
    const res1 = await resolveValidRoles(mockGuild, ['role_1', 'role_2']);
    assert.deepEqual(res1.valid, ['role_1', 'role_2']);

    // Single string
    const res2 = await resolveValidRoles(mockGuild, 'role_1');
    assert.deepEqual(res2.valid, ['role_1']);

    // Objects with id
    const res3 = await resolveValidRoles(mockGuild, [{ id: 'role_1' }, { id: 'role_2' }]);
    assert.deepEqual(res3.valid, ['role_1', 'role_2']);
  });

  it('2. resolveValidRoles fetches uncached role from Discord API', async () => {
    let fetchCalledWith = '';
    const mockGuild: any = {
      id: 'g1',
      name: 'Test Server',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 50 } },
          permissions: { has: (perm: any) => true },
        },
      },
      roles: {
        cache: new Map(), // empty cache
        fetch: async (id: string) => {
          fetchCalledWith = id;
          if (id === 'uncached_role') {
            return { id: 'uncached_role', name: 'Uncached Role', position: 15, managed: false };
          }
          return null;
        },
      },
    };

    const res = await resolveValidRoles(mockGuild, ['uncached_role']);
    assert.equal(fetchCalledWith, 'uncached_role');
    assert.deepEqual(res.valid, ['uncached_role']);
    assert.equal(res.errors.length, 0);
  });

  it('3. resolveValidRoles rejects role above bot highest role and provides clear warning', async () => {
    const mockGuild: any = {
      id: 'g1',
      name: 'Test Server',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 30 } },
          permissions: { has: (perm: any) => true },
        },
      },
      roles: {
        cache: new Map([
          ['high_role', { id: 'high_role', name: 'Admin Role', position: 40, managed: false }],
          ['low_role', { id: 'low_role', name: 'Member Role', position: 10, managed: false }],
        ]),
        fetch: async () => null,
      },
    };

    const res = await resolveValidRoles(mockGuild, ['high_role', 'low_role']);
    assert.deepEqual(res.valid, ['low_role']);
    assert.equal(res.errors.length, 1);
    assert.match(res.errors[0], /higher than or equal to bot's highest role/);
  });

  it('4. resolveValidRoles detects when bot lacks ManageRoles permission', async () => {
    const mockGuild: any = {
      id: 'g1',
      name: 'Test Server',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 50 } },
          permissions: { has: (perm: any) => false }, // No permission
        },
      },
      roles: {
        cache: new Map([['role_1', { id: 'role_1', name: 'Role 1', position: 10, managed: false }]]),
        fetch: async () => null,
      },
    };

    const res = await resolveValidRoles(mockGuild, ['role_1']);
    assert.ok(res.errors.some((e: string) => e.includes('Manage Roles')));
  });

  it('5. runOne adds roles individually using PUT route (idempotent)', async () => {
    const addedRoles: string[] = [];
    const mockMember: any = {
      id: 'applicant_123',
      roles: {
        add: async (roleId: string, reason: string) => {
          addedRoles.push(roleId);
        },
      },
    };

    const mockGuild: any = {
      id: 'g1',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 50 } },
          permissions: { has: () => true },
        },
      },
      roles: {
        cache: new Map([
          ['r1', { id: 'r1', name: 'Role 1', position: 10, managed: false }],
          ['r2', { id: 'r2', name: 'Role 2', position: 20, managed: false }],
        ]),
        fetch: async () => null,
      },
    };

    const ctx = {
      guild: mockGuild,
      member: mockMember,
      applicantId: 'applicant_123',
      stage: 'accept',
      button: { label: 'Accept Staff' },
    };

    const res: any = await runOne(ctx, { kind: 'add_role', roleIds: ['r1', 'r2'] });
    assert.equal(res.success, true);
    assert.deepEqual(addedRoles, ['r1', 'r2']);
  });

  it('6. runOne fetches member if member was not cached in ctx', async () => {
    let fetchedMemberId = '';
    const addedRoles: string[] = [];

    const mockGuild: any = {
      id: 'g1',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 50 } },
          permissions: { has: () => true },
        },
        fetch: async (id: string) => {
          fetchedMemberId = id;
          return {
            id,
            roles: {
              add: async (roleId: string) => {
                addedRoles.push(roleId);
              },
            },
          };
        },
      },
      roles: {
        cache: new Map([['r1', { id: 'r1', name: 'Role 1', position: 10, managed: false }]]),
        fetch: async () => null,
      },
    };

    const ctx = {
      guild: mockGuild,
      member: null, // not in cache initially
      applicantId: 'user_456',
      stage: 'accept',
      button: { label: 'Accept' },
    };

    const res: any = await runOne(ctx, { kind: 'add_role', roleIds: ['r1'] });
    assert.equal(res.success, true);
    assert.equal(fetchedMemberId, 'user_456');
    assert.deepEqual(addedRoles, ['r1']);
  });

  it('7. runActions reports detailed ran, failed, and errors array', async () => {
    const mockGuild: any = {
      id: 'g1',
      members: {
        me: {
          roles: { highest: { name: 'Bot Role', position: 10 } },
          permissions: { has: () => true },
        },
      },
      roles: {
        cache: new Map([
          ['good_role', { id: 'good_role', name: 'Good Role', position: 5, managed: false }],
          ['high_role', { id: 'high_role', name: 'High Role', position: 20, managed: false }],
        ]),
        fetch: async () => null,
      },
    };

    const mockMember: any = {
      id: 'u1',
      roles: { add: async () => {} },
    };

    const ctx = {
      guild: mockGuild,
      member: mockMember,
      applicantId: 'u1',
      stage: 'accept',
      panel: { id: 'p1' },
      button: { label: 'Apply' },
    };

    const actions = [
      { kind: 'add_role', roleIds: ['good_role'] }, // success
      { kind: 'add_role', roleIds: ['high_role'] }, // fails (hierarchy)
    ];

    const res = await runActions(ctx, actions);
    assert.equal(res.ran, 1);
    assert.equal(res.failed, 1);
    assert.ok(res.errors.length > 0);
  });

  it('8. normalizeButton seamlessly migrates legacy addRolesOnAccept and roles properties', () => {
    const buttonWithLegacy = normalizeButton({
      id: 'btn_1',
      label: 'Staff Button',
      addRolesOnAccept: ['role_support_1', 'role_support_2'],
      onAccept: [],
    });

    const addRoleAction = buttonWithLegacy.onAccept.find((a: any) => a.kind === 'add_role');
    assert.ok(addRoleAction, 'Should have created an add_role action');
    assert.deepEqual(addRoleAction?.roleIds, ['role_support_1', 'role_support_2']);
  });

  it('9. normalizePanel inherits panel-level addRolesOnAccept into buttons', () => {
    const panelConfig = normalizePanel({
      id: 'p_main',
      name: 'Main Apply',
      addRolesOnAccept: ['role_inherited'],
      buttons: [
        {
          id: 'btn_no_actions',
          label: 'Apply',
          onAccept: [],
        },
      ],
    });

    const btn = panelConfig.buttons[0];
    const addRoleAction = btn.onAccept.find((a: any) => a.kind === 'add_role');
    assert.ok(addRoleAction, 'Button should inherit panel addRolesOnAccept');
    assert.deepEqual(addRoleAction?.roleIds, ['role_inherited']);
  });
});
