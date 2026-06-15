
import { z } from 'zod';
import { insertViewSchema, views } from './schema.js';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  views: {
    list: {
      method: 'GET' as const,
      path: '/api/views',
      responses: {
        200: z.array(z.custom<typeof views.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/views',
      input: insertViewSchema,
      responses: {
        201: z.custom<typeof views.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
