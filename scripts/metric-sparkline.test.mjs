import assert from "node:assert/strict";
import test from "node:test";
import { sparkTraces } from "../src/services/metric-sparkline.ts";

test("bandwidth directions share both axes, including null samples at the edges", () => {
  const a = [{ time: 0, value: null }, { time: 5, value: 10 }, { time: 10, value: 0 }];
  const b = [{ time: 5, value: 5 }, { time: 10, value: null }];
  const [up, down] = sparkTraces([a, b], false);
  assert.equal(up[0].line, "M80,4L157,36");
  assert.equal(down[0].dot, "M80,20h.001");
  assert.equal(down[0].line, "");
  assert.equal(up[0].area, "");
});

test("both styles leave unsampled intervals empty and show isolated observations as points", () => {
  const ticks = [0, 4, 8, 12, 24, 28];
  const data = [2, 4, null, 3, 5, NaN].map((value, i) => ({ time: ticks[i], value }));
  for (const smooth of [false, true]) {
    const [runs] = sparkTraces([data], smooth, 0, undefined, 6);
    assert.equal(runs.length, 3);
    assert.ok(runs[0].line.includes("L"));
    assert.equal(runs[1].area, "");
    assert.equal(runs[2].line, "");
    assert.ok(runs.every(run => run.dot && !JSON.stringify(run).includes("NaN")));
  }
  assert.deepEqual(sparkTraces([[{ time: 9, value: null }]], true), [[]]);
});

test("wave interpolation stays between each pair of consecutive measured values", () => {
  const points = [4, 6, 12, 5, 5, 0].map((value, time) => ({ time, value }));
  const [runs] = sparkTraces([points], true);
  const [first, ...curves] = runs[0].line.slice(1).split("C");
  let y = Number(first.split(",")[1]);
  assert.equal(curves.length, points.length - 1);
  for (const path of curves) {
    const [a, b, next] = path.split(" ").map(pair => Number(pair.split(",")[1]));
    assert.ok([a,b].every(value => value >= Math.min(y, next) && value <= Math.max(y, next)));
    y = next;
  }
  assert.ok(runs[0].area.endsWith("Z"));
  assert.ok(!sparkTraces([points], false)[0][0].line.includes("C"));
});
