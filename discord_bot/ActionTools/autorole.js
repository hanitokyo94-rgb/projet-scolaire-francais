const { getRepos } = require('../services/db');
// Canonical rich invites-map builder. Autorole MUST use the same cache shape as
// invite-tracker — it used to write Map<code, number> into the shared
// state.inviteCache, which made invite-tracker read `cached.uses` off a number
// (undefined) and silently skip attributing EVERY join.
const { buildRichInvitesMap, readCachedUses } = require('./invite-tracker');

async function loadInviteData() {
    return getRepos().jsonDocumentRepo.getOrDefault('invite_tracking', 'all', {});
}

async function saveInviteData(data) {
    await getRepos().jsonDocumentRepo.save('invite_tracking', 'all', data);
}

async function loadTracker(guildId) {
    const all = await loadInviteData();
    return all[guildId] || {};
}

async function saveTracker(guildId, guildData) {
    const all = await loadInviteData();
    all[guildId] = guildData;
    await saveInviteData(all);
}

async function loadConfig(guildId) {
    if (guildId) return (await getRepos().autoroleRepo.getByGuildId(guildId)) || null;
    return getRepos().autoroleRepo.getAll();
}

// ── Role Backup helpers ────────────────────────────────────────────────────
async function loadRoleBackup() {
    return getRepos().jsonDocumentRepo.getOrDefault('role_backup', 'all', {});
}

async function saveRoleBackup(data) {
    await getRepos().jsonDocumentRepo.save('role_backup', 'all', data);
}

async function backupUserRoles(guildId, userId, roleIds) {
    const all = await loadRoleBackup();
    if (!all[guildId]) all[guildId] = {};
    all[guildId][userId] = roleIds;
    await saveRoleBackup(all);
}

async function getBackupRoles(guildId, userId) {
    const all = await loadRoleBackup();
    return (all[guildId] && all[guildId][userId]) || [];
}

async function clearBackupRoles(guildId, userId) {
    const all = await loadRoleBackup();
    if (all[guildId]) {
        delete all[guildId][userId];
        await saveRoleBackup(all);
    }
}

async function refreshInviteCache(guild, inviteCache) {
    try {
        // Reuse the canonical rich-shape builder (keeps inviterId + maxUses + vanity)
        const { refreshGuildInvites } = require('./invite-tracker');
        await refreshGuildInvites(guild, inviteCache);
    } catch (e) {
        console.error(`[AutoRole] Failed to cache invites for guild ${guild.id}:`, e.message);
    }
}

async function handleMemberAdd(member, inviteCache) {
    const cfg = await loadConfig(member.guild.id);
    if (!cfg) return;

    const isBot = member.user.bot;

    // ── استرجاع الرتب — restore backed-up roles if enabled ────────────────
    if (!isBot && cfg.restoreRoles) {
        const savedRoles = await getBackupRoles(member.guild.id, member.id);
        if (savedRoles.length > 0) {
            for (const roleId of savedRoles) {
                try {
                    const role = member.guild.roles.cache.get(roleId);
                    if (role && role.editable) await member.roles.add(role);
                } catch (e) {
                    console.error(`[RoleRestore] Failed to restore role ${roleId} to ${member.user.tag}:`, e.message);
                }
            }
            await clearBackupRoles(member.guild.id, member.id);
            console.log(`[RoleRestore] Restored ${savedRoles.length} role(s) for ${member.user.tag}`);
        }
    }

    const rolesToAdd = isBot ? (cfg.botRoles || []) : (cfg.humanRoles || []);
    for (const roleId of rolesToAdd) {
        try {
            const role = member.guild.roles.cache.get(roleId);
            if (role) await member.roles.add(role);
        } catch (e) {
            console.error(`[AutoRole] Failed to add role ${roleId} to ${member.user.tag}:`, e.message);
        }
    }

    if (!isBot && (cfg.inviteRoles || []).length > 0) {
        try {
            const cachedMap = inviteCache.get(member.guild.id) || new Map();
            const currentInvites = await member.guild.invites.fetch();

            let usedCode = null;
            for (const [code, invite] of currentInvites) {
                const prevUses = readCachedUses(cachedMap.get(code));
                if (invite.uses > prevUses) { usedCode = code; break; }
            }

            if (!usedCode) {
                for (const [code] of cachedMap) {
                    if (!currentInvites.has(code)) { usedCode = code; break; }
                }
            }

            if (usedCode) {
                // Save invite tracker
                try {
                    const usedInvite = currentInvites.get(usedCode);
                    const inviterId = usedInvite?.inviterId || usedInvite?.inviter?.id;
                    if (inviterId) {
                        const tracker = await loadTracker(member.guild.id);
                        if (!tracker[inviterId]) tracker[inviterId] = { joined: [], left: [] };
                        if (!tracker[inviterId].joined.includes(member.id)) {
                            tracker[inviterId].joined.push(member.id);
                        }
                        await saveTracker(member.guild.id, tracker);
                    }
                } catch (te) { console.error('[InviteTracker] track join error:', te.message); }

                const rule = cfg.inviteRoles.find(r => r.code === usedCode);
                if (rule) {
                    for (const roleId of (rule.roles || [])) {
                        try {
                            const role = member.guild.roles.cache.get(roleId);
                            if (role) await member.roles.add(role);
                        } catch (e) {
                            console.error(`[AutoRole] Invite role add failed (${roleId}):`, e.message);
                        }
                    }
                }
            }

            // Store the CANONICAL rich shape so invite-tracker can still read it
            inviteCache.set(member.guild.id, buildRichInvitesMap(currentInvites));
        } catch (e) {
            console.error('[AutoRole] Invite tracking error:', e.message);
            await refreshInviteCache(member.guild, inviteCache);
        }
    } else if (!isBot) {
        // Still track invites even if no inviteRoles configured
        try {
            const cachedMap = inviteCache.get(member.guild.id) || new Map();
            const currentInvites = await member.guild.invites.fetch();
            let usedCode = null;
            for (const [code, invite] of currentInvites) {
                const prevUses = readCachedUses(cachedMap.get(code));
                if (invite.uses > prevUses) { usedCode = code; break; }
            }
            if (!usedCode) {
                for (const [code] of cachedMap) {
                    if (!currentInvites.has(code)) { usedCode = code; break; }
                }
            }
            if (usedCode) {
                const usedInvite = currentInvites.get(usedCode);
                const inviterId = usedInvite?.inviterId || usedInvite?.inviter?.id;
                if (inviterId) {
                    const tracker = await loadTracker(member.guild.id);
                    if (!tracker[inviterId]) tracker[inviterId] = { joined: [], left: [] };
                    if (!tracker[inviterId].joined.includes(member.id)) {
                        tracker[inviterId].joined.push(member.id);
                    }
                    await saveTracker(member.guild.id, tracker);
                }
            }
            // Store the CANONICAL rich shape so invite-tracker can still read it
            inviteCache.set(member.guild.id, buildRichInvitesMap(currentInvites));
        } catch { await refreshInviteCache(member.guild, inviteCache).catch(() => {}); }
    }
}

// ── handleMemberRemove — حفظ رتب العضو عند خروجه ──────────────────────────
async function handleMemberRemove(member) {
    try {
        const cfg = await loadConfig(member.guild.id);
        if (!cfg || !cfg.restoreRoles) return;
        if (member.user?.bot) return;

        // احفظ كل رتبه عدا @everyone والرتب التي لا يملك البوت صلاحية منحها
        const roleIds = member.roles.cache
            .filter(r => r.id !== member.guild.id && r.editable)
            .map(r => r.id);

        if (roleIds.length > 0) {
            await backupUserRoles(member.guild.id, member.id, roleIds);
            console.log(`[RoleBackup] Saved ${roleIds.length} role(s) for ${member.user.tag}`);
        }
    } catch (e) {
        console.error('[RoleBackup] handleMemberRemove error:', e.message);
    }
}

module.exports = { handleMemberAdd, handleMemberRemove, refreshInviteCache };
