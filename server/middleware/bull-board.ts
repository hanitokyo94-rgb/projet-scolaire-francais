// @ts-ignore — installed after npm install
import { createBullBoard } from "@bull-board/api";
// @ts-ignore
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter.js";
// @ts-ignore
import { ExpressAdapter } from "@bull-board/express";
import type { Express } from "express";
import {
  aiGenerationQueue,
  imageGenerationQueue,
  notificationsQueue,
  transcriptsQueue,
  cleanupQueue,
  analyticsRollupQueue,
  webhooksOutQueue,
} from "../queues/setup.js";
import { requireAdmin } from "./require-admin.js";

const BASE_PATH = "/admin/queues";

export function setupBullBoard(app: Express): void {
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(BASE_PATH);

  createBullBoard({
    queues: [
      new BullMQAdapter(aiGenerationQueue),
      new BullMQAdapter(imageGenerationQueue),
      new BullMQAdapter(notificationsQueue),
      new BullMQAdapter(transcriptsQueue),
      new BullMQAdapter(cleanupQueue),
      new BullMQAdapter(analyticsRollupQueue),
      new BullMQAdapter(webhooksOutQueue),
    ],
    serverAdapter,
  });

  app.use(BASE_PATH, requireAdmin, serverAdapter.getRouter());
}
