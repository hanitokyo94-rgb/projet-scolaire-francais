import { useState, useEffect } from "react";
import { motion } from "framer-motion";

interface BotGuild { id: string; name: string; icon: string | null; memberCount: number; }

function formatCount(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

export default function GuildTicker() {
  const [guilds, setGuilds] = useState<BotGuild[]>([]);

  useEffect(() => {
    fetch("/api/public/bot-guilds")
      .then(r => r.json())
      .then(data => { if (Array.isArray(data) && data.length > 0) setGuilds(data); })
      .catch(() => {});
  }, []);

  if (guilds.length === 0) return null;

  const doubled = [...guilds, ...guilds];

  return (
    <div className="overflow-hidden w-full" style={{ maskImage: "linear-gradient(to right, transparent, black 6%, black 94%, transparent)" }}>
      <motion.div className="flex gap-5 w-max" animate={{ x: ["0%", "-50%"] }} transition={{ duration: guilds.length * 3.5, ease: "linear", repeat: Infinity }}>
        {doubled.map((g, i) => (
          <div key={`${g.id}-${i}`} className="flex items-center gap-3.5 flex-shrink-0 px-5">
            {g.icon ? (
              <img src={`https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${g.icon.startsWith("a_") ? "gif" : "png"}?size=64`}
                alt={g.name} className="w-8 h-8 rounded-full object-cover" style={{ boxShadow: "0 0 0 2px rgba(0,0,0,0.06)" }} />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "rgba(0,0,0,0.06)", color: "rgba(0,0,0,0.3)" }}>
                {g.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="font-semibold text-sm whitespace-nowrap">{g.name}</p>
              <p className="text-[10px] opacity-40">{formatCount(g.memberCount)} members</p>
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}
