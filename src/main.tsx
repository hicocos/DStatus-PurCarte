import { useEffect } from "react"
import { createRoot } from "react-dom/client"
import "@fontsource-variable/geist-mono/wght.css"
import App from "./App"
import { getHost } from "./lib/host"
import "./index.css"

const host = getHost()
function Theme() {
  useEffect(() => { host?.ready() }, [])
  return <App />
}

async function mount() {
  if (!host && document.getElementById("ds-theme")) throw new Error("DStatus SDK 未载入")
  if (host) {
    await host.init()
    const route = host.router.route.get()
    if (route.page === "node" && (route.params.tab === "ip-info" || route.params.tab === "mtr-monitor")) {
      const official = new URL(location.href)
      official.searchParams.set("ds_theme", "off")
      location.replace(official)
      return
    }
    const pages = new Set(host.config.pages)
    // The host owns navigation, access checks, preview URLs and unclaimed pages.
    host.router.start({
      ...(pages.has("home") && { home: () => {} }),
      ...(pages.has("node") && { node: () => {} }),
    })
  }
  createRoot(document.getElementById("root")!).render(<Theme />)
}

void mount().catch(() => {
  document.getElementById("root")!.textContent = "主题未能载入 DStatus 配置，请刷新页面重试。"
})
