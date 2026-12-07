import { useCallback, useSyncExternalStore } from "react";
import type { Store } from "@/dstatus-theme";

export function useHostStore<T>(store: Store<T>): T;
export function useHostStore<T>(store: Store<T> | null): T | undefined;
export function useHostStore<T>(store: Store<T> | null): T | undefined {
  const subscribe = useCallback((notify: () => void) =>
    store ? store.subscribe(notify) : () => {}, [store]);
  const read = useCallback(() => store?.get(), [store]);
  return useSyncExternalStore(subscribe, read, read);
}
