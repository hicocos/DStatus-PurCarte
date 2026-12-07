import { useCallback, useMemo, useSyncExternalStore } from "react"
import type { HistoryRange, NetworkQualityBoard, NetworkQualitySlots, NetworkQualityRange, ResourceStore } from "@/dstatus-theme"
import { ApiError, publicGet } from "./api"
import { getHost } from "./host"
import { diskSeries, fleetSeries, resourceSeries, targetSeries, type DiskLine, type Fleet, type Probe } from "./dstatus-history"

type Result<T> = { data: T | null; error: string; pending: boolean; forbidden?: boolean }
const waiting = { data: null, pending: true, error: "" }
const idle = () => () => {}
const reasons = { denied: "当前访客无权查看", locked: "当前套餐未开放", disabled: "站长未启用", unsupported: "当前版本不支持" }

export function useNativeResource<T>(store: ResourceStore<T> | null): Result<T> {
  const subscribe = useCallback((fn: () => void) => store ? store.subscribe(fn) : () => {}, [store])
  const resource = useSyncExternalStore(subscribe, () => store?.get())
  if (!resource) return waiting
  if (resource.availability !== "ok") return { data: null, error: reasons[resource.availability], pending: false }
  return { data: resource.data, error: resource.error?.message || (resource.error ? "读取失败" : ""), pending: resource.phase === "loading" }
}

// One GET and refresh timer per subscribed query. Stop and discard when the last reader leaves.
function query<T>(read: (signal: AbortSignal) => Promise<T>) {
  let state: Result<T> = waiting
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  const listeners = new Set<() => void>()
  async function refresh() {
    if (document.hidden || controller) return
    const current = new AbortController()
    controller = current
    try {
      const data = await read(current.signal)
      if (!current.signal.aborted) state = { data, pending: false, error: "" }
    } catch (error) {
      if (!current.signal.aborted) state = {
        data: null, pending: false, error: error instanceof Error ? error.message : "读取失败",
        forbidden: error instanceof ApiError && [401, 403, 404].includes(error.status),
      }
    } finally {
      if (controller === current) {
        controller = undefined
        listeners.forEach((notify) => notify())
      }
    }
  }
  return {
    get: () => state,
    subscribe(notify: () => void) {
      listeners.add(notify)
      if (listeners.size === 1) {
        void refresh()
        timer = setInterval(refresh, 60_000)
        document.addEventListener("visibilitychange", refresh)
      }
      return () => {
        listeners.delete(notify)
        if (listeners.size) return
        controller?.abort()
        controller = undefined
        clearInterval(timer)
        document.removeEventListener("visibilitychange", refresh)
        state = waiting
      }
    },
  }
}

async function getData(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await publicGet<{ status?: string; success?: boolean; data?: unknown }>(path, signal)
  if (!(response?.success === true || response?.status === "success") || response.data == null) throw new Error("DStatus 未返回所请求的数据")
  return response.data
}

function usePublicQuery<T>(source: ReturnType<typeof query<T>> | null): Result<T> {
  return useSyncExternalStore(source?.subscribe ?? idle, source?.get ?? (() => waiting))
}

const fleets = new Map<NetworkQualityRange, ReturnType<typeof query<Fleet>>>()
function publicFleet(range: NetworkQualityRange) {
  let source = fleets.get(range)
  if (!source) {
    source = query(async (signal) => fleetSeries(await getData(
      `/api/network-quality/nodes-overview?timeRange=${range}&charts=all&series=packetloss,range&maxPoints=240`, signal,
    )))
    fleets.set(range, source)
  }
  return source
}

// Every visible card shares the same SDK board and slot objects. Project them once per update.
const projectedFleets = new WeakMap<NetworkQualitySlots, { board: NetworkQualityBoard; fleet: Fleet }>()
function projectFleet(board: NetworkQualityBoard, slots: NetworkQualitySlots): Fleet {
  const previous = projectedFleets.get(slots)
  if (previous?.board === board) return previous.fleet
  const fleet: Fleet = new Map()
  for (const node of board.nodes) {
    const probes = board.targets.filter(t => node.readings[t.id]).map(target => ({
      id: target.id, name: target.name, loss: node.readings[target.id].lossPct,
      points: slots.slots.map(slot => {
        const reading = slot.readings[node.sid]?.[target.id]
        return { ts: slot.startAt * 1000, latency: reading?.latencyMs ?? null, loss: reading?.lossPct ?? null }
      }),
    }))
    fleet.set(node.sid, probes)
  }
  projectedFleets.set(slots, { board, fleet })
  return fleet
}

export function useFleetHistory(range: NetworkQualityRange, active: boolean): Result<Fleet> {
  const ds = getHost()
  const raw = usePublicQuery(!ds && active ? publicFleet(range) : null)
  const boardStore = useMemo(() => active && ds ? ds.networkQuality.board(range) : null, [active, ds, range])
  const board = useNativeResource(boardStore)
  const end = board.data?.endAt
  const slotsStore = useMemo(() => active && ds && end !== undefined ? ds.networkQuality.slots(range, end) : null, [active, ds, range, end])
  const slots = useNativeResource(slotsStore)
  const fleet = board.data && slots.data && slots.data.endAt === board.data.endAt ? projectFleet(board.data, slots.data) : null
  return ds ? { data: fleet, error: board.error || slots.error, pending: board.pending || slots.pending } : raw
}

export function useNodeNetwork(sid: string, range: NetworkQualityRange, active: boolean): Result<Probe[]> {
  const ds = getHost()
  const raw = usePublicQuery(!ds && active ? publicFleet(range) : null)
  const source = useMemo(() => ds && active ? ds.node(sid).networkQuality.history({ range }) : null, [ds, sid, active, range])
  const native = useNativeResource(source)
  const data = useMemo(() => native.data?.targets.map(t => targetSeries({
    targetId: t.target.id, targetName: t.target.name, metrics: { packetLoss: t.summary.lossPct },
    chartData: { times: native.data!.t, latencies: t.latencyMs, packetLoss: t.successPct.map(v => v === null ? null : 100 - v),
      minLatencies: t.minLatencyMs, maxLatencies: t.maxLatencyMs },
  })!) ?? null, [native.data])
  if (ds) return { ...native, data }
  return { ...raw, data: raw.data ? raw.data.get(sid) ?? [] : null }
}

export function usePublicResources(sid: string, range: HistoryRange, active: boolean) {
  const remote = useMemo(() => active ? query(async signal => resourceSeries(await getData(
    `/api/stats/${encodeURIComponent(sid)}/bandwidth/history?range=${range}&fields=cpu,mem,swap,ibw,obw`, signal,
  ))) : null, [sid, range, active])
  return usePublicQuery(remote)
}

export function useHostResources(sid: string, range: HistoryRange, active: boolean) {
  const ds = getHost()
  const load = useNativeResource(useMemo(() => ds && active ? ds.node(sid).history(range, "load") : null, [ds, sid, range, active]))
  const speed = useNativeResource(useMemo(() => ds && active ? ds.node(sid).history(range, "speed") : null, [ds, sid, range, active]))
  const loads = useMemo(() => load.data ? resourceSeries({ timestamps: load.data.t, cpu: load.data.cpu, mem: load.data.memory, swap: load.data.swap }) : null, [load.data])
  const rates = useMemo(() => speed.data ? resourceSeries({ timestamps: speed.data.t, ibw: speed.data.inSpeed, obw: speed.data.outSpeed }) : null, [speed.data])
  return { load: { ...load, data: loads }, speed: { ...speed, data: rates } }
}

export function useDisks(sid: string, range: "7d" | "30d" | "90d", active: boolean): Result<DiskLine[]> {
  const ds = getHost()
  const remote = useMemo(() => active && !ds ? query(async signal => diskSeries(await getData(
    `/stats/${encodeURIComponent(sid)}/disk-history?range=${range}`, signal,
  ))) : null, [ds, sid, range, active])
  const raw = usePublicQuery(remote)
  const store = useMemo(() => active && ds ? ds.node(sid).diskHistory(range) : null, [active, ds, sid, range])
  const result = useNativeResource(store)
  const data = useMemo(() => result.data?.series.map(d => ({ id: d.mount, name: d.mount, rows: result.data!.t.map((ts, i) => {
    const usage = d.usage[i]
    return typeof usage === "number" ? { ts, usage } : { ts }
  }) })) ?? null, [result.data])
  return ds ? { ...result, data } : raw
}
