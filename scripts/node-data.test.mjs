import assert from "node:assert/strict";
import test from "node:test";
import { listGroups, summarizeNodes } from "../src/services/home-nodes.ts";
import { createNodeProjector, toThemeNode, toThemeStatus } from "../src/services/api.ts";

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
  assert.deepEqual(home.groups, frame.groups);
  assert.deepEqual(home.tags, frame.tags);
});

test("unchanged frames preserve identity within one projection and invalidate on reorder or scope change", () => {
  const home = createNodeProjector(config, false);
  const first = home(frame, 0);
  assert.equal(home(frame, 0), first);
  const moved = home(frame, 2);
  assert.equal(moved.weight, 2);
  assert.notEqual(moved, first);
  const offline = home({ ...frame, online: false }, 2);
  assert.equal(offline.stats.online, false);
  assert.ok(Number.isNaN(offline.stats.cpu));
  assert.equal(createNodeProjector(config, true)(frame, 0).cpu_cores, 4);
  const hidden = { home: { ...config.home, fields: { expireTime: false } } };
  assert.equal(createNodeProjector(hidden, false)(frame, 0).expiry, null);
});

test("node groups retain IDs across duplicate labels, multiple memberships and renames", () => {
  const first = project({ ...frame, groups: [{ id: "a", name: "Shared" }, { id: "b", name: "Shared" }] });
  const second = project({ ...frame, groups: [{ id: "b", name: "Shared" }, { id: "__all__", name: "All" }] });
  const directory = listGroups([first, second]);
  assert.deepEqual(directory.map(group => group.label), ["Shared · 1/2", "Shared · 2/2", "All"]);
  assert.deepEqual(directory.map(group => group.id), ["a", "b", "__all__"]);
  assert.deepEqual(listGroups([second, first]).map(group => group.label), ["Shared · 2/2", "All", "Shared · 1/2"]);
  assert.deepEqual(first.groups.map(group => group.name), ["Shared", "Shared"]);
  assert.deepEqual(first.groups.map(group => group.id), ["a", "b"]);
  assert.deepEqual(listGroups([project({ ...frame, groups: [{ id: "a", name: "Renamed" }] })]), [{ id: "a", name: "Renamed", label: "Renamed" }]);
});

test("filtered overview sums online samples per direction and includes local/other regions", () => {
  const projectHome = createNodeProjector(config, false);
  const local = projectHome({ ...frame, region: { kind: "local", code: "LO" } }, 0);
  const other = projectHome({ ...frame, online: false, region: { kind: "other", code: "OT" } }, 1);
  const unknown = projectHome({ ...frame, region: { kind: "unknown", code: "UNKNOWN" }, net: {} }, 2);
  assert.deepEqual(summarizeNodes([local, other, unknown]), {
    onlineCount: 2, totalCount: 3, uniqueRegions: 2,
    totalTrafficUp: 300, totalTrafficDown: 200, currentSpeedUp: 7, currentSpeedDown: 0,
  });
  assert.equal(summarizeNodes([]).currentSpeedDown, 0);
  assert.ok(Number.isNaN(summarizeNodes([other]).totalTrafficUp));
  assert.ok(Number.isNaN(summarizeNodes([unknown]).currentSpeedDown));
});
