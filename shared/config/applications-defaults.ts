/**
 * Applications schema + normalizer.
 *
 * Model: one panel = one Discord message + N buttons. Every applicant-facing
 * setting (questions, eligibility, review routing, workflow actions, DMs) lives
 * on the BUTTON, not the panel. Panels older than this schema carried exactly
 * one button's worth of config at panel level; `mergeApplicationsConfig`
 * migrates those losslessly into a single button with the fixed id
 * `LEGACY_BUTTON_ID` — fixed, not random, so the migration is idempotent and
 * customIds already posted to Discord keep resolving.
 */

import type { ComponentsV2Message } from "./components-v2.js";
import { emptyComponentsV2Message, normalizeComponentsV2Message } from "./components-v2.js";

/** Discord allows 5 action rows x 5 buttons on one message. Hard ceiling. */
export const MAX_BUTTONS_PER_PANEL = 25;

/** Discord modals accept at most 5 text inputs. */
export const MAX_QUESTIONS_PER_BUTTON = 5;

/** Id of the button synthesized from a pre-buttons panel. */
export const LEGACY_BUTTON_ID = "btn_legacy";

export interface ApplicationQuestion {
  id: string;
  text: string;
  type: "short" | "long";
  required: boolean;
}

export type ActionKind =
  | "add_role"
  | "remove_role"
  | "send_dm"
  | "log_channel"
  | "block_reapply";

export const ACTION_KINDS: ActionKind[] = [
  "add_role",
  "remove_role",
  "send_dm",
  "log_channel",
  "block_reapply",
];

export interface ApplicationAction {
  id: string;
  kind: ActionKind;
  /** add_role / remove_role */
  roleIds: string[];
  /** send_dm */
  message: string;
  /** log_channel */
  channelId: string;
}

export type ButtonStyleName = "Primary" | "Secondary" | "Success" | "Danger";

export const BUTTON_STYLE_NAMES: ButtonStyleName[] = [
  "Primary",
  "Secondary",
  "Success",
  "Danger",
];

/** An embed authored in the dashboard's shared embed-editor. Stored verbatim. */
export interface EmbedFieldData {
  id: string;
  name: string;
  value: string;
  inline: boolean;
}

export interface PanelMessage {
  content: string;
  authorName: string;
  authorIconUrl: string;
  authorUrl: string;
  title: string;
  titleUrl: string;
  description: string;
  color: string;
  thumbnailUrl: string;
  imageUrl: string;
  footerText: string;
  footerIconUrl: string;
  showTimestamp: boolean;
  fields: EmbedFieldData[];
  isComponentsV2: boolean;
  /** Real Discord Components V2 tree. Optional for legacy records. */
  componentsV2?: ComponentsV2Message;
  /** Visual message format: classic, v2, image_only, text_only */
  mode?: "classic" | "v2" | "image_only" | "text_only";
}

export interface DmMessage {
  enabled: boolean;
  mode: "text" | "embed";
  text: string;
  embed: PanelMessage;
}

/** How a review post handles answers that overflow Discord's length budget. */
export type OverflowMode = "compact" | "truncate" | "split";

export interface VotingConfig {
  enabled: boolean;
  requiredVotes: number;
  voterRoles: string[];
}

export interface AutoDenyConfig {
  enabled: boolean;
  afterDays: number;
}

export interface ApplicationButton {
  id: string;
  enabled: boolean;
  label: string;
  emoji: string;
  style: ButtonStyleName;
  /** Only "dialog" (modal) exists today; reserved for a future channel flow. */
  flowType: "dialog";
  questions: ApplicationQuestion[];

  // Staff review
  reviewChannelId: string;
  reviewerRoles: string[];
  addThread: boolean;

  // Eligibility & limits
  requiredRoles: string[];
  ignoredRoles: string[];
  /**
   * Users a moderator blocked from the Discord review message. Written by the
   * bot, never edited in the dashboard — but it MUST survive a save, or every
   * save silently unblocks everyone.
   */
  blockedUsers: string[];
  cooldownMs: number;
  /** 0 = unlimited concurrent pending submissions. */
  maxPending: number;
  blockAfterAccept: boolean;
  blockAfterReject: boolean;

  // Workflow
  onSubmit: ApplicationAction[];
  onAccept: ApplicationAction[];
  onDeny: ApplicationAction[];

  // Messages
  dmOnSubmit: DmMessage;
  dmOnAccept: DmMessage;
  dmOnDeny: DmMessage;

  // Premium
  voting: VotingConfig;
  autoDeny: AutoDenyConfig;
  overflow: OverflowMode;
}

export interface ApplicationPanel {
  id: string;
  name: string;
  channelId: string;
  message: PanelMessage;
  buttons: ApplicationButton[];
  /** Set by the bot after a successful send, so the panel can be edited in place. */
  messageId?: string;
}

export interface ApplicationsConfig {
  panels: ApplicationPanel[];
  updatedAt?: string;
}

// ── Primitives ──────────────────────────────────────────────────────────────

const rid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === "boolean" ? v : fallback;

const int = (v: unknown, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};

const strArray = (v: unknown): string[] => {
  if (Array.isArray(v)) {
    return v
      .map((x) =>
        typeof x === "object" && x && "id" in x
          ? String((x as any).id)
          : String(x ?? "")
      )
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof v === "string" && v.trim()) return [v.trim()];
  if (typeof v === "number" && !Number.isNaN(v)) return [String(v)];
  if (typeof v === "object" && v && "id" in v) {
    const id = String((v as any).id).trim();
    return id ? [id] : [];
  }
  return [];
};

export function defaultPanelMessage(): PanelMessage {
  return {
    content: "",
    authorName: "",
    authorIconUrl: "",
    authorUrl: "",
    title: "",
    titleUrl: "",
    description: "",
    color: "#5865F2",
    thumbnailUrl: "",
    imageUrl: "",
    footerText: "",
    footerIconUrl: "",
    showTimestamp: false,
    fields: [],
    isComponentsV2: true,
    componentsV2: emptyComponentsV2Message(),
  };
}

export function normalizePanelMessage(raw: unknown): PanelMessage {
  const base = defaultPanelMessage();
  if (!raw || typeof raw !== "object") return base;
  const m = raw as Record<string, unknown>;
  const componentsV2 = normalizeComponentsV2Message(m.componentsV2);
  return {
    content: str(m.content),
    authorName: str(m.authorName),
    authorIconUrl: str(m.authorIconUrl),
    authorUrl: str(m.authorUrl),
    title: str(m.title),
    titleUrl: str(m.titleUrl),
    description: str(m.description),
    color: str(m.color, base.color) || base.color,
    thumbnailUrl: str(m.thumbnailUrl),
    imageUrl: str(m.imageUrl),
    footerText: str(m.footerText),
    footerIconUrl: str(m.footerIconUrl),
    showTimestamp: bool(m.showTimestamp, false),
    fields: Array.isArray(m.fields)
      ? m.fields.map((f: any) => ({
          id: str(f?.id) || rid("f"),
          name: str(f?.name),
          value: str(f?.value),
          inline: bool(f?.inline, false),
        }))
      : [],
    isComponentsV2: m.isComponentsV2 !== false,
    ...(componentsV2 ? { componentsV2 } : {}),
    ...(typeof m.mode === "string" && ["classic", "v2", "image_only", "text_only"].includes(m.mode)
      ? { mode: m.mode as "classic" | "v2" | "image_only" | "text_only" }
      : {}),
  };
}

export function defaultDmMessage(text = ""): DmMessage {
  return {
    enabled: !!text,
    mode: "text",
    text,
    embed: defaultPanelMessage(),
  };
}

function normalizeDmMessage(raw: unknown, legacyText = ""): DmMessage {
  if (!raw || typeof raw !== "object") return defaultDmMessage(legacyText);
  const d = raw as Record<string, unknown>;
  const text = str(d.text, legacyText);
  return {
    enabled: bool(d.enabled, !!text),
    mode: d.mode === "embed" ? "embed" : "text",
    text,
    embed: normalizePanelMessage(d.embed),
  };
}

export function newAction(kind: ActionKind): ApplicationAction {
  return { id: rid("act"), kind, roleIds: [], message: "", channelId: "" };
}

function normalizeAction(raw: unknown): ApplicationAction | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  const kind = ACTION_KINDS.includes(a.kind as ActionKind)
    ? (a.kind as ActionKind)
    : null;
  if (!kind) return null;
  return {
    id: str(a.id) || rid("act"),
    kind,
    roleIds: strArray(a.roleIds ?? a.roleId ?? a.roles),
    message: str(a.message),
    channelId: str(a.channelId),
  };
}

const normalizeActions = (raw: unknown): ApplicationAction[] =>
  Array.isArray(raw)
    ? raw.map(normalizeAction).filter((a): a is ApplicationAction => a !== null)
    : [];

function normalizeQuestions(raw: unknown): ApplicationQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((q: any) => ({
    id: str(q?.id) || rid("q"),
    text: str(q?.text),
    type: q?.type === "long" ? "long" : "short",
    required: bool(q?.required, true),
  }));
}

export function newButton(overrides: Partial<ApplicationButton> = {}): ApplicationButton {
  return {
    id: rid("btn"),
    enabled: true,
    label: "",
    emoji: "",
    style: "Primary",
    flowType: "dialog",
    questions: [],
    reviewChannelId: "",
    reviewerRoles: [],
    addThread: false,
    requiredRoles: [],
    ignoredRoles: [],
    blockedUsers: [],
    cooldownMs: 0,
    maxPending: 1,
    blockAfterAccept: false,
    blockAfterReject: false,
    onSubmit: [],
    onAccept: [],
    onDeny: [],
    dmOnSubmit: defaultDmMessage(),
    dmOnAccept: defaultDmMessage(),
    dmOnDeny: defaultDmMessage(),
    voting: { enabled: false, requiredVotes: 3, voterRoles: [] },
    autoDeny: { enabled: false, afterDays: 7 },
    overflow: "compact",
    ...overrides,
  };
}

export function normalizeButton(raw: unknown): ApplicationButton {
  const base = newButton();
  if (!raw || typeof raw !== "object") return base;
  const b = raw as Record<string, unknown>;
  const v = (b.voting ?? {}) as Record<string, unknown>;
  const ad = (b.autoDeny ?? {}) as Record<string, unknown>;

  const onAccept = normalizeActions(b.onAccept);
  const addRoles = strArray(b.addRolesOnAccept ?? b.addRoles ?? b.roles);
  if (addRoles.length && !onAccept.some((a) => a.kind === "add_role")) {
    onAccept.push({ ...newAction("add_role"), roleIds: addRoles });
  }
  const removeRoles = strArray(b.removeRolesOnAccept ?? b.removeRoles);
  if (removeRoles.length && !onAccept.some((a) => a.kind === "remove_role")) {
    onAccept.push({ ...newAction("remove_role"), roleIds: removeRoles });
  }

  const onDeny = normalizeActions(b.onDeny);
  const denyRoles = strArray(b.addRolesOnReject ?? b.addRolesOnDeny);
  if (denyRoles.length && !onDeny.some((a) => a.kind === "add_role")) {
    onDeny.push({ ...newAction("add_role"), roleIds: denyRoles });
  }

  return {
    id: str(b.id) || base.id,
    enabled: bool(b.enabled, true),
    label: str(b.label),
    emoji: str(b.emoji),
    style: BUTTON_STYLE_NAMES.includes(b.style as ButtonStyleName)
      ? (b.style as ButtonStyleName)
      : "Primary",
    flowType: "dialog",
    questions: normalizeQuestions(b.questions).slice(0, MAX_QUESTIONS_PER_BUTTON),
    reviewChannelId: str(b.reviewChannelId),
    reviewerRoles: strArray(b.reviewerRoles),
    addThread: bool(b.addThread, false),
    requiredRoles: strArray(b.requiredRoles),
    ignoredRoles: strArray(b.ignoredRoles),
    blockedUsers: strArray(b.blockedUsers),
    cooldownMs: Math.max(0, int(b.cooldownMs, 0)),
    maxPending: Math.max(0, int(b.maxPending, 1)),
    blockAfterAccept: bool(b.blockAfterAccept, false),
    blockAfterReject: bool(b.blockAfterReject, false),
    onSubmit: normalizeActions(b.onSubmit),
    onAccept,
    onDeny,
    dmOnSubmit: normalizeDmMessage(b.dmOnSubmit),
    dmOnAccept: normalizeDmMessage(b.dmOnAccept),
    dmOnDeny: normalizeDmMessage(b.dmOnDeny),
    voting: {
      enabled: bool(v.enabled, false),
      requiredVotes: Math.max(1, int(v.requiredVotes, 3)),
      voterRoles: strArray(v.voterRoles),
    },
    autoDeny: {
      enabled: bool(ad.enabled, false),
      afterDays: Math.max(0, int(ad.afterDays, 7)),
    },
    overflow:
      b.overflow === "truncate" || b.overflow === "split"
        ? (b.overflow as OverflowMode)
        : "compact",
  };
}

// ── Legacy migration ────────────────────────────────────────────────────────

/**
 * Fields a pre-buttons panel carried at panel level. Present here only so the
 * migration can be typed without `any`; nothing else should read this shape.
 */
interface LegacyPanelFields {
  buttonLabel?: unknown;
  buttonEmoji?: unknown;
  questions?: unknown;
  reviewChannelId?: unknown;
  managerRoles?: unknown;
  requiredRoles?: unknown;
  ignoredRoles?: unknown;
  blockedUsers?: unknown;
  addRolesOnAccept?: unknown;
  removeRolesOnAccept?: unknown;
  addRolesOnReject?: unknown;
  dmMessageOnAccept?: unknown;
  dmMessageOnReject?: unknown;
  blockAfterAccept?: unknown;
  blockAfterReject?: unknown;
}

/**
 * Builds the single button a pre-buttons panel is equivalent to. The legacy
 * role settings become workflow actions, so the runtime has exactly one code
 * path. `blockedUsers` carries over verbatim — losing it unblocks every user a
 * moderator ever blocked.
 */
function legacyButton(p: LegacyPanelFields): ApplicationButton {
  const onAccept: ApplicationAction[] = [];
  const onDeny: ApplicationAction[] = [];

  const addAccept = strArray(p.addRolesOnAccept);
  if (addAccept.length) onAccept.push({ ...newAction("add_role"), roleIds: addAccept });

  const removeAccept = strArray(p.removeRolesOnAccept);
  if (removeAccept.length)
    onAccept.push({ ...newAction("remove_role"), roleIds: removeAccept });

  const addReject = strArray(p.addRolesOnReject);
  if (addReject.length) onDeny.push({ ...newAction("add_role"), roleIds: addReject });

  return newButton({
    id: LEGACY_BUTTON_ID,
    label: str(p.buttonLabel) || "Apply",
    emoji: str(p.buttonEmoji),
    questions: normalizeQuestions(p.questions).slice(0, MAX_QUESTIONS_PER_BUTTON),
    reviewChannelId: str(p.reviewChannelId),
    reviewerRoles: strArray(p.managerRoles),
    requiredRoles: strArray(p.requiredRoles),
    ignoredRoles: strArray(p.ignoredRoles),
    blockedUsers: strArray(p.blockedUsers),
    blockAfterAccept: bool(p.blockAfterAccept, false),
    blockAfterReject: bool(p.blockAfterReject, false),
    onAccept,
    onDeny,
    dmOnAccept: defaultDmMessage(str(p.dmMessageOnAccept)),
    dmOnDeny: defaultDmMessage(str(p.dmMessageOnReject)),
  });
}

/**
 * The message a pre-buttons panel used to render. Reproduces the hardcoded
 * container the bot sent (`## 📝 {name}` + a fixed instruction line), so an
 * already-posted panel looks the same after migrating.
 */
function legacyMessage(name: string): PanelMessage {
  return {
    ...defaultPanelMessage(),
    title: `📝 ${name}`.trim(),
    description:
      "Click the button below to submit a new application.\n" +
      "Please make sure to fill out all required fields accurately.",
  };
}

// ── Panel / config ──────────────────────────────────────────────────────────

export function newPanel(overrides: Partial<ApplicationPanel> = {}): ApplicationPanel {
  return {
    id: rid("panel"),
    name: "",
    channelId: "",
    message: defaultPanelMessage(),
    buttons: [],
    ...overrides,
  };
}

export function normalizePanel(raw: unknown): ApplicationPanel {
  if (!raw || typeof raw !== "object") return newPanel();
  const p = raw as Record<string, unknown>;
  const name = str(p.name);

  const migrated = Array.isArray(p.buttons);
  const panelAddRoles = strArray(p.addRolesOnAccept ?? p.addRoles);
  const panelRemoveRoles = strArray(p.removeRolesOnAccept ?? p.removeRoles);
  const panelDenyRoles = strArray(p.addRolesOnReject);

  const buttons = (migrated
    ? (p.buttons as unknown[]).map(normalizeButton).slice(0, MAX_BUTTONS_PER_PANEL)
    : [legacyButton(p as LegacyPanelFields)]
  ).map((btn) => {
    if (panelAddRoles.length && !btn.onAccept.some((a) => a.kind === "add_role")) {
      btn.onAccept.push({ ...newAction("add_role"), roleIds: panelAddRoles });
    }
    if (panelRemoveRoles.length && !btn.onAccept.some((a) => a.kind === "remove_role")) {
      btn.onAccept.push({ ...newAction("remove_role"), roleIds: panelRemoveRoles });
    }
    if (panelDenyRoles.length && !btn.onDeny.some((a) => a.kind === "add_role")) {
      btn.onDeny.push({ ...newAction("add_role"), roleIds: panelDenyRoles });
    }
    return btn;
  });

  const message =
    p.message !== undefined || migrated
      ? normalizePanelMessage(p.message)
      : legacyMessage(name);

  return {
    id: str(p.id) || rid("panel"),
    name,
    channelId: str(p.channelId),
    message,
    buttons,
    ...(typeof p.messageId === "string" && p.messageId ? { messageId: p.messageId } : {}),
  };
}

export function defaultApplicationsConfig(): ApplicationsConfig {
  return { panels: [] };
}

export function mergeApplicationsConfig(stored: unknown): ApplicationsConfig {
  const base = defaultApplicationsConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, unknown>;

  return {
    panels: Array.isArray(s.panels) ? s.panels.map(normalizePanel) : [],
    updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : undefined,
  };
}

/** Total buttons across every panel — what the `applicationButton` limit counts. */
export function countButtons(panels: ApplicationPanel[]): number {
  return panels.reduce((n, p) => n + (Array.isArray(p.buttons) ? p.buttons.length : 0), 0);
}

/** Submission key. Legacy rows were keyed by panelId alone. */
export function submissionKey(panelId: string, buttonId: string): string {
  return `${panelId}:${buttonId}`;
}

export function parseSubmissionKey(key: string): { panelId: string; buttonId: string } {
  const i = key.indexOf(":");
  if (i === -1) return { panelId: key, buttonId: LEGACY_BUTTON_ID };
  return { panelId: key.slice(0, i), buttonId: key.slice(i + 1) };
}
