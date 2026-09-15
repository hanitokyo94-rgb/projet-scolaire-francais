import path from "path";
import fs from "fs";
const BASE_DIR = path.join(process.cwd(), "discord_bot", "core", "memory");
export class JsonUsageRepo {
    async get(guildId) {
        const fp = path.join(BASE_DIR, guildId, "flyt.json");
        if (!fs.existsSync(fp))
            return null;
        try {
            const data = JSON.parse(fs.readFileSync(fp, "utf-8"));
            return {
                ...data,
                actionsCount: data.actionsCount ?? data.stats?.totalActions ?? data.count ?? 0,
                isPro: data.isPro ?? (data.plan === "pro") ?? false,
                stats: {
                    totalActions: data.stats?.totalActions ?? data.actionsCount ?? data.count ?? 0,
                    daily: data.stats?.daily ?? data.dailyUsage ?? {},
                    weekly: data.stats?.weekly ?? {},
                    monthly: data.stats?.monthly ?? {},
                },
            };
        }
        catch {
            return null;
        }
    }
    async save(guildId, data) {
        const fp = path.join(BASE_DIR, guildId, "flyt.json");
        const dir = path.dirname(fp);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fp, JSON.stringify(data, null, 2));
    }
    async getByGuild(guildId, limit) {
        void guildId;
        void limit;
        return [];
    }
    async getByUser(userId, limit) {
        void userId;
        void limit;
        return [];
    }
}
