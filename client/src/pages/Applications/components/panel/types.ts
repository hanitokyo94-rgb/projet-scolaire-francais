import type {
  Panel,
  PanelButton,
  Question,
  Entity,
  ButtonStyleName,
  DmMessage,
  OverflowMode,
  PanelAction,
} from "../../types";

/**
 * Patches one field on the active panel. Generic so `patch("name", 123)` fails
 * to compile — the old `updateActivePanel(key: any, value: any)` did not.
 */
export type PatchFn = <K extends keyof Panel>(key: K, value: Panel[K]) => void;

/** Same contract one level down: patches a field on the open button. */
export type ButtonPatchFn = <K extends keyof PanelButton>(
  key: K,
  value: PanelButton[K],
) => void;

/** Props both panel-level tabs receive. */
export interface PanelTabProps {
  panel: Panel;
  patch: PatchFn;
  channels: Entity[];
  roles: Entity[];
  guildId?: string;
  readOnly: boolean;
}

/** Props every button-level tab receives. */
export interface ButtonTabProps {
  button: PanelButton;
  patch: ButtonPatchFn;
  channels: Entity[];
  roles: Entity[];
  guildId?: string;
  readOnly: boolean;
}

export type {
  Panel,
  PanelButton,
  Question,
  Entity,
  ButtonStyleName,
  DmMessage,
  OverflowMode,
  PanelAction,
};
