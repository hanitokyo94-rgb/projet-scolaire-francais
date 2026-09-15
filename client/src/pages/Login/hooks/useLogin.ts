import { useState } from "react";
import { useLocation } from "wouter";

export const useLogin = () => {
  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(false);

  // Dynamic origin: the OAuth redirect must match the domain the dashboard is
  // actually served from (preview domains change per session), so default to
  // window.location.origin instead of a hardcoded host. VITE_DISCORD_REDIRECT_URI
  // still wins if provided at build time.
  const redirectUri =
    import.meta.env.VITE_DISCORD_REDIRECT_URI ||
    `${window.location.origin}/api/auth/discord/callback`;

  const discordAuthUrl = new URL("https://discord.com/api/oauth2/authorize");
  discordAuthUrl.searchParams.append("client_id", import.meta.env.VITE_DISCORD_CLIENT_ID || "1268503538523181101");
  discordAuthUrl.searchParams.append("response_type", "code");
  discordAuthUrl.searchParams.append("redirect_uri", redirectUri);
  discordAuthUrl.searchParams.append("prompt", "consent");
  discordAuthUrl.searchParams.append("scope", "identify email guilds");

  const handleLogin = async () => {
    setLoading(true);
  
    window.location.href = discordAuthUrl.toString();
  };

  return { handleLogin, loading, navigate };
};
