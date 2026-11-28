import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { setSession } from "@/lib/auth";
import { IS_DEMO, DEMO_LOGIN_REDIRECT } from "@/lib/demo";

// Demo build: the ONLY page after login is the agent chat; the full app
// redirects to /dashboard as before when VITE_DEMO_MODE=0.
const postLoginTarget = () => (IS_DEMO ? DEMO_LOGIN_REDIRECT : "/dashboard");

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const errorParam = params.get("error");
    const ticketParam = params.get("ticket");
    const sessionParam = params.get("session");

    // Secure flow: exchange the single-use ticket over HTTPS POST so tokens
    // never appear in the URL.
    if (ticketParam) {
      fetch("/api/auth/session/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: ticketParam }),
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(res.status === 401 ? "Ticket expired" : "Authentication failed");
          return res.json();
        })
        .then((session) => {
          setSession(session);
          setLocation(postLoginTarget());
        })
        .catch(() => setError("Failed to process session"));
      return;
    }

    // If we have a session param, the GET handler already processed everything
    // Just redirect to dashboard without re-exchanging the code
    if (sessionParam) {
      try {
        const session = JSON.parse(decodeURIComponent(sessionParam));
        setSession(session);
        setLocation(postLoginTarget());
      } catch {
        setError("Failed to process session");
      }
      return;
    }

    if (errorParam) {
      setError(params.get("error_description") || "Authentication failed");
      return;
    }

    if (!code) {
      setError("No authorization code received");
      return;
    }

    // Exchange the code for a token via backend API
    const exchangeCode = async () => {
      try {
        const response = await fetch("/api/auth/discord/exchange", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || "Authentication failed");
        }

        const session = await response.json();

        // Store session
        setSession(session);

        // Redirect to dashboard
        setLocation(postLoginTarget());
      } catch (err) {
        console.error("Auth callback error:", err);
        setError(err instanceof Error ? err.message : "Authentication failed");
      }
    };

    exchangeCode();
  }, [setLocation]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]">
        <div className="text-center p-8 rounded-2xl bg-[#16171a] border border-[#26282e] max-w-md">
          <h2 className="text-xl font-bold text-red-500 mb-2">Authentication Error</h2>
          <p className="text-gray-400 mb-4">{error}</p>
          <button
            onClick={() => setLocation("/")}
            className="px-4 py-2 bg-[#2B2D31] hover:bg-[#35373c] rounded-[10px] text-white transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-400">Completing authentication...</p>
      </div>
    </div>
  );
}
