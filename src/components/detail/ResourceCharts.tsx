import { useMemo, useState } from "react"
import { ChartLeafSkeleton } from "@/components/DetailSkeleton"
import { clockFor, rate, withGaps } from "@/lib/format"
import type { DiskLine, MetricPoint } from "@/lib/dstatus-history"
import { axisWidth, niceAxis, Panel, Placeholder, ReadoutLine, timeAxis } from "./chart"
import { Plot, type Row, type Series } from "./Plot"

export const RESOURCE_GRID = "grid gap-5 sm:gap-6 lg:grid-cols-2"
export function ResourceSkeleton() {
  return <div className={RESOURCE_GRID} aria-busy>{["CPU", "内存", "网络"].map(n =>
    <ChartLeafSkeleton key={n} height="h-40" titleW="w-24" />)}</div>
}
type Key = { key: string; label: string; color: string }
const fields = {
  cpu: [{ key: "cpu", label: "CPU", color: "var(--color-chart-1)" }],
  memory: [{ key: "mem", label: "内存", color: "var(--color-chart-1)" }, { key: "swap", label: "Swap", color: "var(--color-chart-3)" }],
  speed: [{ key: "ibw", label: "下行", color: "var(--color-rx)" }, { key: "obw", label: "上行", color: "var(--color-tx)" }],
  disk: [{ key: "usage", label: "使用率", color: "var(--color-chart-4)" }],
}
type ChartProps = { window: [number, number]; hours: number; width: number; narrow: boolean }
function MetricChart({ title, rows, lines, isSpeed, window, hours, width, narrow }: ChartProps & {
  title: string; rows: Row[]; lines: Key[]; isSpeed?: boolean
}) {
  const [hover, setHover] = useState<Row | null>(null)
  const format = isSpeed ? rate : (v: number) => `${Number(v.toFixed(1))}%`
  const visible = useMemo(() => {
    const inRange = rows.filter(r => r.ts >= window[0] && r.ts <= window[1])
    return withGaps(inRange) as Row[]
  }, [rows, window])
  const actual = lines.filter(l => visible.some(row => typeof row[l.key] === "number"))
  if (!actual.length) return null
  const highest = (key: string) => visible.reduce((n, r) => typeof r[key] === "number" ? Math.max(n, r[key] as number) : n, 0)
  const upper = isSpeed ? Math.max(1, ...actual.map(l => highest(l.key))) : 100
  const scale = niceAxis(0, upper)
  const series: Series[] = actual.map((l, i) => ({ kind: lines.length === 1 ? "area" : "line", key: l.key,
    stroke: l.color, fillOpacity: 0.14, dash: i ? "4 2" : undefined, solo: true }))
  const marked = visible.map((row, i) => {
    const solo: Record<string, boolean> = {}
    for (const line of actual) {
      solo[line.key] = typeof row[line.key] === "number" && typeof visible[i-1]?.[line.key] !== "number" && typeof visible[i+1]?.[line.key] !== "number"
    }
    return { ...row, solo }
  })
  const text = (r: Row) => actual.map(l => `${l.label} ${typeof r[l.key] === "number" ? format(r[l.key] as number) : "—"}`).join(" · ")
  return <Panel title={title} keys={actual.length > 1 ? actual : undefined} readout={hover && <ReadoutLine row={hover} clock={clockFor(hours)} text={text} />}>
    <Plot rows={marked} time={timeAxis(window[0], window[1], hours, width)} value={{ ...scale, width: axisWidth(narrow), format }}
      series={series} sync={narrow ? undefined : "node-resources"} onActive={setHover} focusable label={title} />
  </Panel>
}

type Response<T> = { data: T | null; pending: boolean; error: string }
export function ResourceCharts(props: ChartProps & {
  load: Response<MetricPoint[]>; speed: Response<MetricPoint[]>; disk: Response<DiskLine[]>
}) {
  const { load, speed, disk, ...chart } = props
  const errors = [...new Set([load.error, speed.error, disk.error].filter(Boolean))]
  const hasResources = [load.data, speed.data].some(rows => rows?.some(row => Object.keys(row).length > 1))
  return <div className="space-y-4">
    {errors.map(error => <p key={error} role="status" className="text-sm text-muted-foreground">{error}</p>)}
    {(load.pending || speed.pending) && !load.data && !speed.data ? <ResourceSkeleton /> : null}
    <div className={RESOURCE_GRID}>
      <MetricChart {...chart} title="CPU 使用率" rows={load.data ?? []} lines={fields.cpu} />
      <MetricChart {...chart} title="内存使用率" rows={load.data ?? []} lines={fields.memory} />
      <MetricChart {...chart} title="网络速率" rows={speed.data ?? []} lines={fields.speed} isSpeed />
      {(disk.data ?? []).map(d => <MetricChart key={d.id} {...chart} title={`硬盘 · ${d.name}`} rows={d.rows} lines={fields.disk} />)}
    </div>
    {!hasResources && !load.pending && !speed.pending && !disk.pending && !disk.data?.some(d => d.rows.some(r => r.usage !== undefined && r.ts >= chart.window[0] && r.ts <= chart.window[1])) && !errors.length
      ? <Placeholder>这段时间没有历史数据</Placeholder> : null}
  </div>
}
