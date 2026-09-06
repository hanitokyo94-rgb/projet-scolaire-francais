import { createRoot } from "react-dom/client";
import App from "./entry-client.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
