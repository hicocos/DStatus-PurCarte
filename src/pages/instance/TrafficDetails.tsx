import { useId, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/config/hooks";
import type { NodeHandle, TrafficGranularity } from "@/dstatus-theme";
import { useHostStore } from "@/hooks/useHostStore";
import { readResource } from "@/services/dstatus-history";

const granularities: TrafficGranularity[] = ["hour", "day", "month"];

function TrafficHistory({ handle }: { handle: NodeHandle }) {
  const { t } = useLocale();
  const { format } = window.DStatusTheme;
  const [granularity, setGranularity] = useState<TrafficGranularity>("day");
  const store = useMemo(() => handle.trafficHistory(granularity), [handle, granularity]);
  const resource = useHostStore(store);
  const { data, error, loading, stale } = readResource(resource);
  const issue = data && data.availability !== "ok" ? format.availability(data.availability).text
    : data && data.readState !== "ok" ? (data.error ? format.error(data.error).text : format.state("read", data.readState).text) : null;
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-1" role="group" aria-label={t("trafficDetails.history")}>
      {granularities.map(key => <Button key={key} size="sm" className="h-11" aria-pressed={key === granularity}
        variant={key === granularity ? "secondary" : "ghost"} onClick={() => setGranularity(key)}>
        {t("trafficDetails." + key)}
      </Button>)}
    </div>
    {data?.buckets.length && !issue && (stale || error)
      ? <p role="status">{[error, stale && t("displayPrefs.stale")].filter(Boolean).join(" · ")}</p> : null}
    {issue || !data?.buckets.length ? <p role="status">{issue || error || t(loading ? "chart.loadingData" : "chart.noData")}</p> :
      <div className="max-h-72 overflow-auto overscroll-contain">
        <table className="w-full text-start text-sm tabular-nums">
          <caption className="sr-only">{t("trafficDetails.history")}</caption>
          <thead className="sticky top-0 bg-(--color-panel-solid)">
            <tr>{["trafficDetails.window", "chart.download", "chart.upload"].map(key =>
              <th scope="col" key={key} className="p-2 text-start">{t(key)}</th>)}</tr>
          </thead>
          <tbody>{data.buckets.slice().reverse().map(bucket => {
            const valid = bucket.state === "ok" || bucket.state === "partial";
            return <tr key={bucket.startAt} className="border-t border-(--gray-a4)">
              <th scope="row" className="p-2 text-start font-normal">
                {format.dateTimeRange(bucket.startAt, bucket.endAt, bucket.timeZone ?? undefined).text}
                {bucket.current && <span className="ms-1 text-xs">{t("trafficDetails.current")}</span>}
                {bucket.state !== "ok" && <span className="block text-xs">{bucket.state === "partial"
                  ? t("trafficDetails.partial") : format.state("read", bucket.state).text}</span>}
              </th>
              <td className="p-2">{format.bytes(valid ? bucket.in : null).text}</td>
              <td className="p-2">{format.bytes(valid ? bucket.out : null).text}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </div>;
}

function TrafficPanel({ sid }: { sid: string }) {
  const { t } = useLocale();
  const { format } = window.DStatusTheme;
  const handle = useMemo(() => window.DStatusTheme.node(sid), [sid]);
  const resource = useHostStore(handle.traffic);
  const { data, error, loading, stale } = readResource(resource);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyId = useId();
  const summary = data && data[data.effectiveView];
  const valid = summary?.availability === "ok" && summary.readState === "ok";
  const stateText = !summary ? t(loading ? "chart.loadingData" : "chart.noData")
    : summary.availability !== "ok" ? format.availability(summary.availability).text
    : summary.error ? format.error(summary.error).text : format.trafficState(summary).text;
  const precision = summary?.availability === "ok" ? format.trafficPrecision(summary.precision).text : "";
  const metrics = summary && valid ? [
    [t("trafficDetails.used"), format.bytes(summary.used).text],
    [t("trafficDetails.limit"), summary.unlimited ? t("format.trafficLimitInfinite") : format.bytes(summary.limit).text],
    ...(!summary.unlimited ? [[t("trafficDetails.remaining"), format.bytes(summary.remaining).text]] : []),
    [t("chart.download"), format.bytes(summary.inUsed).text],
    [t("chart.upload"), format.bytes(summary.outUsed).text],
    [t("trafficDetails.today"), format.bytes(summary.todayUsed).text],
    [t("trafficDetails.reset"), format.trafficReset(summary).text],
  ] : [];
  return <div className="space-y-3 border-t border-(--gray-a5) px-4 py-3">
    {data && data.availableViews.length > 0 && <div className="flex flex-wrap gap-1">
      {data.availableViews.map(view => <Button key={view} size="sm" className="h-11" aria-pressed={view === data.effectiveView}
        variant={view === data.effectiveView ? "secondary" : "ghost"} onClick={() => handle.traffic.setView(view)}>
        {t("trafficDetails." + view)}
      </Button>)}
    </div>}
    {(error || stale) && <p role="status">{[error, stale && t("displayPrefs.stale")].filter(Boolean).join(" · ")}</p>}
    {valid ? <dl className="grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-4">
      {metrics.map(([label, value]) => <div key={label} className="min-w-0">
        <dt className="text-sm text-secondary-foreground">{label}</dt><dd className="wrap-anywhere font-medium">{value}</dd>
      </div>)}
    </dl> : !error && <p role="status">{stateText}</p>}
    {precision && <p className="text-sm text-secondary-foreground">{precision}</p>}
    {resource.availability === "ok" && <>
      <Button variant="outline" size="sm" className="h-11" aria-expanded={historyOpen} aria-controls={historyId}
        onClick={() => setHistoryOpen(!historyOpen)}>{t("trafficDetails.history")}</Button>
      <div id={historyId} hidden={!historyOpen}>{historyOpen && <TrafficHistory handle={handle} />}</div>
    </>}
  </div>;
}

export default function TrafficDetails({ sid }: { sid: string }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return <Card>
    <button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 px-4 text-start font-semibold"
      aria-controls={panelId} aria-expanded={open} onClick={() => setOpen(!open)}>
      {t("trafficDetails.title")}<ChevronDown aria-hidden className={open ? "size-4 rotate-180" : "size-4"} />
    </button>
    <div id={panelId} hidden={!open}>{open && <TrafficPanel sid={sid} />}</div>
  </Card>;
}
