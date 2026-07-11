import { useCallback } from "react";
import { useSearch, useLocation } from "wouter";

// Syncs an in-page tab/section with a `?tab=` query param so sidebar deep-links
// (and browser back/forward) can address a specific section. The pathname is
// preserved; only the query is rewritten. Falls back to `fallback` when the
// param is absent or not one of `valid`.
export function useTabParam<T extends string>(valid: readonly T[], fallback: T): [T, (next: T) => void] {
  const search = useSearch();
  const [location, navigate] = useLocation();

  const raw = new URLSearchParams(search).get("tab") as T | null;
  const active = raw && valid.includes(raw) ? raw : fallback;

  const setActive = useCallback((next: T) => {
    const params = new URLSearchParams(search);
    if (next === fallback) params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    navigate(qs ? `${location}?${qs}` : location, { replace: true });
  }, [search, location, navigate, fallback]);

  return [active, setActive];
}
