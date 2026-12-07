import assert from "node:assert/strict";
import test from "node:test";
import { pingRows } from "../src/services/ping-series.ts";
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
