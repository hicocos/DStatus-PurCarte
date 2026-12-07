import type { BillingCycle, NodeView, ThemeConfig } from "@/dstatus-theme";
import type { Me, NodeData, PublicInfo } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";

// PurCarte's number-based presentation model uses NaN for an unreported metric.
// Renderers display a dash; zero remains a valid reading.
const measured = (value: number | null | undefined): number =>
  value != null && Number.isFinite(value) ? value : Number.NaN;

function isoTime(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return "";
  const time = new Date(seconds * 1000);
  return Number.isFinite(time.getTime()) ? time.toISOString() : "";
}

const periodDays: Partial<Record<BillingCycle, number>> = {
  monthly: 30,
  quarterly: 90,
  yearly: 365,
  "two-yearly": 730,
  "three-yearly": 1095,
  "one-time": -1,
};

export function toThemeNode(node: NodeView, index: number, config: ThemeConfig, detail: boolean): NodeData {
  const code = node.region.kind === "country" ? node.region.code?.toUpperCase() : null;
  const region = code && /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...Array.from(code, letter => 0x1f1e6 + letter.charCodeAt(0) - 65))
    : "";
  const offer = node.purchase;
  const showExpiry = detail || config.home.fields.expireTime;
  const traffic = node.traffic.availability === "ok" ? node.traffic : null;
  return {
    uuid: node.sid,
    name: node.name,
    detailAvailability: node.detailAvailability,
    cpu_name: node.cpu.model || "",
    cpu_cores: measured(node.cpu.logicalCores ?? node.cpu.cores),
    os: [node.os.platform, node.os.version].filter(Boolean).join(" "),
    arch: "",
    virtualization: "",
    kernel_version: "",
    gpu_name: "",
    region,
    regionName: node.region.name || undefined,
    regionCode: node.region.code || undefined,
    mem_total: measured(node.memory?.total),
    swap_total: node.swapState === "disabled" ? 0 : measured(node.swap?.total),
    disk_total: measured(node.disk?.total),
    weight: index,
    price: offer?.price === 0 ? -1 : (offer?.price ?? 0),
    billing_cycle: offer ? (offer.periodDays ?? periodDays[offer.cycle] ?? 0) : 0,
    currency: offer?.currency ?? "",
    expired_at: showExpiry ? (isoTime(node.expiry.at) || null) : null,
    permanent: showExpiry && node.expiry.state === "permanent",
    group: node.groups.map(group => group.name).join(";"),
    tags: node.tags.map(tag => tag.name).join(";"),
    public_remark: "",
    traffic_limit: traffic?.unlimited ? Infinity : (traffic?.limit ?? undefined),
    traffic_usage: traffic?.usage ?? null,
    created_at: "",
    updated_at: isoTime(node.lastOnlineAt),
  };
}

export function toThemeStatus(node: NodeView, receivedAt: number | null, config: ThemeConfig, detail: boolean): RpcNodeStatus {
  return {
    client: node.sid,
    time: isoTime(node.online ? (receivedAt ?? node.lastOnlineAt) : node.lastOnlineAt),
    online: node.online,
    uptime: measured(detail || config.home.fields.uptime ? node.uptime : null),
    cpu: measured(node.cpu.usage),
    memoryUsage: node.memory?.usage,
    swapUsage: node.swap?.usage,
    diskUsage: node.disk?.usage,
    ram: measured(node.memory?.used),
    ram_total: measured(node.memory?.total),
    swap: measured(node.swap?.used),
    swap_total: measured(node.swap?.total),
    disk: measured(node.disk?.used),
    disk_total: measured(node.disk?.total),
    load: measured(node.load?.[0]),
    load5: measured(node.load?.[1]),
    load15: measured(node.load?.[2]),
    temp: measured(node.diagnostics.temperature?.valueC),
    net_in: measured(node.net.inSpeed),
    net_out: measured(node.net.outSpeed),
    net_total_up: measured(node.net.outTotal),
    net_total_down: measured(node.net.inTotal),
    gpu: NaN,
    process: NaN,
    connections: NaN,
    connections_udp: NaN,
  };
}

export function publicInfoFromConfig(config: ThemeConfig): PublicInfo {
  return {
    sitename: config.site.name,
    description: "",
    theme: "purcarte-plus",
    theme_settings: null,
    custom_head: "",
    custom_body: "",
    disable_password_login: !config.viewer.canLogin,
    oauth_enable: false,
    oauth_provider: null,
    private_site: config.pageAccess.home.availability === "denied" && config.viewer.access.kind !== "share",
    record_enabled: config.pageAccess.node.availability === "ok",
    record_preserve_time: NaN,
    ping_record_preserve_time: NaN,
  };
}

export const apiService = {
  async getVersion() {
    return { version: window.DStatusTheme.config.site.version, hash: "" };
  },
  async getUserInfo(): Promise<Me | null> {
    const signedIn = window.DStatusTheme.config.viewer.signedIn;
    return signedIn ? { logged_in: true, username: "" } : null;
  },
};
