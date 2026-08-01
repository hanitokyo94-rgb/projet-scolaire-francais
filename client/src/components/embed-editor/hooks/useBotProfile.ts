import { useState, useEffect } from "react";
import { api } from "@/lib/api";

export function useBotProfile() {
    const [botProfile, setBotProfile] = useState<{ name: string; avatarUrl: string } | null>(null);

    // Auto-detect guildId from URL pathname fallback
    const pathParts = typeof window !== "undefined" ? window.location.pathname.split("/") : [];
    const dashboardIdx = pathParts.indexOf("dashboard");
    const urlGuildId = dashboardIdx !== -1 && pathParts[dashboardIdx + 1] ? pathParts[dashboardIdx + 1] : "";

    useEffect(() => {
        const guildId = urlGuildId;
        if (!guildId) return;

        const cacheKey = `bot_profile_${guildId}`;
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                if (Date.now() - parsed.timestamp < 20 * 60 * 1000) {
                    setBotProfile(parsed);
                    return;
                }
            } catch {}
        }

        api.get(`/botprofile/${guildId}/active`)
            .then((res) => {
                const data = {
                    name: res.data.name,
                    avatarUrl: res.data.avatarUrl,
                    timestamp: Date.now(),
                };
                setBotProfile(data);
                sessionStorage.setItem(cacheKey, JSON.stringify(data));
            })
            .catch((err) => {
                console.error("Failed to load active bot profile:", err);
            });
    }, [urlGuildId]);

    return botProfile;
}
