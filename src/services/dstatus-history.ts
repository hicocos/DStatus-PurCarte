import { useMemo } from "react";
import type {
  HistoryRange, NetworkQualityBoard, NetworkQualityRange, NetworkQualitySlots,
  NetworkTarget, NodeNetworkHistoryValue, Resource, TimeWindow,
} from "@/dstatus-theme";
import { useHostStore } from "@/hooks/useHostStore";
import type { PingHistoryRecord, PingHistoryResponse, PingTask, PingTaskFull } from "@/types/node";

export const LOAD_RANGES: readonly { key: HistoryRange; hours: number }[] = [
  { key: "10min", hours: 1 / 6 }, { key: "1h", hours: 1 }, { key: "24h", hours: 24 },
  { key: "7d", hours: 168 }, { key: "30d", hours: 720 }, { key: "60d", hours: 1440 },
];
export const PING_HOURS: Record<NetworkQualityRange, number> = {
  "1h": 1, "6h": 6, "24h": 24, "7d": 168, "30d": 720,
};

export function useNetworkRanges() {
  const host = window.DStatusTheme;
  const { available, denied } = useHostStore(host.networkQuality.ranges);
  const firstDenial = denied[0];
  const unavailable = !available.length && firstDenial
    ? host.format.availability(firstDenial.availability, firstDenial.reason).text : null;
  return { available, unavailable };
}

export function pingPreviewRange(hours: number, available: NetworkQualityRange[]) {
  const ordered = [...available].sort((a, b) => PING_HOURS[a] - PING_HOURS[b]);
  return ordered.find(range => PING_HOURS[range] >= (Number.isFinite(hours) ? hours : 1)) ?? ordered.at(-1);
}

export function readResource<T>(resource: Resource<T> | undefined) {
  if (!resource) return { data: null, error: null, loading: false, stale: false };
  const ds = window.DStatusTheme;
  const error = resource.availability !== "ok"
    ? ds.format.availability(resource.availability).text
    : resource.error ? ds.format.error(resource.error).text : null;
  return {
    data: resource.availability === "ok" ? resource.data : null,
    stale: resource.availability === "ok" && resource.data !== null && resource.freshness === "stale",
    loading: !error && !resource.data && resource.phase === "loading",
    error,
  };
}

export function bounds(value: TimeWindow | null | undefined) {
  return value ? { start: value.startAt * 1000, end: value.endAt * 1000 } : null;
}

// PurCarte keys its chart and selection maps by numbers. Keep a stable per-session
// identity for arbitrary SDK target IDs, including nonnumeric strings.
const targetIds = new Map<string, number>();
function chartId(key: string) {
  let id = targetIds.get(key);
  if (id === undefined) {
    id = targetIds.size + 1;
    targetIds.set(key, id);
  }
  return id;
}

function taskFor(target: NetworkTarget, step: number, loss: number | null): PingTask {
  return { id: chartId(target.id), name: target.name, interval: step, loss: loss ?? undefined };
}

function metadata(target: NetworkTarget): PingTaskFull {
  return { id: chartId(target.id), name: target.name, weight: target.order, type: target.probeType,
    target: target.name, clients: [], interval: 0 };
}

function point(id: number, ms: number, latency: number | null, loss: number | null): PingHistoryRecord {
  return { task_id: id, time: ms, value: loss === 100 ? null : latency,
    loss_ratio: loss !== null ? loss / 100 : null };
}

export function nodePing(data: NodeNetworkHistoryValue) {
  const records: PingHistoryRecord[] = [];
  const tasks = data.targets.map(target => {
    const task = taskFor(target.target, data.step, target.summary.lossPct);
    data.t.forEach((ms, index) => {
      const success = target.successPct[index];
      records.push(point(task.id, ms, target.latencyMs[index] ?? null,
        success == null ? null : 100 - success));
    });
    return task;
  });
  return { pingHistory: { tasks, records, count: records.length },
    pingTasksFull: data.targets.map(target => metadata(target.target)) };
}

export function fleetPing(board: NetworkQualityBoard, slots: NetworkQualitySlots) {
  const all = new Map<string, PingHistoryResponse>();
  for (const node of board.nodes) {
    if (node.readState.availability !== "ok" || node.readState.readState !== "ok") continue;
    const records: PingHistoryRecord[] = [];
    const tasks: PingTask[] = [];
    for (const target of board.targets) {
      const reading = node.readings[target.id];
      if (!reading) continue;
      const task = taskFor(target, slots.step, reading.lossPct);
      tasks.push(task);
      for (const slot of slots.slots) {
        const value = slot.readings[node.sid]?.[target.id];
        records.push(point(task.id, slot.startAt * 1000, value?.latencyMs ?? null, value?.lossPct ?? null));
      }
    }
    all.set(node.sid, { tasks, records, count: records.length });
  }
  return all;
}

export function useFleetPing(range: NetworkQualityRange | undefined) {
  const network = window.DStatusTheme.networkQuality;
  const boardStore = useMemo(() => range ? network.board(range) : null, [network, range]);
  const board = readResource(useHostStore(boardStore));
  const end = board.data?.endAt;
  const slotsStore = useMemo(() => range && end != null ? network.slots(range, end) : null, [network, range, end]);
  const slots = readResource(useHostStore(slotsStore));
  const aligned = Boolean(board.data && slots.data && slots.data.endAt === board.data.endAt);
  const all = useMemo(() => aligned && board.data && slots.data
    ? fleetPing(board.data, slots.data) : new Map<string, PingHistoryResponse>(), [aligned, board.data, slots.data]);
  const tasks = useMemo(() => board.data?.targets.map(metadata) ?? [], [board.data]);
  return { all, tasks, hasSnapshot: aligned, stale: board.stale || slots.stale, bounds: bounds(board.data), loading: board.loading || slots.loading,
    error: board.error || slots.error };
}

export function formatLossStat(value: number | null, loss: number | null, unknown: string) {
  if (value === null && loss === null) return unknown;
  const format = window.DStatusTheme.format;
  const latency = value === null ? "—" : format.latency(value).text;
  const percent = loss === null ? "—" : format.loss(loss).text;
  return `${latency} | ${percent}`;
}
