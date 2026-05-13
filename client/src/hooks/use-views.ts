import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type InsertView } from "@shared/routes";

export function useViews() {
  return useQuery({
    queryKey: [api.views.list.path],
    queryFn: async () => {
      const res = await fetch(api.views.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch views");
      return api.views.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertView) => {
      const res = await fetch(api.views.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = await res.json();
          throw new Error(error.message || "Validation failed");
        }
        throw new Error("Failed to create view");
      }
      
      return api.views.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.views.list.path] });
    },
  });
}
