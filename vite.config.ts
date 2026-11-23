import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

export default defineConfig({
  base: "/",
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer(),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  // Load the shared root .env; Vite exposes only VITE_* variables to the client bundle.
  envDir: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
      sourcemap: false,
    emptyOutDir: true,
  },
  server: {
    // Allow local development and temporary Manus preview subdomains.
    allowedHosts: ["localhost", "127.0.0.1", ".manus.computer", "213.199.41.169"],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    // Serve built previews through quick tunnels (e.g. *.trycloudflare.com).
    allowedHosts: ["localhost", "127.0.0.1", ".manus.computer", ".trycloudflare.com"],
  },
});
