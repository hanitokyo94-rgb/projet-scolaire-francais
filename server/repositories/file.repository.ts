import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const BASE_PATH = process.cwd();

export interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}

export class FileRepository {
  public jsonFile(guildId: string, relPath: string, data?: any): ToolResponse {
    const fullPath = join(BASE_PATH, relPath);
    if (data !== undefined) {
      let all: Record<string, any> = {};
      if (existsSync(fullPath)) {
        try { all = JSON.parse(readFileSync(fullPath, "utf-8")); } catch {}
      }
      all[guildId] = data;
      writeFileSync(fullPath, JSON.stringify(all, null, 2));
      return { success: true, data };
    }
    if (!existsSync(fullPath)) return { success: true, data: null };
    try {
      const all = JSON.parse(readFileSync(fullPath, "utf-8"));
      return { success: true, data: all[guildId] || null };
    } catch { return { success: true, data: null }; }
  }

  public jsonFileGlobal(relPath: string, data?: any): ToolResponse {
    const fullPath = join(BASE_PATH, relPath);
    if (data !== undefined) {
      writeFileSync(fullPath, JSON.stringify(data, null, 2));
      return { success: true, data };
    }
    if (!existsSync(fullPath)) return { success: true, data: null };
    try { return { success: true, data: JSON.parse(readFileSync(fullPath, "utf-8")) }; }
    catch { return { success: true, data: null }; }
  }
}

export const fileRepository = new FileRepository();
