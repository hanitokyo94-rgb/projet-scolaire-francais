import type { Express } from "express";
import { registerGuildRoutes } from "./guild.routes.js";

export function registerAllRoutes(app: Express): void {
  registerGuildRoutes(app);
}
