// Demo build switch — the demo deliverable boots with the demo entry ON by
// default: one-click mock login (server OAUTH_MOCK=1) and the ONLY page after
// login is the agent chat (/agent). Set VITE_DEMO_MODE=0 at build time to
// restore the full production flow (real Discord OAuth + all pages).
export const IS_DEMO = import.meta.env.VITE_DEMO_MODE !== "0";
/** The single page the demo shows after login — the agent chat. */
export const DEMO_LOGIN_REDIRECT = "/agent";
