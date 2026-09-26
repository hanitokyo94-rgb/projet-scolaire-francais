import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiPath } from "@/lib/api";

interface UseGuildConfigOptions<T> {
  endpoint: string;
  defaultData: T;
  enabled?: boolean;
  normalize?: (data: T) => T;
}

export function useGuildConfig<T>({
  endpoint,
  defaultData,
  enabled = true,
  normalize,
}: UseGuildConfigOptions<T>) {
  const normalizedEndpoint = apiPath(endpoint);
  const [data, setData] = useState<T>(defaultData);
  const [initial, setInitial] = useState<T | null>(null);

  // Hold the latest normalize in a ref so the sync effect below only fires when
  // the SERVER data actually changes — never on unrelated re-renders. Passing an
  // inline arrow as `normalize` would otherwise re-run this effect every render
  // and clobber the user's unsaved local edits (the classic "toggle reverts
  // itself" glitch).
  const normalizeRef = useRef(normalize);
  useEffect(() => {
    normalizeRef.current = normalize;
  });

  const query = useQuery<T>({
    queryKey: ["guild-config", normalizedEndpoint],
    enabled,
    queryFn: async () => {
      const response = await api.get<T>(normalizedEndpoint);
      return response.data;
    },
  });

  useEffect(() => {
    if (query.data === undefined) return;
    const loaded = normalizeRef.current
      ? normalizeRef.current(query.data)
      : query.data;
    setData(loaded);
    setInitial(loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const commit = (nextData: T = data) => {
    setInitial(nextData);
  };

  const reset = () => {
    if (initial !== null) setData(initial);
  };

  return {
    data,
    setData: setData as Dispatch<SetStateAction<T>>,
    initial,
    loading: enabled ? query.isPending : false,
    error: query.error,
    reload: query.refetch,
    commit,
    reset,
  };
}
