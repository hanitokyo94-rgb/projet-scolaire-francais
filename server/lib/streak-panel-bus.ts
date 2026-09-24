// Correlation bus for STREAK_PANEL round-trips between the dashboard API and
// the bot fork: the deploy route sends a reqId, the bot replies with
// STREAK_PANEL_RESULT, and the parent-process message listener resolves the
// awaiting HTTP request here.

export interface StreakPanelResult {
  ok: boolean;
  channelId?: string;
  messageId?: string;
  error?: string;
}

const pending = new Map<string, (result: StreakPanelResult) => void>();

/** Wait for the bot's STREAK_PANEL_RESULT for the given reqId (resolves {ok:false,error:'timeout'} on timeout). */
export function awaitStreakPanelResult(reqId: string, timeoutMs = 10000): Promise<StreakPanelResult> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (pending.delete(reqId)) resolve({ ok: false, error: "timeout" });
    }, timeoutMs);

    pending.set(reqId, (result) => {
      clearTimeout(timer);
      pending.delete(reqId);
      resolve(result);
    });
  });
}

/** Called by the parent-process botProcess.on("message") handler. */
export function resolveStreakPanelResult(reqId: string, result: StreakPanelResult): void {
  const resolver = pending.get(reqId);
  if (resolver) resolver(result);
}
