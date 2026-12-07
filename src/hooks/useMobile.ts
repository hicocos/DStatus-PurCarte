import { useSyncExternalStore } from "react";

const mobileQuery = window.matchMedia("(max-width: 767px)");
const listeners = new Set<() => void>();
const getSnapshot = () => mobileQuery.matches;
const notify = () => listeners.forEach(listener => listener());

function subscribe(listener: () => void) {
  if (!listeners.size) mobileQuery.addEventListener("change", notify);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) mobileQuery.removeEventListener("change", notify);
  };
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
