import {
  useState,
  useEffect,
  useCallback,
  lazy,
  Suspense,
  useMemo,
} from "react";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import { useLocale } from "@/config/hooks";
import { COORD_MAP, resolveCountryCode } from "./emojiMap";
import type { NodeData } from "@/types/node.d";

// globe.gl 通过 React.lazy 延迟加载
const GlobeComponent = lazy(() => import("./GlobeRenderer"));

interface PointData {
  code: string;
  lat: number;
  lng: number;
  servers: string[];
  type: "server" | "user";
  size: number;
}

interface ArcData {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
}

function processData(
  nodes: NodeData[]
): { formattedData: PointData[]; arcsData: ArcData[]; totalCount: number } {
  const groups: Record<string, string[]> = {};
  let count = 0;

  nodes.forEach((node) => {
    const code = resolveCountryCode(node.region);
    if (code) {
      if (!groups[code]) groups[code] = [];
      groups[code].push(node.name);
      count++;
    }
  });

  const formattedData: PointData[] = Object.keys(groups)
    .map((code): PointData | null => {
      const coords = COORD_MAP[code];
      if (!coords) return null;
      return {
        code,
        lat: coords[0],
        lng: coords[1],
        servers: groups[code],
        type: "server",
        size: Math.min(groups[code].length * 0.15, 1.5),
      };
    })
    .filter((item): item is PointData => item !== null);

  const arcsData: ArcData[] = [];

  return { formattedData, arcsData, totalCount: count };
}

export function EarthGlobe() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const toggle = () => setOpen(previous => !previous);
    window.addEventListener("toggle-earth-globe", toggle);
    return () => window.removeEventListener("toggle-earth-globe", toggle);
  }, []);
  return open ? <OpenGlobe onClose={() => setOpen(false)} /> : null;
}

function OpenGlobe({ onClose }: { onClose: () => void }) {
  const { nodes } = useNodeData();
  const {
    earthLightBgImage,
    earthDarkBgImage,
    earthLightGlobeImage,
    earthDarkGlobeImage,
    earthGlobeLogoUrl,
    earthGlobeLogoShape,
  } = useAppConfig();
  const { appearance } = useTheme();
  const { t } = useLocale();

  const [isClosing, setIsClosing] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);

  const isDark = appearance === "dark";
  const themeColor = getComputedStyle(document.querySelector(".radix-themes") ?? document.documentElement)
    .getPropertyValue("--accent-9").trim() || "#3b82f6";

  // 背景配置
  const bgConfig = useMemo(() => {
    const bg = "rgba(0, 0, 0, 0)";
    if (isDark) {
      return {
        bg,
        bgImage: earthDarkBgImage || null,
        globeImage:
          earthDarkGlobeImage ||
          "//upload.wikimedia.org/wikipedia/commons/b/b3/Solarsystemscope_texture_8k_earth_nightmap.jpg",
        atmosphere: themeColor,
      };
    }
    return {
      bg,
      bgImage: earthLightBgImage || null,
      globeImage:
        earthLightGlobeImage ||
        "//upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg",
      atmosphere: "#3b82f6",
    };
  }, [
    isDark,
    earthLightBgImage,
    earthDarkBgImage,
    earthLightGlobeImage,
    earthDarkGlobeImage,
    themeColor,
  ]);

  // 处理节点数据
  const { formattedData, arcsData, totalCount } = useMemo(() => processData(nodes), [nodes]);

  const handleCloseModal = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.id === "earth-modal-overlay" ||
      target.id === "earth-modal-content"
    ) {
      setIsClosing(true);
    }
  }, []);

  return (
    <div
      id="earth-modal-overlay"
      className={`custom-alert-overlay earth-modal-overlay${isClosing ? " closing" : ""}`}
      style={{ display: "flex" }}
      onClick={handleCloseModal}
      onAnimationEnd={event => { if (isClosing && event.target === event.currentTarget) onClose(); }}>
      <div
        id="earth-modal-content"
        className={`custom-alert-modal earth-modal-content${isClosing ? " closing" : ""}`}>
        <div className="earth-overlay-counter">
          <span className="counter-label">{t("enhanced.earth.totalServers")}</span>
          <span className="counter-value">{totalCount}</span>
        </div>
        <div
          id="earth-render-area"
          className={globeReady ? "ready" : ""}>
          <Suspense
            fallback={
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "100%",
                  color: "var(--gray-11)",
                }}>
                {t("enhanced.earth.loading")}
              </div>
            }>
            <GlobeComponent
              pointsData={formattedData}
              arcsData={arcsData}
              bgConfig={bgConfig}
              themeColor={themeColor}
              userLat={formattedData[0]?.lat ?? 0}
              userLng={formattedData[0]?.lng ?? 0}
              earthGlobeLogoUrl={earthGlobeLogoUrl}
              earthGlobeLogoShape={earthGlobeLogoShape}
              onReady={() => setGlobeReady(true)}
            />
          </Suspense>
        </div>
        <div
          id="earth-tooltip"
          style={{ display: "none" }}
        />
      </div>
    </div>
  );
}
