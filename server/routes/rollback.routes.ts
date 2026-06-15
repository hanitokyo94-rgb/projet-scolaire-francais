import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import fs from "fs";
import path from "path";
import { auditGuildAction } from "../lib/audit.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

export function registerRollbackRoutes(app: Express): void {

  app.post("/api/rollback/backup", requireAuth, requireGuildAccess, requireDashboardPermission("manage_rollback"), async (req, res) => {
    try {
      const { guildId } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });

      const guildDir = path.join(process.cwd(), "discord_bot", "memory", guildId);
      if (!fs.existsSync(guildDir)) {
        fs.mkdirSync(guildDir, { recursive: true });
      }

      const rollbackPath = path.join(guildDir, "rollback.json");
      let backups = [];
      if (fs.existsSync(rollbackPath)) {
        backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      }

      if (backups.length >= 3) {
        return res.status(400).json({ error: "Backups limit reached" });
      }

      const rolesRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const roles = rolesRes.ok ? await rolesRes.json() : [];

      const channelsRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const channels = channelsRes.ok ? await channelsRes.json() : [];

      const guildRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const guild = guildRes.ok ? await guildRes.json() : {};

      const newBackup = {
        timestamp: new Date().toISOString(),
        data: {
          roles,
          channels,
          emojis: guild.emojis || [],
          categories: channels.filter((c: any) => c.type === 4)
        }
      };

      backups.push(newBackup);
      fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
      await auditGuildAction(req, guildId, "Created server backup", { timestamp: newBackup.timestamp });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rollback/import", requireAuth, requireGuildAccess, requireDashboardPermission("manage_rollback"), async (req, res) => {
    try {
      const { guildId, data } = req.body;
      if (!guildId || !data) return res.status(400).json({ error: "Missing data" });

      const guildDir = path.join(process.cwd(), "discord_bot", "memory", guildId);
      if (!fs.existsSync(guildDir)) {
        fs.mkdirSync(guildDir, { recursive: true });
      }

      const rollbackPath = path.join(guildDir, "rollback.json");
      let backups = [];
      if (fs.existsSync(rollbackPath)) {
        backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      }

      if (backups.length >= 3) {
        return res.status(400).json({ error: "Backups limit reached" });
      }

      const newBackup = {
        timestamp: new Date().toISOString(),
        data: data,
        imported: true
      };

      backups.push(newBackup);
      fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
      await auditGuildAction(req, guildId, "Imported server backup", { timestamp: newBackup.timestamp });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/rollback/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      if (fs.existsSync(rollbackPath)) {
        res.json(JSON.parse(fs.readFileSync(rollbackPath, "utf8")));
      } else {
        res.json([]);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/rollback/:guildId/:timestamp", requireAuth, requireGuildAccess, requireDashboardPermission("manage_rollback"), async (req, res) => {
    try {
      const { guildId, timestamp } = req.params;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      if (fs.existsSync(rollbackPath)) {
        let backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
        backups = backups.filter((b: any) => b.timestamp !== timestamp);
        fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
        await auditGuildAction(req, guildId, "Deleted server backup", { timestamp });
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "No backups found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rollback/restore", requireAuth, requireGuildAccess, requireDashboardPermission("manage_rollback"), async (req, res) => {
    try {
      const { guildId, timestamp, options } = req.body;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      
      if (!fs.existsSync(rollbackPath)) {
        return res.status(404).json({ error: "No backups found" });
      }

      const backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      const backup = backups.find((b: any) => b.timestamp === timestamp);

      if (!backup) {
        return res.status(404).json({ error: "Backup not found" });
      }

      console.log(`Executing restore for guild ${guildId} with backup from ${timestamp}`, options);
      
      const DISCORD_API = "https://discord.com/api/v10";
      const headers = { 
        Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
        "Content-Type": "application/json"
      };

      if (options.deleteAll) {
        const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, { headers });
        if (currentChannelsRes.ok) {
          const channels = await currentChannelsRes.json();
          for (const channel of channels) {
            await fetch(`${DISCORD_API}/channels/${channel.id}`, { method: "DELETE", headers });
          }
        }
        
        const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, { headers });
        if (currentRolesRes.ok) {
          const roles = await currentRolesRes.json();
          for (const role of roles) {
            if (role.name !== "@everyone" && !role.managed) {
              await fetch(`${DISCORD_API}/guilds/${guildId}/roles/${role.id}`, { method: "DELETE", headers });
            }
          }
        }
      }

      if (options.roles && backup.data.roles) {
        const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, { headers });
        const currentRoles = currentRolesRes.ok ? await currentRolesRes.json() : [];
        
        for (const roleData of backup.data.roles) {
          if (roleData.name === "@everyone") continue;
          
          const exists = currentRoles.find((r: any) => r.name === roleData.name);
          if (!exists) {
            await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                name: roleData.name,
                color: roleData.color,
                hoist: roleData.hoist,
                permissions: roleData.permissions,
                mentionable: roleData.mentionable
              })
            });
          }
        }
      }

      if ((options.categories || options.channels) && backup.data.channels) {
        const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, { headers });
        const currentChannels = currentChannelsRes.ok ? await currentChannelsRes.json() : [];
        
        const categoryMap = new Map();

        if (options.categories) {
          const categories = backup.data.channels.filter((c: any) => c.type === 4);
          for (const cat of categories) {
            const exists = currentChannels.find((c: any) => c.name === cat.name && c.type === 4);
            if (!exists) {
              const res = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
                method: "POST",
                headers,
                body: JSON.stringify({ name: cat.name, type: 4 })
              });
              if (res.ok) {
                const newCat = await res.json();
                categoryMap.set(cat.id, newCat.id);
              }
            } else {
              categoryMap.set(cat.id, exists.id);
            }
          }
        }

        if (options.channels) {
          const channels = backup.data.channels.filter((c: any) => c.type !== 4);
          for (const chan of channels) {
            const exists = currentChannels.find((c: any) => c.name === chan.name && c.type === chan.type);
            if (!exists) {
              await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                  name: chan.name,
                  type: chan.type,
                  parent_id: categoryMap.get(chan.parent_id) || null,
                  topic: chan.topic,
                  nsfw: chan.nsfw
                })
              });
            }
          }
        }
      }

      await auditGuildAction(req, guildId, "Restored server settings", { timestamp, options });
      res.json({ success: true, message: "Restore completed successfully" });
    } catch (err: any) {
      console.error("Restore error:", err);
      res.status(500).json({ error: err.message });
    }
  });
}
