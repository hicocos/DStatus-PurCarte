import { useMemo } from "react";
import { useNodeSpeedHistory } from "@/hooks/useNodeSpeedHistory";
import { useLocale } from "@/config/hooks";
import { MetricSparkline } from "@/components/ui/MetricSparkline";

export function NodeSpeedSparkline({ sid, className = "" }: { sid: string; className?: string }) {
  const samples = useNodeSpeedHistory(sid);
  const { t } = useLocale();
  const series = useMemo(() => ({
    up: samples.map(({ time, up }) => ({ time, value: up })),
    down: samples.map(({ time, down }) => ({ time, value: down })),
  }), [samples]);
  if (!samples.some(sample => sample.up !== null || sample.down !== null)) return null;
  return <MetricSparkline className={className} points={series.up} secondaryPoints={series.down} label={t("cardDisplay.speedTrend")} />;
}
