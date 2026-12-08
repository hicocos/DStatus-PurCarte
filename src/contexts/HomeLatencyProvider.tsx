import { useMemo, type ReactNode } from "react";
import { useAppConfig } from "@/config/hooks";
import { useHostStore } from "@/hooks/useHostStore";
import { projectHomeLatency } from "@/services/home-latency";
import { HomeLatencyContext } from "./HomeLatencyContext";

export function HomeLatencyProvider({ children }: { children: ReactNode }) {
  const sdk = window.DStatusTheme;
  const { cardDisplay } = useAppConfig().localSettings;
  const route = useHostStore(sdk.router.route);
  const site = useHostStore(sdk.configuration);
  const config = site.data;
  const enabled = route.page === "home" && site.availability === "ok" && config?.pageAccess.home.availability === "ok"
    && config.home.networkHasTargets && config.home.fields.latency && cardDisplay.latency;
  const snapshot = useHostStore(enabled ? sdk.network : null);
  const value = useMemo(() => projectHomeLatency(snapshot, cardDisplay.targetIds), [snapshot, cardDisplay.targetIds]);
  return <HomeLatencyContext.Provider value={value}>{children}</HomeLatencyContext.Provider>;
}
