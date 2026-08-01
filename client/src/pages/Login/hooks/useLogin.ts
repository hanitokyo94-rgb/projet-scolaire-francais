import { useState } from "react";
import { useLocation } from "wouter";

export const useLogin = () => {
  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(false);

  const discordAuthUrl = new URL("https://discord.com/api/oauth2/authorize");
  discordAuthUrl.searchParams.append("client_id", import.meta.env.VITE_DISCORD_CLIENT_ID || "");
  discordAuthUrl.searchParams.append("response_type", "code");
  discordAuthUrl.searchParams.append("redirect_uri", import.meta.env.VITE_DISCORD_REDIRECT_URI || `${window.location.origin}/api/auth/discord/callback`);
  discordAuthUrl.searchParams.append("scope", "identify email guilds");

  const handleLogin = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 800));
    window.location.href = discordAuthUrl.toString();
  };

  return { handleLogin, loading, navigate };
};
