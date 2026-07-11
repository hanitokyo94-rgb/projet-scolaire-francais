import { Dispatch, SetStateAction, useEffect, useState } from "react";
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
    const loaded = normalize ? normalize(query.data) : query.data;
    setData(loaded);
    setInitial(loaded);
  }, [normalize, query.data]);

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
