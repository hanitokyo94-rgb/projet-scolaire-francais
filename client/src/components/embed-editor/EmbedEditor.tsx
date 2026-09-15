import React, { useMemo, useState } from "react";
import type { EmbedData, EmbedEditorConfig } from "./types";
import { ContainerV2Editor } from "./ContainerV2Editor";
import { ClassicEmbedEditor } from "./ClassicEmbedEditor";
import { EmbedModeSelector, type EmbedEditorMode } from "./EmbedModeSelector";
import { buildV2MessageFromLegacy, v2TreeToLegacy } from "./utils";
export * from "./types";
export * from "./utils";

const MODE_PREF_KEY = "dorx:embed-editor-mode";

/**
 * The unified embed editor with a distinctive style switcher.
 *
 * - "Classic"  → the traditional Discord embed (title/description/fields…).
 * - "V2"       → a real Components V2 tree (containers/sections/galleries).
 *
 * The active mode follows the saved data on mount (classic data opens in
 * Classic, everything else in V2). Switching converts the content between
 * representations, so nothing is lost, and remembers the last choice for
 * fresh/empty messages.
 */
export function EmbedEditor(props: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}) {
  const { value, onChange, config } = props;

  const hasV2Tree = !!(value.componentsV2?.components?.length);
  const looksEmpty =
    !value.title &&
    !value.description &&
    !value.content &&
    !value.authorName &&
    !value.thumbnailUrl &&
    !value.imageUrl &&
    !value.footerText &&
    !value.fields?.length &&
    !hasV2Tree;

  const initialMode = useMemo<EmbedEditorMode>(() => {
    if (value.isComponentsV2 === false && !hasV2Tree) return "classic";
    if (value.isComponentsV2 === true || hasV2Tree) return "v2";
    // Ambiguous (no explicit flag): fall back to the last user choice.
    try {
      const saved = localStorage.getItem(MODE_PREF_KEY);
      if (saved === "classic" || saved === "v2") return saved;
    } catch {
      /* localStorage unavailable */
    }
    return "v2";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [mode, setMode] = useState<EmbedEditorMode>(initialMode);

  const switchMode = (next: EmbedEditorMode) => {
    if (next === mode) return;
    setMode(next);
    try {
      localStorage.setItem(MODE_PREF_KEY, next);
    } catch {
      /* ignore */
    }
    if (next === "v2") {
      // Classic → V2: migrate the flat fields into a fresh tree (an existing
      // tree is kept — it is the canonical V2 representation).
      onChange({
        ...value,
        isComponentsV2: true,
        componentsV2: value.componentsV2 || buildV2MessageFromLegacy(value),
      });
    } else {
      // V2 → Classic: extract what the flat model can represent, then drop
      // the tree so the bot's classic path is used for this message.
      const legacy = value.componentsV2 ? v2TreeToLegacy(value.componentsV2) : {};
      onChange({ ...value, ...legacy, isComponentsV2: false, componentsV2: undefined });
    }
  };

  return (
    <div className="space-y-3 w-full min-w-0">
      <EmbedModeSelector mode={mode} onChange={switchMode} isAr={config.isAr} />
      {mode === "v2" ? (
        <ContainerV2Editor {...props} />
      ) : (
        <ClassicEmbedEditor {...props} />
      )}
    </div>
  );
}
