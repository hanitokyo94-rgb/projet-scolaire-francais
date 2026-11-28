import { useState } from "react";
import { useLocation } from "wouter";
import { IS_DEMO } from "@/lib/demo";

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

    // Avant de quitter la page, on pose le drapeau « DROX fleurit » :
    // au retour (avec le ticket), le landing affiche l'écran noir où
    // DROX s'allume en rose pendant que la rose s'ouvre — jusqu'à ce
    // que la session soit échangée (événement login_success).
    try {
      sessionStorage.setItem("drox_bloom", "1");
    } catch {}

    // Demo entry is the DEFAULT: one-click mock login — the server
    // (OAUTH_MOCK=1) mock-exchanges the "code", creates the demo session and
    // hands back a one-time ticket. No Discord hop, no registered redirect.
    // Build with VITE_DEMO_MODE=0 to restore the real Discord OAuth flow.
    if (IS_DEMO) {
      window.location.href = "/api/auth/discord/callback";
      return;
    }

    window.location.href = discordAuthUrl.toString();
  };

  return { handleLogin, loading, navigate };
};
