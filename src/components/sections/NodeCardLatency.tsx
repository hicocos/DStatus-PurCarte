import { useId, useState } from "react";
import { MetricSparkline } from "@/components/ui/MetricSparkline";
import type { CardLatencyReading } from "@/services/home-latency";
import { ChevronDown } from "lucide-react";
import { useLocale } from "@/config/hooks";
import { useNodeCardLatency } from "@/contexts/HomeLatencyContext";
import "./node-card-latency.css";

const previewCount = 4;

function RouteReading({ item }: { item: CardLatencyReading }) {
  const { t } = useLocale();
  const { format } = window.DStatusTheme;
  const text = item.unresponsive ? t("cardDisplay.noResponse")
    : item.latencyMs === null ? "—" : format.latency(item.latencyMs).text;
  const hint = item.latencyMs === null && !item.unresponsive
    ? item.state === "fresh" || item.state === "partial" ? t("chart.noData") : format.state("network", item.state).text
    : text;
  const points = item.trend?.points ?? [];
  const values = points.flatMap(point => point.value === null ? [] : [point.value]);
  const losses = points.filter(point => point.lost);
  const visible = values.length > 0 || losses.length > 0;
  const low = values.length ? Math.min(...values) : 0;
  const high = values.length ? Math.max(...values) : 0;
  const padding = Math.max(1, high * .04, (high - low) * .1);
  const archive = item.trend?.window;
  const source = archive ? t("cardDisplay.latencyArchive", {
    range: format.dateTimeRange(archive.start, archive.end).text,
  }) : t("cardDisplay.latencyLive");
  const summary = [item.name, source, values.length > 0 && (low === high ? format.latency(low).text
    : format.latency(low).text + " – " + format.latency(high).text), losses.length > 0 && t("cardDisplay.noResponse") + " ×" + losses.length]
    .filter(Boolean).join(" · ");
  const start = points[0]?.time ?? 0;
  const end = points.at(-1)?.time ?? start;
  return <div className="latency-route" data-severity={item.unresponsive ? "critical" : item.severity}>
    <dt title={item.name}>{item.name}</dt>
    <dd className="latency-now" data-state={item.unresponsive ? "loss" : item.latencyMs === null ? "unknown" : undefined}
      title={hint}>{text}</dd>
    {visible && <dd className="latency-trace" data-source={archive ? "archive" : "session"} title={summary}>
      <MetricSparkline points={points} label={summary} maxGap={item.trend?.maxGap}
        minValue={Math.max(0, low - padding)} maxValue={high + padding} />
      {losses.length > 0 && <span className="latency-losses" aria-hidden="true">
        {losses.map(point => <i key={point.time} style={{
          left: (start === end ? 100 : 100 * (point.time - start) / (end - start)) + "%",
        }} />)}
      </span>}
    </dd>}
  </div>;
}

export function NodeCardLatency({ sid, table = false }: { sid: string; table?: boolean }) {
  const readings = useNodeCardLatency(sid);
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const { t } = useLocale();
  if (!readings.length) return null;
  const shown = expanded ? readings : readings.slice(0, previewCount);
  const more = readings.length - previewCount;
  const toggle = more > 0 && <button type="button" className="node-card-latency-toggle" aria-expanded={expanded} aria-controls={listId}
    aria-label={t(expanded ? "cardDisplay.lessLines" : "cardDisplay.moreLines", { count: more })}
    onClick={event => { event.stopPropagation(); setExpanded(value => !value); }}>
    {expanded ? null : `+${more}`}<ChevronDown aria-hidden size={13} />
  </button>;
  return <div className="node-card-latency">
    {!table && <div className="node-card-latency-header"><span>{t("cardDisplay.latency")}</span>
      {shown[0].trend?.window && shown.every(item => item.trend?.window?.range === shown[0].trend?.window?.range)
        && <span className="latency-window">{shown[0].trend.window.range}</span>}
      {toggle}</div>}
    <dl id={listId} aria-label={t("cardDisplay.latency")} className="node-card-latency-lines">
      {shown.map(item => <RouteReading key={item.id} item={item} />)}
    </dl>
    {table && toggle}
  </div>;
}
