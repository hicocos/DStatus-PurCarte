// SDK histories already share a millisecond axis. Preserve each published bucket,
// including explicit nulls. Only the chart's connect-gaps switch may bridge them.
import type { PingHistoryRecord, PingHistoryResponse } from "@/types/node";

export interface PingChartRow {
  time: number;
  __rangeAnchor?: true;
  [key: string]: number | true | null | undefined;
}

export function pingRows(
  sources: Iterable<readonly [string, readonly PingHistoryRecord[]]>,
  visibleKeys: ReadonlySet<string>,
  start?: number,
  end?: number,
): PingChartRow[] {
  if (!visibleKeys.size) return [];
  const rows = new Map<number, PingChartRow>();
  for (const [prefix, records] of sources) {
    for (const record of records) {
      const key = prefix + record.task_id;
      if (!visibleKeys.has(key)) continue;
      const time = typeof record.time === "number" ? record.time : Date.parse(record.time);
      if (!Number.isFinite(time) || (start !== undefined && time < start) || (end !== undefined && time > end)) continue;
      const row = rows.get(time) ?? { time };
      row[key] = record.value;
      rows.set(time, row);
    }
  }
  for (const time of [start, end]) {
    if (time !== undefined && !rows.has(time)) rows.set(time, { time, __rangeAnchor: true });
  }
  return [...rows.values()].sort((a, b) => a.time - b.time);
}

// Apply the display filter only within continuous runs of measured latency.
// Gaps, failed probes and synthetic axis anchors must never become measurements.
export function smoothPingRows(rows: PingChartRow[], keys: readonly string[]) {
  const result = rows.map(row => ({ ...row }));
  for (const key of keys) {
    let average: number | undefined;
    for (let i = 0; i < rows.length; i++) {
      const value = rows[i][key];
      if (typeof value !== "number") {
        average = undefined;
        continue;
      }
      let sum = 0;
      let count = 0;
      for (const direction of [-1, 1]) {
        for (let distance = 1; distance <= 7; distance++) {
          const neighbor = rows[i + direction * distance]?.[key];
          if (typeof neighbor !== "number") break;
          sum += neighbor;
          count++;
        }
      }
      const baseline = count > 0 ? sum / count : value;
      const isSpike = count >= 2 && Math.abs(value - baseline) > (baseline > 0 ? 0.3 * baseline : 10);
      const filtered = isSpike ? (average ?? baseline) : value;
      average = average === undefined ? filtered : 0.1 * filtered + 0.9 * average;
      result[i][key] = Math.round(average * 100) / 100;
    }
  }
  return result;
}

interface PingStats {
  value: number | null;
  loss: number | null;
  hasLatency: boolean;
}

export function pingTaskStats(
  history: Pick<PingHistoryResponse, "records" | "tasks">,
  window: [number, number] | null,
): Map<number, PingStats> {
  const result = new Map<number, PingStats>();
  const totals = new Map<number, { latest: number; lost: number; weight: number }>();
  for (const task of history.tasks) {
    result.set(task.id, { value: null, loss: null, hasLatency: false });
    totals.set(task.id, { latest: -Infinity, lost: 0, weight: 0 });
  }
  for (const record of history.records) {
    const stats = result.get(record.task_id);
    const total = totals.get(record.task_id);
    if (!stats || !total) continue;
    const time = typeof record.time === "number" ? record.time : Date.parse(record.time);
    if (!Number.isFinite(time) || (window && (time < window[0] || time > window[1]))) continue;
    const loss = record.loss_ratio;
    if (typeof loss === "number" && Number.isFinite(loss)) {
      const weight = record.loss_sample_count != null && Number.isFinite(record.loss_sample_count) && record.loss_sample_count > 0
        ? record.loss_sample_count : 1;
      total.lost += Math.max(0, Math.min(loss, 1)) * weight;
      total.weight += weight;
    }
    const measured = typeof record.value === "number" && Number.isFinite(record.value) && record.value >= 0 && loss !== 1;
    stats.hasLatency ||= measured;
    if ((measured || loss === 1) && time >= total.latest) {
      total.latest = time;
      stats.value = measured ? record.value : null;
    }
  }
  for (const task of history.tasks) {
    const stats = result.get(task.id)!;
    const { lost, weight } = totals.get(task.id)!;
    if (!window && typeof task.loss === "number" && Number.isFinite(task.loss)) {
      stats.loss = Math.max(0, Math.min(task.loss, 100));
    } else if (weight) {
      stats.loss = 100 * lost / weight;
    }
  }
  return result;
}

export function pingEmptyLabel(visible: PingStats[]) {
  if (visible.some(stat => stat.hasLatency)) return null;
  return visible.some(stat => stat.loss === 100) && visible.every(stat => stat.loss === 100 || stat.loss === null)
    ? "chart.noProbeResponse" : "chart.noData";
}
