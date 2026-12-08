import { createContext, useContext } from "react";
import { emptyLatency, emptyReadings } from "@/services/home-latency";

export const HomeLatencyContext = createContext(emptyLatency);

export function useHomeLatencyTargets() {
  return useContext(HomeLatencyContext).targets;
}

export function useNodeCardLatency(sid: string) {
  return useContext(HomeLatencyContext).byNode.get(sid) ?? emptyReadings;
}
