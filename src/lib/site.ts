import { useEffect, useState } from "react"
import { api } from "./api"
import type { ThemeConfig } from "../dstatus-theme"
import { getHost } from "./host"

type Site = {
  name: string
  logo?: string
  icon?: string
  version?: string
  footer?: string
  brand?: { text: string; href: string }
}

function fromConfig(c: ThemeConfig): Site {
  return {
    name: c.site.name || "DStatus", logo: c.site.logoUrl ?? undefined, icon: c.site.iconUrl ?? undefined,
    version: c.footer.showVersion ? c.site.version : undefined, footer: c.footer.customText,
    brand: c.branding.showDStatusLink ? { text: c.branding.text, href: c.branding.href } : undefined,
  }
}

function logoUrl(value: unknown) {
  if (typeof value !== "string" || !value) return undefined
  try {
    const u = new URL(value, location.origin)
    return ["http:", "https:"].includes(u.protocol) ? u.href : undefined
  } catch { return undefined }
}

export function useSite() {
  const host = getHost()
  const [config, setConfig] = useState(() => host?.config)
  const [site, setSite] = useState<Site>(() => config ? fromConfig(config) : { name: "DStatus" })
  useEffect(() => {
    if (host) return host.configuration.subscribe(({ data }) => {
      if (data) { setConfig(data); setSite(fromConfig(data)) }
    })
    const controller = new AbortController()
    type PublicSite = { name?: string; logo?: string; version?: string; footerView?: { customText?: string; showVersion?: boolean; showDStatusLink?: boolean } }
    void api<{ success: boolean; data: PublicSite }>("/site-config", controller.signal).then(({ success, data }) => {
      if (!success || !data || controller.signal.aborted) return
      setSite({
        name: data.name || "DStatus", logo: logoUrl(data.logo),
        version: data.footerView?.showVersion ? data.version : undefined, footer: data.footerView?.customText,
        brand: data.footerView?.showDStatusLink ? { text: "DStatus", href: "https://dstatus.sh/" } : undefined,
      })
    }).catch(() => {}) // Hosted display domains can omit /api/site-config.
    return () => controller.abort()
  }, [host])
  return { site, config }
}
