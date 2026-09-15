import { createRoot } from "react-dom/client";
import App from "./entry-client.tsx";
import "./index.css";
import { initUiPrefs } from "@/lib/ui-prefs";

// Apply saved appearance prefs (accent color, transparent sidebar, font
// scale) before the first paint so there is no flash of default styling.
initUiPrefs();

createRoot(document.getElementById("root")!).render(<App />);
