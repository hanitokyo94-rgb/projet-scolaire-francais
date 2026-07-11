import { useState, useEffect, useRef } from "react";
import { motion, useAnimationControls } from "framer-motion";

interface BotGuild { id: string; name: string; icon: string | null; memberCount: number; }

function formatCount(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

// Fallback placeholder guilds if API returns empty
const PLACEHOLDER_GUILDS: BotGuild[] = [
  { id: "1", name: "Arabic Discord", icon: null, memberCount: 191500 },
  { id: "2", name: "Sam", icon: null, memberCount: 139900 },
  { id: "3", name: "BanderitaX", icon: null, memberCount: 210800 },
  { id: "4", name: "oCMz", icon: null, memberCount: 161000 },
  { id: "5", name: "Boogie Bot", icon: null, memberCount: 83500 },
  { id: "6", name: "Yakitori Community", icon: null, memberCount: 16400 },
  { id: "7", name: "LUF", icon: null, memberCount: 273000 },
  { id: "8", name: "Designers Hub", icon: null, memberCount: 48500 },
  { id: "9", name: "Arabic Gaming", icon: null, memberCount: 94200 },
  { id: "10", name: "Dev Arena", icon: null, memberCount: 55700 },
];

// Assign distinct subtle colors for each guild avatar
const AVATAR_COLORS = [
  "#5865F2", "#E8380D", "#10B981", "#F59E0B",
  "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16",
  "#F97316", "#6366F1",
];

export default function GuildTicker() {
  const [guilds, setGuilds] = useState<BotGuild[]>([]);
  const controls = useAnimationControls();
  const isHovered = useRef(false);

  useEffect(() => {
    fetch("/api/public/bot-guilds")
      .then(r => r.json())
      .then(data => { if (Array.isArray(data) && data.length > 0) setGuilds(data); })
      .catch(() => { });
  }, []);

  const displayGuilds = guilds.length > 0 ? guilds : PLACEHOLDER_GUILDS;
  const tripled = [...displayGuilds, ...displayGuilds, ...displayGuilds];
  const duration = displayGuilds.length * 4;

  // Start animation — translate by exactly 1/3 of tripled list width (= one full set)
  useEffect(() => {
    controls.start({
      x: ["0%", "-33.333%"],
      transition: {
        duration,
        ease: "linear",
        repeat: Infinity,
        repeatType: "loop",
      },
    });
  }, [displayGuilds.length, duration, controls]);

  const handleMouseEnter = () => {
    isHovered.current = true;
    controls.stop();
    controls.start({
      x: [undefined, "-33.333%"],
      transition: { duration: duration * 5, ease: "linear", repeat: Infinity, repeatType: "loop" },
    });
  };

  const handleMouseLeave = () => {
    isHovered.current = false;
    controls.stop();
    controls.start({
      x: [undefined, "-33.333%"],
      transition: { duration, ease: "linear", repeat: Infinity, repeatType: "loop" },
    });
  };

  return (
    <div
      className="overflow-hidden w-full"
      style={{ maskImage: "linear-gradient(to right, transparent, black 8%, black 92%, transparent)" }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        animate={controls}
        className="flex gap-0 w-max"
        style={{ willChange: "transform" }}
      >
        {tripled.map((g, i) => (
          <div
            key={`${g.id}-${i}`}
            className="flex items-center gap-3 flex-shrink-0 px-6 py-1 group cursor-default"
          >
            {/* Avatar */}
            {g.icon ? (
              <img
                src={g.icon}
                alt={g.name}
                className="w-8 h-8 rounded-full object-cover flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
                style={{ boxShadow: "0 0 0 2px rgba(255,255,255,0.1)" }}
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-black transition-transform duration-300 group-hover:scale-110"
                style={{
                  background: AVATAR_COLORS[i % AVATAR_COLORS.length],
                  color: "#fff",
                  boxShadow: `0 0 12px ${AVATAR_COLORS[i % AVATAR_COLORS.length]}40`,
                }}
              >
                {g.name.charAt(0).toUpperCase()}
              </div>
            )}
            {/* Text */}
            <div>
              <p className="font-semibold text-sm whitespace-nowrap text-white/75 group-hover:text-white/95 transition-colors duration-200">
                {g.name}
              </p>
              <p className="text-[10px] whitespace-nowrap" style={{ color: "rgba(255,255,255,0.3)" }}>
                {formatCount(g.memberCount)} members
              </p>
            </div>
            {/* Separator dot */}
            <span className="w-1 h-1 rounded-full mx-2 flex-shrink-0" style={{ background: "rgba(255,255,255,0.1)" }} />
          </div>
        ))}
      </motion.div>
    </div>
  );
}