import { useState } from "react";
import { useLocation } from "wouter";

export const useLogin = () => {
  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(false);

  const discordAuthUrl = new URL("https://discord.com/api/oauth2/authorize");
  discordAuthUrl.searchParams.append("client_id", import.meta.env.VITE_DISCORD_CLIENT_ID || "1268503538523181101");
  discordAuthUrl.searchParams.append("response_type", "code");
  discordAuthUrl.searchParams.append("redirect_uri", import.meta.env.VITE_DISCORD_REDIRECT_URI || "https://preview-chat-6218ee84-ade0-4361-81d3-2416b05b069b.space-z.ai/api/auth/discord/callback");
  discordAuthUrl.searchParams.append("scope", "identify email guilds");

  const handleLogin = async () => {
    setLoading(true);
  
    window.location.href = discordAuthUrl.toString();
  };

  return { handleLogin, loading, navigate };
};
