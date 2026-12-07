import assert from "node:assert/strict";
import test from "node:test";
import { historyPlot } from "../src/services/history-plot.ts";

const axis = { t: [1000, 2000, 3000, 4000], step: 1 };

test("zero and sparse readings remain visible without drawing lines through a missing sample", () => {
  const plot = historyPlot(axis, { cpu: [null, 0, null, 42], swap: [12, 12, null, null], memory: null });
  assert.deepEqual([...plot.present], ["swap", "cpu"]);
  assert.deepEqual(plot.isolated, [{ key: "cpu", time: 2000, value: 0 }, { key: "cpu", time: 4000, value: 42 }]);
  assert.equal(plot.rows[2].cpu, null);
});

test("a gap marked by the host splits adjacent populated disk buckets and preserves both readings", () => {
  const plot = historyPlot(axis, { disk: [null, 20, 80, null] }, [{ from: 2050, to: 3150, bridgeAllowed: true }]);
  assert.deepEqual(plot.rows.map(row => row.disk ?? null), [null, 20, null, 80, null]);
  assert.deepEqual(plot.isolated.map(sample => sample.value), [20, 80]);
});

test("empty and unavailable histories yield no plotted data or markers", () => {
  assert.deepEqual(historyPlot(null, { cpu: null }).rows, []);
  const plot = historyPlot(axis, { cpu: [null, NaN, Infinity] });
  assert.equal(plot.present.size, 0);
  assert.equal(plot.isolated.length, 0);
});
