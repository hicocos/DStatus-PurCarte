import { nativeDev } from "./scripts/native-dev.ts"
import https from "node:https"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { defineConfig, type Plugin, type ProxyOptions } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

/**
 * The country flags, at fixed addresses: `/flags/JP.svg`, copied out of
 * country-flag-icons into the build and served from it in development. A flag
 * is fetched only when a node of that country is on the page. With hashed
 * names, the bundle had to carry every flag's address, 19 kB for 265 of them;
 * this way it carries only which codes exist (`virtual:flag-codes`), and the
 * address follows from the code.
 */
function flags(): Plugin {
  const dir = import.meta.dirname + "/node_modules/country-flag-icons/3x2"
  const files = () => readdirSync(dir).filter((f) => /^[A-Z0-9-]+.svg$/.test(f))
  return {
    name: "winter-trio-flags",
    resolveId: (id) => (id === "virtual:flag-codes" ? "\0virtual:flag-codes" : undefined),
    load(id) {
      if (id !== "\0virtual:flag-codes") return
      return `export default ${JSON.stringify(files().map((f) => f.slice(0, -4)).join(" "))}`
    },
    configureServer(server) {
      server.middlewares.use("/flags", (req, res, next) => {
        const name = req.url?.slice(1).split("?")[0] ?? ""
        if (!/^[A-Z0-9-]+.svg$/.test(name) || !existsSync(`${dir}/${name}`)) return next()
        res.setHeader("content-type", "image/svg+xml")
        res.end(readFileSync(`${dir}/${name}`))
      })
    },
    generateBundle() {
      for (const f of files()) this.emitFile({ type: "asset", fileName: `flags/${f}`, source: readFileSync(`${dir}/${f}`) })
    },
  }
}

const target = process.env.DSTATUS_TARGET || "http://127.0.0.1:5555"
const standaloneStatusPaths = new Set(["/api/allnode_status", "/api/site-config", "/api/network-quality/nodes-overview"])
const nativeBatchReads = new Set(["/api/stats/batch-traffic", "/api/monitor/batch-network-summary"])
function standaloneEndpoint(path: string) {
  return standaloneStatusPaths.has(path) || /^\/api\/stats\/[^/]+\/bandwidth\/history$/.test(path) || /^\/stats\/[^/]+\/disk-history$/.test(path)
}

function guestApi(native: boolean): ProxyOptions {
  return {
    target, changeOrigin: true,
    ...(target.startsWith("https:") ? { agent: new https.Agent({ proxyEnv: process.env } as https.AgentOptions) } : {}),
    bypass(req, res) {
      const path = req.url?.split("?")[0] ?? ""
      if (!native && !standaloneEndpoint(path)) return false
      const batchRead = native && req.method === "POST" && nativeBatchReads.has(path)
      if (req.method !== "GET" && req.method !== "HEAD" && !batchRead) {
        if (!res) return false
        res.writeHead(405).end()
        return path
      }
      delete req.headers.cookie
      delete req.headers.authorization
    },
    configure(proxy) {
      proxy.on("proxyRes", res => { delete res.headers["set-cookie"] })
    },
  }
}

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), tailwindcss(), flags(), {
    name: "bundled-licenses",
    generateBundle() {
      for (const name of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
        this.emitFile({ type: "asset", fileName: name, source: readFileSync(name) })
      }
      for (const pkg of ["react", "react-dom", "scheduler", "clsx", "country-flag-icons", "tailwindcss", "simple-icons"]) {
        const dir = `node_modules/${pkg}`
        const license = readdirSync(dir).find(f => /^licen[sc]e(?:\..*)?$/i.test(f))
        if (!license) throw new Error(`Missing license for ${pkg}`)
        this.emitFile({ type: "asset", fileName: `licenses/${pkg}.txt`, source: readFileSync(`${dir}/${license}`) })
      }
    },
  }, mode === "native" && nativeDev(target)],
  resolve: { alias: { "@": import.meta.dirname + "/src" } },
  build: { chunkSizeWarningLimit: 900 },
  server: { proxy: { "/api": guestApi(mode === "native"), "^/stats/[^/]+/disk-history": guestApi(mode === "native") } },
}))
