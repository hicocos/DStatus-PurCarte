import { lazy, Suspense, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import type { HistoryRange, NetworkQualityRange } from "@/dstatus-theme";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Instance from "./Instance";
import TrafficDetails from "./TrafficDetails";
const LoadCharts = lazy(() => import("./LoadCharts"));
const PingChart = lazy(() => import("./PingChart"));
import Loading from "@/components/loading";
import Flag from "@/components/sections/Flag";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { Card } from "@/components/ui/card";
import { useHostStore } from "@/hooks/useHostStore";
import { LOAD_RANGES, useNetworkRanges } from "@/services/dstatus-history";

const InstancePage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const { nodes: staticNodes, loading: nodesLoading, error: nodeError } = useNodeData();
  const { liveData } = useLiveData();
  const node = useMemo(() => staticNodes.find(n => n.uuid === uuid), [staticNodes, uuid]);
  const router = window.DStatusTheme.router;
  const route = useHostStore(router.route);
  const { enableInstanceDetail, enablePingChart } = useAppConfig();
  const chartType = route.params.tab === "network-quality" && enablePingChart ? "ping" : "load";
  const range = route.params.query?.range;
  const loadRange: HistoryRange = LOAD_RANGES.find(item => item.key === range)?.key ?? "10min";
  const { available: pingRanges, unavailable } = useNetworkRanges();
  const pingRange = pingRanges.find(key => key === range) ?? pingRanges[0];
  const selectChart = (tab: "overview" | "network-quality", nextRange?: HistoryRange | NetworkQualityRange) => {
    if (!uuid) return;
    // SDK 0.4 updates the URL in traffic.setView without emitting a route change.
    const value = new URLSearchParams(window.location.search).get("view");
    const view = value === "monthly" || value === "period" ? value : undefined;
    router.navigate(router.href("node", { sid: uuid, tab, query: { ...route.params.query, view, range: nextRange } }));
  };
  const { t } = useLocale();

  const stats = node ? liveData?.[node.uuid] : undefined;
  const isOnline = stats?.online ?? false;
  if (!node) {
    if (nodesLoading && !nodeError) {
      return (
        <div className="flex items-center justify-center h-full">
          <Loading text={t("instancePage.loadingNodeInfo")} />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center h-full">
        {nodeError || t("instancePage.nodeNotFound")}
      </div>
    );
  }

  return (
    <div className="text-card-foreground space-y-4 my-4 fade-in @container">
      <Card className="flex items-start gap-3 p-3 sm:items-center sm:p-4">
        <Button asChild variant="outline" size="icon" className="size-11">
          <Link to="/" aria-label={t("go_to_home")} title={t("go_to_home")}>
            <ArrowLeft aria-hidden />
          </Link>
        </Button>
        <div className="min-w-0 flex-1 self-center">
          <div className="flex min-w-0 items-start gap-2 text-primary">
            <Flag region={node.regionBadge} />
            <h1 className="min-w-0 text-lg leading-snug font-bold wrap-anywhere sm:text-2xl">{node.name}</h1>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm text-secondary-foreground">
            <span aria-hidden className={`size-2 shrink-0 rounded-full ${isOnline ? "bg-(--green-10)" : "bg-(--gray-9)"}`} />
            {isOnline ? t("node.online") : t("node.offline")}
          </div>
        </div>
      </Card>

      {enableInstanceDetail && <Instance node={node} />}
      {chartType === "load" && <TrafficDetails key={node.uuid} sid={node.uuid} />}

      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-center">
        {enablePingChart && (
          <Card className="grid grid-cols-2 gap-1 p-1.5">
            <Button size="sm" className="h-11" variant={chartType === "load" ? "default" : "ghost"}
              aria-pressed={chartType === "load"} onClick={() => chartType !== "load" && selectChart("overview", loadRange)}>
              {t("instancePage.optionLoad")}
            </Button>
            <Button size="sm" className="h-11" variant={chartType === "ping" ? "default" : "ghost"}
              aria-pressed={chartType === "ping"} onClick={() => chartType !== "ping" && selectChart("network-quality", pingRange)}>
              {t("instancePage.optionPing")}
            </Button>
          </Card>
        )}
        <Card className={`grid min-w-0 grid-cols-3 gap-1 p-1.5 md:flex md:flex-wrap ${chartType === "load" ? "@min-[300px]:grid-cols-6" : "@min-[252px]:grid-cols-5"}`}>
          {chartType === "load" ? LOAD_RANGES.map(({ key }) => (
            <Button key={key} size="sm" className="h-11 px-1.5 md:px-3" variant={loadRange === key ? "default" : "ghost"}
              aria-pressed={loadRange === key} onClick={() => loadRange !== key && selectChart("overview", key)}>{key}</Button>
          )) : pingRanges.map(key => (
            <Button key={key} size="sm" className="h-11 px-1.5 md:px-3" variant={pingRange === key ? "default" : "ghost"}
              aria-pressed={pingRange === key} onClick={() => pingRange !== key && selectChart("network-quality", key)}>{key}</Button>
          ))}
        </Card>
      </div>

      <div className="min-w-0">
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-96">
              <Loading text={t("chart.loading")} />
            </div>
          }>
          {chartType === "load" ? (
            <LoadCharts
              key={node.uuid}
              node={node}
              range={loadRange}
              liveData={stats}
            />
          ) : pingRange ? (
            <PingChart
              node={node}
              range={pingRange}
            />
          ) : <p role="status">{unavailable || t("chart.noData")}</p>}
        </Suspense>
      </div>
    </div>
  );
};

export default InstancePage;
