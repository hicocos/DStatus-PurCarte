import type { NetworkQualityBoard, NetworkQualitySlots } from "@/dstatus-theme";
import type { CardLatencyData, CardLatencyReading, LatencyPoint } from "./home-latency";

interface ObservedRoute {
  points: readonly LatencyPoint[];
  interrupted: boolean;
  sampledAt: number | null;
}
export type LatencyObservations = Map<string, Map<string, ObservedRoute>>;

function observe(previous: ObservedRoute | undefined, line: CardLatencyReading): ObservedRoute {
  const points = previous?.points ?? [];
  const measured = line.latencyMs !== null || line.unresponsive;
  // Do not turn a repeated refresh timestamp or an expired last sample into
  // another observation. An explicit failed probe keeps its own null point.
  const at = line.sampledAt;
  if (!measured || at === null || (previous?.sampledAt != null && at <= previous.sampledAt)) {
    return { points, sampledAt: previous?.sampledAt ?? null, interrupted: !measured || Boolean(previous?.interrupted) };
  }
  const time = at * 1000;
  const recent = points.filter(point => time - point.time <= 3_600_000);
  const last = recent.at(-1);
  if (last && last.value !== null && previous?.interrupted && line.latencyMs !== null) {
    recent.push({ time: (last.time + time) / 2, value: null });
  }
  recent.push({ time, value: line.latencyMs, lost: line.unresponsive });
  return { points: recent.slice(-24), sampledAt: at, interrupted: false };
}

// Only currently authorized nodes and selected targets survive an update.
export function observeLatency(previous: LatencyObservations, current: CardLatencyData): LatencyObservations {
  const next: LatencyObservations = new Map();
  for (const [sid, lines] of current.byNode) {
    const routes = new Map<string, ObservedRoute>();
    for (const line of lines) routes.set(line.id, observe(previous.get(sid)?.get(line.id), line));
    next.set(sid, routes);
  }
  return next;
}

export function attachLatencyTrends(
  current: CardLatencyData, observations: LatencyObservations,
  board?: NetworkQualityBoard | null, slots?: NetworkQualitySlots | null,
): CardLatencyData {
  if (!current.byNode.size) return current;
  const aligned = board && slots && board.range === slots.range && board.startAt === slots.startAt && board.endAt === slots.endAt;
  const bySid = new Map(aligned ? board.nodes.map(node => [node.sid, node]) : []);
  const known = new Set(aligned ? board.targets.map(target => target.id) : []);
  const uniqueByName = new Map<string, string | null>();
  if (aligned) for (const target of board.targets) {
    uniqueByName.set(target.name, uniqueByName.has(target.name) ? null : target.id);
  }
  const byNode = new Map<string, CardLatencyReading[]>();
  for (const [sid, lines] of current.byNode) {
    const node = bySid.get(sid);
    const archived = node?.readState.availability === "ok" && node.readState.readState === "ok";
    byNode.set(sid, lines.map(line => {
      // SDK 0.4 can expose distinct public ID namespaces for the current and
      // archive feeds, or a projected name when the original ID is absent.
      // Fall back only for those shapes, with one match on both sides before
      // guest filtering and an archive reading belonging to this node.
      const named = line.singleName ? uniqueByName.get(line.sourceName) : null;
      const differentPublicIds = /^public-[0-9a-f]{32}$/i.test(line.id) && /^target_[0-9a-f]+$/i.test(named ?? "");
      const id = known.has(line.id) ? line.id : line.id.startsWith("public-name:") || differentPublicIds ? named : null;
      if (archived && id && Object.hasOwn(node.readings, id) && slots) {
        const points = slots.slots.map(slot => {
          const value = slot.readings[sid]?.[id];
          const ms = value?.latencyMs;
          const lost = value?.state === "unresponsive" || value?.lossPct === 100;
          return { time: (slot.startAt + slot.endAt) * 500, lost, value: value?.state === "measured" && !lost
            && typeof ms === "number" && Number.isFinite(ms) && ms >= 0 ? ms : null };
        });
        if (points.some(point => point.value !== null || point.lost)) return { ...line, trend: {
          points, window: { start: slots.startAt, end: slots.endAt, range: slots.range }, maxGap: slots.step * 1000 * 1.5,
        } };
      }
      const points = observations.get(sid)?.get(line.id)?.points ?? [];
      return { ...line, trend: {
        points, window: null,
        // Never connect across more than three minutes without a sample when
        // the host does not provide its own validity interval.
        maxGap: (line.staleAfter != null && line.staleAfter > 0 ? line.staleAfter : 180) * 1000,
      } };
    }));
  }
  return { targets: current.targets, byNode };
}
