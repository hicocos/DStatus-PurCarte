// SDK histories already share a millisecond axis. Preserve each published bucket,
// including explicit nulls. Only the chart's connect-gaps switch may bridge them.
import type { PingHistoryRecord } from "@/types/node";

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
      const time = Date.parse(record.time);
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
