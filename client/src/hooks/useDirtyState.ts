import { useEffect, useMemo, useState } from "react";

function snapshot(value: unknown): string {
  return JSON.stringify(value);
}

export function useDirtyState<T>(current: T, initial: T | null) {
  const [baseline, setBaseline] = useState<T | null>(initial);

  useEffect(() => {
    setBaseline(initial);
  }, [initial]);

  const dirty = useMemo(() => {
    if (baseline === null) return false;
    return snapshot(current) !== snapshot(baseline);
  }, [baseline, current]);

  const commit = (nextValue: T = current) => {
    setBaseline(nextValue);
  };

  return { dirty, commit, baseline };
}
