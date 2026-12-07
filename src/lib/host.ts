import type { DStatusTheme } from "../dstatus-theme.d.ts"

/** The panel injects the SDK before loading a native theme. A standalone build has no SDK. */
export function getHost(): DStatusTheme | null {
  return typeof window === "undefined" ? null : window.DStatusTheme ?? null
}
