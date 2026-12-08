import { useNodeData } from "@/contexts/NodeDataContext";
import { emptySpeedSamples } from "@/services/home-speed-history";

export function useNodeSpeedHistory(sid: string) {
  return useNodeData().speedHistories.get(sid)?.samples ?? emptySpeedSamples;
}
