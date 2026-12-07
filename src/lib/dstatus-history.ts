/** Chart timestamps are milliseconds, rates are B/s and percentages use 0–100. */
export type MetricField = "cpu" | "mem" | "swap" | "ibw" | "obw"
export type MetricPoint = { ts: number } & Partial<Record<MetricField, number>>
export type PingPoint = { ts: number; latency: number | null; loss: number | null; band?: [number, number] }
export type Probe = { id: string; name: string; points: PingPoint[]; loss: number | null }
export type Fleet = Map<string, Probe[]>
type JsonObject = Record<string, unknown>
const object = (value: unknown): JsonObject => value !== null && typeof value === "object" ? value as JsonObject : {}
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : []
export const reading = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null
const percent = (value: unknown) => {
  const n = reading(value)
  return n !== null && n <= 100 ? n : null
}
// Some DStatus versions send chartData.times as ISO strings instead of Unix milliseconds.
function timestamp(value: unknown) {
  const t = typeof value === "string" ? Date.parse(value) : value
  return typeof t === "number" && Number.isFinite(t) && t > 0 ? t : null
}
export function resourceSeries(value: unknown): MetricPoint[] {
  const raw = object(value)
  const rows: MetricPoint[] = []
  array(raw.timestamps).forEach((t, i) => {
    const ts = timestamp(t)
    if (ts === null) return
    const row: MetricPoint = { ts }
    for (const field of ["cpu", "mem", "swap", "ibw", "obw"] as const) {
      const sample = array(raw[field])[i]
      const n = field === "ibw" || field === "obw" ? reading(sample) : percent(sample)
      if (n !== null) row[field] = n
    }
    rows.push(row)
  })
  return rows.sort((a, b) => a.ts - b.ts)
}

export function targetSeries(value: unknown): Probe | null {
  const target = object(value)
  const id = target.targetId ?? target.id
  if ((typeof id !== "string" && typeof id !== "number") || id === "") return null
  const chart = object(target.chartData)
  const loss = percent(object(target.metrics).packetLoss)
  const points: PingPoint[] = []
  array(chart.times).forEach((t, i) => {
    const ts = timestamp(t)
    if (ts === null) return
    const packetLoss = percent(array(chart.packetLoss)[i])
    const point: PingPoint = { ts, latency: packetLoss === 100 ? null : reading(array(chart.latencies)[i]), loss: packetLoss }
    const low = reading(array(chart.minLatencies)[i])
    const high = reading(array(chart.maxLatencies)[i])
    if (point.latency !== null && low !== null && high !== null && low <= high) point.band = [low, high]
    points.push(point)
  })
  const name = target.targetName ?? target.name
  return { id: String(id), name: typeof name === "string" && name ? name : String(id), points: points.sort((a, b) => a.ts - b.ts), loss }
}

export function fleetSeries(value: unknown): Fleet {
  const nodes = object(value).nodes
  if (!Array.isArray(nodes)) throw new Error("网络质量响应缺少节点列表")
  const fleet: Fleet = new Map()
  for (const n of nodes) {
    const node = object(n)
    if (typeof node.nodeId !== "string") continue
    fleet.set(node.nodeId, array(node.targets).map(targetSeries).filter((p): p is Probe => p !== null))
  }
  return fleet
}

export const RESOURCE_RANGES = [
  { value: "10min", hours: 1 / 6, label: "10 分钟" }, { value: "1h", hours: 1, label: "1 小时" },
  { value: "24h", hours: 24, label: "24 小时" }, { value: "7d", hours: 168, label: "7 天" },
  { value: "30d", hours: 720, label: "30 天" }, { value: "60d", hours: 1440, label: "60 天" },
] as const
export const NETWORK_RANGES = [
  { value: "1h", hours: 1, label: "1 小时" }, { value: "6h", hours: 6, label: "6 小时" },
  { value: "24h", hours: 24, label: "24 小时" }, { value: "7d", hours: 168, label: "7 天" },
  { value: "30d", hours: 720, label: "30 天" },
] as const

export type DiskLine = { id: string; name: string; rows: { ts: number; usage?: number }[] }
export function diskSeries(value: unknown): DiskLine[] {
  const data = object(value)
  return array(data.series).map((item, index) => {
    const disk = object(item)
    const rows: DiskLine["rows"] = []
    for (const p of array(disk.points)) {
      const point = object(p)
      const t = reading(point.t)
      if (!t) continue
      const v = percent(point.usedPct)
      rows.push(v === null ? { ts: t * 1000 } : { ts: t * 1000, usage: v })
      if (point.gapAfter === true) rows.push({ ts: t * 1000 + 1 })
    }
    return { id: typeof disk.mountId === "string" ? disk.mountId : String(index), name: String(disk.mount ?? "硬盘"), rows }
  })
}
