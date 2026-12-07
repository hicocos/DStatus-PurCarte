import assert from "node:assert/strict";
import test from "node:test";
import { diskOptions } from "../src/services/disk-series.ts";

test("same display name on separate disks preserves SDK identities through reordering", () => {
  const first = { mount: "/data", mountId: "x", usage: [12] };
  const second = { mount: "/data", mountId: "y", usage: [78] };
  const options = diskOptions({ series: [first, second], principalMount: "/data", principalMountId: "y" });
  assert.notEqual(options[0].key, options[1].key);
  assert.notEqual(options[0].label, options[1].label);
  assert.equal(options.find(option => option.principal).series, second);
  const reordered = diskOptions({series: [second, first]});
  assert.equal(reordered.find(option => option.key === options[0].key).series, first);
});

test("older hosts without mount IDs keep duplicate and unique mounts selectable", () => {
  const options = diskOptions({ series: [{mount: "/"}, {mount: "/data"}, {mount: "/data"}], principalMount: "/" });
  assert.equal(new Set(options.map(option => option.key)).size, 3);
  assert.equal(options.find(option => option.principal).label, "/");
  assert.deepEqual(diskOptions(null), []);
});
