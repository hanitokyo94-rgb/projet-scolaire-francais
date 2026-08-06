import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ApplicationsStats, SubmissionsResponse, SubmissionStatus } from "./types";
import { SUBMISSIONS_PAGE_SIZE } from "./constants";

export interface SubmissionsQuery {
  panelId?: string;
  status?: SubmissionStatus | "all";
  q?: string;
  page?: number;
  pageSize?: number;
}

function toParams(p: SubmissionsQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (p.panelId && p.panelId !== "all") out.panelId = p.panelId;
  if (p.status && p.status !== "all") out.status = p.status;
  if (p.q) out.q = p.q;
  if (p.page) out.page = String(p.page);
  out.pageSize = String(p.pageSize ?? SUBMISSIONS_PAGE_SIZE);
  return out;
}

/** Aggregate stats — drives the Analytics tab and the Panels usage pill. */
export function useApplicationsStats(guildId?: string) {
  return useQuery<ApplicationsStats>({
    queryKey: ["applications-stats", guildId],
    enabled: !!guildId,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await api.get<ApplicationsStats>(`/applications/${guildId}/stats`);
      return res.data;
    },
  });
}

export function useApplicationSubmissions(guildId: string | undefined, params: SubmissionsQuery) {
  return useQuery<SubmissionsResponse>({
    queryKey: ["applications-submissions", guildId, params],
    enabled: !!guildId,
    staleTime: 15_000,
    queryFn: async () => {
      const res = await api.get<SubmissionsResponse>(`/applications/${guildId}/submissions`, {
        params: toParams(params),
      });
      return res.data;
    },
  });
}

/**
 * Downloads the CSV through the axios instance so the auth interceptor applies —
 * a bare `<a href>` would 401.
 */
export async function downloadSubmissionsCsv(
  guildId: string,
  params: SubmissionsQuery,
): Promise<void> {
  const res = await api.get(`/applications/${guildId}/submissions.csv`, {
    params: toParams({ ...params, page: undefined, pageSize: undefined }),
    responseType: "blob",
  });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `applications-${guildId}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
