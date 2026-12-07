/// <reference types="node" />
import assert from "node:assert/strict"
import { mock } from "node:test"
import { api, groupsOf, history, publicGet, reuseNodes, sample, speedHistory, subscribeRestNodes, throughput } from "./api.ts"
import { decodeNodes, fromHostNode, projectHomeNode } from "./nodes.ts"
import type { NodeView, ThemeConfig } from "../dstatus-theme.d.ts"

const report = {
  name: "示例节点", sampleUpdatedAt: 1740000001000, status: 1, last_online: 1740000001,
  group_name: "欧洲", groups: [{ name: "欧洲" }, { name: "存储" }],
  data: { location: { code: "de" }, tags: [{ name: "HDD" }] },
  stat: {
    cpu: { multi: 0.325, cores: 4 }, mem: { virtual: { used: 40, total: 100 }, swap: { used: 0, total: 0 } },
    diskSummary: { used: 100, total: 700 }, fullestDisk: { total: 20 },
    net: { delta: { in: 1234, out: 0 }, total: { in: 5555, out: 6789 } },
    host: { uptime: 1000, procs: 9, platform: "Debian", platformVersion: "13" },
  },
  traffic_stats: { readState: "ok", used: 30, limit: 50, unlimited: false, used_in: 30, used_out: 10, today_used: 12 },
  expire_time: 0, days_until_expiry: 999,
}
const envelope = {
  success: true, timestamp: 1740000005, order: ["012", "ignored", "012", "节点/a"],
  data: {
    "节点/a": { ...report, stat: { offline: true }, sampleUpdatedAt: null },
    "012": report, disabled: { ...report, status: 0 }, malformed: null,
    partial: { name: "部分上报", stat: { offline: false, cpu: { multi: "0.8" } }, traffic_stats: { readState: "error", used: 0 } },
  },
}
const nodes = decodeNodes(envelope)
assert.deepEqual(nodes.map((n) => n.id), ["012", "节点/a", "partial"])
const [active, offline, partial] = nodes
assert.equal(active.online, true)
assert.equal(active.metrics?.cpu, 32.5)
assert.equal(active.metrics?.net_rx, 1234)
assert.equal(active.metrics?.net_tx, 0)
assert.equal(active.swap_total, 0)
assert.equal(active.disk_total, 700)
assert.equal(active.month_used, 30)
assert.equal(active.day_used, 12)
assert.ok(Number.isNaN(active.day_rx))
assert.equal(active.expiryState, "permanent")
assert.equal(active.expires_in, null)
assert.equal(active.last_seen_ago, 4)
assert.equal(active.country, "DE")
assert.deepEqual(groupsOf(nodes), ["欧洲", "存储"])
assert.equal(offline.online, false)
assert.equal(offline.metrics, null)
assert.ok(Number.isNaN(partial.metrics?.cpu))
assert.ok(Number.isNaN(partial.month_used))
assert.equal(partial.expiryState, "unset")
assert.deepEqual(decodeNodes({ success: true, data: {}, order: [] }), [])
for (const bad of [null, { success: false, data: {} }, { success: true, data: [] }]) {
  assert.throws(() => decodeNodes(bad))
}
assert.equal(reuseNodes(new Map([[active.id, active]]), decodeNodes(envelope))[0], active)

const view = {
  sid: "001", name: "节点", detailAvailability: "denied", groups: [], region: { kind: "local" }, online: true,
  traffic: { availability: "denied", readState: "ok", used: 123 }, expiry: { state: "unset", at: null, daysLeft: null },
  purchase: { price: 10, currency: "CNY", cycle: "two-yearly" }, tags: [],
  os: {}, cpu: { usage: 0.25, cores: 4 }, memory: { used: 0, total: 1024 }, disk: null,
  swap: null, swapState: "disabled", load: [0.1, 0.2, 0.3], net: { inSpeed: 0, outSpeed: 0 },
} as unknown as NodeView
const native = fromHostNode(view, 0)
assert.equal(native.detailAvailable, false)
assert.equal(native.metrics?.cpu, 0.25) // The SDK has already converted the fraction.
assert.equal(native.metrics?.mem_used, 0)
assert.equal(native.swap_total, 0)
assert.ok(Number.isNaN(native.day_used))
assert.equal(native.billing_cycle, "biennial")
const home = { fields: { uptime: false, expireTime: false, resourceValues: false }, tagsVisible: false } as ThemeConfig["home"]
const hidden = projectHomeNode(active, home)
assert.equal(active.public_remark, "HDD")
assert.equal(hidden.public_remark, "")
assert.equal(hidden.expiryState, "unset")
assert.ok(Number.isNaN(hidden.metrics?.uptime))
assert.ok(Number.isNaN(hidden.metrics?.mem_used))
assert.equal(hidden.metrics?.mem_percent, 40)
assert.equal(hidden.metrics?.cpu, active.metrics?.cpu)
assert.equal(hidden.month_used, active.month_used)
assert.equal(active.metrics?.mem_used, 40)
console.log("DStatus REST/SDK node data, opaque IDs, ordering, privacy, units and missing readings")

sample(nodes, 1)
sample([active], 2)
assert.deepEqual(throughput(["012"]).map((point) => point.rx), [1234, 1234])
assert.deepEqual(throughput(["partial"]), [])
speedHistory.length = 0

const originalFetch = globalThis.fetch
try {
  globalThis.fetch = async (url, request) => {
    assert.equal(url, "/api/allnode_status")
    assert.equal(new Headers(request?.headers).get("Accept"), "application/json")
    return Response.json(envelope)
  }
  assert.deepEqual(await api("/allnode_status"), envelope)
  await assert.rejects(publicGet("/admin"), /公开接口路径/)
  for (const status of [401, 403, 404, 429, 503]) {
    globalThis.fetch = async () => new Response(null, { status })
    await assert.rejects(api("/site-config"), { status })
  }
  globalThis.fetch = async () => new Response("<html></html>")
  await assert.rejects(api("/allnode_status"), /不是 DStatus JSON/)
  console.log("public JSON negotiation and status errors")

  const started: string[] = []
  const gates: (() => void)[] = []
  globalThis.fetch = async (url) => {
    started.push(String(url))
    await new Promise<void>((resolve) => gates.push(resolve))
    return Response.json({})
  }
  const first = history("/one"), second = history("/two"), background = history("/three"), foreground = history("/four", true)
  assert.equal(gates.length, 2)
  gates.splice(0).forEach((done) => done())
  await Promise.all([first, second])
  gates.splice(0).forEach((done) => done())
  await Promise.all([background, foreground])
  assert.deepEqual(started, ["/api/one", "/api/two", "/api/four", "/api/three"])
  console.log("history bounds concurrency and prioritizes foreground requests")

  const page = Object.assign(new EventTarget(), { hidden: false })
  Object.defineProperty(globalThis, "document", { value: page, configurable: true })
  const states: Parameters<Parameters<typeof subscribeRestNodes>[0]>[0][] = []
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    return calls === 1 || calls === 5 ? Response.json(envelope) : new Response(null, { status: calls === 2 ? 503 : 403 })
  }
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100000 })
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve))
  const off = subscribeRestNodes((state) => states.push(state))
  try {
    mock.timers.tick(0)
    await flush()
    assert.equal(states.at(-1)?.nodes?.length, 3)
    mock.timers.tick(4999)
    assert.equal(calls, 1)
    mock.timers.tick(1)
    await flush()
    assert.equal(states.at(-1)?.nodes?.length, 3)
    assert.match(states.at(-1)!.error!, /上次更新/)
    mock.timers.tick(5000)
    await flush()
    assert.deepEqual([states.at(-1)?.closed, states.at(-1)?.nodes, speedHistory.length], [true, null, 0])
    page.hidden = true
    page.dispatchEvent(new Event("visibilitychange"))
    mock.timers.tick(60_000)
    assert.equal(calls, 3)
    page.hidden = false
    page.dispatchEvent(new Event("visibilitychange"))
    mock.timers.tick(0)
    await flush()
    assert.equal(calls, 4)
    mock.timers.tick(20_000)
    await flush()
    assert.equal(calls, 5)
    assert.deepEqual([states.at(-1)?.nodes?.length, states.at(-1)?.closed], [3, false])
  } finally {
    off()
    mock.timers.reset()
    Reflect.deleteProperty(globalThis, "document")
  }
  console.log("polling respects visibility, rate limits, stale state, revocation and recovery")
} finally {
  globalThis.fetch = originalFetch
}
