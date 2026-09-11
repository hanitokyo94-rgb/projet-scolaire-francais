import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { requireBotOwner } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { repos } from "../../shared/repos/registry.js";
import { getDiscordToken } from "../lib/auth.js";
import { storage } from "../lib/storage.js";
import fs from "fs";
import path from "path";
import { auditGuildAction } from "../lib/audit.js";
import { resolveGuildPlan, isWithinPanelLimit } from "../../shared/entitlements.js";
import { validateComponentsV2Message } from "../../shared/config/components-v2.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

export function registerTicketRoutes(app: Express): void {

  app.get("/api/tickets/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const guildTickets = await repos.ticketRepo.getByGuildId(guildId) as Record<string, unknown>;
      if (!guildTickets || Object.keys(guildTickets).length === 0) return res.json([]);
      const configs = Object.values(guildTickets).map((item: any) => ({ ...item }));
      res.json(configs);
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/tickets/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_tickets"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      if (!config || typeof config !== "object") return res.status(400).json({ error: "Missing config" });
      for (const embed of Array.isArray(config.embeds) ? config.embeds : []) {
        if (embed?.componentsV2 !== undefined) {
          const validation = validateComponentsV2Message(embed.componentsV2);
          if ("error" in validation) return res.status(400).json({ error: "INVALID_COMPONENTS_V2", message: validation.error });
          embed.componentsV2 = validation.value;
        }
      }

      const newId = config.id || Date.now().toString();

      // Phase 4: enforce the plan's ticket-panel limit on NEW panels only
      // (updates to an existing panel are always allowed). Dark-launched behind
      // `billing.enforce`; fail-open on any read error.
      const existingPanels = (await repos.ticketRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      const isNewPanel = !existingPanels || !(newId in existingPanels);
      if (isNewPanel) {
        const currentCount = existingPanels ? Object.keys(existingPanels).length : 0;
        const plan = await resolveGuildPlan(guildId);
        const { allowed, limit } = await isWithinPanelLimit(plan, "ticketPanel", currentCount);
        if (!allowed) {
          return res.status(403).json({
            error: "PLAN_LIMIT_REACHED",
            message: `Your plan allows up to ${limit} ticket panel(s). Upgrade to add more.`,
            limit,
          });
        }
      }

      config.id = newId;
      config.guildId = guildId;

      await repos.ticketRepo.save(newId, config);

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "TICKET_UPDATE", guildId, config });
      }

      await auditGuildAction(req, guildId, "Updated ticket settings", config);
      res.json({ success: true, config });
    } catch (error: any) {
      console.error("[Tickets API Error]", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/tickets/:guildId/stats", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const guildTickets = (await repos.ticketRepo.getByGuildId(guildId)) as Record<string, unknown>;
      const ticketsList = Object.values(guildTickets || {}) as Array<Record<string, unknown>>;
      const totalOpen = ticketsList.filter((item) => item.status === "open" || item.status === "claimed").length;
      const panelCount = ticketsList.length;

      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = await getDiscordToken(token!);

      let staffDetails: any[] = [];
      if (discordToken) {
        try {
          const membersRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
            headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
          });
          if (membersRes.ok) {
            const members: any[] = await membersRes.json();
            staffDetails = members.slice(0, 10).map((m: any) => ({
              userId: m.user?.id,
              points: 0,
              username: m.nick || m.user?.global_name || m.user?.username || "Unknown",
              globalName: m.user?.global_name || m.user?.username || "Unknown",
              avatar: m.user?.avatar
                ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png`
                : `https://cdn.discordapp.com/embed/avatars/0.png`,
            }));
          }
        } catch (e) { console.error("[TicketStats] Failed to fetch members:", e); }
      }

      const panelStats = ticketsList.map((item: any) => ({
        id: item.id || item.channelId,
        name: item.category || item.name || "Ticket",
        openTickets: item.status === "open" || item.status === "claimed" ? 1 : 0,
      }));

      res.json({ totalOpen, panelCount, topStaff: staffDetails, panelStats });
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/tickets/:guildId/:id", requireAuth, requireGuildAccess, requireDashboardPermission("manage_tickets"), async (req, res) => {
    try {
      const { guildId, id } = req.params;
      // SECURITY: ownership check — the repo deletes by bare ID with no guild
      // scoping, so without this a manage_tickets holder in guild A could
      // delete panels belonging to guild B (cross-guild IDOR).
      const panel = (await repos.ticketRepo.getById(id)) as { guildId?: string } | null;
      if (!panel || panel.guildId !== guildId) {
        return res.status(404).json({ error: "Panel not found" });
      }
      await repos.ticketRepo.delete(id);
      await auditGuildAction(req, guildId, "Deleted ticket settings", { id });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });
}

export function registerAutoroleRoutes(app: Express): void {

  app.get("/api/autorole/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = await repos.autoroleRepo.getByGuildId(guildId);
      res.json(cfg ?? { humanRoles: [], botRoles: [], inviteRoles: [] });
    } catch (err: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/autorole/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_autorole"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { humanRoles, botRoles, inviteRoles } = req.body;
      const settings = {
        humanRoles: humanRoles || [],
        botRoles: botRoles || [],
        inviteRoles: inviteRoles || [],
      };
      await repos.autoroleRepo.save(guildId, settings);
      await auditGuildAction(req, guildId, "Updated autorole settings", settings);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });
}

export function registerProjectRoutes(app: Express): void {

  app.post("/api/projects", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const { description } = req.body;
      const user = (req as any).user;
      if (!description) return res.status(400).json({ error: "Description is required" });

      const project = await storage.createProject({
        name: description.split("\n")[0].substring(0, 30) || "New Project",
        description, userId: String(user.id), status: "creating", files: [],
      });

      await storage.createMessage({ projectId: project.id, role: "user", content: description, type: "text" });

      try {
        const agentUrl = `${req.protocol}://${req.get("host")}/api/agent/chat`;
        fetch(agentUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": req.headers.authorization || "" },
          body: JSON.stringify({ projectId: project.id, message: description }),
        }).catch((err) => console.error("Agent init fetch error:", err));
      } catch (agentErr) { console.error("Agent init setup error:", agentErr); }

      res.json(project);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.get("/api/projects", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const user = (req as any).user;
      res.json(await storage.getUserProjects(user.id));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/projects/:id", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const project = await storage.getProject(parseInt(req.params.id));
      if (!project) return res.status(404).send("Project not found");
      res.json(project);
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/projects/:id/messages", requireAuth, requireBotOwner, async (req, res) => {
    try {
      res.json(await storage.getProjectMessages(parseInt(req.params.id)));
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/projects/:id/files/:filename", requireAuth, requireBotOwner, async (req, res) => {
    try {
      const { id, filename } = req.params;
      const safeId = String(parseInt(id, 10));
      if (isNaN(parseInt(id, 10))) return res.status(400).send("Invalid project ID");
      // SECURITY: Sanitize the filename to prevent directory traversal
      const safeFilename = path.basename(filename);
      const filePath = path.join(process.cwd(), "projects", safeId, safeFilename);
      if (fs.existsSync(filePath)) res.send(fs.readFileSync(filePath, "utf8"));
      else res.status(404).send("File not found");
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });
}

export function registerAdminRoutes(app: Express): void {

  app.get("/api/server-settings/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    const { guildId } = req.params;
    try {
      const settings = await repos.guildSettingsRepo.getByGuildId(guildId) as Record<string, unknown> | null;
      res.json(settings ?? { guildId, plan: "free", enabled: true, language: "ar" });
    } catch (error) { res.status(500).json({ message: "Failed to fetch settings" }); }
  });

  // SECURITY: Secure setup route with full dashboard authorization
  app.post(
    "/api/setup",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_server_setup"),
    async (req, res) => {
      const { guildId, data } = req.body;
      try {
        if (guildId) await repos.guildSettingsRepo.save(guildId, data);
        res.json({ success: true, settings: data });
      } catch (error) { res.status(500).json({ message: "Failed to update settings" }); }
    }
  );

  // SECURITY: Restrict all mockup admin routes to requireGlobalAdmin
  app.get("/api/admin/users", requireAuth, requireGlobalAdmin, async (req, res) => {
    res.json([
      { id: "1", username: "admin", email: "admin@flyt.ai", role: "admin", subscription: "enterprise", permissions: ["all"] },
    ]);
  });

  app.post("/api/admin/users/:id/role", requireAuth, requireGlobalAdmin, async (req, res) => {
    const { id } = req.params;
    const { role, subscription } = req.body;
    res.json({ success: true, id, role, subscription });
  });

  app.get("/api/admin/permissions", requireAuth, requireGlobalAdmin, async (req, res) => {
    res.json({ allowNonAdminsRead: false, allowRemoteSaving: true, maintenanceMode: false, debugLogging: true, restrictEnv: true, readOnlyTeam: true });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ authenticated: true });
  });
}
