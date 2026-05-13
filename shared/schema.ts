
import { pgTable, text, serial, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const views = pgTable("views", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("issue"), // 'issue' or 'project'
  filter: jsonb("filter").$type<Record<string, any>>(),
  isFavorite: boolean("is_favorite").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertViewSchema = createInsertSchema(views).omit({ 
  id: true, 
  createdAt: true 
});

export type View = typeof views.$inferSelect;
export type InsertView = z.infer<typeof insertViewSchema>;

export type Project = {
  id: number;
  name: string;
  description: string | null;
  userId: string;
  status: string;
  files: Array<{name: string, type: string, size: string, content?: string}>;
  createdAt: Date;
};

export type Message = {
  id: number;
  projectId: number;
  role: string;
  content: string;
  type: string | null;
  createdAt: Date;
};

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

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
