import { useMemo, useState, type ReactNode } from "react";
import { useAppConfig } from "@/config/hooks";
import { useHostStore } from "@/hooks/useHostStore";
import { projectHomeLatency } from "@/services/home-latency";
import { attachLatencyTrends, observeLatency } from "@/services/latency-trends";
import { HomeLatencyContext } from "./HomeLatencyContext";
import type { NetworkQualityRange } from "@/dstatus-theme";

const ranges: NetworkQualityRange[] = ["1h", "6h", "24h", "7d", "30d"];

export function HomeLatencyProvider({ children }: { children: ReactNode }) {
  const sdk = window.DStatusTheme;
  const { cardDisplay } = useAppConfig().localSettings;
  const route = useHostStore(sdk.router.route);
  const site = useHostStore(sdk.configuration);
  const config = site.data;
  const enabled = route.page === "home" && site.availability === "ok" && config?.pageAccess.home.availability === "ok"
    && config.home.networkHasTargets && config.home.fields.latency && cardDisplay.latency;
  const snapshot = useHostStore(enabled ? sdk.network : null);
  const current = useMemo(() => projectHomeLatency(snapshot, cardDisplay.targetIds), [snapshot, cardDisplay.targetIds]);
  const [observed, setObserved] = useState(() => ({ current, routes: observeLatency(new Map(), current) }));
  if (observed.current !== current) setObserved({ current, routes: observeLatency(observed.routes, current) });

  // Page-wide archive stores serve every node. Home current-network permission
  // remains independent of access to the network-quality page and its ranges.
  const archiveAllowed = enabled && current.byNode.size > 0 && config?.pageAccess["network-quality"].availability === "ok"
    && config.networkQuality.availability === "ok";
  const access = useHostStore(archiveAllowed ? sdk.networkQuality.ranges : null);
  const range = ranges.find(key => access?.available.includes(key));
  const boardStore = useMemo(() => range ? sdk.networkQuality.board(range) : null, [sdk, range]);
  const board = useHostStore(boardStore);
  const boardData = board?.availability === "ok" ? board.data : null;
  const end = boardData?.endAt;
  const slotsStore = useMemo(() => range && end != null ? sdk.networkQuality.slots(range, end) : null, [sdk, range, end]);
  const slots = useHostStore(slotsStore);
  const slotData = slots?.availability === "ok" ? slots.data : null;
  const value = useMemo(() => attachLatencyTrends(current, observed.routes, boardData, slotData),
    [current, observed.routes, boardData, slotData]);
  return <HomeLatencyContext.Provider value={value}>{children}</HomeLatencyContext.Provider>;
}
