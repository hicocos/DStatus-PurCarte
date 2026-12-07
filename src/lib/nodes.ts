import type { NodeView, ThemeConfig } from "../dstatus-theme.d.ts"

export type Metrics = {
  uptime: number
  cpu: number
  load: number[]
  mem_total: number
  mem_used: number
  mem_percent: number
  swap_total: number
  swap_used: number
  disk_total: number
  disk_used: number
  disk_percent: number
  net_rx: number
  net_tx: number
  tcp: number
  udp: number
  procs: number
}

export type Node = {
  id: string
  sort: number
  name: string
  country: string
  online: boolean
  public: boolean
  detailAvailable?: boolean
  group?: string
  groups?: string[]
  public_remark?: string
  last_seen: number
  last_seen_ago?: number | null
  metrics: Metrics | null
  os: string
  kernel: string
  arch: string
  virt: string
  cpu_name: string
  cpu_cores: number
  mem_total: number
  swap_total: number
  disk_total: number
  agent_version: string
  price: number
  currency: string
  billing_cycle: string
  expires_at: string | null
  expires_in?: number | null
  expiryState?: "unset" | "permanent" | "active" | "today" | "expired"
  traffic_limit: number
  trafficUnlimited?: boolean
  traffic_mode: string
  traffic_base?: number
  total_rx: number
  total_tx: number
  month_rx: number
  month_tx: number
  month_used?: number
  day_used?: number
  day_rx: number
  day_tx: number
  hostname?: string
  ip?: string
  remark?: string
}

type RecordValue = Record<string, unknown>
const isRecord = (v: unknown): v is RecordValue => v !== null && typeof v === "object" && !Array.isArray(v)
const record = (v: unknown): RecordValue => isRecord(v) ? v : {}
const text = (v: unknown) => typeof v === "string" ? v.trim() : ""
// A missing reading stays distinguishable from a measured zero throughout the UI.
const amount = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : NaN
const finiteDays = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null
const percent = (v: unknown, max = 100) => amount(v) <= max ? amount(v) * (100 / max) : NaN
function usagePercent(supplied: unknown, used: unknown, total: unknown): number {
  const reading = percent(supplied)
  if (Number.isFinite(reading)) return reading
  return amount(total) > 0 ? percent(amount(used) / amount(total), 1) : NaN
}
// The absolute expiry is displayed on the visitor's calendar. The remaining days come from
// DStatus and are never recomputed by subtracting this display date from the local clock.
function date(seconds: unknown): string | null {
  if (!(amount(seconds) > 0)) return null
  const value = new Date(amount(seconds) * 1000)
  if (!Number.isFinite(value.getTime())) return null
  const pad = (part: number) => String(part).padStart(2, "0")
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}
const unique = (names: string[]) => [...new Set(names.filter(Boolean))]
const namesOf = (items: unknown) => Array.isArray(items) ? items.map((item) => text(record(item).name)).filter(Boolean) : []
const cycleAliases: Record<string, string> = { "two-yearly": "biennial", "three-yearly": "triennial", "one-time": "once" }
const cycle = (input: unknown) => Object.hasOwn(cycleAliases, text(input)) ? cycleAliases[text(input)] : text(input)

type Facts = Pick<Node, "last_seen" | "last_seen_ago" | "online" | "country" | "metrics" | "cpu_name" | "cpu_cores" | "os" |
  "mem_total" | "swap_total" | "disk_total" | "total_rx" | "total_tx" | "month_rx" | "month_tx" | "month_used" |
  "day_used" | "traffic_limit" | "trafficUnlimited" | "price" | "currency" | "billing_cycle" | "expires_at" |
  "expires_in" | "expiryState"> & Partial<Pick<Node, "detailAvailable" | "kernel" | "arch" | "virt" | "traffic_mode">>

function node(sid: string, name: string, sort: number, groups: string[], tags: string[], facts: Facts): Node {
  return {
    id: sid, name, sort, public: true, groups, group: groups[0] ?? "", public_remark: tags.join(" · "),
    arch: "", kernel: "", virt: "", agent_version: "", traffic_mode: "",
    // The public list gives an aggregate daily counter; directional daily values are separate data.
    day_rx: NaN, day_tx: NaN, ...facts,
  }
}

function rawNode(sid: string, row: RecordValue, sort: number, timestamp: number): Node {
  const stat = record(row.stat)
  const cpu = record(stat.cpu)
  const host = record(stat.host)
  const mem = record(stat.mem)
  const ram = record(mem.virtual)
  const swap = record(mem.swap)
  const disk = record(stat.diskSummary)
  const net = record(stat.net)
  const delta = record(net.delta)
  const totals = record(net.total)
  const traffic = record(row.traffic_stats)
  const usage = traffic.readState === "ok" || traffic.readState === undefined ? traffic : {}
  const details = record(row.data)
  const offer = record(row.aff)
  const lastSeen = amount(row.last_online) || 0
  // Some panel versions omit offline on positive samples. status=1 denotes visibility.
  const online = stat.offline === false || (stat.offline !== true && amount(row.sampleUpdatedAt) > 0)
  const days = finiteDays(row.days_until_expiry)
  const expires = date(row.expire_time)
  const expiryState = expires ? (days === null ? undefined : days < 0 ? "expired" : days === 0 ? "today" : "active")
    : days === 999 || row.expire === "永久" ? "permanent" : "unset"
  const amountIn = amount(usage.used_in)
  const amountOut = amount(usage.used_out)
  const groups = unique([text(row.group_name), ...namesOf(row.groups)])
  const platform = text(host.platform) || text(host.os)
  const mode = text(traffic.direction)
  const modes: Record<string, string> = { both: "sum", in: "down", out: "up", max: "max" }
  return node(sid, text(row.name), sort, groups, namesOf(details.tags), {
    last_seen: lastSeen, last_seen_ago: lastSeen && Number.isFinite(timestamp) ? Math.max(0, timestamp - lastSeen) : null,
    country: text(record(details.location).code).toUpperCase(), online,
    os: [platform, text(host.platformVersion)].filter(Boolean).join(" "),
    kernel: text(host.kernelVersion), arch: text(host.kernelArch), virt: text(host.virtualizationSystem),
    cpu_name: text(cpu.model), cpu_cores: amount(cpu.cores),
    mem_total: amount(ram.total), swap_total: amount(swap.total), disk_total: amount(disk.total),
    total_rx: amount(totals.in), total_tx: amount(totals.out),
    month_rx: amountIn, month_tx: amountOut, month_used: amount(usage.used), day_used: amount(usage.today_used),
    traffic_limit: traffic.unlimited === true ? 0 : amount(traffic.limit), traffic_mode: Object.hasOwn(modes, mode) ? modes[mode] : "",
    trafficUnlimited: typeof traffic.unlimited === "boolean" ? traffic.unlimited : undefined,
    price: amount(offer.price) || 0, currency: text(offer.currency), billing_cycle: cycle(offer.cycle),
    expires_at: expires, expires_in: expiryState === "unset" || expiryState === "permanent" ? null : days, expiryState,
    metrics: online ? {
      cpu: percent(cpu.multi, 1), uptime: amount(host.uptime), load: [],
      mem_total: amount(ram.total), mem_used: amount(ram.used), mem_percent: usagePercent(ram.usedPercent, ram.used, ram.total),
      swap_total: amount(swap.total), swap_used: amount(swap.used),
      disk_total: amount(disk.total), disk_used: amount(disk.used), disk_percent: usagePercent(disk.usedPercent, disk.used, disk.total),
      net_rx: amount(delta.in), net_tx: amount(delta.out),
      tcp: NaN, udp: NaN, procs: amount(host.procs),
    } : null,
  })
}

/** Preserve panel order and opaque string SIDs. An invalid entry does not hide its neighbors. */
export function decodeNodes(value: unknown): Node[] {
  if (!isRecord(value) || value.success !== true || !isRecord(value.data)) {
    throw new Error("DStatus 节点列表格式异常")
  }
  const rows = value.data
  const order = Array.isArray(value.order) ? value.order.filter((id): id is string => typeof id === "string") : []
  const nodes: Node[] = []
  for (const sid of new Set([...order, ...Object.keys(rows)])) {
    if (!sid || !Object.hasOwn(rows, sid)) continue
    const row = rows[sid]
    if (!isRecord(row) || !text(row.name) || (row.status !== undefined && row.status !== 1)) continue
    nodes.push(rawNode(sid, row, nodes.length, amount(value.timestamp)))
  }
  return nodes
}

/** The native host has already applied visitor permissions and converted CPU usage to percent. */
export function fromHostNode(view: NodeView, sort: number): Node {
  const groups = unique(view.groups.map((group) => group.name))
  const tags = view.tags.filter((tag) => tag.kind === "normal").map((tag) => tag.name)
  const traffic = view.traffic
  const usage = traffic.availability === "ok" && traffic.readState === "ok" ? traffic : null
  const cap = traffic.availability === "ok" ? traffic : null
  return node(view.sid, view.name, sort, groups, tags, {
    detailAvailable: view.detailAvailability === "ok",
    last_seen: amount(view.lastOnlineAt) || 0, last_seen_ago: view.offlineFor, online: view.online,
    country: view.region.kind === "country" ? text(view.region.code).toUpperCase() : "",
    os: [view.os.platform, view.os.version].filter(Boolean).join(" "),
    cpu_name: text(view.cpu.model), cpu_cores: amount(view.cpu.cores),
    mem_total: amount(view.memory?.total), swap_total: view.swapState === "disabled" ? 0 : amount(view.swap?.total),
    disk_total: amount(view.disk?.total), total_rx: amount(view.net.inTotal), total_tx: amount(view.net.outTotal),
    month_rx: amount(usage?.inUsed), month_tx: amount(usage?.outUsed),
    month_used: amount(usage?.used), day_used: amount(usage?.todayUsed),
    traffic_limit: cap?.unlimited === true ? 0 : amount(cap?.limit), trafficUnlimited: cap?.unlimited ?? undefined,
    price: amount(view.purchase?.price) || 0, currency: text(view.purchase?.currency), billing_cycle: cycle(view.purchase?.cycle),
    expires_at: date(view.expiry.at), expires_in: view.expiry.daysLeft, expiryState: view.expiry.state,
    metrics: view.online ? {
      cpu: percent(view.cpu.usage), uptime: amount(view.uptime), load: view.load ?? [],
      mem_total: amount(view.memory?.total), mem_used: amount(view.memory?.used),
      mem_percent: usagePercent(view.memory?.usage, view.memory?.used, view.memory?.total),
      swap_total: view.swapState === "disabled" ? 0 : amount(view.swap?.total), swap_used: amount(view.swap?.used),
      disk_total: amount(view.disk?.total), disk_used: amount(view.disk?.used),
      disk_percent: usagePercent(view.disk?.usage, view.disk?.used, view.disk?.total),
      net_rx: amount(view.net.inSpeed), net_tx: amount(view.net.outSpeed), tcp: NaN, udp: NaN, procs: NaN,
    } : null,
  })
}

/** Apply the operator’s homepage field switches to a copy; authorized detail views retain their own facts. */
export function projectHomeNode(node: Node, home: ThemeConfig["home"]): Node {
  const { fields } = home
  if (fields.uptime && fields.expireTime && fields.resourceValues && home.tagsVisible) return node
  const result = { ...node }
  if (!home.tagsVisible) result.public_remark = ""
  if (!fields.expireTime) {
    result.expires_at = null
    result.expires_in = null
    result.expiryState = "unset"
  }
  if (!fields.resourceValues) {
    result.cpu_cores = result.mem_total = result.swap_total = result.disk_total = NaN
    result.cpu_name = ""
  }
  if (node.metrics && (!fields.uptime || !fields.resourceValues)) {
    const m = { ...node.metrics }
    if (!fields.uptime) m.uptime = NaN
    if (!fields.resourceValues) {
      m.mem_total = m.mem_used = m.swap_total = m.swap_used = m.disk_total = m.disk_used = NaN
      m.procs = m.tcp = m.udp = NaN
      m.load = []
    }
    result.metrics = m
  }
  return result
}
