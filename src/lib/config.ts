export type Config = {
  notice: string
  show_summary: boolean
  show_regions: boolean
  show_toolbar: boolean
  color_mode: "auto" | "light" | "dark"
  footer: string
  show_price: boolean
  show_cost: boolean
  primary_currency: "CNY" | "USD"
  live_rates: boolean
  show_ping: boolean
  ping_probes: string
  ping_hours: "1" | "6" | "24"
  bamboo: boolean
  bamboo_density: "sparse" | "medium" | "lush"
  hero_style: "scroll" | "map" | "pine"
  inscription: string
}

/** Build-time defaults for the Winter Trio controls. */
export const DEFAULTS: Config = {
  "notice": "",
  "show_summary": true,
  "show_regions": true,
  "show_toolbar": true,
  "color_mode": "auto",
  "footer": "",
  "show_price": true,
  "show_cost": false,
  "primary_currency": "CNY",
  "live_rates": false,
  "show_ping": true,
  "ping_probes": "",
  "ping_hours": "1",
  "bamboo": true,
  "bamboo_density": "medium",
  "hero_style": "scroll",
  "inscription": "清风拂竹 · 万象皆明"
}
