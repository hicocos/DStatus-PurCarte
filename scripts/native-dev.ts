// Vite's native preview reproduces the panel's guest boot sequence. Production HTML keeps the injection marker.
import { readFileSync } from "node:fs"
import https from "node:https"
import type { Plugin, ProxyOptions } from "vite"

const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf-8"))
const bootstrapIds = ["ds-bootstrap", "ds-snapshot", "ds-page-data"]

function jsonScript(id: string, data: unknown) {
  // Embed data, never markup from a remote panel or a node name containing a closing script tag.
  return '<script type="application/json" id="' + id + '">' + JSON.stringify(data).replace(/</g, "\\u003c") + "</script>"
}

async function guestBootstrap(target: string, pathname: string) {
  const url = new URL(target)
  url.pathname = pathname
  url.search = ""
  url.hash = ""
  const response = await fetch(url, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error("HTTP " + response.status)
  const html = await response.text()
  const blocks = []
  for (const id of bootstrapIds) {
    const match = html.match(new RegExp(String.raw`<script\b[^>]*\bid=["']${id}["'][^>]*>([\s\S]*?)</script>`, "i"))
    if (match) blocks.push(jsonScript(id, JSON.parse(match[1])))
  }
  return blocks.join("")
}

export function nativeDev(target: string): Plugin {
  const guestProxy: ProxyOptions = {
    target, changeOrigin: true,
    ...(target.startsWith("https:") ? { agent: new https.Agent({ proxyEnv: process.env } as https.AgentOptions) } : {}),
    bypass(request) {
      delete request.headers.authorization
      delete request.headers.cookie
    },
    configure(proxy) {
      proxy.on("proxyRes", response => { delete response.headers["set-cookie"] })
    },
  }
  const routes: Record<string, ProxyOptions> = {}
  for (const prefix of ["/_theme-sdk", "/_ds", "/media", "/public-files", "/img", "/bgsvg", "/globe", "^/stats/[^/]+/.+"]) {
    routes[prefix] = guestProxy
  }
  routes["/api"] = guestProxy
  routes["/ws"] = { ...guestProxy, ws: true }
  return {
    name: "dstatus-native-preview",
    apply: "serve",
    config: () => ({ server: { proxy: routes } }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0]
        const batchRead = req.method === "POST" && (path === "/api/monitor/batch-network-summary" || path === "/api/stats/batch-traffic")
        if (req.method === "GET" || req.method === "HEAD" || batchRead) return next()
        res.writeHead(405).end("Read-only theme preview")
      })
    },
    transformIndexHtml: {
      order: "post",
      async handler(html, ctx) {
        const pathname = new URL(ctx.originalUrl || "/", "http://localhost").pathname
        let bootstrap = ""
        try {
          bootstrap = await guestBootstrap(target, pathname)
        } catch (error) {
          console.warn("[DStatus] 访客首屏数据读取失败，SDK 将按需读取。", error instanceof Error ? error.message : "")
        }
        const identity = { id: manifest.id, version: manifest.version, base: "/", pages: manifest.theme.pages }
        return html.replace("<!--ds:inject-->", () => (
          '<base href="/"><meta name="dstatus-theme-dev" content="1">' + jsonScript("ds-theme", identity) + bootstrap +
          '<script type="module" src="/_theme-sdk/v0.js"></script>'
        ))
      },
    },
  }
}
