import type { TrafficSummary } from "@/dstatus-theme";
import { useLocale } from "@/config/hooks";
import { ProgressBar } from "../ui/progress-bar";
import { CircleProgress } from "../ui/progress-circle";

interface PeriodTrafficProps {
  traffic: TrafficSummary;
  style: "linear" | "circular";
}

function billedRatio({ usedToLimitRatio, used, limit, usage }: TrafficSummary) {
  const bytesRatio = used != null && used >= 0 && limit != null && limit > 0 ? used / limit : null;
  const progressRatio = usage != null && Number.isFinite(usage) ? usage / 100 : null;
  if (usedToLimitRatio != null && Number.isFinite(usedToLimitRatio) && usedToLimitRatio >= 0) {
    // Older ledger projections also round or cap the raw ratio to the progress field.
    if (usedToLimitRatio !== progressRatio || bytesRatio == null) return usedToLimitRatio;
  }
  return bytesRatio ?? progressRatio;
}

export function PeriodTraffic({ traffic, style }: PeriodTrafficProps) {
  const { t } = useLocale();
  const format = window.DStatusTheme.format;
  if (traffic.availability !== "ok") return <span>{format.availability(traffic.availability).text}</span>;
  if (traffic.readState !== "ok") {
    return <span>{format.trafficState(traffic).text}</span>;
  }
  const ratio = traffic.unlimited === false ? billedRatio(traffic) : null;
  const percent = ratio != null && Number.isFinite(ratio) ? ratio * 100 : null;
  const label = percent != null && percent > 0 && percent < 0.05
    ? `<${format.percent(0.1, 1).text}` : format.ratio(ratio, 1).text;
  const limit = traffic.unlimited ? t("format.trafficLimitInfinite") : format.bytes(traffic.limit).text;
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1 tabular-nums">
      {percent != null && (style === "circular"
        ? <span className="inline-flex items-center gap-1">
            <CircleProgress value={percent} size={34} strokeWidth={3} label={label} showPercentage={label.length <= 5} />
            {label.length > 5 && <span>{label}</span>}
          </span>
        : <div className="flex max-w-full items-center gap-1">
            <span className="w-10"><ProgressBar value={percent} h="h-1.5" /></span>
            <span>{label}</span>
          </div>)}
      <span className="min-w-0 whitespace-normal wrap-anywhere">{format.bytes(traffic.used).text} / {limit}</span>
    </div>
  );
}
