import assert from "node:assert/strict";
import test from "node:test";
import { toThemeNode, toThemeStatus } from "../src/services/api.ts";

// The SDK has already converted stat.cpu.multi to percent and timestamps to seconds.
const config = { home: { fields: { expireTime: true, uptime: true }, region: { enabled: true } } };
const frame = {
  sid: "example", name: "Example", detailAvailability: "ok", online: true, lastOnlineAt: 1_700_000_000,
  region: { kind: "country", code: "DE", name: "Germany", flagUrl: "/img/de.svg" },
  cpu: { model: null, usage: 12, cores: 2, logicalCores: 4 }, os: { platform: "debian", version: "13" },
  memory: { used: 0, total: 256, usage: 0 }, swap: null, swapState: "disabled",
  disk: { used: 400, total: 1000, usage: 45 }, uptime: 0,
  load: [0, 1, 2], loadState: { availability: "ok", readState: "ok" }, diagnostics: { temperature: null },
  net: { inSpeed: 0, outSpeed: 7, inTotal: 200, outTotal: 300 },
  traffic: { availability: "ok", readState: "ok", used: 37, limit: 100, usage: 37, unlimited: false },
  expiry: { state: "today", at: 1_700_000_000, daysLeft: 0, severity: "warn" },
  groups: [{ id: "eu", name: "EU; West" }],
  tags: [{ name: "Buy;here", href: "/go/offer", kind: "purchase", newWindow: true }],
};
const project = (node, detail = false) => toThemeNode(node, 0, config, detail);
const live = node => toThemeStatus(node, config, false);

test("SDK percentages and directions retain their source units", () => {
  const status = live(frame);
  assert.equal(status.cpu, 12);
  assert.equal(status.diskUsage, 45);
  assert.equal(status.net_in, 0);
  assert.equal(status.net_out, 7);
  assert.equal(status.net_total_down, 200);
  assert.equal(status.net_total_up, 300);
  assert.equal(status.time, "2023-11-14T22:13:20.000Z");
  assert.equal(project(frame).traffic.used, 37);
});

test("zero samples, disabled swap and unknown samples are distinct", () => {
  assert.equal(live(frame).ram, 0);
  assert.equal(project(frame).swap_total, 0);
  assert.equal(live(frame).uptime, 0);
  assert.ok(Number.isNaN(project({ ...frame, swapState: "unknown" }).swap_total));
  assert.ok(Number.isNaN(live({ ...frame, memory: null }).ram));
  assert.equal(live({ ...frame, lastOnlineAt: null }).time, "");
});

test("offline frames keep cumulative counters and suppress live samples", () => {
  const status = live({ ...frame, online: false });
  for (const key of ["cpu", "ram", "disk", "net_in", "net_out", "uptime", "load"]) {
    assert.ok(Number.isNaN(status[key]), key);
  }
  assert.equal(status.net_total_down, 200);
  assert.equal(status.net_total_up, 300);
});

test("field permissions and read states survive projection", () => {
  assert.equal(project({ ...frame, traffic: { ...frame.traffic, availability: "denied" } }).traffic, null);
  for (const readState of ["pending", "error", "no-data", "unsupported"]) {
    const traffic = { ...frame.traffic, readState };
    assert.equal(project({ ...frame, traffic }).traffic.readState, readState);
    const status = live({ ...frame, loadState: { availability: "ok", readState } });
    assert.ok(Number.isNaN(status.load));
  }
  const unlimited = { ...frame.traffic, unlimited: true, limit: null, usage: null };
  assert.deepEqual(project({ ...frame, traffic: unlimited }).traffic, unlimited);
});

test("home presentation respects host switches and preserves guest tags", () => {
  const settings = { home: { fields: { expireTime: false, uptime: false }, region: { enabled: false } } };
  const home = toThemeNode(frame, 0, settings, false);
  const detail = toThemeNode(frame, 0, settings, true);
  assert.equal(home.expiry, null);
  assert.equal(home.regionBadge, null);
  assert.ok(Number.isNaN(toThemeStatus(frame, settings, false).uptime));
  assert.equal(detail.expiry.daysLeft, 0);
  assert.equal(detail.regionBadge.flagUrl, "/img/de.svg");
  assert.equal(home.cpu_cores, 2);
  assert.equal(detail.cpu_cores, 4);
  assert.deepEqual(home.groups, ["EU; West"]);
  assert.deepEqual(home.tags, frame.tags);
});
