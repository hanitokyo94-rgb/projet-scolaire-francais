import React from "react";
import type { EmbedData, EmbedEditorConfig } from "./types";
import { ContainerV2Editor } from "./ContainerV2Editor";
export * from "./types";
export * from "./utils";

/**
 * The single embed editor — Components V2.
 *
 * Every dashboard page edits messages as a real Components V2 tree.
 * Legacy flat fields (title/description/color/…) are still accepted in
 * `value` and migrated into a V2 tree on first edit (see
 * ContainerV2Editor's buildInitialMessage), and the classic tree-less
 * editor is gone: there is no version choice anymore, by design.
 *
 * `config.mode` is accepted for backwards compatibility but ignored.
 */
export function EmbedEditor(props: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}) {
  return <ContainerV2Editor {...props} />;
}
