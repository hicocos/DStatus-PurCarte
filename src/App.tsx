import { lazy, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { flushSync } from "react-dom"
import { DetailSkeleton, NodeHeadSkeleton } from "@/components/DetailSkeleton"
import { EmptyState } from "@/components/EmptyState"
import { BackIcon, DoorIcon, SearchIcon } from "@/components/icons"
import { HeroStyleToggle, ThemeMenu, type HeroStyle, type ThemeChoice } from "@/components/ThemeMenu"

import { Hero, preloadInkMap, preloadPineStatus } from "@/components/Hero"
import { NodeHead } from "@/components/NodeCard"
import { NodeList } from "@/components/NodeList"
import { SceneStage } from "@/components/SceneStage"
import { TipLayer } from "@/components/Tip"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getHost } from "@/lib/host"
import { projectHomeNode } from "@/lib/nodes"
import { useSite } from "@/lib/site"
import { useDetailNode, useNodes } from "@/lib/api"
import { preloadBamboo, syncScene } from "@/lib/bamboo"
import { DEFAULTS, type Config } from "@/lib/config"
import { isSortKey, narrow, NO_FILTERS, type Filters } from "@/lib/filter"
import { applyPalette, transitionPalette } from "@/lib/palette"
import { useRates } from "@/lib/rates"
import { hush } from "@/lib/still"
import { PingConfig, usePingRanks } from "@/components/CardPing"
import { cn } from "@/lib/utils"

const ICON_LINK = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
const INITIAL_ICON = ICON_LINK?.href || new URL("./favicon.svg", document.baseURI).href

// Preload the same module the lazy boundary renders, preserving chart state on later renders.
const loadDetail = () => import("@/components/NodeDetail").then(({ NodeDetail }) => ({ default: NodeDetail }))
const Detail = lazy(loadDetail)
const prefetchDetail = () => { void loadDetail() }

// Storage can be switched off for the site, and then even reading it throws.
function stored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The choice then lasts until the page is closed.
  }
}

type DetailTab = "resources" | "latency"

/**
 * Scrolls a node page down to its charts, for a visit meant for them -- from a
 * card's latency strip, or a link with `?tab=latency` -- where they would start
 * in the lower half of the screen or below it: on a phone, a whole screen of
 * facts above them. The page renders in stages, so the charts may not be there
 * yet; it then waits for them, a second and a half at most, and glides there
 * rather than jumping. False if they never came.
 */
function revealCharts(smooth: boolean) {
  const area = document.getElementById("node-charts")
  if (!area) return false
  const top = area.getBoundingClientRect().top
  if (top > innerHeight * 0.45) area.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "instant" })
  return true
}
function revealChartsSoon() {
  const until = performance.now() + 1500
  const look = () => {
    if (!revealCharts(true) && performance.now() < until) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

function readRoute(navigated = false): { id: string | null; tab: DetailTab; navigated: boolean } {
  const host = getHost()
  if (host) {
    const route = host.router.route.get()
    return { id: route.page === "node" ? route.params.sid ?? null : null,
      tab: route.params.tab === "network-quality" ? "latency" : "resources", navigated }
  }
  const params = new URLSearchParams(location.hash.slice(1))
  return { id: params.get("node"), tab: params.get("tab") === "latency" ? "latency" : "resources", navigated }
}

function useNodeRoute() {
  const host = getHost()
  const [route, setRoute] = useState(() => readRoute(false))
  const current = useRef(route)
  // Where the list was scrolled to when a node was opened, and which node it
  // was, so that coming back returns to the same card, focus and all.
  const listScroll = useRef(0)
  const opened = useRef<string | null>(null)
  // Where to scroll and what to focus once the new page is on screen: applied
  // in the commit that shows it, so neither page is ever seen at the other's
  // scroll position.
  const arrive = useRef<{ top: number; focus: string | null; heading: boolean; charts?: boolean } | null>(null)
  useEffect(() => {
    const sync = () => {
      const next = readRoute(true)
      current.current = next
      setRoute(next)
    }
    if (host) return host.router.route.subscribe(sync)
    addEventListener("hashchange", sync)
    return () => removeEventListener("hashchange", sync)
  }, [host])
  useLayoutEffect(() => {
    const next = arrive.current
    if (next) {
      arrive.current = null
      scrollTo(0, next.top)
      if (next.charts && !revealCharts(false)) revealChartsSoon()
      // Keyboard and screen-reader visitors land on the node's name, or back on
      // the card they opened, rather than at the top of the document.
      // Sent down to the charts, onto their latency tab instead, where the page now is.
      const target =
        next.heading
          ? (next.charts && document.getElementById("node-tab-latency")) || document.querySelector<HTMLElement>("h1")
          : next.focus === null
            ? null
            : document.querySelector<HTMLElement>(`[data-node="${CSS.escape(next.focus)}"]`)
      if (target) {
        // Guard against `content-visibility: auto` intrinsic-height drift when
        // returning to a card far down the list.
        if (!next.heading && next.focus !== null) {
          const r = target.getBoundingClientRect()
          if (r.bottom < 0 || r.top > innerHeight) target.scrollIntoView({ block: "center", behavior: "instant" })
        }
        if (target.tagName === "H1" && !target.hasAttribute("tabindex")) target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
    }
    // Synchronously size, measure and paint the active ink-wash scene at the new
    // layout height BEFORE the view transition captures the incoming snapshot.
    syncScene()
    if (landed) {
      const done = landed
      landed = null
      queueMicrotask(done)
    }
  }, [route.id])
  // Stable, so the list and its cards can skip re-rendering.
  const go = useCallback((next: string | null, tab: DetailTab = "resources") => {
    const from = current.current.id
    const hash = next === null ? "" : "#" + new URLSearchParams({ node: next, ...(tab === "latency" && { tab }) })
    if (next !== null && from === null) {
      listScroll.current = scrollY
      opened.current = next
    }

    const back = next === null && from !== null
    arrive.current = {
      top: back ? listScroll.current : 0,
      focus: back ? opened.current : null, heading: next !== null,
      charts: next !== null && tab === "latency",
    }
    if (host) {
      const path = next === null ? host.router.href("home") : host.router.href("node", { sid: next, tab: tab === "latency" ? "network-quality" : "overview" })
      host.router.navigate(path)
      return
    }
    if (location.hash !== hash) history.pushState({}, "", location.pathname + location.search + hash)
    const target = { id: next, tab: next === null ? ("resources" as const) : tab, navigated: true }
    current.current = target
    swapPage(() => setRoute(target))
  }, [host])
  const setTab = useCallback((tab: DetailTab) => {
    const id = current.current.id
    if (id === null || current.current.tab === tab) return
    if (host) {
      host.router.navigate(host.router.href("node", { sid: id, tab: tab === "latency" ? "network-quality" : "overview" }), { replace: true })
      return
    }
    const hash = new URLSearchParams({ node: id, ...(tab === "latency" && { tab }) })
    history.replaceState({}, "", location.pathname + location.search + "#" + hash)
    const next = { id, tab, navigated: current.current.navigated }
    current.current = next
    setRoute(next)
  }, [host])
  // Opened from a link to a node's latency, at the top of the page: down to the
  // charts once they are drawn. A reload further down keeps its place.
  useEffect(() => {
    const opening = current.current
    if (opening.id !== null && opening.tab === "latency" && scrollY === 0) revealChartsSoon()
  }, [])
  return [route.id, route.tab, route.navigated, go, setTab] as const
}

/**
 * Moving between the list and a node page. Where the browser has view
 * transitions, the page in view is held as a picture while the next one
 * renders, then the new page dissolves cleanly over it (`.route-swap`,
 * index.css): opacity only, on the compositor. Elsewhere, and with reduced
 * motion, in a React transition, so the page in view stays until the next
 * can render, with no fallback flashing in between.
 */
const MOTION = matchMedia("(prefers-reduced-motion: reduce)")
let routeSwapSeq = 0
function swapPage(change: () => void) {
  if (typeof document.startViewTransition !== "function" || MOTION.matches || document.hidden) {
    startTransition(change)
    return
  }
  hush(280)
  const seq = ++routeSwapSeq
  const root = document.documentElement
  root.classList.add("route-swap")
  // The picture of the page in view stays up while React renders the next one
  // in a transition, in slices that leave the main thread free. The route
  // commit resolves the wait (`landed`, in useNodeRoute) after scrolling and
  // synchronously repainting the header scene canvas; a second at most.
  const swap = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        landed = resolve
        startTransition(change)
        setTimeout(resolve, 1000)
      }),
  )
  void swap.finished
    .finally(() => {
      if (routeSwapSeq === seq) root.classList.remove("route-swap")
    })
    .catch(() => {})
}
let landed: (() => void) | null = null

const DARK_MEDIA = matchMedia("(prefers-color-scheme: dark)")

/**
 * The visitor's own choice; failing that the operator's `color_mode`; failing
 * that the system's. Only the toggle writes the choice down: persisting the
 * system's answer on load would pin it. The panel at `/admin/` shares this key
 * on one origin, so it holds to the same rule.
 *
 * `mode` is null until the hub's settings arrive. Until then the mode this
 * browser saw last time stands in for it, which is also what public/boot.js
 * paints the first frame with.
 */
function useTheme(mode: Config["color_mode"] | null) {
  const [saved, setSaved] = useState(() => stored("winter-trio:theme"))
  const [remembered] = useState(() => stored("winter-trio:mode"))
  const system = useSyncExternalStore(
    (notify) => {
      DARK_MEDIA.addEventListener("change", notify)
      return () => DARK_MEDIA.removeEventListener("change", notify)
    },
    () => DARK_MEDIA.matches,
  )
  const site = mode ?? remembered
  const dark = saved ? saved === "dark" : site === "dark" || (site !== "light" && system)

  // A change from anywhere but the toggle -- the system's, the operator's --
  // switches at once. The toggle's own change has already been applied, inside
  // its transition, by the time this runs.
  useEffect(() => applyPalette(dark), [dark])
  useEffect(() => {
    if (mode) store("winter-trio:mode", mode)
  }, [mode])

  // Light, dark, or nothing written down: then the operator's default, and
  // failing that the system's, which the page follows live.
  const choice: ThemeChoice = saved === "light" || saved === "dark" ? saved : "auto"
  return [
    dark,
    choice,
    (next: ThemeChoice, at: { x: number; y: number }) => {
      const value = next === "auto" ? null : next
      if (value) store("winter-trio:theme", value)
      else {
        try {
          localStorage.removeItem("winter-trio:theme")
        } catch {
          // Then the choice lasts until the page is closed.
        }
      }
      const nextDark = value ? value === "dark" : site === "dark" || (site !== "light" && system)
      if (nextDark === dark) return setSaved(value)
      transitionPalette(nextDark, at, () => flushSync(() => setSaved(value)))
    },
  ] as const
}

/**
 * The palette toggle, holding the palette state itself: a change re-renders this
 * button and nothing else, so the frame the view transition waits on stays short.
 */
function ThemeSwitch({ mode }: { mode: Config["color_mode"] | null }) {
  const [, choice, pick] = useTheme(mode)
  return <ThemeMenu choice={choice} onPick={pick} />
}

function HostThemeSwitch() {
  const host = getHost()!
  const [mode, setMode] = useState(() => host.colorMode.get())
  useLayoutEffect(() => host.colorMode.subscribe((v) => { applyPalette(v.mode === "dark"); setMode(v) }), [host])
  return <ThemeMenu choice={mode.preference === "system" ? "auto" : mode.preference}
    onPick={(choice) => host.colorMode.set(choice === "auto" ? "system" : choice)} />
}

export default function App() {
  const host = getHost()
  const { site, config } = useSite()
  const settings = DEFAULTS
  const [open, detailTab, navigated, go, setDetailTab] = useNodeRoute()
  const latencyVisible = open !== null || (config?.home.fields.latency ?? true)
  const lossVisible = open !== null || (config?.home.fields.packetLoss ?? true)
  const showPing = settings.show_ping && (open !== null || (
    (config?.home.networkEnabled ?? true) && (config?.home.networkHasTargets ?? true) && (latencyVisible || lossVisible)
  ))
  // The latency block's settings, for the cards and the node page (CardPing.tsx).
  const ping = useMemo(
    () => ({ show: showPing, latencyVisible, lossVisible, probes: settings.ping_probes, hours: Number(settings.ping_hours) || 1 }),
    [showPing, latencyVisible, lossVisible, settings.ping_probes, settings.ping_hours],
  )
  const [pickedHero, setPickedHero] = useState(() => stored("winter-trio:hero"))
  const heroStyle: HeroStyle =
    pickedHero === "scroll" || pickedHero === "map" || pickedHero === "pine" ? pickedHero : settings.hero_style
  const toggleHeroStyle = () => {
    const next: HeroStyle = heroStyle === "scroll" ? "map" : heroStyle === "map" ? "pine" : "scroll"
    store("winter-trio:hero", next)
    setPickedHero(next)
  }
  const showBamboo = settings.bamboo
  const iconHref = site.logo || INITIAL_ICON
  useEffect(() => { if (ICON_LINK) ICON_LINK.href = site.icon || INITIAL_ICON }, [site.icon])
  const rates = useRates(settings.live_rates)
  const { nodes, error, closed } = useNodes()
  // What the list is narrowed to, held here so it survives a visit to a node's
  // page. The order is the visitor's preference and outlives the tab.
  const [filters, setFilters] = useState<Filters>(() => {
    const sort = stored("winter-trio:sort")
    return { ...NO_FILTERS, sort: isSortKey(sort) ? sort : "default" }
  })
  useEffect(() => store("winter-trio:sort", filters.sort), [filters.sort])
  // Cards or a table: the visitor's own preference.
  const [layout, setLayout] = useState<"cards" | "table">(() => {
    const saved = stored("winter-trio:view")
    return saved === "table" || saved === null && config?.home.defaultView === "list" ? "table" : "cards"
  })
  useEffect(() => store("winter-trio:view", layout), [layout])

  const headRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const runIdle = () => {
      void loadDetail()
      preloadBamboo()
      preloadInkMap()
      preloadPineStatus()
    }
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(runIdle, { timeout: 1500 })
      return () => cancelIdleCallback(id)
    }
    const timer = setTimeout(runIdle, 600)
    return () => clearTimeout(timer)
  }, [])

  const sorted = useMemo(() => config ? (nodes ?? []).map(node => projectHomeNode(node, config.home)) : nodes ?? [], [nodes, config])
  const listed = nodes?.find((n) => n.id === open)
  const direct = useDetailNode(host && !listed ? open : null)
  const selected = listed ?? direct.node
  const waiting = !error && (host && open ? !selected && direct.pending : !nodes)
  const effectiveSort = filters.sort === "ping" && (!showPing || !latencyVisible) ? "default" : filters.sort
  const pingIds = useMemo(() => sorted.filter((n) => n.online || n.last_seen > 0).map((n) => n.id), [sorted])
  const pingRanks = usePingRanks(pingIds, effectiveSort === "ping" && open === null, ping)
  // The search box answers each key at once; the list it narrows follows a beat
  // behind when there is a lot to redraw.
  const query = useDeferredValue(filters.query)
  const view = useMemo(
    () => narrow(sorted, { ...filters, sort: effectiveSort, query }, pingRanks),
    [sorted, filters, effectiveSort, query, pingRanks],
  )
  // The overview sums what the group, the country and the status leave, not
  // what the search box has found: typing a name does not empty the figures.
  const overview = useMemo(
    () => (query ? narrow(sorted, { ...filters, sort: effectiveSort, query: "" }, pingRanks).shown : view.shown),
    [sorted, filters, effectiveSort, query, pingRanks, view.shown],
  )
  const pickRegion = useCallback((region: string | null) => setFilters((f) => ({ ...f, region })), [])
  // A tab or a country that has emptied is let go of, so a later one of the
  // same name does not take the page over.
  useEffect(() => {
    if (nodes && (view.group !== filters.group || view.region !== filters.region)) {
      // oxlint-disable-next-line react/set-state-in-effect
      setFilters({ ...filters, group: view.group, region: view.region })
    }
  }, [nodes, view.group, view.region, filters])

  useEffect(() => {
    document.title = [selected?.name, site.name].filter(Boolean).join(" · ")
  }, [selected?.name, site.name])
  const primary = settings.primary_currency
  const notice = settings.notice.trim()

  return (
    <PingConfig value={ping}>
    <div className="flex min-h-svh flex-col">
      <TipLayer />
      {/* For the keyboard: past the header, overview and hero panels, straight
          to the nodes. Out of sight until focused, then shown at the top left
          over everything. */}
      {open === null && (
        <a
          href="#nodes"
          onClick={(e) => {
            // Focus, not only the scroll a fragment gives: the next Tab then
            // carries on from the list rather than from the top.
            e.preventDefault()
            const list = document.getElementById("nodes")
            list?.focus({ preventScroll: true })
            list?.scrollIntoView({ block: "start" })
          }}
          className="sr-only rounded-full border bg-popover px-4 py-2 text-sm shadow-sm outline-none focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          跳到节点列表
        </a>
      )}
      {/* The head of the page, with the active ink-wash painting behind it. */}
      <div ref={headRef} className="scene-band relative isolate">
        <SceneStage
          hostRef={headRef}
          shown={showBamboo}
          kind={heroStyle === "map" ? "landscape" : heroStyle === "pine" ? "pine" : "bamboo"}
          density={settings.bamboo_density}
        />
        <header className="relative z-20 mx-auto flex w-full max-w-[1320px] items-center gap-1 px-4 py-4 sm:px-6">
          {/* The site name is the way back to the list, paired with a cinnabar seal icon. */}
          <a
            href={config?.navigation.logoHref ?? (location.pathname + location.search)}
            data-ink-dim=""
            className="mr-auto flex min-w-0 items-center gap-2.5 font-semibold transition-opacity hover:opacity-75"
            onClick={config ? undefined : (e) => { e.preventDefault(); go(null) }}
          >
            <img src={iconHref} alt="" className="size-5 shrink-0 rounded-[4px]" />
            <span className="font-serif-ink truncate text-[16px] tracking-wide">{site.name}</span>
          </a>
          <div data-ink-dim="" className="flex shrink-0 items-center gap-1">
            {config?.viewer.canLogin && <a href={config.viewer.loginHref} className="inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground"><DoorIcon className="size-4" />{config.viewer.signedIn ? "后台" : "登录"}</a>}
            {open === null && <HeroStyleToggle style={heroStyle} onToggle={toggleHeroStyle} />}
            {host ? <HostThemeSwitch /> : <ThemeSwitch mode={settings.color_mode} />}
          </div>
        </header>

        {!!config?.navigation.items.length && <nav aria-label="主导航" className="relative mx-auto flex max-w-[1320px] flex-wrap gap-x-5 gap-y-2 px-4 pb-3 text-sm sm:px-6">
          {config.navigation.items.map((item) => <a key={item.id} href={item.href} target={item.newWindow ? "_blank" : undefined} rel={item.newWindow ? "noopener" : undefined}>{item.label}</a>)}
        </nav>}
        {notice && (
          <div className="relative mx-auto w-full max-w-[1320px] px-4 sm:px-6">
            {/* The operator's words to every visitor, sealed with a cinnabar stamp. */}
            <Card className="items-start gap-3 bg-card/92 px-4 py-3 text-sm backdrop-blur-[2px]">
              <span className="ink-seal mt-0.5 shrink-0" aria-hidden>告</span>
              <p className="min-w-0 leading-relaxed break-words whitespace-pre-wrap">{notice}</p>
            </Card>
          </div>
        )}

        {open !== null ? (
          selected && selected.detailAvailable !== false ? <NodeHead node={selected} onBack={() => go(null)} /> : waiting ? <NodeHeadSkeleton /> : <div className="h-28" />
        ) : waiting ? (
          <div className="h-[22rem]" />
        ) : (
          !nodes || closed ? null : <Hero
            nodes={overview}
            scope={view.inGroup}
            region={view.region}
            onRegion={pickRegion}
            onOpen={go}
            summary={settings.show_summary && (config?.home.nodesEnabled ?? true)}
            regions={settings.show_regions && (config?.home.region.enabled ?? true)}
            heroStyle={heroStyle}
            inscription={settings.inscription}
            cost={settings.show_price && settings.show_cost && (config?.home.assetPreview.visible ?? true) && sorted.some((n) => n.price > 0)}
            rates={rates}
            primary={primary}
          />
        )}
      </div>

      {/* `nodes`: where the skip link lands; focusable by script only. */}
      <main id="nodes" tabIndex={-1} className="mx-auto w-full max-w-[1320px] flex-1 scroll-mt-4 px-4 pb-10 outline-none sm:px-6">
        <div key={open === null ? "list" : "detail"} className={cn("space-y-5", navigated && "route-main-enter")}>
        {error && !closed && <p role="status" className="text-sm text-destructive">{error}</p>}

        {closed && !selected ? (
          <EmptyState alert title="访问受限">{error || "面板已限制公开访问。"}</EmptyState>
        ) : open !== null ? (
          waiting ? (
            <Card className="flex-col bg-card p-4 sm:p-6">
              <DetailSkeleton />
            </Card>
          ) : selected && selected.detailAvailable !== false ? (
            <Card className="flex-col bg-card p-4 sm:p-6">
              <Suspense fallback={<DetailSkeleton />}>
                <Detail
                  node={selected}
                  price={settings.show_price}
                  rates={rates}
                  primary={primary}
                  tab={detailTab}
                  onTab={setDetailTab}
                />
              </Suspense>
            </Card>
          ) : (
            <div className="py-10">
              <EmptyState icon={SearchIcon} title="找不到这个节点" action={{ label: "返回全部节点", onClick: () => go(null), icon: BackIcon }}>
                {direct.error || "节点详情可能已关闭，或该节点未公开。"}
              </EmptyState>
            </div>
          )
        ) : waiting ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        ) : !nodes ? null : (
          <NodeList
            nodes={sorted}
            groups={view.groups}
            ungrouped={view.ungrouped}
            group={view.group}
            shown={view.shown}
            counts={view.counts}
            filters={filters}
            seal={heroStyle === "map" ? "梅" : heroStyle === "pine" ? "松" : "竹"}
            onFilters={setFilters}
            onOpen={go}
            onPrefetch={prefetchDetail}
            toolbar={settings.show_toolbar}
            price={settings.show_price}
            ping={showPing}
            rates={rates}
            primary={primary}
            view={layout}
            onView={setLayout}
          />
        )}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-[1320px] px-4 pt-4 pb-10 text-center text-xs text-muted-foreground sm:px-6">
        <div className="mb-1 flex flex-wrap justify-center gap-x-3 gap-y-1">
          {site.footer && <span>{site.footer}</span>}
          {config?.footer.links.map((link) => <a key={link.url + link.text} href={link.url} target={link.newWindow ? "_blank" : undefined} rel="noopener">{link.text}</a>)}
          {config?.footer.showGithub && config.footer.githubUrl && <a href={config.footer.githubUrl}>GitHub</a>}
          {site.version && <span>v{site.version}</span>}
          {site.brand && <a href={site.brand.href} target="_blank" rel="noopener">{site.brand.text}</a>}
        </div>
        {settings.footer.trim() && <p className="mb-1 break-words">{settings.footer.trim()}</p>}
        <p>
          <a
            className="font-serif-ink tracking-wider transition-colors hover:text-foreground"
            href="https://github.com/hicocos/DStatus-winter-trio"
            target="_blank"
            rel="noreferrer"
          >
            岁寒三友
          </a>
        </p>
      </footer>
    </div>
    </PingConfig>
  )
}
