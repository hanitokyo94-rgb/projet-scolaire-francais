import React, { useMemo, useState } from "react";
import type { EmbedData, EmbedEditorConfig } from "./types";
import { ContainerV2Editor } from "./ContainerV2Editor";
import { ClassicEmbedEditor } from "./ClassicEmbedEditor";
import { ImageOnlyEditor } from "./ImageOnlyEditor";
import { TextOnlyEditor } from "./TextOnlyEditor";
import { EmbedModeSelector, type EmbedEditorMode } from "./EmbedModeSelector";
import { buildV2MessageFromLegacy, v2TreeToLegacy } from "./utils";
export * from "./types";
export * from "./utils";

const MODE_PREF_KEY = "dorx:embed-editor-mode";

/**
 * The unified message format and embed editor.
 *
 * Supported modes:
 * - "classic"    → Standard Discord embed (title, description, fields, footer, color).
 * - "v2"         → Discord Components V2 tree (containers, sections, galleries).
 * - "image_only" → Direct image message without embed frame.
 * - "text_only"  → Standard plain text message without embed frame.
 */
export function EmbedEditor(props: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  /** Message formats this feature actually supports — the mode dropdown only
   *  lists these (e.g. giveaways: classic + v2 only). Defaults to all 4. */
  supportedModes?: EmbedEditorMode[];
  children?: React.ReactNode;
}) {
  const { value, onChange, config, supportedModes } = props;

  const hasV2Tree = !!(value.componentsV2?.components?.length);

  const initialMode = useMemo<EmbedEditorMode>(() => {
    // 1. Explicit mode saved on the object
    if (value.mode === "classic" || value.mode === "v2" || value.mode === "image_only" || value.mode === "text_only") {
      return value.mode;
    }

    // 2. Legacy type property check (e.g. tickets config.type === "image" | "text")
    const legacyType = (value as any).type;
    if (legacyType === "image") return "image_only";
    if (legacyType === "text") return "text_only";

    // 3. Components V2 flag detection
    if (value.isComponentsV2 === false && !hasV2Tree) return "classic";
    if (value.isComponentsV2 === true || hasV2Tree) return "v2";

    // 4. Stored user preference
    try {
      const saved = localStorage.getItem(MODE_PREF_KEY) as EmbedEditorMode;
      if (saved && ["classic", "v2", "image_only", "text_only"].includes(saved)) {
        return saved;
      }
    } catch {}

    return "v2";
  }, [value.mode, value.isComponentsV2, hasV2Tree]);

  const [mode, setMode] = useState<EmbedEditorMode>(initialMode);

  const switchMode = (next: EmbedEditorMode) => {
    if (next === mode) return;
    setMode(next);

    try {
      localStorage.setItem(MODE_PREF_KEY, next);
    } catch {}

    if (next === "v2") {
      // Migrate legacy fields into Components V2 tree
      onChange({
        ...value,
        mode: "v2",
        isComponentsV2: true,
        componentsV2: value.componentsV2 || buildV2MessageFromLegacy(value),
      });
    } else if (next === "classic") {
      // Extract what the flat model can represent
      const legacy = value.componentsV2 ? v2TreeToLegacy(value.componentsV2) : {};
      onChange({
        ...value,
        ...legacy,
        mode: "classic",
        isComponentsV2: false,
        componentsV2: undefined,
      });
    } else if (next === "image_only") {
      // Preserve image URL and caption
      const legacy = value.componentsV2 ? v2TreeToLegacy(value.componentsV2) : {};
      const img = value.imageUrl || value.thumbnailUrl || legacy.imageUrl || "";
      onChange({
        ...value,
        mode: "image_only",
        imageUrl: img,
        isComponentsV2: false,
      });
    } else if (next === "text_only") {
      // Preserve content or description
      const legacy = value.componentsV2 ? v2TreeToLegacy(value.componentsV2) : {};
      const txt = value.content || value.description || legacy.description || legacy.content || "";
      onChange({
        ...value,
        mode: "text_only",
        content: txt,
        isComponentsV2: false,
      });
    }
  };

  return (
    <div className="space-y-3 w-full min-w-0">
      <EmbedModeSelector mode={mode} onChange={switchMode} isAr={config.isAr} supported={supportedModes} />

      {mode === "v2" && <ContainerV2Editor {...props} />}
      {mode === "classic" && <ClassicEmbedEditor {...props} />}
      {mode === "image_only" && <ImageOnlyEditor {...props} />}
      {mode === "text_only" && <TextOnlyEditor {...props} />}
    </div>
  );
}
