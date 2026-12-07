import { useHostStore } from "@/hooks/useHostStore";
import { useMemo } from "react";
import type { NetworkQualityRange } from "@/dstatus-theme";
import type { NodeData } from "@/types/node";
import { bounds, nodePing, readResource } from "@/services/dstatus-history";

export function usePingChart(node: NodeData, range: NetworkQualityRange) {
  const sid = node.uuid;
  const store = useMemo(() => window.DStatusTheme.node(sid).networkQuality.history({ range }), [sid, range]);
  const result = readResource(useHostStore(store));
  const chart = useMemo(() => result.data ? nodePing(result.data) : null, [result.data]);
  return {
    loading: result.loading, error: result.error,
    historyBounds: bounds(result.data), pingHistory: chart?.pingHistory,
    pingTasksFull: chart?.pingTasksFull,
    isDataEmpty: !chart?.pingHistory.records.some(row => row.value !== null || row.loss_ratio != null),
  };
}
