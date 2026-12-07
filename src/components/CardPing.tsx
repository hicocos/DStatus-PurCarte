import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from "react"

import { blockTier, MID_MS, SLOW_MS } from "@/lib/latency"
import { useFleetHistory } from "@/lib/dstatus-history-hooks"
import { NETWORK_RANGES, type Probe } from "@/lib/dstatus-history"
import { cn } from "@/lib/utils"

export type PingSettings = { show: boolean; probes: string; hours: number; latencyVisible?: boolean; lossVisible?: boolean }
export const PingConfig = createContext<PingSettings>({ show: false, probes: "", hours: 1 })
export type ProbeLine = { id: string; name: string; latest: number | null | undefined; loss: number | null; slots: (number | null | undefined)[]; start: number; typical: number | null }
const SLOTS = 30
const asRange = (hours: number) => NETWORK_RANGES.find(r => r.hours === hours)?.value ?? "1h"
const CARRIERS = [/电信|telecom|\bct\b|chinanet/i, /联通|unicom|\bcu\b/i, /移动|mobile|\bcm\b|cmcc/i]

function selected(probes: Probe[], wanted: string) {
  const names = wanted.split(/[,，\n]/).map(s => s.trim()).filter(Boolean)
  const chosen = names.length ? names.map(n => probes.find(p => p.name.includes(n)))
    : CARRIERS.map(re => probes.find(p => re.test(p.name)))
  const found = [...new Set(chosen.filter((p): p is Probe => p !== undefined))]
  return names.length || found.length ? found : probes.slice(0, 3)
}
function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
function result(p: Probe["points"][number] | undefined, showLoss = true) {
  return p?.latency ?? (showLoss && p?.loss === 100 ? null : undefined)
}

export function useNodePing(id: string, hours: number, active: boolean) {
  const fleet = useFleetHistory(asRange(hours), active)
  if (!fleet.data && !fleet.error) return undefined
  return { data: fleet.data?.get(id), failed: !!fleet.error }
}
export function probeLines(probes: Probe[] | undefined, wanted: string, hours: number, visibility: Pick<PingSettings, "latencyVisible" | "lossVisible"> = {}): ProbeLine[] {
  const end = Date.now()
  const start = end - hours * 3600000
  if (visibility.latencyVisible === false && visibility.lossVisible === false) return []
  return selected(probes ?? [], wanted).map(p => {
    const buckets: (number | null | undefined)[][] = Array.from({ length: SLOTS }, () => [])
    const points = p.points.filter(s => s.ts >= start && s.ts <= end)
    for (const sample of points) {
      const i = Math.min(SLOTS - 1, Math.floor((sample.ts - start) / (end - start) * SLOTS))
      if (visibility.latencyVisible !== false) buckets[i].push(result(sample, visibility.lossVisible !== false))
    }
    return { id: p.id, name: p.name, latest: visibility.latencyVisible === false ? undefined : result(points.at(-1), visibility.lossVisible !== false), loss: visibility.lossVisible === false ? null : p.loss, start: start / 1000,
      typical: visibility.latencyVisible === false ? null : median(points.flatMap(s => s.latency === null ? [] : [s.latency])),
      slots: buckets.map(b => median(b.filter((v): v is number => typeof v === "number")) ?? (b.includes(null) ? null : undefined)) }
  })
}
export function usePingRanks(ids: string[], active: boolean, settings: PingSettings): ReadonlyMap<string, number | null> {
  const fleet = useFleetHistory(asRange(settings.hours), active && settings.show && ids.length > 0)
  return useMemo(() => {
    const ranks = new Map<string, number>()
    if (!active || !settings.show || settings.latencyVisible === false || !fleet.data) return ranks
    for (const id of ids) {
      const values = selected(fleet.data.get(id) ?? [], settings.probes).map(p => result(p.points.at(-1), settings.lossVisible !== false))
      const answered = values.filter((v): v is number => typeof v === "number")
      const timeouts = values.filter(v => v === null).length
      if (answered.length) ranks.set(id, answered.reduce((a,b) => a+b, 0) / answered.length + timeouts * 10000)
      else if (timeouts) ranks.set(id, Infinity)
    }
    return ranks
  }, [fleet.data, ids, active, settings])
}
export type CarrierSummary = { name: string; medianMs: number | null; medianLoss: number | null; lossOnly: boolean; samples: number }
export function useFleetPingSummary(ids: string[], active: boolean): CarrierSummary[] {
  const settings = useContext(PingConfig)
  const fleet = useFleetHistory(asRange(settings.hours), active && settings.show && ids.length > 0)
  return useMemo(() => {
    const buckets = new Map<string, (number | null)[]>()
    const lossOnly = settings.latencyVisible === false
    if (!active || !settings.show || (lossOnly && settings.lossVisible === false) || !fleet.data) return []
    for (const id of ids) {
      for (const p of selected(fleet.data.get(id) ?? [], settings.probes)) {
        const value = lossOnly ? p.loss ?? undefined : result(p.points.at(-1), settings.lossVisible !== false)
        if (value === undefined) continue
        const values = buckets.get(p.name) ?? []
        values.push(value)
        buckets.set(p.name, values)
      }
    }
    return [...buckets].slice(0, 3).map(([name, values]) => ({ name, samples: values.length, lossOnly, medianMs: lossOnly ? null : median(values.filter((v): v is number => v !== null)), medianLoss: lossOnly ? median(values.filter((v): v is number => v !== null)) : null }))
  }, [fleet.data, ids, active, settings])
}

// A block's colour and depth (lib/latency.ts), as classes: literal, for
// Tailwind to find, and the faint end still clear of the empty track's grey.
const TONES = {
  ok: ["bg-online/60", "bg-online/85", "bg-online"],
  warn: ["bg-warn/60", "bg-warn/85", "bg-warn"],
  hot: ["bg-hot/65", "bg-hot/85", "bg-hot"],
  timeout: ["bg-hot", "bg-hot", "bg-hot"],
  none: ["bg-foreground/10", "bg-foreground/10", "bg-foreground/10"],
} as const

function shade(v: number | null | undefined, typical: number | null): string {
  const { tone, depth } = blockTier(v, typical)
  return TONES[tone][depth]
}

function latencyTone(v: number | null | undefined): string {
  if (v === undefined) return "text-muted-foreground"
  if (v === null || v >= SLOW_MS) return "text-hot"
  if (v >= MID_MS) return "text-warn"
  return "[color:color-mix(in_srgb,var(--online)_80%,var(--foreground))]"
}

function lossTone(loss: number): string {
  if (loss >= 10) return "text-hot"
  if (loss >= 3) return "text-warn"
  return "text-muted-foreground"
}

const ms = (v: number | null | undefined) => (v === undefined ? "—" : v === null ? "超时" : v < 1 ? "<1 ms" : `${Math.round(v)} ms`)

function hhmm(sec: number): string {
  const d = new Date(sec * 1000)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

/** A probe's row: name, strip, latest, loss. */
const lossLabel = (value: number | null) => value === null ? "—" : `${Number(value.toFixed(2))}%`

function ProbeRow({ line, hours, lossOnly }: { line: ProbeLine; hours: number; lossOnly: boolean }) {
  if (lossOnly) return <div className="flex items-baseline justify-between gap-2 text-xs" data-tip={`${line.name} · 最近 ${hours} 小时丢包率 ${lossLabel(line.loss)}`}>
    <span className="truncate text-muted-foreground">{line.name}</span>
    <span className={line.loss === null ? "text-muted-foreground" : lossTone(line.loss)}>丢包 {lossLabel(line.loss)}</span>
  </div>
  const step = (hours * 3600) / SLOTS
  const summary = `最近 ${hours} 小时 · 常态 ${line.typical === null ? "—" : ms(line.typical)}${line.loss !== null && line.loss > 0 ? ` · 丢包 ${line.loss.toFixed(1)} %` : ""}\n绿 <${MID_MS} ms · 黄 ${MID_MS}–${SLOW_MS} ms · 红 ≥${SLOW_MS} ms / 超时\n颜色越深，比这条线平时越慢`
  return (
    <div className="grid grid-cols-[4.25rem_minmax(0,1fr)_4.75rem] items-center gap-2 text-xs">
      <span className="truncate text-muted-foreground transition-colors group-hover/ping:text-foreground" data-tip={`${line.name} · ${summary}`}>{line.name}</span>
      {/* No hint of its own, and no gaps to fall into: each slot wraps the 1 px
          hairline after it as padding around the painted bar, so all 30 bars
          keep identical width and corners while a pointer sweeping across goes
          slot to slot with zero long-summary flashes in between. */}
      <span
        className="-mr-px flex h-2.5 min-w-0"
        role="img"
        aria-label={`${line.name} 最近 ${hours} 小时延迟，绿顺畅、黄偏高、红较慢或超时，颜色越深比平时越慢`}
      >
        {line.slots.map((v, i) => (
          <span
            key={i}
            className="h-full min-w-0 flex-1 pr-px"
            data-tip={`${hhmm(line.start + i * step)} · ${v === undefined ? "无数据" : ms(v)}`}
          >
            <span className={cn("block h-full w-full rounded-[1px]", shade(v, line.typical))} />
          </span>
        ))}
      </span>
      <span className={cn("tnum text-right whitespace-nowrap", latencyTone(line.latest))} data-tip={summary}>
        {ms(line.latest)}
        {line.loss !== null && line.loss >= 1 && <span className={cn("ml-1 text-[10px]", lossTone(line.loss))}>{Math.round(line.loss)}%</span>}
      </span>
    </div>
  )
}

export type OpenNode = (id: string, tab?: "resources" | "latency") => void

/**
 * The card's latency block: asks once the card nears the screen, draws
 * nothing for a node without probes, and keeps its height while it loads so
 * the card does not grow under the reader. Clicking opens the latency tab.
 */
export const CardPing = memo(function CardPing({ id, onOpen }: { id: string; onOpen?: OpenNode }) {
  const settings = useContext(PingConfig)
  const { show, probes, hours } = settings
  const lossOnly = settings.latencyVisible === false
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!show || !box.current) return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px" })
    io.observe(box.current)
    return () => io.disconnect()
  }, [show])
  const entry = useNodePing(id, hours, show && near)
  if (!show) return null
  const lines = probeLines(entry?.data, probes, hours, settings)
  // Answered with no probes at all: nothing to show, and no space kept.
  if (entry && lines.length === 0) return <div ref={box} />
  const clickable = !!onOpen && lines.length > 0
  return (
    <div ref={box} className="mt-3 border-t pt-2">
      <div
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={clickable ? "查看网络质量图表" : undefined}
        onClick={clickable ? (e) => { e.stopPropagation(); onOpen(id, "latency") } : undefined}
        onKeyDown={clickable ? (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            e.stopPropagation()
            onOpen(id, "latency")
          }
        } : undefined}
        className={cn(
          "space-y-1.5 rounded-md pt-1",
          clickable && "group/ping -mx-1.5 -mb-1 cursor-pointer px-1.5 pb-1 transition-colors outline-none hover:bg-secondary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        )}
      >
        {lines.length
          ? lines.map((l) => <ProbeRow key={l.id} line={l} hours={hours} lossOnly={lossOnly} />)
          : [0, 1, 2].map((i) => (
              <div key={i} className="grid grid-cols-[4.25rem_minmax(0,1fr)_4.75rem] items-center gap-2" aria-hidden>
                <span className="h-2.5 rounded bg-muted" />
                <span className="h-2.5 rounded bg-muted/60" />
                <span className="h-2.5 rounded bg-muted" />
              </div>
            ))}
      </div>
    </div>
  )
})

/**
 * A table row's latency cell: the chosen probes' latest round trips on one
 * line, their names beneath. Asks once the row nears the screen.
 */
export const PingCell = memo(function PingCell({ id, onOpen }: { id: string; onOpen?: OpenNode }) {
  const settings = useContext(PingConfig)
  const { show, probes, hours } = settings
  const lossOnly = settings.latencyVisible === false
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!show || !box.current) return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px" })
    io.observe(box.current)
    return () => io.disconnect()
  }, [show])
  const entry = useNodePing(id, hours, show && near)
  const lines = probeLines(entry?.data, probes, hours, settings)
  const clickable = !!onOpen && lines.length > 0
  const cellTip = lines.length
    ? lossOnly ? lines.map(l => `${l.name} · 丢包 ${lossLabel(l.loss)}`).join("\n") : `${lines.map((l) => `${l.name} ${ms(l.latest)}${l.loss !== null && l.loss >= 1 ? ` · 丢包 ${l.loss.toFixed(1)} %` : ""}`).join("\n")}${clickable ? "\n点击查看延迟图表" : ""}`
    : undefined
  return (
    <div
      ref={box}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-label={clickable ? "查看网络质量图表" : undefined}
      data-tip={cellTip}
      onClick={clickable ? (e) => { e.stopPropagation(); onOpen(id, "latency") } : undefined}
      onKeyDown={clickable ? (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          e.stopPropagation()
          onOpen(id, "latency")
        }
      } : undefined}
      className={cn(
        "tnum min-w-0 text-xs",
        clickable && "group/ping -mx-1.5 cursor-pointer rounded-md px-1.5 py-1 transition-colors outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50",
      )}
    >
      {!show ? null : lines.length ? (
        <>
          <div className="truncate">
            {lines.map((l, i) => (
              <span key={l.id} className={lossOnly ? l.loss === null ? "text-muted-foreground" : lossTone(l.loss) : latencyTone(l.latest)}>
                {i > 0 && <span className="text-muted-foreground"> · </span>}
                {lossOnly ? lossLabel(l.loss) : l.latest === undefined ? "—" : l.latest === null ? "超时" : l.latest < 1 ? "<1" : Math.round(l.latest)}
              </span>
            ))}
            {lines.some((l) => typeof l.latest === "number") && <span className="text-muted-foreground"> ms</span>}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground transition-colors group-hover/ping:text-foreground">{lines.map((l) => l.name).join(" · ")}</div>
        </>
      ) : (
        <span className="text-muted-foreground">{entry ? "—" : "…"}</span>
      )}
    </div>
  )
})

/** Colored inline summary of probe lines, optionally clickable to jump to the latency tab. */
export function PingSummaryLines({ lines, onClick }: { lines: ProbeLine[]; onClick?: () => void }) {
  if (!lines.length) return null
  const content = lines.map((l, i) => (
    <span key={l.id}>
      {i > 0 && <span className="text-muted-foreground"> · </span>}
      <span className="whitespace-nowrap">
        <span className="text-muted-foreground">{l.name} </span>
        <span className={latencyTone(l.latest)}>{ms(l.latest)}</span>
      </span>
    </span>
  ))
  if (!onClick) return <span>{content}</span>
  return (
    <button
      type="button"
      onClick={onClick}
      data-tip="查看网络延迟图表"
      className="cursor-pointer rounded-sm text-right outline-none hover:underline hover:decoration-border hover:underline-offset-4 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {content}
    </button>
  )
}
