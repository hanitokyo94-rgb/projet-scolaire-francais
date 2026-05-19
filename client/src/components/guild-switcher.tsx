import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getSession, updateSelectedGuild, type Guild } from "@/lib/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ChevronDown, Users, Terminal } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export function GuildSwitcher() {
  const [, setLocation] = useLocation();
  const session = getSession();
  const [open, setOpen] = useState(false);
  const [isDevMode, setIsDevMode] = useState(() => {
    return localStorage.getItem("dev-mode") === "true";
  });

  useEffect(() => {
    localStorage.setItem("dev-mode", isDevMode.toString());
    window.dispatchEvent(new CustomEvent('dev-mode-change', { detail: { isDevMode } }));
  }, [isDevMode]);

  const { data: guilds = [], isLoading, error } = useQuery({
    queryKey: ["/api/guilds", session?.user?.discordId, session?.token],
    queryFn: async () => {
      const currentSession = getSession();
      const sessionToken = currentSession?.token;
      
      console.log("GuildSwitcher fetching with sessionToken:", !!sessionToken);

      if (!sessionToken) {
        return [];
      }

      try {
        const response = await fetch("/api/guilds", {
          headers: {
            Authorization: `Bearer ${sessionToken}`,
          },
        });

        console.log("GuildSwitcher API response status:", response.status);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error("GuildSwitcher API error data:", errorData);
          return [];
        }
        
        const data = await response.json() as Guild[];
        console.log("GuildSwitcher data received, count:", data.length);
        return data;
      } catch (err) {
        console.error("GuildSwitcher fetch error:", err);
        return [];
      }
    },
    enabled: !!session?.user,
  });

  if (!session?.user) {
    return null;
  }

  // Show all guilds if bot status isn't checking, but for now we'll stick to what server returns
  const availableGuilds = guilds;

  const selectedGuild = guilds.find(g => g.id === session.selectedGuildId);

  const handleSelectGuild = (guildId: string | null) => {
    updateSelectedGuild(guildId || "");
    setOpen(false);
    // Dispatch event to update UI mode across components
    window.dispatchEvent(new CustomEvent('dashboard-mode-change', { detail: { isDiscordMode: !!guildId } }));
    
    if (guildId) {
      setLocation(`/dashboard/${guildId}/overview`);
    } else {
      setLocation("/dashboard");
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={`flex items-center gap-2 px-2 h-9 transition-all duration-500 rounded-xl ${session.selectedGuildId ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" : "hover:bg-accent"}`}
          data-testid="button-guild-switcher"
        >
          {session.selectedGuildId && selectedGuild ? (
            <>
              <Avatar className="h-6 w-6">
                <AvatarImage src={selectedGuild.icon ? `https://cdn.discordapp.com/icons/${selectedGuild.id}/${selectedGuild.icon}` : undefined} />
                <AvatarFallback className="text-xs bg-orange-500/20 text-orange-400">
                  {selectedGuild.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium max-w-[100px] truncate">
                {selectedGuild.name}
              </span>
            </>
          ) : (
            <>
              <Avatar className="h-6 w-6">
                <AvatarImage src={`https://cdn.discordapp.com/avatars/${session.user.discordId}/${session.user.avatar}`} />
                <AvatarFallback className="text-xs">
                  {session.user.username.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium max-w-[100px] truncate">
                {session.user.username}
              </span>
            </>
          )}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 bg-background/95 backdrop-blur-xl border-border/50 rounded-2xl p-2 shadow-2xl">
        <DropdownMenuItem
          onClick={() => handleSelectGuild(null)}
          className={`flex items-center gap-2 cursor-pointer rounded-xl mb-1 ${!session.selectedGuildId ? "bg-accent text-accent-foreground" : ""}`}
        >
          <Avatar className="h-5 w-5">
            <AvatarImage src={`https://cdn.discordapp.com/avatars/${session.user.discordId}/${session.user.avatar}`} />
            <AvatarFallback className="text-xs">
              {session.user.username.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium truncate">{session.user.username}</span>
        </DropdownMenuItem>
        
        <div className="h-px bg-border/50 my-2 mx-1" />
        
        <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground opacity-50">
          Your Servers
        </div>

        {isLoading && (
          <div className="px-2 py-3 text-sm text-muted-foreground flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
            Loading...
          </div>
        )}
        
        {!isLoading && guilds.length === 0 && (
          <div className="px-2 py-3 text-sm text-muted-foreground text-center">
            No servers found
          </div>
        )}
        
        <div className="max-h-[300px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-muted-foreground/20">
          {!isLoading && guilds.length > 0 && (
            guilds.map((guild) => (
              <DropdownMenuItem
                key={guild.id}
                onClick={() => handleSelectGuild(guild.id)}
                className={`flex items-center gap-2 cursor-pointer rounded-xl ${session.selectedGuildId === guild.id ? "bg-orange-500/10 text-orange-400" : ""}`}
                data-testid={`button-select-guild-${guild.id}`}
              >
                <Avatar className="h-5 w-5">
                  <AvatarImage
                    src={
                      guild.icon
                        ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}`
                        : undefined
                    }
                  />
                  <AvatarFallback className="text-xs">
                    {guild.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate font-medium">{guild.name}</span>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
