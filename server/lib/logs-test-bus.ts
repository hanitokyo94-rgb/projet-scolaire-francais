// Correlation bus for LOGS_TEST round-trips between the dashboard API and the
// bot fork: routes send a reqId, the bot replies with LOGS_TEST_RESULT, and the
// parent-process message listener resolves the awaiting HTTP request here.

export interface LogsTestResult {
  ok: boolean;
  channel?: string;
  error?: string;
}

const pending = new Map<string, (result: LogsTestResult) => void>();

/** Wait for the bot's LOGS_TEST_RESULT for the given reqId (resolves {ok:false,error:'timeout'} on timeout). */
export function awaitLogsTestResult(reqId: string, timeoutMs = 8000): Promise<LogsTestResult> {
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
export function resolveLogsTestResult(reqId: string, result: LogsTestResult): void {
  const resolver = pending.get(reqId);
  if (resolver) resolver(result);
}
