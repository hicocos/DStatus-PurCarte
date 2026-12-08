export interface MetricPoint {
  /** Consistent time units across both series, including maxGap. */
  time: number;
  value: number | null;
}

type Position = { x: number; y: number };

export interface SparkRun {
  line: string;
  area: string;
  dot: string;
}

const left = 3, right = 157, top = 4, bottom = 36;
const coord = (number: number) => Number(number.toFixed(2));
const position = ({ x, y }: Position) => coord(x) + "," + coord(y);

// Bound the slope to both adjacent secants so smoothing cannot invent a peak
// or a dip between two measured values.
function tangent(run: Position[], index: number) {
  const before = run[Math.max(0, index - 1)];
  const at = run[index];
  const after = run[Math.min(run.length - 1, index + 1)];
  const backward = (at.y - before.y) / (at.x - before.x);
  const forward = (after.y - at.y) / (after.x - at.x);
  if (!index) return forward;
  if (index === run.length - 1) return backward;
  return backward * forward > 0 ? Math.sign(forward) * Math.min(Math.abs(backward), Math.abs(forward)) : 0;
}

function trace(run: Position[], smooth: boolean): SparkRun {
  const first = run[0], last = run[run.length - 1];
  let line = "M" + position(first);
  for (let i = 1; i < run.length; i++) {
    const from = run[i - 1], to = run[i];
    if (smooth && run.length > 2) {
      const dx = (to.x - from.x) / 3;
      const start = { x: from.x + dx, y: from.y + tangent(run, i - 1) * dx };
      const end = { x: to.x - dx, y: to.y - tangent(run, i) * dx };
      line += "C" + position(start) + " " + position(end) + " " + position(to);
    } else line += "L" + position(to);
  }
  return {
    line: run.length > 1 ? line : "",
    area: smooth && run.length > 1 ? line + "V" + bottom + "H" + coord(first.x) + "Z" : "",
    dot: "M" + position(last) + "h.001",
  };
}

export function sparkTraces(series: readonly (readonly MetricPoint[])[], smooth: boolean, minValue = 0, maxValue?: number, maxGap = Infinity) {
  let earliest = Infinity, latest = -Infinity, peak = minValue;
  for (const points of series) {
    for (const { time, value } of points) {
      if (!Number.isFinite(time)) continue;
      earliest = Math.min(earliest, time);
      latest = Math.max(latest, time);
      if (value != null && Number.isFinite(value)) peak = Math.max(peak, value);
    }
  }
  const span = (maxValue ?? peak) - minValue;
  return series.map(points => {
    const runs: SparkRun[] = [];
    let run: Position[] = [];
    let previous = -Infinity;
    function finish() {
      if (run.length) runs.push(trace(run, smooth));
      run = [];
    }
    for (const { time, value } of points) {
      if (!Number.isFinite(time) || time <= previous) continue;
      if (time - previous > maxGap) finish();
      previous = time;
      if (value == null || !Number.isFinite(value)) { finish(); continue; }
      const fraction = span > 0 ? Math.max(0, Math.min(1, (value - minValue) / span)) : 0;
      run.push({
        x: latest > earliest ? left + (time - earliest) / (latest - earliest) * (right - left) : right,
        y: bottom - fraction * (bottom - top),
      });
    }
    finish();
    return runs;
  });
}
