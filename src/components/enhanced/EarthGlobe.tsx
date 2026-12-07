import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useHostStore } from "@/hooks/useHostStore";
import { useAppConfig, useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { COORD_MAP } from "./emojiMap";
import { RegionMap } from "./RegionMap";

const GlobeRenderer = lazy(() => import("./GlobeRenderer"));

export default function OpenMap({ onClose }: { onClose: () => void }) {
  const sdk = window.DStatusTheme;
  const config = useHostStore(sdk.configuration).data ?? sdk.config;
  const settings = config.home.regionMap;
  const resource = useHostStore(sdk.overview);
  const { nodes } = useNodeData();
  const { t } = useLocale();
  const { appearance, color } = useTheme();
  const { earthLightBgImage, earthDarkBgImage, earthLightGlobeImage, earthDarkGlobeImage } = useAppConfig();
  const [noWebGL, setNoWebGL] = useState(false);
  const useGlobe = settings.view === "3d" && !noWebGL;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const overview = resource.availability === "ok" ? resource.data : null;
  const points = useMemo(() => {
    if (!useGlobe || !overview) return [];
    const names = new Map(nodes.map(node => [node.uuid, node.name]));
    return overview.regions.flatMap(region => {
      const code = region.code;
      const coords = code && COORD_MAP[code];
      if (!code || !coords) return [];
      return [{ code, lat: coords[0], lng: coords[1], flag: settings.flags ? region.flagUrl : null,
        speed: settings.speed ? region.speed : null,
        servers: region.sids.flatMap(sid => {
          const name = names.get(sid);
          return name === undefined ? [] : [name];
        }) }];
    });
  }, [useGlobe, overview, nodes, settings.flags, settings.speed]);
  const dark = appearance === "dark";
  const bgConfig = useMemo(() => ({
    bg: "rgba(0,0,0,0)",
    bgImage: (dark ? earthDarkBgImage : earthLightBgImage) || null,
    globeImage: dark ? earthDarkGlobeImage : earthLightGlobeImage,
    atmosphere: "#3b82f6",
  }), [dark, earthDarkBgImage, earthDarkGlobeImage, earthLightBgImage, earthLightGlobeImage]);
  const [themeColor, setThemeColor] = useState("#3b82f6");
  useLayoutEffect(() => {
    if (dialog.current) setThemeColor(getComputedStyle(dialog.current).getPropertyValue("--accent-9").trim() || "#3b82f6");
  }, [appearance, color]);

  return (
    <dialog ref={dialog} id="earth-modal-content" aria-labelledby="region-map-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <header className="flex shrink-0 items-center gap-3 border-b border-(--gray-a4) px-4 py-2">
        <h2 id="region-map-title" className="flex-1 text-lg font-semibold">{t("header.regionMap")}</h2>
        {overview && <span className="text-sm tabular-nums">{t("enhanced.earth.totalServers")} {overview.total}</span>}
        <button type="button" aria-label={t("close")} className="theme-button-ghost grid size-11 place-items-center rounded-lg" onClick={onClose}><X size={20} /></button>
      </header>
      {!overview ? <p role="status" className="p-4">{resource.availability !== "ok" ? sdk.format.availability(resource.availability).text
        : resource.error ? sdk.format.error(resource.error).text : t(resource.phase === "loading" ? "chart.loadingData" : "chart.noData")}</p>
        : <>
          {resource.freshness === "stale" && <p role="status" className="px-4">{t("homePage.lastKnown")}</p>}
          {useGlobe ? <div id="earth-render-area">
            <Suspense fallback={<p role="status" className="p-4">{t("enhanced.earth.loading")}</p>}>
              <GlobeRenderer pointsData={points} bgConfig={bgConfig} themeColor={themeColor} onUnavailable={() => setNoWebGL(true)} />
            </Suspense>
            <a href="licenses/globe.txt" target="_blank" rel="noopener noreferrer" className="absolute bottom-1 end-2 rounded bg-(--color-panel-solid) px-1 text-xs text-secondary-foreground">Solar System Scope · ESO / S. Brunier</a>
          </div> : <RegionMap regions={overview.regions} flags={settings.flags} speed={settings.speed} />}
        </>}
    </dialog>
  );
}
