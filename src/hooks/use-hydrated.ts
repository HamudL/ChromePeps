import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `false` beim Server-Rendern und während der Hydration, danach `true`.
 *
 * Ersatz für das Muster `const [mounted, setMounted] = useState(false);
 * useEffect(() => setMounted(true), [])`: Inhalte, die nur der Client
 * kennt (localStorage-persistierte Stores, `window`), werden erst nach
 * der Hydration gezeigt, ohne Hydration-Mismatch. React rendert dafür
 * nach der Hydration automatisch neu, ohne setState in einem Effect.
 *
 * Unterschied zum alten Muster: Wird die Komponente erst später auf dem
 * Client gemountet (Client-Navigation), ist der Wert sofort `true`. Es
 * gibt dann keinen kurzen Platzhalter-Frame mehr, Mismatch kann dort
 * keiner entstehen.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
