import {
  mergeApplicationsConfig,
  newButton as sharedNewButton,
  newPanel as sharedNewPanel,
  newAction as sharedNewAction,
  MAX_BUTTONS_PER_PANEL,
  MAX_QUESTIONS_PER_BUTTON,
  ACTION_KINDS,
  BUTTON_STYLE_NAMES,
} from "@shared/config/applications-defaults";
import type {
  ActionKind,
  ApplicationsConfigClient,
  ButtonStyleName,
  PanelAction,
  PanelButton,
  Panel,
  Question,
} from "./types";
import { createComponentsV2Message } from "@shared/config/components-v2";

export const PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو المتقدم", descEn: "Applicant mention" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{panel}", descAr: "اسم التقديم", descEn: "Application panel name" },
  { value: "{button}", descAr: "اسم الزر", descEn: "Button label" },
  { value: "{manager}", descAr: "منشن المسؤول", descEn: "Manager mention" },
  { value: "{reason}", descAr: "سبب الرفض", descEn: "Rejection reason" },
];

/** Sub-pages, addressed via `?tab=`. `panels` is the default (no param). */
export const APPLICATIONS_TABS = ["panels", "submissions", "analytics"] as const;
export type AppTab = (typeof APPLICATIONS_TABS)[number];

/** Panel detail tabs, addressed via `?ptab=`. `general` is the default. */
export const PANEL_TABS = ["general", "buttons"] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

/** Button detail tabs. Local state — a button editor is always reached from `?btn=`. */
export const BUTTON_TABS = [
  "general",
  "questions",
  "roles",
  "workflow",
  "messages",
] as const;
export type ButtonTab = (typeof BUTTON_TABS)[number];

/** Discord text + announcement channels — the only valid apply/review targets. */
export const APPLICATIONS_CHANNEL_TYPES = [0, 5];

export const MAX_QUESTIONS = MAX_QUESTIONS_PER_BUTTON;
export const MAX_BUTTONS = MAX_BUTTONS_PER_PANEL;

export const SUBMISSIONS_PAGE_SIZE = 25;

export { ACTION_KINDS, BUTTON_STYLE_NAMES };

/** Hexes match Discord's own button rendering, so the preview is truthful. */
export const BUTTON_STYLE_HEX: Record<ButtonStyleName, string> = {
  Primary: "#5865f2",
  Secondary: "#4e5058",
  Success: "#248046",
  Danger: "#da373c",
};

/** Which fields an action kind actually uses — drives the action row's editor. */
export const ACTION_SHAPE: Record<
  ActionKind,
  { roles?: boolean; message?: boolean; channel?: boolean }
> = {
  add_role: { roles: true },
  remove_role: { roles: true },
  send_dm: { message: true },
  log_channel: { channel: true },
  block_reapply: {},
};

const randomId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function newQuestion(text = "", type: Question["type"] = "short", required = true): Question {
  return { id: randomId("q"), text, type, required };
}

export function newAction(kind: ActionKind): PanelAction {
  return sharedNewAction(kind);
}

export function newButton(overrides: Partial<PanelButton> = {}): PanelButton {
  return sharedNewButton(overrides);
}

/** A blank panel. The channel stays empty so General surfaces it as the next step. */
export function newPanel(overrides: Partial<Panel> = {}): Panel {
  return sharedNewPanel(overrides);
}

/**
 * The message a newly-created panel starts with.
 *
 * The shared default is deliberately blank — the schema has no business picking
 * copy or a language. But a panel that ships empty renders as a bare accent bar
 * with buttons under it, which reads as broken, so every panel *created from the
 * dashboard* starts from this instead.
 */
export function starterPanelMessage(name: string, isAr: boolean, color?: string) {
  const base = sharedNewPanel().message;
  const description = isAr
    ? "اضغط على الزر بالأسفل لبدء التقديم.\nتأكد من الإجابة على كل الأسئلة المطلوبة بدقة."
    : "Press the button below to start your application.\nPlease answer every required question accurately.";
  const footerText = isAr ? "التقديمات مفتوحة" : "Applications are open";
  const resolvedColor = color || base.color;
  return {
    ...base,
    title: name,
    description,
    footerText,
    showTimestamp: true,
    color: resolvedColor,
    componentsV2: createComponentsV2Message({
      content: `## ${name}\n${description}`,
      color: resolvedColor,
      footerText,
      showTimestamp: true,
    }),
  };
}

/**
 * Normalizes a config straight through the shared schema, so the dashboard and
 * the bot agree on every default and on the legacy→buttons migration. Defined
 * at module scope on purpose: `useGuildConfig` puts `normalize` in a `useEffect`
 * dep array, so an inline arrow would reset the dirty baseline every render.
 *
 * The shared normalizer preserves `blockedUsers` — dropping it would unblock
 * every user a moderator ever blocked, on every save.
 */
export function normalizeApplicationsConfig(
  data: ApplicationsConfigClient,
): ApplicationsConfigClient {
  return mergeApplicationsConfig(data);
}
