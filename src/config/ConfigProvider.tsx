import { useMemo, useState, useEffect, type ReactNode } from "react";
import { ConfigContext } from "./ConfigContext";
import { DEFAULT_CONFIG, type ConfigOptions } from "./default";
import { publicInfoFromConfig } from "@/services/api";
import { defaultTexts, otherTexts } from "./locales";
import { deepMerge } from "@/utils/localeUtils";
import { useHostStore } from "@/hooks/useHostStore";

export type LocalSettings = Pick<ConfigOptions, "mainWidth" | "enableWelcomeBubble" | "enableAdvancedSearch" | "selectTrafficProgressStyle">;
export const localDefaults: LocalSettings = {
  mainWidth: DEFAULT_CONFIG.mainWidth,
  enableWelcomeBubble: DEFAULT_CONFIG.enableWelcomeBubble,
  enableAdvancedSearch: DEFAULT_CONFIG.enableAdvancedSearch,
  selectTrafficProgressStyle: DEFAULT_CONFIG.selectTrafficProgressStyle,
};

export function ConfigProvider({ children }: { children: ReactNode }) {
  const host = window.DStatusTheme;
  const current = useHostStore(host.configuration);
  const appearance = useHostStore(host.appearance);
  const route = useHostStore(host.router.route);
  const site = current.data ?? host.config;
  const page = route.page;
  const denied = page !== "other" && site.pageAccess[page]?.availability === "denied";
  const [settings, setSettings] = useState(localDefaults);
  useEffect(() => host.storage.subscribe("display", localDefaults, setSettings), [host]);

  const value = useMemo(() => {
    const wallpaper = appearance.wallpaper;
    const originalBackground = new URL("assets/default-background-image.jpg", document.baseURI).href;
    const background = wallpaper.kind === "image" && wallpaper.enabled
      ? wallpaper.readyUrl || "" : !site.appearance.wallpaper.url && appearance.wallpaper.state === "disabled" ? originalBackground : "";
    const common = {
      ...DEFAULT_CONFIG,
      mainWidth: settings.mainWidth,
      enableWelcomeBubble: settings.enableWelcomeBubble,
      enableAdvancedSearch: settings.enableAdvancedSearch,
      selectTrafficProgressStyle: settings.selectTrafficProgressStyle,
      logoUrl: site.site.logoUrl || "",
      titleText: site.site.name || "DStatus",
      welcomeBubbleSiteName: site.site.name,
      welcomeBubbleLogoUrl: site.site.logoUrl || "",
      earthGlobeLogoUrl: site.site.logoUrl || "",
      backgroundMode: wallpaper.enabled && wallpaper.kind === "video" ? "video" as const : "image" as const,
      backgroundImage: background,
      backgroundAlignment: wallpaper.size + ",center",
      videoBackgroundUrl: wallpaper.enabled && wallpaper.kind === "video" ? wallpaper.readyUrl || "" : "",
      enableBlur: appearance.glass.enabled,
      blurValue: appearance.glass.blurPx,
      blurBackgroundColor: `rgba(255,255,255,${appearance.glass.lightOpacity / 100})|rgba(18,18,22,${appearance.glass.darkOpacity / 100})`,
      selectedDefaultAppearance: site.appearance.defaultMode,
      selectedDefaultView: site.home.views.desktop === "list" ? "table" as const : "grid" as const,
      selectMobileDefaultView: site.home.views.mobile === "list" ? "compact" as const : "grid" as const,
      isOfflineNodesBehind: site.home.offlineNodesLast,
      enableStatsBar: site.home.nodesEnabled,
      enableAdminButton: site.viewer.canLogin,
      isShowConfigEditButtonInLogined: true,
      enableEarthGlobe: site.home.regionMap.enabled && route.page === "home",
      enableFinanceWidget: site.home.assetPreview.visible && route.page === "home",
      enablePingOverview: site.pageAccess["network-quality"]?.availability === "ok" && site.navigation.items.some(i => i.href.split("?")[0] === host.router.href("network-quality").split("?")[0]),
      enablePingChart: site.nodePage.networkQuality,
      enableConnectBreaks: host.preferences.nodeNetworkConnectNulls.get(),
      gridExpiredAtDisplay: site.home.fields.expireTime ? "hideUnset" as const : "hideAll" as const,
      tableExpiredAtDisplay: site.home.fields.expireTime ? "hideUnset" as const : "hideAll" as const,
      compactExpiredAtDisplay: site.home.fields.expireTime ? "hideUnset" as const : "hideAll" as const,
      gridUptimeDisplay: site.home.fields.uptime ? "hideUnset" as const : "hideAll" as const,
      tableUptimeDisplay: site.home.fields.uptime ? "hideUnset" as const : "hideAll" as const,
      compactUptimeDisplay: site.home.fields.uptime ? "hideUnset" as const : "hideAll" as const,
      isShowValueUnderProgressBar: site.home.fields.resourceValues,
      enableJsonRPC2Api: false,
      enableProtection: false,
      siteStatus: denied ? "private-unauthenticated" as const : site.viewer.signedIn ? "authenticated" as const : "public" as const,
      publicSettings: publicInfoFromConfig(site),
      texts: deepMerge(defaultTexts, otherTexts),
      localSettings: settings,
      saveLocalSettings: (next: LocalSettings) => host.storage.set("display", next),
    };
    return common;
  }, [appearance, denied, site, host, route.page, settings]);
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}
