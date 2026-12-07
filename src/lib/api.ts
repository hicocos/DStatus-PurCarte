import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { getHost } from "./host.ts"
import { decodeNodes, fromHostNode, type Node } from "./nodes.ts"

export type { Node, Metrics } from "./nodes.ts"

export function groupsOf(nodes: Pick<Node, "group" | "groups">[]): string[] {
  return [...new Set(nodes.flatMap((node) => node.groups ?? (node.group ? [node.group] : [])))]
}

export class ApiError extends Error {
  status: number
  retryAfter: number
  constructor(status: number, message: string, retryAfter = 0) {
    super(message)
    this.status = status
    this.retryAfter = retryAfter
  }
}

const messages: Record<number, string> = {
  401: "此 DStatus 面板需要访问口令",
  403: "当前访客无权查看此数据，或面板尚未开放此功能",
  404: "数据不存在或对访客不可见",
  429: "请求过于频繁，稍后重试",
}

export async function publicGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (getHost()) throw new Error("原生主题的数据由 DStatus 访客 SDK 提供")
  if (!path.startsWith("/api/") && !path.startsWith("/stats/")) throw new Error("无效的 DStatus 公开接口路径")
  const timeout = AbortSignal.timeout(15_000)
  try {
    const response = await fetch(path, {
      headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit",
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (!response.ok) {
      const retry = response.headers.get("Retry-After")
      const wait = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : retry ? Date.parse(retry) - Date.now() : 0
      throw new ApiError(response.status, messages[response.status] ?? `DStatus 暂时无法提供数据（HTTP ${response.status}）`,
        Number.isFinite(wait) ? Math.max(0, Math.min(wait, 2_147_000_000)) : 0)
    }
    const data = await response.json()
    if (data?.success === false || data?.status === "error") throw new ApiError(response.status, "DStatus 暂时无法提供这项数据")
    return data as T
  } catch (err) {
    if (err instanceof ApiError || signal?.aborted) throw err
    if (err instanceof SyntaxError) throw new ApiError(200, "收到的不是 DStatus JSON 数据")
    throw new ApiError(0, "网络连接失败，稍后再试")
  }
}

export function api<T>(path: string, signal?: AbortSignal): Promise<T> {
  return publicGet<T>(`/api${path}`, signal)
}

const historyQueue: (() => void)[] = []
let historyRunning = 0
function pumpHistory() {
  while (historyRunning < 2 && historyQueue.length) {
    historyRunning++
    historyQueue.shift()!()
  }
}

/** Foreground charts take precedence over background requests for card sparklines. */
export function history<T>(path: string, priority = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      api<T>(path).then(resolve, reject).finally(() => {
        historyRunning--
        pumpHistory()
      })
    }
    if (priority) historyQueue.unshift(run)
    else historyQueue.push(run)
    pumpHistory()
  })
}

export const SPEED_WINDOW = 10 * 60_000
type Speeds = Map<string, { rx: number; tx: number }>
export const speedHistory: { at: number; speeds: Speeds }[] = []

export function sample(nodes: Node[], at = Date.now()) {
  const speeds: Speeds = new Map()
  for (const n of nodes) {
    if (n.online && n.metrics && Number.isFinite(n.metrics.net_rx) && Number.isFinite(n.metrics.net_tx)) {
      speeds.set(n.id, { rx: n.metrics.net_rx, tx: n.metrics.net_tx })
    }
  }
  const last = speedHistory.at(-1)
  if (last && last.at === at) last.speeds = speeds
  else if (!last || last.at < at) speedHistory.push({ at, speeds })
  while (speedHistory.length && speedHistory[0].at < at - SPEED_WINDOW) speedHistory.shift()
}

export function throughput(ids: Iterable<string>): { at: number; rx: number; tx: number }[] {
  const wanted = [...ids]
  return speedHistory.flatMap(({ at, speeds }) => {
    let rx = 0, tx = 0, present = false
    for (const id of wanted) {
      const speed = speeds.get(id)
      if (speed) {
        rx += speed.rx
        tx += speed.tx
        present = true
      }
    }
    return present ? [{ at, rx, tx }] : []
  })
}

function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) &&
    equal((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
}

export function reuseNodes(previous: Map<string, Node>, next: Node[]): Node[] {
  return next.map((node) => {
    const old = previous.get(node.id)
    return old && equal(old, node) ? old : node
  })
}

type LiveState = { nodes: Node[] | null; error: string | null; closed: boolean }
const initial: LiveState = { nodes: null, error: null, closed: false }
const INTERVAL = 5000

/** Poll only on the standalone site. The native host owns all transport and authorization. */
export function subscribeRestNodes(publish: (state: LiveState) => void) {
  let latest: Node[] | null = null
  let closed = false
  let failures = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let request: AbortController | undefined
  let nextAt = 0
  let disposed = false

  const schedule = () => {
    clearTimeout(timer)
    if (!disposed && !document.hidden && !request) timer = setTimeout(read, Math.max(0, nextAt - Date.now()))
  }
  const read = async () => {
    const controller = new AbortController()
    request = controller
    nextAt = Date.now() + INTERVAL
    try {
      const data = await api<unknown>("/allnode_status", controller.signal)
      if (controller.signal.aborted || disposed) return
      const previous = new Map(latest?.map((node) => [node.id, node]))
      latest = reuseNodes(previous, decodeNodes(data))
      sample(latest)
      failures = 0
      closed = false
      publish({ nodes: latest, error: null, closed })
    } catch (err) {
      if (controller.signal.aborted || disposed) return
      if (err instanceof ApiError && [401, 403, 404].includes(err.status)) {
        closed = true
        latest = null
        speedHistory.length = 0
      }
      const message = err instanceof Error ? err.message : "读取节点失败"
      publish({ nodes: latest, error: latest !== null ? `${message}，当前显示上次更新的数据` : message, closed })
      failures++
      const backoff = Math.min(60000, INTERVAL * 2 ** Math.min(4, failures - 1))
      nextAt = Date.now() + Math.max(backoff, err instanceof ApiError ? err.retryAfter : 0)
    } finally {
      if (request === controller) request = undefined
      schedule()
    }
  }
  const visibility = () => {
    if (document.hidden) {
      clearTimeout(timer)
      request?.abort()
    } else schedule()
  }
  document.addEventListener("visibilitychange", visibility)
  schedule()
  return () => {
    disposed = true
    clearTimeout(timer)
    request?.abort()
    document.removeEventListener("visibilitychange", visibility)
  }
}

export function useNodes(): LiveState {
  const [state, setState] = useState(initial)
  useEffect(() => {
    const host = getHost()
    if (!host) return subscribeRestNodes(setState)
    const mapped = new WeakMap<object, Node>()
    return host.nodes.subscribe((resource) => {
      if (resource.availability !== "ok" || !resource.data) {
        speedHistory.length = 0
        const closed = resource.availability !== "ok"
        setState({ nodes: null, closed, error: resource.error ? (resource.error.message || "暂时无法读取节点列表") : closed ? "当前访客无法查看节点列表" : null })
        return
      }
      const nodes = resource.data.list.map((view, index) => {
        const old = mapped.get(view)
        if (old?.sort === index) return old
        const node = fromHostNode(view, index)
        mapped.set(view, node)
        return node
      })
      if (resource.freshness === "live") sample(nodes, resource.data.timestamp * 1000)
      setState({ nodes, closed: false, error: (resource.error && (resource.error.message || "暂时无法更新节点列表")) ||
        (resource.freshness === "stale" ? "实时连接中断，当前显示上次更新的数据" : null) })
    })
  }, [])
  return state
}

type DetailState = { node: Node | null; pending: boolean; error: string | null }
const emptyDetail: DetailState = { node: null, pending: false, error: null }

/** A link may grant access to one node which is absent from the homepage collection. */
export function useDetailNode(sid: string | null): DetailState {
  const host = getHost()
  const store = useMemo(() => host && sid ? host.node(sid).view : null, [host, sid])
  const subscribe = useCallback((notify: () => void) => store?.subscribe(notify) ?? (() => {}), [store])
  const snapshot = useCallback(() => store?.get() ?? null, [store])
  const resource = useSyncExternalStore(subscribe, snapshot, snapshot)
  return useMemo(() => {
    if (!resource || !sid) return emptyDetail
    const available = resource.availability === "ok" && (!resource.data || resource.data.detailAvailability === "ok")
    const view = available && resource.data?.sid === sid ? resource.data : null
    return {
      node: view ? fromHostNode(view, 0) : null,
      pending: available && !view && !resource.error && resource.phase === "loading",
      error: (resource.error && (resource.error.message || "暂时无法读取此节点")) || (!available ? "节点未公开或无权查看详情" :
        resource.freshness === "stale" && view ? "节点数据暂未更新" : null),
    }
  }, [resource, sid])
}
