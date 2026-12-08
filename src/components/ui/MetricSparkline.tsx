import { useId, useMemo } from "react";
import { useAppConfig } from "@/config/hooks";
import { sparkTraces, type MetricPoint } from "@/services/metric-sparkline";
import "./metric-sparkline.css";

interface Props {
  points: readonly MetricPoint[];
  secondaryPoints?: readonly MetricPoint[];
  label: string;
  className?: string;
  minValue?: number;
  maxValue?: number;
  maxGap?: number;
}

export function MetricSparkline({ points, secondaryPoints, label, className = "", minValue, maxValue, maxGap }: Props) {
  const id = useId();
  const smooth = useAppConfig().localSettings.cardDisplay.trendStyle === "wave";
  const traces = useMemo(() => sparkTraces(secondaryPoints ? [points, secondaryPoints] : [points], smooth, minValue, maxValue, maxGap),
    [points, secondaryPoints, smooth, minValue, maxValue, maxGap]);
  return (
    <svg className={`metric-sparkline ${className}`} role="img" aria-label={label}
      data-style={smooth ? "wave" : "line"} viewBox="0 0 160 40" preserveAspectRatio="none">
      <title>{label}</title>
      <path className="spark-guide" d="M3 36H157" />
      {traces.map((runs, i) => {
        const gradient = id + "-fill-" + i;
        return <g key={i} className={i === 0 ? "spark-primary" : "spark-secondary"}>
          {smooth && runs.some(run => run.area) && <>
            <defs>
              <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
                <stop stopColor="currentColor" stopOpacity=".19" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {runs.map((run, j) => run.area && <path key={j} d={run.area} fill={`url(#${gradient})`} />)}
          </>}
          {runs.map((run, j) => <g key={j}>
            {run.line && <path className="spark-stroke" d={run.line} />}
            {(!run.line || j === runs.length - 1) && <path className="spark-point" d={run.dot} />}
          </g>)}
        </g>;
      })}
    </svg>
  );
}
