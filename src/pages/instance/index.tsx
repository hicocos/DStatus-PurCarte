import { useState, useEffect, lazy, Suspense, useMemo } from "react";
import { useParams } from "react-router-dom";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import type { HistoryRange, NetworkQualityRange } from "@/dstatus-theme";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Instance from "./Instance";
const LoadCharts = lazy(() => import("./LoadCharts"));
const PingChart = lazy(() => import("./PingChart"));
import Loading from "@/components/loading";
import Flag from "@/components/sections/Flag";
import { useAppConfig } from "@/config";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";
import { Card } from "@/components/ui/card";
import { useHostStore } from "@/hooks/useHostStore";
import { LOAD_RANGES, PING_HOURS } from "@/services/dstatus-history";

const InstancePage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const { nodes: staticNodes, loading: nodesLoading, error: nodeError } = useNodeData();
  const { liveData } = useLiveData();
  const staticNode = useMemo(() => staticNodes.find(n => n.uuid === uuid), [staticNodes, uuid]);
  const router = window.DStatusTheme.router;
  const route = useHostStore(router.route);
  const { enableInstanceDetail, enablePingChart } = useAppConfig();
  const chartType = route.params.tab === "network-quality" && enablePingChart ? "ping" : "load";
  const [displayedChartType, setDisplayedChartType] = useState<"load" | "ping">(
    chartType
  );
  const [chartAnimationState, setChartAnimationState] = useState<
    "idle" | "fading-out" | "fading-in"
  >("fading-in");
  const range = route.params.query?.range;
  const loadRange: HistoryRange = LOAD_RANGES.find(item => item.key === range)?.key ?? "10min";
  const pingRange: NetworkQualityRange = range && Object.hasOwn(PING_HOURS, range)
    ? range as NetworkQualityRange : "1h";
  const selectChart = (tab: "overview" | "network-quality", nextRange?: HistoryRange | NetworkQualityRange) => {
    if (uuid) router.navigate(router.href("node", { sid: uuid, tab, query: { range: nextRange } }));
  };
  const isMobile = useIsMobile();
  const { t } = useLocale();

  const stats = useMemo(() => {
    if (!staticNode || !liveData) return undefined;
    return liveData[staticNode.uuid];
  }, [staticNode, liveData]);

  const node = staticNode;
  const isOnline = stats?.online ?? false;
  useEffect(() => {
    if (chartType === displayedChartType) {
      if (chartAnimationState === "fading-in") {
        const timer = setTimeout(() => setChartAnimationState("idle"), 300);
        return () => clearTimeout(timer);
      }
      return;
    }

    setChartAnimationState("fading-out");

    const outTimer = setTimeout(() => {
      setDisplayedChartType(chartType);
      setChartAnimationState("fading-in");
    }, 200);

    return () => clearTimeout(outTimer);
  }, [chartType, displayedChartType, chartAnimationState]);

  const handleChartTypeChange = (nextType: "load" | "ping") => {
    if (nextType === chartType || chartAnimationState === "fading-out") {
      return;
    }
    selectChart(nextType === "ping" ? "network-quality" : "overview", nextType === "ping" ? pingRange : loadRange);
  };

  if (!node || !staticNode) {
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
      <Card className="flex items-center justify-between p-4 mb-4 text-primary">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            className="flex-shrink-0"
            variant="outline"
            size="icon"
            aria-label="首页"
            onClick={() => window.DStatusTheme.router.navigate(window.DStatusTheme.router.href("home"))}>
            <ArrowLeft />
          </Button>
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region}></Flag>
            <span className="text-xl md:text-2xl font-bold truncate md:whitespace-normal md:break-words">{node.name}</span>
          </div>
          <span className="text-sm text-secondary-foreground flex-shrink-0">
            {isOnline ? t("node.online") : t("node.offline")}
          </span>
        </div>
      </Card>

      {enableInstanceDetail && node && <Instance node={node} />}

      <div className="flex flex-col items-center w-full space-y-4">
        <div
          className={`flex w-full ${
            isMobile
              ? "flex-col items-center space-y-4"
              : "items-center justify-center gap-4"
          }`}
        >
          <Card className="flex-shrink-0 p-2">
            <div className="flex justify-center space-x-2">
              <Button
                variant={chartType === "load" ? "default" : "ghost"}
                size="sm"
                onClick={() => handleChartTypeChange("load")}>
                {t("instancePage.optionLoad")}
              </Button>
              {enablePingChart && (
                <Button
                  variant={chartType === "ping" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => handleChartTypeChange("ping")}>
                  {t("instancePage.optionPing")}
                </Button>
              )}
            </div>
          </Card>
          <Card
            className={`min-w-0 max-w-full justify-center p-2 ${
              isMobile ? "w-full" : ""
            }`}
          >
            <div className="flex space-x-2 overflow-x-auto whitespace-nowrap">
              {chartType === "load" ? LOAD_RANGES.map(({ key }) => (
                <Button key={key} size="sm" variant={loadRange === key ? "default" : "ghost"}
                  onClick={() => selectChart("overview", key)}>{key}</Button>
              )) : (Object.keys(PING_HOURS) as NetworkQualityRange[]).map(key => (
                <Button key={key} size="sm" variant={pingRange === key ? "default" : "ghost"}
                  onClick={() => selectChart("network-quality", key)}>{key}</Button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div
        className={
          chartAnimationState === "fading-out"
            ? "fade-out"
            : chartAnimationState === "fading-in"
            ? "fade-in"
            : undefined
        }>
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-96">
              <Loading text={t("chart.loading")} />
            </div>
          }>
          {displayedChartType === "load" && staticNode ? (
            <LoadCharts
              node={staticNode}
              range={loadRange}
              liveData={stats}
            />
          ) : displayedChartType === "ping" &&
            staticNode && enablePingChart ? (
            <PingChart
              node={staticNode}
              range={pingRange}
            />
          ) : displayedChartType === "ping" ? (
            <div className="flex min-h-96 items-center justify-center text-secondary-foreground">
              {t("pingOverview.noData")}
            </div>
          ) : null}
        </Suspense>
      </div>
    </div>
  );
};

export default InstancePage;
