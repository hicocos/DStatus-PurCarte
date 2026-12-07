import { memo, useEffect, useState } from "react";
import type { RegionSummary } from "@/dstatus-theme";
import { useLocale } from "@/config/hooks";
import Flag from "@/components/sections/Flag";

type CountryPath = { code: string; path: string };
const WIDTH = 800;
const HEIGHT = 400;

// Geometry is static for this dialog. Live node frames only change highlighted countries.
function useCountryPaths() {
  const [paths, setPaths] = useState<CountryPath[] | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      const map = await window.DStatusTheme.load("map");
      const outline = await map.outline();
      if (!active) return;
      setPaths(outline.countries.map(country => ({
        code: country.code,
        path: country.polygons.flatMap(polygon => polygon.map(ring =>
          ring.map(([lon, lat], index) => {
            const [x, y] = map.project(lon, lat, WIDTH, HEIGHT);
            return (index ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
          }).join("") + "Z"
        )).join(""),
      })));
    }
    void load().catch(() => { if (active) setPaths([]); });
    return () => { active = false; };
  }, []);
  return paths;
}

export const RegionMap = memo(function RegionMap({ regions, flags, speed }: {
  regions: RegionSummary[];
  flags: boolean;
  speed: boolean;
}) {
  const { t } = useLocale();
  const paths = useCountryPaths();
  const { format } = window.DStatusTheme;
  const present = new Set(regions.flatMap(region => region.code ? [region.code] : []));
  return (
    <div className="min-h-0 overflow-auto overscroll-contain px-4 pb-4">
      {paths === null ? <p role="status">{t("chart.loadingData")}</p> : paths.length > 0 && (
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="mx-auto w-full max-h-[40dvh]">
          {paths.map(({ code, path }) => <path key={code} d={path} fillRule="evenodd"
            fill={present.has(code) ? "var(--accent-9)" : "var(--gray-5)"}
            stroke="var(--color-panel-solid)" strokeWidth=".6" />)}
        </svg>
      )}
      <ul className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] gap-2">
        {regions.map(region => (
          <li key={region.kind + "/" + region.code} className="rounded-lg border border-(--gray-a5) px-3 py-2">
            <div className="flex items-center gap-2">
              {flags && <Flag region={region} small />}
              <strong className="min-w-0 flex-1 wrap-anywhere">{format.region(region).text}</strong>
              <span className="text-sm">{t("node.online")} {region.online}/{region.total}</span>
            </div>
            {speed && <div className="mt-1 flex flex-wrap gap-x-3 text-sm tabular-nums">
              <span>{t("node.uploadPrefix")} {format.speed(region.speed.out).text}</span>
              <span>{t("node.downloadPrefix")} {format.speed(region.speed.in).text}</span>
            </div>}
          </li>
        ))}
      </ul>
      {!regions.length && <p role="status">{t("chart.noData")}</p>}
    </div>
  );
});
