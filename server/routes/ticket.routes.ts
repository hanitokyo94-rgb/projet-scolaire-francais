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
      // Exclude the bot's runtime guild-state row (keyed by guildId, holds
      // activeTickets/staffPoints/lastClosedTickets) — it is NOT a panel and
      // used to render as a phantom card in the dashboard list.
      const configs = Object.entries(guildTickets)
        .filter(([k, v]) => {
          if (!v || typeof v !== "object") return false;
          const isGuildState = k === guildId && Boolean(
            (v as any).activeTickets || (v as any).staffPoints || (v as any).lastClosedTickets ||
            (v as any).configs || (v as any).config || (v as any).idleConfig,
          );
          return !isGuildState;
        })
        .map(([, v]) => ({ ...(v as any) }));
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
      // Same guild-state exclusion as the GET route so the runtime row never
      // consumes one slot of the plan's panel limit.
      const existingPanelCount = existingPanels
        ? Object.entries(existingPanels).filter(([k, v]) => {
            if (!v || typeof v !== "object") return false;
            const isGuildState = k === guildId && Boolean(
              (v as any).activeTickets || (v as any).staffPoints || (v as any).lastClosedTickets ||
              (v as any).configs || (v as any).config || (v as any).idleConfig,
            );
            return !isGuildState;
          }).length
        : 0;
      const isNewPanel = !existingPanels || !(newId in existingPanels);
      if (isNewPanel) {
        const currentCount = existingPanelCount;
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
      const guildTickets = (await repos.ticketRepo.getByGuildId(guildId)) as Record<string, any>;

      // The "tickets" namespace mixes TWO row shapes:
      //  • per-panel config rows (keyed by panel id, saved by dashboard/agent)
      //  • the bot's guild-state row (keyed by guildId — holds activeTickets,
      //    staffPoints, lastClosedTickets, bot-side configs[])
      // The old code treated every row as a panel and hardcoded points: 0 for
      // the first 10 guild members — which is why staff claim points never
      // showed up in the stats page.
      let guildState: any = null;
      const panels: any[] = [];
      for (const [k, v] of Object.entries(guildTickets || {})) {
        if (!v || typeof v !== "object") continue;
        const isGuildState =
          k === guildId &&
          Boolean(v.activeTickets || v.staffPoints || v.lastClosedTickets || v.configs || v.config);
        if (isGuildState && !guildState) guildState = v;
        else panels.push({ ...v, id: v.id || k });
      }

      const activeTickets = (guildState?.activeTickets || {}) as Record<string, any>;
      const staffPoints = (guildState?.staffPoints || {}) as Record<string, string | number>;
      const totalOpen = Object.keys(activeTickets).length;
      const panelCount = panels.length || (Array.isArray(guildState?.configs) ? guildState.configs.length : 0);

      // Per-panel open ticket counts (matched through ticketData.panelId).
      const openByPanel: Record<string, number> = {};
      for (const t of Object.values(activeTickets)) {
        const pid = (t as any)?.panelId || "_default";
        openByPanel[pid] = (openByPanel[pid] || 0) + 1;
      }
      const panelStats = panels.map((p: any) => ({
        id: p.id,
        name: p.name || p.category || "Ticket",
        openTickets: openByPanel[p.id] || 0,
      }));
      // Include panels that exist only inside the bot's configs list.
      if (Array.isArray(guildState?.configs)) {
        for (const c of guildState.configs) {
          const pid = c?.config?.id || c?.id;
          if (pid && !panelStats.some((s) => s.id === pid)) {
            panelStats.push({
              id: pid,
              name: c?.config?.name || c?.name || "Ticket",
              openTickets: openByPanel[pid] || 0,
            });
          }
        }
      }

      // REAL staff claim points, sorted descending — members are fetched only
      // to enrich usernames/avatars, never as the data source.
      const staffEntries = Object.entries(staffPoints)
        .map(([userId, pts]) => ({ userId, points: Number(pts) || 0 }))
        .filter((s) => s.points > 0)
        .sort((a, b) => b.points - a.points);

      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = token ? await getDiscordToken(token!) : null;

      const memberMap = new Map<string, any>();
      if (discordToken && staffEntries.length > 0) {
        try {
          const membersRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
            headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
          });
          if (membersRes.ok) {
            for (const m of (await membersRes.json()) as any[]) {
              if (m?.user?.id) memberMap.set(m.user.id, m);
            }
          }
        } catch (e) { console.error("[TicketStats] Failed to fetch members:", e); }
      }

      const staffDetails = staffEntries.map((s) => {
        const m = memberMap.get(s.userId);
        return {
          userId: s.userId,
          points: s.points,
          username: m?.nick || m?.user?.global_name || m?.user?.username || `Staff ${s.userId.slice(-4)}`,
          globalName: m?.user?.global_name || m?.user?.username || "Staff",
          avatar: m?.user?.avatar
            ? `https://cdn.discordapp.com/avatars/${s.userId}/${m.user.avatar}.png`
            : `https://cdn.discordapp.com/embed/avatars/${s.userId ? Number(BigInt(s.userId) % BigInt(5)) : 0}.png`,
        };
      });

      res.json({ totalOpen, panelCount, topStaff: staffDetails, panelStats });
    } catch (error: any) {
      console.error("[TicketStats] error:", error);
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
