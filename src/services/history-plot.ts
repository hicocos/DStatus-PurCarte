import type { HistoryGap, SeriesAxis } from "@/dstatus-theme";

interface ChartRow {
  time: number;
  [key: string]: unknown;
}

// A single point between gaps has no line segment for Recharts to stroke.
export function isolatedChartPoints(
  rows: readonly ChartRow[], keys: readonly string[], connect = false, window: [number, number] | null = null,
) {
  const visible = window ? rows.filter(row => row.time >= window[0] && row.time <= window[1]) : rows;
  const points: { key: string; time: number; value: number }[] = [];
  for (const key of keys) {
    let count = 0;
    let first: (typeof points)[number] | undefined;
    for (const [index, row] of visible.entries()) {
      const value = row[key];
      if (typeof value !== "number") continue;
      if (connect) {
        if (++count > 1) break;
        first = { key, time: row.time, value };
      } else if (typeof visible[index - 1]?.[key] !== "number" && typeof visible[index + 1]?.[key] !== "number") {
        points.push({ key, time: row.time, value });
      }
    }
    if (connect && count === 1 && first) points.push(first);
  }
  return points;
}

type Values = Record<string, (number | null)[] | null | undefined>;

export function historyPlot(axis: SeriesAxis | null, fields: Values, gaps: HistoryGap[] = []) {
  const rows: (Record<string, number | null> & { time: number })[] = [];
  const present = new Set<string>();
  if (!axis?.t.length) return { rows, present, isolated: [] };

  const keys = Object.keys(fields);
  // The SDK aligns raw sample times to its grid. Two neighboring buckets can
  // both have readings even though the source explicitly marks a gap between them.
  const step = axis.step * 1000;
  const breakAfter = new Set<number>();
  for (const { from, to } of gaps) {
    const bucket = Math.floor(from / step) * step;
    if (Math.floor(to / step) * step === bucket + step) breakAfter.add(bucket);
  }
  for (const [index, time] of axis.t.entries()) {
    const row: (typeof rows)[number] = { time };
    for (const key of keys) {
      const value = fields[key]?.[index];
      row[key] = typeof value === "number" && Number.isFinite(value) ? value : null;
      if (row[key] !== null) present.add(key);
    }
    rows.push(row);
    if (index < axis.t.length - 1 && breakAfter.has(time)) {
      rows.push({ time: time + step / 2 });
    }
  }
  return { rows, present, isolated: isolatedChartPoints(rows, keys) };
}
