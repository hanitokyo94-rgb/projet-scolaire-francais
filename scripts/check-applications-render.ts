/**
 * Smoke-check for the applications panel renderer: a fully-populated message, a
 * text-only one and an empty one must all serialize to a payload Discord will
 * accept. Run with `npx tsx scripts/check-applications-render.ts`.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildPanelMessage, buildMessageContainer, footerMarkdown } = require(
  "../discord_bot/ActionTools/applications/render.js",
);

const vars = { server: "My Server", panel: "Staff", user: "<@1>" };

const full = {
  id: "panel_a",
  name: "Staff applications",
  message: {
    content: "@everyone applications are open",
    authorName: "My Server",
    title: "🛡️ {panel}",
    description: "Press the button below to start.",
    color: "#6366f1",
    thumbnailUrl: "https://cdn.example.com/t.png",
    imageUrl: "https://cdn.example.com/b.png",
    footerText: "Applications are open",
    showTimestamp: true,
    fields: [{ id: "f1", name: "Requirements", value: "Be active.", inline: false }],
    isComponentsV2: true,
  },
  buttons: [
    { id: "b1", enabled: true, label: "Apply", emoji: "📝", style: "Primary" },
    { id: "b2", enabled: false, label: "Hidden", emoji: "", style: "Danger" },
    { id: "b3", enabled: true, label: "Appeal", emoji: "", style: "Secondary" },
  ],
};

const bare = { id: "panel_b", name: "Bare", message: {}, buttons: [{ id: "b1", enabled: true, label: "Apply", style: "Primary" }] };
const noButtons = { id: "panel_c", name: "No buttons", message: { title: "Hi", color: "#fff" }, buttons: [] };

let failures = 0;
const check = (label: string, cond: boolean) => {
  console.log(`${cond ? "✓" : "✗"} ${label}`);
  if (!cond) failures++;
};

// Fully populated
const p = buildPanelMessage(full, vars);
const json = JSON.stringify(p.components.map((c: any) => c.toJSON()));
check("full: content line is a separate TextDisplay, not `content`", p.components.length === 2 && !("content" in p));
check("full: placeholders substituted in the title", json.includes("🛡️ Staff"));
check("full: disabled button omitted", !json.includes("Hidden"));
check("full: both enabled buttons present", json.includes("Apply") && json.includes("Appeal"));
check("full: thumbnail rendered as a section accessory", json.includes("cdn.example.com/t.png"));
check("full: banner rendered as a media gallery", json.includes("cdn.example.com/b.png"));
check("full: footer separated, not glued to the description", json.includes("-# Applications are open"));
check("full: field rendered", json.includes("Requirements"));

// Empty message still renders something
const bareJson = JSON.stringify(buildPanelMessage(bare, vars).components.map((c: any) => c.toJSON()));
check("bare: falls back to the panel name", bareJson.includes("## Bare"));

// No buttons — no trailing separator
// Component types must be compared as numbers: `"type":1` is a string prefix of
// both `"type":10` (TextDisplay) and `"type":17` (Container), so a substring
// match on the serialized JSON reports an action row that isn't there.
const nb = buildPanelMessage(noButtons, vars).components[0].toJSON();
const nbChildren: { type: number }[] = nb.components ?? [];
check("no buttons: no action rows", nbChildren.every((c) => c.type !== 1));
check("no buttons: no trailing separator", nbChildren.every((c) => c.type !== 14));

// …and the fully-populated panel, which does have buttons, must carry them.
const fullContainer = buildPanelMessage(full, vars).components[1].toJSON();
const fullChildren: { type: number }[] = fullContainer.components ?? [];
check("full: buttons land in an action row inside the container", fullChildren.some((c) => c.type === 1));

// DM container
check("dm: an empty embed produces no container", buildMessageContainer({}, vars) === null);
check("dm: an image-only embed still produces one", buildMessageContainer({ imageUrl: "https://x/a.png" }, vars) !== null);
check("footer: absent when neither text nor timestamp", footerMarkdown({}, vars) === "");

console.log(failures ? `\n✗ ${failures} failure(s)` : "\n✓ all cases pass");
process.exit(failures ? 1 : 0);
