import type { CurrentTargetValue, NetworkState, NetworkView, Resource } from "@/dstatus-theme";

export interface CardLatencyTarget { id: string; name: string }
export interface CardLatencyReading extends CardLatencyTarget {
  latencyMs: number | null;
  unresponsive: boolean;
  state: NetworkState;
}

export const emptyTargets: readonly CardLatencyTarget[] = [];
export const emptyReadings: readonly CardLatencyReading[] = [];

interface CardLatencyData {
  targets: readonly CardLatencyTarget[];
  byNode: ReadonlyMap<string, readonly CardLatencyReading[]>;
}

export const emptyLatency: CardLatencyData = { targets: emptyTargets, byNode: new Map() };

function allowed(view: NetworkView) {
  return view.availability === "ok" && view.readStatus.current.availability === "ok"
    && view.readStatus.probe.availability === "ok";
}

function reading(target: CurrentTargetValue, current: boolean, lastSuccess: boolean, name: string): CardLatencyReading {
  // On a short refresh failure the host keeps only readings inside its validity
  // window, clears expired values and marks the retained targets refresh-failed.
  const measured = (current && (target.state === "fresh" || target.state === "partial"))
    || (lastSuccess && target.state === "refresh-failed");
  const unresponsive = measured && target.lossPct === 100;
  const time = target.latencyMs;
  return {
    id: String(target.targetId), name, unresponsive,
    state: current || lastSuccess ? target.state : "no-data",
    latencyMs: measured && !unresponsive && time != null && Number.isFinite(time) && time >= 0 ? time : null,
  };
}

// Home latency comes from the host's current-target feed. A window average,
// node aggregate or ISP aggregate can refer to a different set of probes.
export function projectHomeLatency(
  snapshot: Resource<Record<string, NetworkView>> | undefined,
  targetIds: readonly string[] | null,
): CardLatencyData {
  if (!snapshot?.data || snapshot.availability !== "ok") return emptyLatency;
  const nodes = Object.entries(snapshot.data).filter(([, view]) => allowed(view));
  const names = new Map<string, Set<string>>();
  const labels = new Map<string, string>();
  for (const [, view] of nodes) {
    for (const target of view.targets) {
      const id = String(target.targetId);
      if (labels.has(id)) continue;
      labels.set(id, target.name);
      const group = names.get(target.name) ?? new Set<string>();
      group.add(id);
      names.set(target.name, group);
    }
  }
  // Map duplicate projected names to consistent labels across all cards and
  // settings, even when two nodes list the same targets in a different order.
  for (const [name, ids] of names) {
    if (ids.size === 1) continue;
    [...ids].sort().forEach((id, index) => labels.set(id, `${name} (${index + 1})`));
  }
  const targets = Array.from(labels, ([id, name]) => ({ id, name }));
  const selected = targetIds === null ? null : new Set(targetIds);
  const byNode = new Map<string, CardLatencyReading[]>();
  for (const [sid, view] of nodes) {
    // The fleet resource may be loading or report a partial failure because of
    // another node. Eligibility is per node and the last sample is per target.
    const current = view.readState === "ok" && view.readStatus.current.readState === "ok"
      && view.readStatus.probe.readState === "ok";
    const lastSuccess = view.freshness.usingLastSuccess;
    const readings = view.targets
      .filter(target => selected === null || selected.has(String(target.targetId)))
      .map(target => reading(target, current, lastSuccess, labels.get(String(target.targetId))!));
    if (readings.length) byNode.set(sid, readings);
  }
  return { targets, byNode };
}
