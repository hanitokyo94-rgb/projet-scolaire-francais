import { pgTable, text, serial, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod";
export const views = pgTable("views", {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull().default("issue"), // 'issue' or 'project'
    filter: jsonb("filter").$type(),
    isFavorite: boolean("is_favorite").default(false),
    createdAt: timestamp("created_at").defaultNow(),
});
export const insertViewSchema = z.object({
    name: z.string(),
    type: z.string().default("issue"),
    filter: z.record(z.any()).optional(),
    isFavorite: z.boolean().default(false).optional(),
});
export const insertProjectSchema = z.object({
    name: z.string(),
    description: z.string().optional(),
    userId: z.string(),
    status: z.string().default("creating"),
    files: z.array(z.any()).default([]),
});
export const insertMessageSchema = z.object({
    projectId: z.number(),
    role: z.string(),
    content: z.string(),
    type: z.string().optional(),
});
