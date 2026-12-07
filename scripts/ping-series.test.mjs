import { isolatedChartPoints } from "../src/services/history-plot.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { pingRows, smoothPingRows, pingTaskStats, pingEmptyLabel } from "../src/services/ping-series.ts";
import { lttbDownsample, lttbDownsamplePreservingGaps } from "../src/utils/downsample.ts";

const sample = (id, ms, value) => ({ task_id: id, time: new Date(ms).toISOString(), value });

test("SDK samples retain exact timestamps, true zero and gaps across visible lines", () => {
  const rows = pingRows([
    ["n_", [sample(1, 1000, 0), sample(1, 1010, null), sample(2, 1000, 10)]],
    ["m_", [sample(1, 1000, 4), sample(1, 1010, 8), sample(1, 9000, 2)]],
  ], new Set(["n_1", "m_1"]), 900, 1100);
  assert.deepEqual(rows, [
    { time: 900, __rangeAnchor: true }, { time: 1000, n_1: 0, m_1: 4 },
    { time: 1010, n_1: null, m_1: 8 }, { time: 1100, __rangeAnchor: true },
  ]);
  assert.deepEqual(pingRows([], new Set(), 900, 1100), []);
});

test("downsampling retains an early spike and both window boundaries", () => {
  const rows = Array.from({length: 64}, (_, time) => ({ time, ping: time === 1 ? 200 : 1 }));
  const selected = lttbDownsample(rows, 5, ["ping"]);
  assert.equal(selected.length, 5);
  assert.equal(new Set(selected).size, 5);
  assert(selected.includes(rows[1]));
  assert.equal(selected.at(0), rows[0]);
  assert.equal(selected.at(-1), rows.at(-1));
});

test("an isolated successful probe survives long gaps even on a small chart", () => {
  const rows = [15, 14, null, null, 0, null, null, 18, 17].map((ping, time) => ({ time, ping }));
  const selected = lttbDownsamplePreservingGaps(rows, 4, ["ping"]);
  assert.deepEqual(selected.map(row => row.time), [0, 1, 2, 4, 5, 7, 8]);
});

test("smoothing preserves outages, unreported values, true zero and window anchors", () => {
  const rows = [
    { time: 0, __rangeAnchor: true }, { time: 1, a: 100, b: 4 },
    { time: 2, a: null, b: 5 }, { time: 3, a: 0 }, { time: 4, a: 10 },
    { time: 5, __rangeAnchor: true },
  ];
  const filtered = smoothPingRows(rows, ["a", "b"]);
  assert.deepEqual(filtered.map(row => row.a), [undefined, 100, null, 0, 1, undefined]);
  assert.equal(filtered[3].b, undefined);
  assert.equal(rows[4].a, 10);
});

test("task summaries separate received samples, lost probes and missing telemetry across a brush selection", () => {
  const data = {
    tasks: [{ id: 1, loss: 60 }, { id: 2 }],
    records: [
      { task_id: 1, time: 2000, value: null, loss_ratio: 1, loss_sample_count: 3 },
      { task_id: 1, time: 1000, value: 0, loss_ratio: 0, loss_sample_count: 1 },
      { task_id: 1, time: 3000, value: null, loss_ratio: null },
      { task_id: 2, time: 1000, value: null, loss_ratio: null },
    ],
  };
  const full = pingTaskStats(data, null);
  assert.deepEqual(full.get(1), { value: null, loss: 60, hasLatency: true });
  assert.deepEqual(full.get(2), { value: null, loss: null, hasLatency: false });
  assert.equal(pingEmptyLabel([...full.values()]), null);
  assert.equal(pingTaskStats(data, [1000, 2000]).get(1).loss, 75);
  const selected = range => [...pingTaskStats(data, range).values()];
  assert.equal(pingEmptyLabel(selected([2000, 3000])), "chart.noProbeResponse");
  assert.equal(pingEmptyLabel(selected([3000, 4000])), "chart.noData");
  assert.equal(selected([1000, 1000])[0].value, 0);
});

test("isolated successful probes are visible with gaps, a connected line, and zoom", () => {
  const rows = [null, 5, 6, null, 0, null].map((a,time) => ({ time, a }));
  const dot = { key: "a", time: 4, value: 0 };
  assert.deepEqual(isolatedChartPoints(rows, ["a"], false, null), [dot]);
  assert.deepEqual(isolatedChartPoints(rows, ["a"], true, null), []);
  assert.deepEqual(isolatedChartPoints(rows, ["a"], true, [3,5]), [dot]);
});
