import { useState, useRef, useEffect } from "react";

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
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onToggle(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const selectedGuild = guilds.find(g => g.id === selectedGuildId);
  const guildToShow = selectedGuild;

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => onToggle(!open)}
        className="w-full h-12 rounded-xl px-3 text-sm text-left flex items-center gap-3 transition-all duration-200"
        style={{ border: `1px solid ${open ? "var(--primary)" : "var(--border)"}`, background: "var(--background)" }}>
        {guildToShow ? (
          <div className="flex items-center gap-3 w-full">
            {guildToShow.icon
              ? <img src={`https://cdn.discordapp.com/icons/${guildToShow.id}/${guildToShow.icon}.png`} className="w-7 h-7 rounded-lg shrink-0" />
              : <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0" style={{ background: "var(--muted)" }}>{guildToShow.name?.[0]?.toUpperCase()}</div>}
            <span className="flex-1 truncate" style={{ color: "var(--foreground)" }}>{guildToShow.name}</span>
            <svg className="w-3.5 h-3.5 transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "rotate(0)", color: "var(--muted-foreground)" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
          </div>
        ) : (
          <span style={{ color: "var(--muted-foreground)" }} className="flex items-center gap-2">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            {isAr ? "اختر سيرفر..." : "Select a server..."}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border overflow-hidden shadow-lg animate-in fade-in slide-in-from-top-1 duration-200" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          {guilds.length === 0 ? (
            <div className="p-4 text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{isAr ? "لا توجد سيرفرات" : "No servers"}</div>
          ) : guilds.map(guild => {
            const sel = guild.id === selectedGuildId;
            return (
              <button key={guild.id} type="button" onClick={() => onChange(guild.id)}
                className="w-full flex items-center gap-3 px-3 py-3 text-left transition-colors duration-150"
                style={{ background: sel ? "var(--primary)" : "transparent", color: sel ? "var(--primary-foreground)" : "var(--foreground)" }}>
                {guild.icon
                  ? <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} className="w-8 h-8 rounded-lg shrink-0" />
                  : <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0" style={{ background: sel ? "var(--primary-foreground)" : "var(--muted)", color: sel ? "var(--primary)" : "var(--muted-foreground)" }}>{guild.name?.[0]?.toUpperCase()}</div>}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{guild.name}</p>
                  <p className="text-[10px]" style={{ color: sel ? "var(--primary-foreground)" : "var(--muted-foreground)", opacity: sel ? 0.8 : 1 }}>{guild.hasBot ? (isAr ? "مفعّل" : "Active") : (isAr ? "بدون بوت" : "No bot")}</p>
                </div>
                {sel && <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
