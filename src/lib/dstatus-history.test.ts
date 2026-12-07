import { strict as assert } from "node:assert"
import { test } from "node:test"
import { diskSeries, fleetSeries, resourceSeries } from "./dstatus-history.ts"

test("network observations keep opaque IDs, accept both clock representations and distinguish unknown from a timeout", () => {
  const time = Date.UTC(2025, 0, 1)
  const node = { nodeId: "node:a/b", targets: [{ targetId: "target:a/b", targetName: "线路",
    chartData: { times: [new Date(time).toISOString(), time + 60000, time + 120000], packetLoss: [0, null, 100], latencies: [0, null, 0] } }] }
  const probe = fleetSeries({ nodes: [node] }).get(node.nodeId)?.[0]
  assert.equal(probe?.id, "target:a/b")
  assert.deepEqual(probe?.points.map(p => [p.ts,p.latency,p.loss]), [[time,0,0],[time+60000,null,null],[time+120000,null,100]])
  assert.equal(probe?.loss, null)
  assert.throws(() => fleetSeries({}), /节点列表/)
})

test("resource data preserve raw percentages and B/s, zero samples and individual missing fields", () => {
  const rows = resourceSeries({ timestamps: [1000,2000], cpu: [12,null], mem: [45,0], ibw: [0,900], obw: [1200] })
  assert.deepEqual(rows, [{ ts: 1000, cpu: 12, mem: 45, ibw: 0, obw: 1200 }, { ts: 2000, mem: 0, ibw: 900 }])
})

test("disk points use seconds and mountId; an explicit discontinuity survives normalization", () => {
  const result = diskSeries({ series: [{ mountId: "mount-01", mount: "/", points: [
    { t: 600, usedPct: 33, gapAfter: true }, { t: 1200, usedPct: null },
  ] }] })
  assert.deepEqual(result, [{ id: "mount-01", name: "/", rows: [{ ts:600000, usage:33 }, { ts:600001 }, { ts:1200000 }] }])
})
