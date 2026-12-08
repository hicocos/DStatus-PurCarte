import assert from "node:assert/strict";
import test from "node:test";
import { collectHomeSpeeds, emptySpeedHistories } from "../src/services/home-speed-history.ts";

const node = (overrides = {}) => ({
  sid: "sample", online: true, uptime: 10, lastOnlineAt: 100,
  net: { inSpeed: 10, outSpeed: 0, inTotal: 100, outTotal: 0 },
  ...overrides,
});
const frame = (timestamp, list, overrides = {}) => ({
  data: { timestamp, list }, availability: "ok", freshness: "live", error: null, ...overrides,
});
const rows = histories => histories.get("sample")?.samples ?? [];
const read = (state, seconds, item = node(), interrupted = false) => collectHomeSpeeds(state, frame(seconds, [item]), interrupted);

test("home speed samples need fresh telemetry; re-renders and fleet heartbeats add no points", () => {
  let state = read(emptySpeedHistories, 100);
  assert.deepEqual(rows(state), [{ time: 100_000, up: 0, down: 10 }]);
  const heartbeat = node({ name: "renamed", lastOnlineAt: 105 });
  assert.equal(read(state, 105, heartbeat), state);
  state = read(state, 106, { ...heartbeat, uptime: 16 });
  assert.equal(rows(state).length, 2);
  state = read(state, 107, node({ uptime: 16, net: { ...heartbeat.net, inTotal: 104 } }));
  assert.equal(rows(state).length, 3);
  const withNewRate = node({ uptime: 16, net: { ...heartbeat.net, inSpeed: 28, outSpeed: null } });
  state = read(state, 107, withNewRate);
  assert.deepEqual(rows(state).at(-1), { time: 107_000, up: null, down: 28 });
  assert.equal(rows(state).length, 3, "same-second updates replace the observation");
  assert.equal(read(state, 106, node({ uptime: 20 })), state, "late frames cannot reverse the chart");
});

test("offline, stale transport, pause, missing readings and silent resumes break speed curves", () => {
  const start = read(emptySpeedHistories, 100);
  const next = node({ uptime: 16, net: { ...node().net, inSpeed: null } });
  const offline = read(start, 103, node({ online: false }));
  const paused = read(start, 103, node(), true);
  const partialFailure = collectHomeSpeeds(start, frame(103, [node()], { freshness: "stale" }), false);
  const missing = read(start, 104, node({ net: { ...node().net, inSpeed: null, outSpeed: null } }));
  for (const interrupted of [offline, paused, partialFailure, missing]) {
    const samples = rows(read(interrupted, 106, next));
    assert.equal(samples.length, 3);
    assert.deepEqual(samples[1], { time: 103_000, up: null, down: null });
    assert.deepEqual(samples[2], { time: 106_000, up: 0, down: null });
  }
  assert.equal(rows(read(start, 180, next))[1].up, null);
  assert.deepEqual(rows(read(emptySpeedHistories, 100, node({ online: false }))), []);
});

test("speed history is bounded by time and count and removed with the public node", () => {
  let histories = emptySpeedHistories;
  for (let seconds = 101; seconds <= 201; seconds++) {
    histories = read(histories, seconds, node({ uptime: seconds }));
  }
  assert.equal(rows(histories).length, 60);
  assert.equal(rows(histories)[0].time, 142_000);
  assert.deepEqual(rows(read(histories, 503, node({ uptime: 201 }))), []);
  assert.deepEqual(rows(read(histories, 520, node({ uptime: 520 }))), [{ time: 520_000, up: 0, down: 10 }]);
  const replaced = collectHomeSpeeds(histories, frame(202, [node({ sid: "other" })]), false);
  assert.equal(replaced.has("sample"), false);
  assert.equal(collectHomeSpeeds(histories, frame(202, [node()], { availability: "denied" }), false).size, 0);
  assert.equal(collectHomeSpeeds(histories, null, false).size, 0);
});
