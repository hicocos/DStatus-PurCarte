import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { PingConfig, PingSummaryLines, probeLines, useNodePing } from "./CardPing"
import { LatencyChart, type PingRow } from "./detail/LatencyChart"
import { ResourceCharts, ResourceSkeleton } from "./detail/ResourceCharts"
import { PALETTE, Placeholder, RING, Swatch, useNarrow } from "./detail/chart"
import type { Node } from "@/lib/api"
import { fromHostNode } from "@/lib/nodes"
import type { Rates } from "@/lib/cost"
import { RESOURCE_RANGES, NETWORK_RANGES, type Probe } from "@/lib/dstatus-history"
import { useDisks, useNativeResource, useNodeNetwork, useHostResources, usePublicResources } from "@/lib/dstatus-history-hooks"
import { getHost } from "@/lib/host"
import { bytes, cpuName, cycle, despike, money, osName, rollingMean, withGaps } from "@/lib/format"

const TABS = [{ key: "resources", label: "资源" }, { key: "latency", label: "网络延迟" }] as const
type Tab = typeof TABS[number]["key"]
type Props = { node: Node; price: boolean; historyDays?: number; rates?: Rates; primary?: "CNY" | "USD"; tab?: Tab; onTab?: (tab: Tab) => void }
const HEIGHT = "h-[clamp(18rem,45svh,28rem)]"

function Fact({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-4 border-b border-dashed border-border/80 py-2.5 last:border-b-0">
      <dt className="font-serif-ink shrink-0 text-xs tracking-wide text-muted-foreground">{label}</dt>
      <dd className="tnum min-w-0 text-right text-[13px] break-words">{value}</dd>
    </div>
  )
}

/**
 * A fact's parts joined by " · ", each kept whole: a narrow column breaks
 * between them, never inside one -- not "TCP 15 · UDP" over "4", nor a kernel
 * name split at its hyphen. Null when every part is empty.
 */
function parts(...items: (string | undefined | null)[]): React.ReactNode {
  const kept = items.filter((s): s is string => !!s)
  if (!kept.length) return null
  return kept.map((s, i) => (
    <span key={i}>
      {i > 0 && " · "}
      <span className="whitespace-nowrap">{s}</span>
    </span>
  ))
}

/** A column of facts under a classical serif heading with a slender cinnabar rule. */
function Facts({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-1.5 flex items-center gap-2 text-xs font-medium text-foreground/85">
        <span className="h-3 w-[2px] rounded-full bg-marker/75" aria-hidden />
        <span className="font-serif-ink tracking-[0.18em]">{title}</span>
      </h3>
      <dl>{children}</dl>
    </section>
  )
}


function NetworkChart({ probes, hours, end, width, narrow, smooth, zoomSlot }: {
  probes: Probe[]; hours: number; end: number; width: number; narrow: boolean; smooth: boolean; zoomSlot: HTMLElement | null
}) {
  const [hidden, setHidden] = useState<string[]>([])
  const window = useMemo<[number, number]>(() => [end - hours * 3600000, end], [end, hours])
  const visible = probes.filter(p => !hidden.includes(p.id))
  const style = useCallback((id: string) => PALETTE[probes.findIndex(p => p.id === id) % PALETTE.length], [probes])
  const rows = useMemo(() => {
    const byTime = new Map<number, PingRow>()
    for (const probe of probes) {
      const points = withGaps(probe.points).map(p => "latency" in p ? p : { ts: p.ts, loss: null, latency: null, band: undefined })
      const vals = points.map(p => p.latency)
      const filtered = despike(vals)
      const trend = rollingMean(filtered, Math.max(5, Math.round(vals.length / 30)) | 1)
      points.forEach((p, i) => {
        const row: PingRow = byTime.get(p.ts) ?? { ts: p.ts }
        row[`t${probe.id}`] = p.latency
        row[`s${probe.id}`] = filtered[i]
        row[`m${probe.id}`] = trend[i]
        if (p.loss !== null) row[`l${probe.id}`] = p.loss
        row[`b${probe.id}`] = p.band ?? null
        byTime.set(p.ts, row)
      })
    }
    return [...byTime.values()].sort((a,b) => a.ts-b.ts)
  }, [probes])
  if (!probes.some(p => p.points.some(s => s.latency !== null || s.loss !== null))) return <Placeholder className={HEIGHT}>这段时间没有网络质量记录</Placeholder>
  return <div className="space-y-3">
    <div className={`rounded-[6px] border bg-background p-3.5 sm:p-4 ${HEIGHT}`}>
      {visible.length ? <LatencyChart rows={rows} window={window} plot={width} narrow={narrow}
        probes={visible} order={visible.map(p => p.id)} style={style} spread={false} smooth={smooth} hours={hours} controls={zoomSlot} />
        : <Placeholder>选择下方线路查看延迟</Placeholder>}
    </div>
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {probes.map(p => <button key={p.id} type="button" aria-pressed={!hidden.includes(p.id)}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-[5px] border px-2.5 text-xs sm:min-h-7 ${RING} ${hidden.includes(p.id) ? "opacity-40" : ""}`}
        onClick={() => setHidden(all => all.includes(p.id) ? all.filter(id => id !== p.id) : [...all,p.id])}>
        <Swatch color={style(p.id).stroke} />{p.name}
        {p.loss !== null && <span className="tnum text-muted-foreground">丢 {Number(p.loss.toFixed(2))}%</span>}
      </button>)}
    </div>
  </div>
}

export function NodeDetail(props: Props) {
  const ds = getHost()
  const sid = props.node.id
  const handle = useMemo(() => ds && props.node.detailAvailable !== false ? ds.node(sid).detail : null, [ds, sid, props.node.detailAvailable])
  const access = useNativeResource(handle)
  // The resources tab reads this same request. Its 401/403/404 also closes a directly linked latency tab.
  const [resourceHours, setResourceHours] = useState(1)
  const resourceRange = RESOURCE_RANGES.find(r => r.hours === resourceHours) ?? RESOURCE_RANGES[1]
  const standalone = usePublicResources(sid, resourceRange.value, !ds && props.node.detailAvailable !== false)
  if (!ds && props.node.detailAvailable !== false && (standalone.pending || standalone.forbidden)) {
    return standalone.pending ? <ResourceSkeleton /> : <Placeholder>{standalone.error || "访客无法查看节点详情"}</Placeholder>
  }
  if (props.node.detailAvailable === false || (ds && access.error && !access.data)) return <Placeholder>{access.error || "访客无法查看节点详情"}</Placeholder>
  if (ds && !access.data) return access.pending ? <ResourceSkeleton /> : <Placeholder>暂无节点详情</Placeholder>
  const node = access.data ? fromHostNode(access.data.view, props.node.sort) : props.node
  const detailed = access.data && node.metrics ? { ...node, metrics: { ...node.metrics,
    tcp: access.data.connections.tcp ?? NaN, udp: access.data.connections.udp ?? NaN,
  } } : node
  return <DetailBody key={sid} {...props} node={detailed} resourceHours={resourceHours} setResourceHours={setResourceHours} standalone={standalone} />
}

function DetailBody({ node, price, tab: controlled, onTab, resourceHours, setResourceHours, standalone }: Props & {
  resourceHours: number; setResourceHours: (hours: number) => void; standalone: ReturnType<typeof usePublicResources>
}) {
  const settings = useContext(PingConfig)
  const ds = getHost()
  const site = useNativeResource(ds?.configuration ?? null)
  const policy = ds ? (site.data ?? ds.config).nodePage.tabs : null
  const toSdk = (k: Tab) => k === "resources" ? "overview" : "network-quality"
  const allows = (k: Tab) => policy ? policy.some(t => t.id === toSdk(k) && t.availability === "ok") : k === "resources" || settings.show
  const tabs = TABS.filter(t => allows(t.key) && (!policy || policy.some(p => p.id === toSdk(t.key) && p.visible)))
  const links = (policy ?? []).filter(p => p.visible && p.availability === "ok" && (p.id === "ip-info" || p.id === "mtr-monitor"))
  const [local, setLocal] = useState<Tab>("resources")
  const tab = controlled ?? local
  const allowed = allows(tab)
  const setTab = (next: Tab) => { setLocal(next); onTab?.(next) }
  const [networkHours, setNetworkHours] = useState(1)
  const resource = RESOURCE_RANGES.find(r => r.hours === resourceHours) ?? RESOURCE_RANGES[1]
  const network = NETWORK_RANGES.find(r => r.hours === networkHours) ?? NETWORK_RANGES[0]
  const ranges = tab === "resources" ? RESOURCE_RANGES : NETWORK_RANGES
  const hours = tab === "resources" ? resource.hours : network.hours
  const narrow = useNarrow()
  const area = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    if (!area.current) return
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    watch.observe(area.current)
    return () => watch.disconnect()
  }, [])
  const [smooth, setSmooth] = useState(false)
  const [zoomSlot, setZoomSlot] = useState<HTMLElement | null>(null)
  const native = useHostResources(node.id, resource.value, allowed && tab === "resources")
  const live = ds ? native : { load: standalone, speed: standalone }
  const diskRange = resource.hours <= 168 ? "7d" : resource.hours <= 720 ? "30d" : "90d"
  const disks = useDisks(node.id, diskRange, allowed && tab === "resources")
  const ping = useNodeNetwork(node.id, network.value, allowed && tab === "latency")
  const card = useNodePing(node.id, settings.hours, allows("latency") && settings.show && allowed && tab === "resources")
  // Keep offline time visible without moving the chart on every live resource update.
  const chartEnd = Math.ceil(Date.now() / 15000) * 15000
  const window = useMemo<[number, number]>(() => [chartEnd - hours*3600000, chartEnd], [chartEnd, hours])
  const m = node.metrics
  const quantity = (n: number) => Number.isFinite(n) ? bytes(n) : null
  const lines = probeLines(card?.data, settings.probes, settings.hours)
  const expiry = node.expiryState === "permanent" ? "永久" : node.expires_at
  return <div className="space-y-5">
    <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
      <Facts title="机器">
        <Fact label="系统" value={parts(osName(node.os), node.kernel)} />
        <Fact label="CPU" value={parts(cpuName(node.cpu_name), node.cpu_cores > 0 ? `${node.cpu_cores} 核` : null)} />
        <Fact label="内存 / 硬盘" value={parts(node.mem_total > 0 ? `内存 ${bytes(node.mem_total)}` : null, node.disk_total > 0 ? `硬盘 ${bytes(node.disk_total)}` : null)} />
        <Fact label="架构" value={parts(node.arch, node.virt === "none" ? null : node.virt)} />
        <Fact label="负载" value={m?.load.length && m.load.every(Number.isFinite) ? m.load.map(v => v.toFixed(2)).join(" · ") : null} />
        <Fact label="连接" value={m ? parts(Number.isFinite(m.tcp) ? `TCP ${m.tcp}` : null, Number.isFinite(m.udp) ? `UDP ${m.udp}` : null) : null} />
      </Facts>
      <div className="min-w-0 space-y-6 md:border-l md:border-border/75 md:pl-10">
        <Facts title="流量">
          <Fact label="今日流量" value={node.day_used !== undefined ? quantity(node.day_used) : null} />
          <Fact label="本期流量" value={parts(node.month_used !== undefined ? quantity(node.month_used) : null,
            node.trafficUnlimited === true ? "不限量" : node.traffic_limit > 0 ? `配额 ${bytes(node.traffic_limit)}` : null)} />
          <Fact label="累计流量" value={parts(Number.isFinite(node.total_rx) ? `↓ ${bytes(node.total_rx)}` : null, Number.isFinite(node.total_tx) ? `↑ ${bytes(node.total_tx)}` : null)} />
          <Fact label="延迟" value={lines.length ? <PingSummaryLines lines={lines} onClick={() => setTab("latency")} /> : null} />
        </Facts>
        {(expiry || (price && node.price > 0)) && <Facts title="到期与价格">
          <Fact label="到期" value={expiry} />
          <Fact label="购买参考价" value={price && node.price > 0 ? parts(money(node.price,node.currency), cycle(node.billing_cycle)) : null} />
        </Facts>}
      </div>
    </div>
    <hr className="ink-divider" />
      <div ref={area} id="node-charts" className="space-y-3.5 scroll-mt-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border/80">
          {/* Classical serif tab bar with cinnabar active rule */}
          <div
            role="tablist"
            aria-label="图表"
            className="flex gap-6"
            onKeyDown={(e) => {
              const at = tabs.findIndex((t) => t.key === tab)
              if (!tabs.length) return
              const to =
                e.key === "ArrowRight" ? (at + 1) % tabs.length
                : e.key === "ArrowLeft" ? (at + tabs.length - 1) % tabs.length
                : e.key === "Home" ? 0
                : e.key === "End" ? tabs.length - 1
                : -1
              if (to < 0) return
              e.preventDefault()
              setTab(tabs[to].key)
              document.getElementById(`node-tab-${tabs[to].key}`)?.focus({ preventScroll: true })
            }}
          >
            {tabs.map((t) => (
              <button
                key={t.key}
                id={`node-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                aria-controls="node-tabpanel"
                tabIndex={tab === t.key ? 0 : -1}
                onClick={() => setTab(t.key)}
                className={`font-serif-ink -mb-px inline-flex min-h-9 cursor-pointer items-center border-b-2 px-0.5 text-sm tracking-wider transition-colors sm:min-h-8 ${RING} ${
                  tab === t.key
                    ? "border-marker font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
            {links.map(link => {
              const href = new URL(ds!.router.href("node", {sid:node.id, tab:link.id}), location.href)
              href.searchParams.set("ds_theme", "off")
              return <a key={link.id} href={href.href} className={`font-serif-ink inline-flex items-center text-sm text-muted-foreground hover:text-foreground ${RING}`}>{link.label}</a>
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-1.5">
            {/* Seven equal columns on a phone; classical square-rounded ink tabs above. */}
            <div role="group" aria-label="时间范围" className="grid w-full grid-cols-7 gap-0.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-1">
              {ranges.map((r) => (
                <button
                  key={r.hours}
                  type="button"
                  aria-pressed={hours === r.hours}
                  disabled={!allowed}
                  onClick={() => (tab === "resources" ? setResourceHours : setNetworkHours)(r.hours)}
                  className={`inline-flex min-h-9 cursor-pointer items-center justify-center rounded-[5px] px-0 text-xs whitespace-nowrap transition-colors sm:min-h-6 sm:px-2.5 ${RING} ${
                    hours === r.hours
                      ? "bg-secondary font-medium text-foreground ring-1 ring-foreground/25"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            {tab === "latency" && (
              <button
                type="button"
                role="switch"
                aria-checked={smooth}
                onClick={() => setSmooth((s) => !s)}
                data-tip="滤掉偶发的单点尖峰"
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[5px] px-1 text-xs text-muted-foreground hover:text-foreground sm:min-h-6 ${RING}`}
              >
                <span
                  aria-hidden
                  className={`relative h-4 w-7 rounded-full transition-colors ${smooth ? "bg-marker" : "bg-muted ring-1 ring-border ring-inset"}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 size-3 rounded-full shadow-sm transition-transform ${
                      smooth ? "translate-x-3 bg-card" : "bg-muted-foreground/70"
                    }`}
                  />
                </span>
                <span className="font-serif-ink tracking-wide">削峰</span>
              </button>
            )}
            {tab === "latency" && <span ref={setZoomSlot} className="contents" />}
          </div>
        </div>
      </div>


    <div id="node-tabpanel" role="tabpanel" aria-labelledby={`node-tab-${tab}`}>
      {!allowed ? <Placeholder>该页签未对访客开放</Placeholder> : tab === "resources" ? <ResourceCharts window={window} hours={hours} width={width / (width >= 850 ? 2 : 1) - 64}
        narrow={narrow} load={live.load} speed={live.speed} disk={disks} />
        : ping.error && !ping.data ? <Placeholder tone="error">{ping.error}</Placeholder>
        : !ping.data ? <Placeholder>{ping.pending ? "正在读取网络质量…" : "暂无网络质量数据"}</Placeholder>
        : <NetworkChart key={network.value} probes={ping.data} hours={hours} end={chartEnd} width={width - 96} narrow={narrow} smooth={smooth} zoomSlot={zoomSlot} />}
    </div>
  </div>
}
