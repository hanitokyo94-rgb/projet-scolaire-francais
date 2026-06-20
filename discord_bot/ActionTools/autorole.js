const fs = require('fs');
const path = require('path');

const AUTOROLE_FILE     = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'autorole.json');
const INVITES_FILE      = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'invites.json');
const ROLE_BACKUP_FILE  = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'role_backup.json');

function loadInviteData() {
    try {
        if (!fs.existsSync(INVITES_FILE)) return {};
        return JSON.parse(fs.readFileSync(INVITES_FILE, 'utf8'));
    } catch { return {}; }
}

function saveInviteData(data) {
    try {
        fs.writeFileSync(INVITES_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) { console.error('[InviteTracker] save error:', e.message); }
}

function loadTracker(guildId) {
    const all = loadInviteData();
    return all[guildId] || {};
}

function saveTracker(guildId, guildData) {
    const all = loadInviteData();
    all[guildId] = guildData;
    saveInviteData(all);
}

function loadConfig() {
    if (!fs.existsSync(AUTOROLE_FILE)) return {};
    try { return JSON.parse(fs.readFileSync(AUTOROLE_FILE, 'utf8')); } catch { return {}; }
}

// ── Role Backup helpers ────────────────────────────────────────────────────
function loadRoleBackup() {
    try {
        if (!fs.existsSync(ROLE_BACKUP_FILE)) return {};
        return JSON.parse(fs.readFileSync(ROLE_BACKUP_FILE, 'utf8'));
    } catch { return {}; }
}

function saveRoleBackup(data) {
    try {
        fs.writeFileSync(ROLE_BACKUP_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) { console.error('[RoleBackup] save error:', e.message); }
}

function backupUserRoles(guildId, userId, roleIds) {
    const all = loadRoleBackup();
    if (!all[guildId]) all[guildId] = {};
    all[guildId][userId] = roleIds;
    saveRoleBackup(all);
}

function getBackupRoles(guildId, userId) {
    const all = loadRoleBackup();
    return (all[guildId] && all[guildId][userId]) || [];
}

function clearBackupRoles(guildId, userId) {
    const all = loadRoleBackup();
    if (all[guildId]) {
        delete all[guildId][userId];
        saveRoleBackup(all);
    }
}

async function refreshInviteCache(guild, inviteCache) {
    try {
        const invites = await guild.invites.fetch();
        inviteCache.set(guild.id, new Map(invites.map(i => [i.code, i.uses])));
    } catch (e) {
        console.error(`[AutoRole] Failed to cache invites for guild ${guild.id}:`, e.message);
    }
}

async function handleMemberAdd(member, inviteCache) {
    const allCfg = loadConfig();
    const cfg = allCfg[member.guild.id];
    if (!cfg) return;

    const isBot = member.user.bot;

    // ── استرجاع الرتب — restore backed-up roles if enabled ────────────────
    if (!isBot && cfg.restoreRoles) {
        const savedRoles = getBackupRoles(member.guild.id, member.id);
        if (savedRoles.length > 0) {
            for (const roleId of savedRoles) {
                try {
                    const role = member.guild.roles.cache.get(roleId);
                    if (role && role.editable) await member.roles.add(role);
                } catch (e) {
                    console.error(`[RoleRestore] Failed to restore role ${roleId} to ${member.user.tag}:`, e.message);
                }
            }
            clearBackupRoles(member.guild.id, member.id);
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
                const prevUses = cachedMap.get(code) ?? invite.uses;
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
                        const tracker = loadTracker(member.guild.id);
                        if (!tracker[inviterId]) tracker[inviterId] = { joined: [], left: [] };
                        if (!tracker[inviterId].joined.includes(member.id)) {
                            tracker[inviterId].joined.push(member.id);
                        }
                        saveTracker(member.guild.id, tracker);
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

            inviteCache.set(member.guild.id, new Map(currentInvites.map(i => [i.code, i.uses])));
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
                const prevUses = cachedMap.get(code) ?? invite.uses;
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
                    const tracker = loadTracker(member.guild.id);
                    if (!tracker[inviterId]) tracker[inviterId] = { joined: [], left: [] };
                    if (!tracker[inviterId].joined.includes(member.id)) {
                        tracker[inviterId].joined.push(member.id);
                    }
                    saveTracker(member.guild.id, tracker);
                }
            }
            inviteCache.set(member.guild.id, new Map(currentInvites.map(i => [i.code, i.uses])));
        } catch { await refreshInviteCache(member.guild, inviteCache).catch(() => {}); }
    }
}

// ── handleMemberRemove — حفظ رتب العضو عند خروجه ──────────────────────────
async function handleMemberRemove(member) {
    try {
        const allCfg = loadConfig();
        const cfg = allCfg[member.guild.id];
        if (!cfg || !cfg.restoreRoles) return;
        if (member.user?.bot) return;

        // احفظ كل رتبه عدا @everyone والرتب التي لا يملك البوت صلاحية منحها
        const roleIds = member.roles.cache
            .filter(r => r.id !== member.guild.id && r.editable)
            .map(r => r.id);

        if (roleIds.length > 0) {
            backupUserRoles(member.guild.id, member.id, roleIds);
            console.log(`[RoleBackup] Saved ${roleIds.length} role(s) for ${member.user.tag}`);
        }
    } catch (e) {
        console.error('[RoleBackup] handleMemberRemove error:', e.message);
    }
}

module.exports = { handleMemberAdd, handleMemberRemove, refreshInviteCache };
