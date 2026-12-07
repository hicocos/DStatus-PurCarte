import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale } from "@/config/hooks";
import Globe, { type GlobeInstance } from "globe.gl";

interface RegionPoint {
  code: string;
  lat: number;
  lng: number;
  servers: string[];
  flag: string | null;
  speed: { in: number | null; out: number | null } | null;
}

interface GlobeRendererProps {
  pointsData: RegionPoint[];
  bgConfig: { bg: string; bgImage: string | null; globeImage: string; atmosphere: string };
  themeColor: string;
  onUnavailable: () => void;
}

export default function GlobeRenderer({ pointsData, bgConfig, themeColor, onUnavailable }: GlobeRendererProps) {
  const { t } = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeInstance | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const current = pointsData.find(point => point.code === selected);
  const initial = useRef({ point: pointsData[0], onUnavailable });
  const markers = useRef(new Map<string, RegionPoint>());

  useLayoutEffect(() => {
    const element = container.current!;
    const { point, onUnavailable } = initial.current;
    let scene: GlobeInstance;
    try {
      scene = new Globe(element);
    } catch {
      onUnavailable();
      return;
    }
    globe.current = scene;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    scene.width(element.clientWidth).height(element.clientHeight)
      .htmlLat("lat").htmlLng("lng")
      .htmlElement(data => {
        const point = data as RegionPoint;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "region-marker";
        button.setAttribute("aria-label", point.code);
        if (point.flag) {
          const flag = document.createElement("img");
          flag.src = point.flag;
          flag.alt = "";
          button.appendChild(flag);
        } else {
          button.textContent = point.code;
        }
        button.onclick = event => {
          event.stopPropagation();
          setSelected(code => code === point.code ? null : point.code);
        };
        return button;
      })
      .onGlobeClick(() => setSelected(null))
      .ringMaxRadius(2).ringPropagationSpeed(1).ringRepeatPeriod(1250);
    scene.pointOfView({ lat: point?.lat ?? 25, lng: point?.lng ?? 110, altitude: element.clientWidth < 768 ? 3 : 2 });
    scene.controls().autoRotateSpeed = 0.6;
    const resize = new ResizeObserver(() => scene.width(element.clientWidth).height(element.clientHeight));
    resize.observe(element);
    const setMotion = () => {
      scene.controls().autoRotate = !motion.matches && !element.dataset.selected;
      scene.ringsData(motion.matches ? [] : scene.htmlElementsData());
    };
    motion.addEventListener("change", setMotion);
    setMotion();
    const canvas = scene.renderer().domElement;
    canvas.addEventListener("webglcontextlost", onUnavailable);
    return () => {
      resize.disconnect();
      motion.removeEventListener("change", setMotion);
      canvas.removeEventListener("webglcontextlost", onUnavailable);
      scene._destructor();
      scene.controls().dispose();
      scene.renderer().dispose();
      element.replaceChildren();
      markers.current.clear();
      globe.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = globe.current;
    if (!scene) return;
    const next = new Map<string, RegionPoint>();
    // Keep marker DOM and keyboard focus when only telemetry or node names change.
    for (const point of pointsData) {
      const previous = markers.current.get(point.code);
      next.set(point.code, previous && previous.flag === point.flag ? previous : point);
    }
    if (next.size !== markers.current.size || [...next].some(([code, point]) => markers.current.get(code) !== point)) {
      const points = [...next.values()];
      scene.htmlElementsData(points);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) scene.ringsData(points);
    }
    markers.current = next;
  }, [pointsData]);

  useEffect(() => {
    const scene = globe.current;
    if (scene) scene.controls().autoRotate = !current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, [current]);
  useEffect(() => {
    globe.current?.backgroundColor(bgConfig.bg).backgroundImageUrl(bgConfig.bgImage)
      .globeImageUrl(bgConfig.globeImage).atmosphereColor(bgConfig.atmosphere);
  }, [bgConfig]);
  useEffect(() => { globe.current?.ringColor(() => themeColor); }, [themeColor]);

  return <>
    <div ref={container} className="size-full" data-selected={current?.code} />
    {current && <div id="earth-tooltip">
      <div className="earth-tooltip-header">{current.code} ({current.servers.length})</div>
      {current.speed && <p className="mb-1 flex flex-wrap gap-x-2 text-sm">
        <span>{t("node.uploadPrefix")} {window.DStatusTheme.format.speed(current.speed.out).text}</span>
        <span>{t("node.downloadPrefix")} {window.DStatusTheme.format.speed(current.speed.in).text}</span>
      </p>}
      <ul className="earth-tooltip-content">{current.servers.map((name, i) =>
        <li key={i} className="earth-tooltip-item">{name}</li>
      )}</ul>
    </div>}
  </>;
}
