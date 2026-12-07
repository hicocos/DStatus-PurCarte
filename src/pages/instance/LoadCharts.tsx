import { memo, useState } from "react";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceDot,
  Tooltip,
} from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { NodeData } from "@/types/node";
import { formatBytes } from "@/utils";
import { Flex } from "@radix-ui/themes";
import { useLoadCharts } from "@/hooks/useLoadCharts";
import { CustomTooltip } from "@/components/ui/tooltip";
import type { RpcNodeStatus } from "@/types/rpc";
import { useLocale } from "@/config/hooks";
import type { DiskHistoryRange, HistoryRange } from "@/dstatus-theme";
import { LOAD_RANGES } from "@/services/dstatus-history";

interface LoadChartsProps {
  node: NodeData;
  range: HistoryRange;
  liveData?: RpcNodeStatus;
}

const DISK_RANGES: readonly DiskHistoryRange[] = ["7d", "30d", "90d", "all"];

const formatPercent = (value: unknown, decimals = 2) =>
  typeof value === "number" && Number.isFinite(value) ? `${value.toFixed(decimals)}%` : "—";
const formatRate = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? formatBytes(value, true) : "—";

const LoadCharts = memo(
  ({ node, range, liveData }: LoadChartsProps) => {
    const [diskRange, setDiskRange] = useState<DiskHistoryRange>("7d");
    const [selectedMount, setMount] = useState("");
    const { loadPlot, speedPlot, diskPlot, load, speed, disk, mounts, selected, loadBounds, speedBounds, diskBounds } =
      useLoadCharts(node.uuid, range, diskRange, selectedMount);
    const hours = LOAD_RANGES.find(option => option.key === range)!.hours;
    const { t } = useLocale();
    const { format } = window.DStatusTheme;

    // 样式和颜色
    const cn = "flex flex-col w-full overflow-hidden";
    const chartMargin = { top: 8, right: 16, bottom: 8, left: 16 };
    const colors = ["#F38181", "#FCE38A", "#EAFFD0", "#95E1D3"];

    // 图表配置
    const chartConfigs = [
      {
        id: "cpu", resource: load, bounds: loadBounds,
        title: t("chart.cpu"),
        type: "area",
        value: formatPercent(liveData?.cpu),
        dataKey: "cpu",
        yAxisDomain: [0, 100],
        yAxisFormatter: (value: number, index: number) =>
          index !== 0 ? `${value}%` : "",
        color: colors[0],
        plot: loadPlot,
        tooltipFormatter: (value: unknown) => formatPercent(value),
        tooltipLabel: t("chart.cpuUsageTooltip"),
      },
      {
        id: "memory", resource: load, bounds: loadBounds,
        title: t("chart.memory"),
        type: "area",
        value: (
          <Flex gap="0" direction="column" align="end">
            <label>
              {Number.isFinite(liveData?.ram) && liveData && Number.isFinite(node.mem_total)
                ? `${formatBytes(liveData.ram)} / ${formatBytes(
                    node.mem_total
                  )}`
                : t("node.notAvailable")}
            </label>
            <label>
              {node?.swap_total === 0
                ? t("node.off")
                : Number.isFinite(liveData?.swap) && liveData && Number.isFinite(node.swap_total)
                ? `${formatBytes(liveData.swap)} / ${formatBytes(
                    node.swap_total
                  )}`
                : t("node.notAvailable")}
            </label>
          </Flex>
        ),
        series: [
          {
            dataKey: "ram",
            color: colors[0],
            tooltipLabel: t("chart.memoryUsageTooltip"),
            tooltipFormatter: (value: unknown) => formatPercent(value),
          },
          {
            dataKey: "swap",
            color: colors[1],
            tooltipLabel: t("chart.swapUsageTooltip"),
            tooltipFormatter: (value: unknown) => formatPercent(value),
          },
        ],
        yAxisDomain: [0, 100],
        yAxisFormatter: (value: number, index: number) =>
          index !== 0 ? `${value}%` : "",
        plot: loadPlot,
      },
      {
        id: "disk", resource: disk, bounds: diskBounds,
        title: t("chart.disk"), type: "area", dataKey: "disk", color: colors[2],
        plot: diskPlot, yAxisDomain: [0, 100], yAxisFormatter: (value: number) => `${value}%`,
        value: (
          <div className="flex min-w-0 max-w-full items-center gap-1 sm:max-w-56">
            {mounts.length > 0 && (
              <select aria-label={t("chart.diskMount")} title={selected?.label} className="h-11 min-w-0 truncate rounded-md border border-(--gray-a5) bg-transparent px-1" value={selected?.key}
                onChange={event => setMount(event.target.value)}>
                {mounts.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
              </select>
            )}
            <select aria-label={t("chart.diskRange")} className="h-11 shrink-0 rounded-md border border-(--gray-a5) bg-transparent px-1"
              value={diskRange} onChange={event => setDiskRange(event.target.value as DiskHistoryRange)}>
              {DISK_RANGES.map(key => <option key={key}>{key}</option>)}
            </select>
          </div>
        ),
        tooltipLabel: t("chart.diskUsageTooltip"), tooltipFormatter: (value: unknown) => formatPercent(value),
      },
      {
        id: "network", resource: speed, bounds: speedBounds,
        title: t("chart.network"),
        type: "line",
        value: (
          <>
            <Flex gap="0" align="end" direction="column">
              <span>
                {t("node.uploadPrefix")}{" "}
                {formatRate(liveData?.net_out)}
              </span>
              <span>
                {t("node.downloadPrefix")}{" "}
                {formatRate(liveData?.net_in)}
              </span>
            </Flex>
          </>
        ),
        series: [
          {
            dataKey: "net_in",
            color: colors[0],
            tooltipLabel: t("chart.download"),
            tooltipFormatter: (value: unknown) =>
              formatRate(value),
          },
          {
            dataKey: "net_out",
            color: colors[3],
            tooltipLabel: t("chart.upload"),
            tooltipFormatter: (value: unknown) =>
              formatRate(value),
          },
        ],
        yAxisFormatter: (value: number, index: number) =>
          index !== 0 ? formatRate(value) : "",
        plot: speedPlot,
      },
    ];

    // 根据配置渲染图表
    const renderChart = (config: any) => {
      const { loading, error, stale } = config.resource;
      const historyBounds = config.bounds;
      const axisHours = historyBounds ? (historyBounds.end - historyBounds.start) / 3_600_000 : hours;
      const keys: string[] = config.series?.map((series: { dataKey: string }) => series.dataKey) ?? [config.dataKey];
      const plot: typeof loadPlot = config.plot;
      const isDataEmpty = !keys.some(key => plot.present.has(key));
      const ChartComponent = config.type === "area" ? AreaChart : LineChart;
      const DataComponent =
        config.type === "area" ? Area : (Line as React.ComponentType<any>);

      // 只指定高度，让宽度自适应
      const chartProps = {
        height: 140, // 更小的高度以确保完全适应容器
        style: { overflow: "visible" }, // 通过内联样式解决Safari溢出问题
      };

      const chartConfig = config.series
        ? config.series.reduce((acc: any, series: any) => {
            acc[series.dataKey] = {
              label: series.tooltipLabel || series.dataKey,
              color: series.color,
            };
            return acc;
          }, {})
        : {
            [config.dataKey]: {
              label: config.tooltipLabel || config.dataKey,
              color: config.color,
            },
          };

      return (
        <Card className={cn} key={config.id}>
          <CardHeader className="flex h-20 flex-row items-center justify-between gap-2 space-y-0 pb-1">
            <CardTitle className="shrink-0 text-sm font-medium">
              {config.title}
            </CardTitle>
            <div className="flex min-h-5 min-w-0 items-center justify-end text-sm font-bold">
              {config.value}
            </div>
          </CardHeader>
          <div
            className="relative h-[150px] w-full px-2 pb-2 align-bottom"
            style={{ minHeight: 0 }}>
            {!isDataEmpty && (
              <ChartContainer config={chartConfig} className="h-full w-full">
                <ChartComponent
                  data={plot.rows}
                  margin={chartMargin}
                  {...chartProps}>
                  <CartesianGrid
                    strokeDasharray="2 4"
                    stroke="var(--theme-line-muted-color)"
                    vertical={false}
                  />
                  <XAxis
                    type="number"
                    dataKey="time"
                    domain={
                      historyBounds
                        ? [historyBounds.start, historyBounds.end]
                        : ["dataMin", "dataMax"]
                    }
                    scale="time"
                    tickLine={false}
                    axisLine={{
                      stroke: "var(--theme-text-muted-color)",
                    }}
                    tick={{
                      fill: "var(--theme-text-muted-color)",
                    }}
                    tickFormatter={(value) => format.dateTime(value / 1000, axisHours <= 24 ? "time" : "date").text}
                    tickCount={2}
                    interval="preserveStartEnd"
                    height={20}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    domain={config.yAxisDomain}
                    tickFormatter={config.yAxisFormatter}
                    orientation="left"
                    type="number"
                    tick={{
                      dx: -8,
                      fill: "var(--theme-text-muted-color)",
                    }}
                    width={200}
                    mirror={true}
                  />
                  <Tooltip
                    cursor={false}
                    content={(props: any) => (
                      <CustomTooltip
                        {...props}
                        chartConfig={config}
                        labelFormatter={(value) => format.dateTime(value / 1000, "datetime").text}
                      />
                    )}
                  />
                  {config.series ? (
                    config.series.map((series: any) => (
                      <DataComponent
                        key={series.dataKey}
                        dataKey={series.dataKey}
                        animationDuration={0}
                        stroke={series.color}
                        fill={config.type === "area" ? series.color : undefined}
                        opacity={0.8}
                        dot={false}
                      />
                    ))
                  ) : (
                    <DataComponent
                      dataKey={config.dataKey}
                      animationDuration={0}
                      stroke={config.color}
                      fill={config.type === "area" ? config.color : undefined}
                      opacity={0.8}
                      dot={false}
                    />
                  )}
                  {plot.isolated.filter(sample => keys.includes(sample.key)).map(sample => (
                    <ReferenceDot key={sample.key + sample.time} x={sample.time} y={sample.value} r={2.5}
                      fill={chartConfig[sample.key].color} stroke="none" isFront />
                  ))}
                </ChartComponent>
              </ChartContainer>
            )}
            {isDataEmpty && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <p role="status">{error || t(loading ? "chart.loadingData" : "chart.noData")}</p>
              </div>
            )}
          </div>
          {!isDataEmpty && (stale || error) && <p role="status" className="px-4 pb-2 text-xs text-secondary-foreground">
            {[error, stale && t("displayPrefs.stale")].filter(Boolean).join(" · ")}
          </p>}
        </Card>
      );
    };

    return (
      <div className="relative">
        <div
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          style={{ minHeight: 0 }}>
          {chartConfigs.map(renderChart)}
        </div>
      </div>
    );
  }
);

export default LoadCharts;
