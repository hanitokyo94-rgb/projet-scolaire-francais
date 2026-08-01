import { useState, useRef, useEffect, useMemo } from "react";

const BOT_INVITE = (guildId: string) =>
  `https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot&guild_id=${guildId}`;

function GuildAvatar({ guild, size = 32, selected = false }: { guild: any; size?: number; selected?: boolean }) {
  const dim = `${size}px`;
  const rounded = "10px";
  const sharedStyle: React.CSSProperties = { width: dim, height: dim, borderRadius: rounded, flexShrink: 0 };

  if (guild.icon) {
    return (
      <img
        src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`}
        style={{ ...sharedStyle, objectFit: "cover" }}
        alt={guild.name}
      />
    );
  }
  return (
    <div
      style={{
        ...sharedStyle,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "11px",
        fontWeight: 700,
        background: selected ? "hsl(var(--brand-foreground) / 0.2)" : "hsl(var(--brand) / 0.12)",
        color: selected ? "hsl(var(--brand-foreground))" : "hsl(var(--brand))",
      }}
    >
      {guild.name?.[0]?.toUpperCase() ?? "?"}
    </div>
  );
}


export function ServerSelect({
  guilds,
  selectedGuildId,
  onChange,
  open,
  onToggle,
  isAr,
}: {
  guilds: any[];
  selectedGuildId: string;
  onChange: (id: string) => void;
  open: boolean;
  onToggle: (v: boolean) => void;
  isAr: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Auto-focus search when dropdown opens
  useEffect(() => {
    if (open) {
      setSearch("");
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [open]);

  const selectedGuild = guilds.find((g) => g.id === selectedGuildId);

  const { withBot, withoutBot } = useMemo(() => {
    const q = search.toLowerCase();
    const filtered = q ? guilds.filter((g) => g.name?.toLowerCase().includes(q)) : guilds;
    return {
      withBot:    filtered.filter((g) => g.hasBot !== false),
      withoutBot: filtered.filter((g) => g.hasBot === false),
    };
  }, [guilds, search]);

  const totalFiltered = withBot.length + withoutBot.length;

  return (
    <div className="relative" ref={ref}>
      {/* ── Trigger ── */}
      <button
        type="button"
        onClick={() => onToggle(!open)}
        className="w-full h-12 rounded-xl px-3.5 text-sm text-left flex items-center gap-3 transition-all duration-200 group"
        style={{
          border: `1.5px solid ${open ? "hsl(var(--brand))" : "hsl(var(--border))"}`,
          background: open ? "hsl(var(--brand) / 0.04)" : "hsl(var(--background))",
          boxShadow: open ? "0 0 0 3px hsl(var(--brand) / 0.12)" : "none",
        }}
      >
        {selectedGuild ? (
          <>
            <GuildAvatar guild={selectedGuild} size={28} />
            <span className="flex-1 truncate text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {selectedGuild.name}
            </span>
            {selectedGuild.hasBot !== false && (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                style={{ background: "hsl(var(--brand) / 0.12)", color: "hsl(var(--brand))" }}
              >
                {isAr ? "مفعّل" : "Active"}
              </span>
            )}
          </>
        ) : (
          <span className="flex-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isAr ? "اختر سيرفر..." : "Select a server..."}
          </span>
        )}
        <svg
          className="w-4 h-4 shrink-0 transition-transform duration-300"
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            color: "hsl(var(--muted-foreground))",
          }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {/* ── Dropdown ── */}
      {open && (
        <div
          className="absolute z-50 mt-2 w-full rounded-2xl overflow-hidden"
          style={{
            background: "hsl(var(--card))",
            border: "1.5px solid hsl(var(--card-border))",
            boxShadow: "0 16px 48px rgba(0,0,0,0.18), 0 4px 12px rgba(0,0,0,0.10)",
          }}
        >
          {/* Search bar */}
          {guilds.length > 4 && (
            <div className="px-3 pt-3 pb-2">
              <div
                className="flex items-center gap-2 px-3 h-9 rounded-xl"
                style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
              >
                <svg className="w-3.5 h-3.5 shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAr ? "ابحث..." : "Search servers..."}
                  className="flex-1 bg-transparent text-[12px] outline-none"
                  style={{ color: "hsl(var(--foreground))", caretColor: "hsl(var(--brand))" }}
                />
                {search && (
                  <button onClick={() => setSearch("")} style={{ color: "hsl(var(--muted-foreground))" }}>
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="overflow-y-auto max-h-72 pb-2">
            {totalFiltered === 0 ? (
              <div className="py-8 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                <svg className="w-8 h-8 mx-auto mb-2 opacity-40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
                </svg>
                <p className="text-xs">{isAr ? "لا توجد نتائج" : "No results"}</p>
              </div>
            ) : (
              <>
                {/* ── Servers WITH bot ── */}
                {withBot.length > 0 && (
                  <>
                    <div className="px-3.5 pt-2 pb-1">
                      <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {isAr ? "السيرفرات النشطة" : "Active Servers"}
                      </p>
                    </div>
                    {withBot.map((guild) => {
                      const sel = guild.id === selectedGuildId;
                      return (
                        <GuildRow
                          key={guild.id}
                          guild={guild}
                          selected={sel}
                          isAr={isAr}
                          hasBot
                          onClick={() => { onChange(guild.id); onToggle(false); }}
                        />
                      );
                    })}
                  </>
                )}

                {/* ── Servers WITHOUT bot ── */}
                {withoutBot.length > 0 && (
                  <>
                    {withBot.length > 0 && (
                      <div className="mx-3.5 my-2" style={{ borderTop: "1px solid hsl(var(--border))" }} />
                    )}
                    <div className="px-3.5 pb-1">
                      <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {isAr ? "أضف البوت أولاً" : "Bot Not Added"}
                      </p>
                    </div>
                    {withoutBot.map((guild) => (
                      <GuildRow
                        key={guild.id}
                        guild={guild}
                        selected={false}
                        isAr={isAr}
                        hasBot={false}
                        onClick={() => {}}
                        inviteUrl={BOT_INVITE(guild.id)}
                      />
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function GuildRow({
  guild,
  selected,
  isAr,
  hasBot,
  onClick,
  inviteUrl,
}: {
  guild: any;
  selected: boolean;
  isAr: boolean;
  hasBot: boolean;
  onClick: () => void;
  inviteUrl?: string;
}) {
  const [hovered, setHovered] = useState(false);

  if (!hasBot) {
    return (
      <div
        className="flex items-center gap-3 px-3.5 py-2.5 mx-2 rounded-xl"
        style={{ opacity: 0.55 }}
      >
        <GuildAvatar guild={guild} size={32} />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>
            {guild.name}
          </p>
          <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isAr ? "البوت غير موجود" : "Bot not in server"}
          </p>
        </div>
        {inviteUrl && (
          <a
            href={inviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-150 hover:opacity-90"
            style={{
              background: "hsl(var(--brand) / 0.12)",
              color: "hsl(var(--brand))",
              border: "1px solid hsl(var(--brand) / 0.3)",
              opacity: 1,
            }}
          >
            {isAr ? "+ دعوة" : "+ Invite"}
          </a>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="w-full flex items-center gap-3 px-3.5 py-2.5 mx-0 transition-all duration-150 relative"
      style={{
        background: selected
          ? "hsl(var(--brand) / 0.10)"
          : hovered
            ? "hsl(var(--brand) / 0.05)"
            : "transparent",
      }}
    >
      {/* Left accent bar for selected */}
      {selected && (
        <span
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[28px] rounded-r-full"
          style={{ background: "hsl(var(--brand))" }}
        />
      )}

      <GuildAvatar guild={guild} size={32} selected={selected} />

      <div className="flex-1 min-w-0 text-left">
        <p
          className="text-[13px] font-semibold truncate"
          style={{ color: selected ? "hsl(var(--brand))" : "hsl(var(--foreground))" }}
        >
          {guild.name}
        </p>
        <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isAr ? "البوت نشط" : "Bot active"}
        </p>
      </div>

      {selected && (
        <span
          className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center"
          style={{ background: "hsl(var(--brand))" }}
        >
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
      )}
    </button>
  );
}
