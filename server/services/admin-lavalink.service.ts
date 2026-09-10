import { PgLavalinkNodeRepo } from "../db/postgres/repos/index.js";

const nodeRepo = new PgLavalinkNodeRepo();

export class AdminLavalinkService {
  static async getAllNodes() {
    return nodeRepo.getAll();
  }

  static async createNode(data: any) {
    const { name, host, port, password, secure, isEnabled } = data;
    if (!name || !host || !password) {
      throw new Error("name, host and password are required");
    }

    return nodeRepo.create({
      name,
      host,
      port: port !== undefined ? Number(port) : 2333,
      password,
      secure: secure !== undefined ? Boolean(secure) : false,
      isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
    });
  }

  static async deleteNode(id: string) {
    return nodeRepo.delete(id);
  }

  static async updateNode(id: string, data: any) {
    const node = await nodeRepo.getById(id);
    if (!node) {
      throw new Error("Node not found");
    }
    const update: Record<string, unknown> = {};
    if (data.name !== undefined) update.name = String(data.name);
    if (data.host !== undefined) update.host = String(data.host);
    if (data.port !== undefined) update.port = Number(data.port);
    if (data.password !== undefined) update.password = String(data.password);
    if (data.secure !== undefined) update.secure = Boolean(data.secure);
    if (data.isEnabled !== undefined) update.isEnabled = Boolean(data.isEnabled);
    return nodeRepo.update(id, update);
  }

  static async pingNode(id: string) {
    const node = await nodeRepo.getById(id);
    if (!node) {
      throw new Error("Node not found");
    }

    const protocol = node.secure ? "https" : "http";
    const url = `${protocol}://${node.host}:${node.port}/version`;
    const start = Date.now();
    let pingSuccess = false;
    let version = "";
    let errorMsg = "";

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(url, {
        headers: { Authorization: node.password },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        version = await response.text();
        pingSuccess = true;
      } else {
        pingSuccess = true;
        errorMsg = `Lavalink answered with status ${response.status}`;
      }
    } catch (fetchErr: any) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        const fallbackRes = await fetch(`${protocol}://${node.host}:${node.port}/`, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        pingSuccess = true;
        errorMsg = `Version check failed but base URL is reachable: status ${fallbackRes.status}`;
      } catch {
        pingSuccess = false;
        errorMsg = fetchErr.message || "Connection timed out";
      }
    }

    return {
      success: pingSuccess,
      latency: Date.now() - start,
      version: version || null,
      error: pingSuccess ? (errorMsg || null) : errorMsg,
    };
  }

  static reloadNodes() {
    const botProcess: any = (global as any).botProcess;
    if (!botProcess) {
      throw new Error("Discord bot process is not running");
    }
    botProcess.send({ type: "RELOAD_LAVALINK" });
  }
}
