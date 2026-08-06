/**
 * Client-facing Applications types. The panel/button schema itself is owned by
 * `shared/config/applications-defaults` and re-exported here — duplicating it
 * is how the old client normalizer drifted away from the server's.
 */
export type {
  ApplicationQuestion as Question,
  ApplicationButton as PanelButton,
  ApplicationAction as PanelAction,
  ApplicationPanel as Panel,
  ActionKind,
  ButtonStyleName,
  PanelMessage,
  DmMessage,
  OverflowMode,
  VotingConfig,
  AutoDenyConfig,
} from "@shared/config/applications-defaults";

import type { ApplicationPanel } from "@shared/config/applications-defaults";

export interface ApplicationsConfigClient {
  panels: ApplicationPanel[];
  updatedAt?: string;
}

/** A Discord role or channel reduced to what the pickers need. */
export interface Entity {
  id: string;
  name: string;
}

export type SubmissionStatus = "pending" | "accepted" | "rejected";

export interface SubmissionAnswer {
  question: string;
  answer: string;
}

export interface SubmissionRow {
  userId: string;
  panelId: string;
  panelName: string;
  /** `btn_legacy` for rows written before the buttons model. */
  buttonId: string;
  buttonLabel: string;
  status: SubmissionStatus;
  timestamp: number;
  reason?: string;
  answers: SubmissionAnswer[];
  username?: string;
  displayName?: string;
  avatarUrl?: string;
}

export interface SubmissionsResponse {
  rows: SubmissionRow[];
  total: number;
  page: number;
  pageSize: number;
  /** Excludes the status filter, so KPI tiles stay stable across status chips. */
  counts: Record<SubmissionStatus, number>;
}

export interface PanelStatBreakdown {
  panelId: string;
  panelName: string;
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
}

export interface ApplicationsStats {
  plan: string;
  panelsUsed: number;
  /** `null` means unlimited. */
  panelLimit: number | null;
  buttonsUsed: number;
  /** `null` means unlimited. Always clamped to Discord's 25-per-message ceiling. */
  buttonLimit: number | null;
  totals: { total: number; pending: number; accepted: number; rejected: number };
  /** 0..1 over decided submissions only. */
  acceptanceRate: number;
  perPanel: PanelStatBreakdown[];
  trend: { date: string; total: number; accepted: number; rejected: number }[];
}
