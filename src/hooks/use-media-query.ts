import { useCallback, useSyncExternalStore } from "react";

/**
 * Live-Wert einer CSS-Media-Query (`window.matchMedia`).
 *
 * Beim Server-Rendern und während der Hydration gilt `serverValue`
 * (Standard `false`), danach der echte Wert. Änderungen (Fenstergröße,
 * Systemeinstellung „Bewegung reduzieren“) lösen ein neues Rendern aus.
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
