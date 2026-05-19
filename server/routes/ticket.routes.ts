import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { getDiscordToken } from "../lib/auth.js";
import { storage } from "../lib/storage.js";
import fs from "fs";
import path from "path";

const DISCORD_API_URL = "https://discord.com/api/v10";

export function registerTicketRoutes(app: Express): void {

  app.get("/api/tickets/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket-store.json");
      if (fs.existsSync(ticketPath)) {
        const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
        const guildData = data[guildId];
        if (guildData) {
          if (guildData.configs) {
            return res.json(guildData.configs.map((c: any) => ({ ...c.config, id: c.id })));
          } else if (guildData.config) {
            return res.json([{ ...guildData.config, id: "legacy" }]);
          }
        }
        res.json([]);
      } else {
        res.json([]);
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tickets/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket-store.json");
      
      let allData = {};
      if (fs.existsSync(ticketPath)) {
        allData = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
      }
      
      const prevData = allData[guildId] || { configs: [], activeTickets: {} };
      let configs = prevData.configs || [];
      
      if (prevData.config && configs.length === 0) {
        configs.push({
          id: "legacy",
          config: prevData.config,
          messageId: prevData.messageId,
          channelId: prevData.channelId
        });
        delete prevData.config;
        delete prevData.messageId;
        delete prevData.channelId;
      }

      let panelIndex = -1;
      if (config.id) {
        panelIndex = configs.findIndex((c: any) => c.id === config.id);
      }

      if (panelIndex > -1) {
        configs[panelIndex].config = config;
      } else {
        const newId = Date.now().toString();
        config.id = newId;
        configs.push({
          id: newId,
          config: config
        });
        panelIndex = configs.length - 1;
      }

      allData[guildId] = {
        ...prevData,
        configs: configs
      };

      fs.writeFileSync(ticketPath, JSON.stringify(allData, null, 2));

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        console.log(`[IPC] Sending UPDATE_TICKET to bot for guild ${guildId}, panel ${configs[panelIndex].id}`);
        botProcess.send({ type: 'UPDATE_TICKET', guildId, panelId: configs[panelIndex].id });
      }
      
      res.json({ success: true, config: configs[panelIndex].config });
    } catch (error: any) {
      console.error("[Tickets API Error]", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/tickets/:guildId/stats", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket-store.json");
      if (!fs.existsSync(ticketPath)) return res.json({ totalOpen: 0, panelCount: 0, topStaff: [], panelStats: [] });
      const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
      const guildData = data[guildId] || {};
      const activeTickets = guildData.activeTickets || {};
      const configs = guildData.configs || [];
      const staffPoints = guildData.staffPoints || {};
      const totalOpen = Object.keys(activeTickets).length;
      const panelCount = configs.length;
      const topStaff = Object.entries(staffPoints)
        .map(([userId, points]) => ({ userId, points: points as number }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 10);
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = getDiscordToken(token!);
      let staffDetails = topStaff.map(s => ({
        ...s,
        username: `User ${s.userId.slice(-4)}`,
        globalName: `User ${s.userId.slice(-4)}`,
        avatar: `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(s.userId) % BigInt(5))}.png`
      }));
      if (discordToken) {
        try {
          const membersRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000`, {
            headers: { Authorization: `Bearer ${discordToken}` }
          });
          if (membersRes.ok) {
            const members: any[] = await membersRes.json();
            staffDetails = topStaff.map(s => {
              const member = members.find((m: any) => m.user?.id === s.userId);
              const avatar = member?.user?.avatar
                ? `https://cdn.discordapp.com/avatars/${s.userId}/${member.user.avatar}.png`
                : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(s.userId) % BigInt(5))}.png`;
              return {
                ...s,
                username: member?.nick || member?.user?.global_name || member?.user?.username || `User ${s.userId.slice(-4)}`,
                globalName: member?.user?.global_name || member?.user?.username || `User ${s.userId.slice(-4)}`,
                avatar
              };
            });
          }
        } catch (e) { console.error("[TicketStats] Failed to fetch members:", e); }
      }
      const panelStats = configs.map((c: any) => ({
        id: c.id,
        name: c.config?.name || "Untitled",
        openTickets: Object.values(activeTickets).filter((t: any) => t.panelId === c.id || t.configId === c.id).length
      }));
      res.json({ totalOpen, panelCount, topStaff: staffDetails, panelStats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/tickets/:guildId/:id", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId, id } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket-store.json");
      if (fs.existsSync(ticketPath)) {
        const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
        if (data[guildId] && data[guildId].configs) {
          data[guildId].configs = data[guildId].configs.filter((c: any) => c.id !== id);
          fs.writeFileSync(ticketPath, JSON.stringify(data, null, 2));
        }
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}

export function registerAutoroleRoutes(app: Express): void {

  app.get("/api/autorole/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const autoroleFile = path.join(process.cwd(), "discord_bot", "ActionTools", "autorole.json");
      if (fs.existsSync(autoroleFile)) {
        const data = JSON.parse(fs.readFileSync(autoroleFile, "utf8"));
        return res.json(data[guildId] || { humanRoles: [], botRoles: [], inviteRoles: [] });
      }
      res.json({ humanRoles: [], botRoles: [], inviteRoles: [] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/autorole/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const { humanRoles, botRoles, inviteRoles } = req.body;
      const autoroleFile = path.join(process.cwd(), "discord_bot", "ActionTools", "autorole.json");
      let all: any = {};
      if (fs.existsSync(autoroleFile)) {
        all = JSON.parse(fs.readFileSync(autoroleFile, "utf8"));
      }
      all[guildId] = { humanRoles: humanRoles || [], botRoles: botRoles || [], inviteRoles: inviteRoles || [] };
      fs.writeFileSync(autoroleFile, JSON.stringify(all, null, 2));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
}

export function registerProjectRoutes(app: Express): void {

  app.post("/api/projects", requireAuth, async (req, res) => {
    try {
      const { description } = req.body;
      const user = (req as any).user;
      
      console.log("Creating project for user:", user.id);

      if (!description) {
        return res.status(400).json({ error: "Description is required" });
      }

      const project = await storage.createProject({
        name: description.split("\n")[0].substring(0, 30) || "New Project",
        description,
        userId: String(user.id),
        status: "creating",
        files: []
      });

      console.log("Project created with ID:", project.id);

      await storage.createMessage({
        projectId: project.id,
        role: "user",
        content: description,
        type: "text"
      });

      try {
        const agentUrl = `${req.protocol}://${req.get("host")}/api/agent/chat`;
        fetch(agentUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": req.headers.authorization || ""
          },
          body: JSON.stringify({
            projectId: project.id,
            message: description
          })
        }).catch(err => console.error("Agent init fetch error:", err));
      } catch (agentErr) {
        console.error("Agent init setup error:", agentErr);
      }

      res.json(project);
    } catch (error: any) {
      console.error("Project creation error in route:", error);
      res.status(500).json({ error: error.message || "Failed to create project" });
    }
  });

  app.get("/api/projects", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const projects = await storage.getUserProjects(user.id);
      res.json(projects);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const project = await storage.getProject(parseInt(id));
      if (!project) return res.status(404).send("Project not found");
      res.json(project);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id/messages", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getProjectMessages(parseInt(id));
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id/files/:filename", requireAuth, async (req, res) => {
    try {
      const { id, filename } = req.params;
      const filePath = path.join(process.cwd(), "projects", id, filename);
      if (fs.existsSync(filePath)) {
        res.send(fs.readFileSync(filePath, "utf8"));
      } else {
        res.status(404).send("File not found");
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}

export function registerAdminRoutes(app: Express): void {

  app.get("/api/server-settings/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    const { guildId } = req.params;
    try {
      const settings = {
        guildId,
        Response: "Welcome to our server!",
        plan: "premium",
        enabled: true,
        language: "ar"
      };
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.post("/api/setup", async (req, res) => {
    const { guildId, data } = req.body;
    try {
      console.log(`Updating settings for guild ${guildId}:`, data);
      res.json({ success: true, settings: data });
    } catch (error) {
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  app.get("/api/admin/users", async (req, res) => {
    res.json([
      { id: "1", username: "admin", email: "admin@flyt.ai", role: "admin", subscription: "enterprise", permissions: ["all"] },
      { id: "2", username: "user1", email: "user1@gmail.com", role: "user", subscription: "pro", permissions: ["read_files"] },
      { id: "3", username: "guest", email: "guest@flyt.ai", role: "user", subscription: "free", permissions: [] },
    ]);
  });

  app.post("/api/admin/users/:id/role", async (req, res) => {
    const { id } = req.params;
    const { role, subscription } = req.body;
    res.json({ success: true, id, role, subscription });
  });

  app.get("/api/admin/permissions", async (req, res) => {
    res.json({
      allowNonAdminsRead: false,
      allowRemoteSaving: true,
      maintenanceMode: false,
      debugLogging: true,
      restrictEnv: true,
      readOnlyTeam: true
    });
  });

  app.get("/api/auth/me", (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    res.json({ authenticated: true });
  });
}
