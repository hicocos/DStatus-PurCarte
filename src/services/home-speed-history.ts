import type { NodesValue, NodeView, Resource } from "../dstatus-theme";

export interface SpeedSample {
  /** Time of the observed home frame, in Unix milliseconds. Rates are B/s. */
  time: number;
  up: number | null;
  down: number | null;
}

interface SpeedTrace {
  samples: readonly SpeedSample[];
  observed: NodeView["net"];
  uptime: number | null;
  interrupted: boolean;
}

export type SpeedHistories = ReadonlyMap<string, SpeedTrace>;
export const emptySpeedHistories: SpeedHistories = new Map();
export const emptySpeedSamples: readonly SpeedSample[] = [];

const durationMs = 5 * 60_000;
const maxSamples = 60;
// Live cards may resume after a suspended tab without an intermediate SDK
// notification. Leave long unobserved intervals empty rather than extrapolate.
const maxContinuousMs = 60_000;

function rate(value: number | null) {
  return value !== null && Number.isFinite(value) && value >= 0 ? value : null;
}

function trim(samples: readonly SpeedSample[], time: number) {
  let start = Math.max(0, samples.length - maxSamples);
  while (start < samples.length && samples[start].time < time - durationMs) start++;
  return start ? samples.slice(start) : samples;
}

// The home projection has no per-probe sampleUpdatedAt. An advancing fleet
// clock, last-online heartbeat or a changed name alone cannot confirm a new
// speed observation. Net counters/rates or a new raw agent uptime can.
function changed(previous: SpeedTrace, node: NodeView) {
  const net = previous.observed;
  return net.inSpeed !== node.net.inSpeed || net.outSpeed !== node.net.outSpeed
    || net.inTotal !== node.net.inTotal || net.outTotal !== node.net.outTotal
    || (node.uptime !== null && node.uptime !== previous.uptime);
}

function observe(previous: SpeedTrace | undefined, node: NodeView, time: number, interrupted: boolean): SpeedTrace | undefined {
  const up = rate(node.net.outSpeed);
  const down = rate(node.net.inSpeed);
  const missing = up === null && down === null;
  const samples = trim(previous?.samples ?? emptySpeedSamples, time);
  const last = samples.at(-1);

  if (interrupted || !node.online || missing) {
    if (!previous) return undefined;
    // On an actual missing reading, remember it so that a later measured zero
    // is recognized even when it equals the value before the gap.
    const observed = missing && !interrupted && node.online ? node.net : previous.observed;
    if (previous.interrupted && samples === previous.samples && observed === previous.observed) return previous;
    return { ...previous, samples, observed, interrupted: true };
  }
  if (previous && (!changed(previous, node) || (last && time < last.time))) {
    return samples === previous.samples ? previous : { ...previous, samples };
  }

  const point = { time, up, down };
  let next: SpeedSample[];
  if (last?.time === time) {
    // Several source updates can share a whole-second fleet timestamp.
    if (previous?.interrupted) return previous;
    next = [...samples.slice(0, -1), point];
  } else if (last && (previous?.interrupted || time - last.time > maxContinuousMs)) {
    // The SDK may signal a disconnect without advancing its last successful
    // frame timestamp. A null separator between the two observations breaks
    // the path without claiming a measurement at the midpoint.
    next = [...samples, { time: (last.time + time) / 2, up: null, down: null }, point];
  } else {
    next = [...samples, point];
  }
  return { samples: trim(next, time), observed: node.net, uptime: node.uptime, interrupted: false };
}

export function collectHomeSpeeds(
  previous: SpeedHistories,
  snapshot: Resource<NodesValue> | null,
  connectionInterrupted: boolean,
): SpeedHistories {
  if (snapshot?.availability !== "ok" || !snapshot.data) return emptySpeedHistories;
  const { list, timestamp } = snapshot.data;
  const time = timestamp * 1000;
  if (!Number.isFinite(time) || time <= 0 || !list.length) return emptySpeedHistories;
  const interrupted = connectionInterrupted || snapshot.freshness !== "live" || snapshot.error != null;
  const next = new Map<string, SpeedTrace>();
  let dirty = false;
  for (const node of list) {
    const before = previous.get(node.sid);
    const after = observe(before, node, time, interrupted);
    if (after) next.set(node.sid, after);
    dirty ||= before !== after;
  }
  // Use current membership even when React skipped an intermediate SDK update.
  // Removed nodes and revoked resources immediately lose their local history.
  return dirty || previous.size !== next.size ? next : previous;
}
