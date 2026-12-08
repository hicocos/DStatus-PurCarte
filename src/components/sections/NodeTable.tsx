import { formatPercent } from "@/utils/formatHelper";
import { cn, formatBytes } from "@/utils";
import type { NodeData } from "@/types/node";

import {
  CpuIcon,
  MemoryStickIcon,
  HardDriveIcon,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { NodeCardLoad, NodeCardTimes } from "./NodeCardMetrics";
import { PeriodTraffic } from "./PeriodTraffic";
import { ProgressBar } from "../ui/progress-bar";
import { memo, useState, type CSSProperties } from "react";
import { NodeCardLatency } from "./NodeCardLatency";
import { NodeSpeedSparkline } from "./NodeSpeedSparkline";
import { useHomeLatencyTargets } from "@/contexts/HomeLatencyContext";
import Instance from "@/pages/instance/Instance";
import { NodePingPreview } from "./NodePingPreview";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { Card } from "../ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

interface NodeTableProps {
  nodes: NodeData[];
  enableSwap: boolean;
  enableListItemProgressBar: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
}

export const NodeTable = ({
  nodes,
  enableSwap,
  enableListItemProgressBar,
  selectTrafficProgressStyle,
}: NodeTableProps) => {
  const { t } = useLocale();
  const { localSettings: { cardDisplay }, isShowValueUnderProgressBar } = useAppConfig();
  const targets = useHomeLatencyTargets();
  const showLatency = cardDisplay.latency && targets.some(target => !cardDisplay.targetIds || cardDisplay.targetIds.includes(target.id));
  const showMetrics = cardDisplay.resources || (cardDisplay.hardware && isShowValueUnderProgressBar);
  const metricCount = showMetrics ? (enableSwap ? 4 : 3) : 0;
  const columns = [
    "minmax(12rem, 2fr)",
    ...Array<string>(metricCount).fill("minmax(6rem, 1fr)"),
    ...(cardDisplay.network ? ["minmax(6rem, 1fr)", "minmax(7rem, 1fr)"] : []),
    ...(showLatency ? ["minmax(10rem, 1.4fr)"] : []),
    ...(cardDisplay.load ? ["minmax(5rem, .8fr)"] : []),
  ];
  const layout = { "--node-table-columns": columns.join(" "), minWidth: (13 + metricCount * 7 + (cardDisplay.network ? 15 : 0) + (showLatency ? 11 : 0) + (cardDisplay.load ? 6 : 0)) + "rem" } as CSSProperties;

  return (
    <ScrollArea className="w-full" showHorizontalScrollbar>
      <div className="node-live-surface w-full px-2 pb-2" style={layout}>
        <div className="space-y-1">
          <Card className="theme-card-style text-primary font-semibold grid grid-cols-(--node-table-columns) text-start gap-4 px-3 py-2 items-center">
            <div>{t("node.name")}</div>
            {showMetrics && <>
              <div>{t("node.cpu")}</div>
              <div>{t("node.mem")}</div>
              {enableSwap && <div>{t("node.swap")}</div>}
              <div>{t("node.disk")}</div>
            </>}
            {cardDisplay.network && <><div>{t("node.network")}</div><div>{t("node.traffic")}</div></>}
            {showLatency && <div>{t("cardDisplay.latency")}</div>}
            {cardDisplay.load && <div>{t("node.load")}</div>}
          </Card>
          {nodes.map((node) => (
            <NodeTableRow
              key={node.uuid}
              node={node}
              showLatency={showLatency}
              enableSwap={enableSwap}
              enableListItemProgressBar={enableListItemProgressBar}
              selectTrafficProgressStyle={selectTrafficProgressStyle}
            />
          ))}
        </div>
      </div>
    </ScrollArea>
  );
};

function ResourceCell({ icon: Icon, spec, value, usage, progress, state }: {
  icon: LucideIcon;
  spec: string | null;
  value: number;
  usage: boolean;
  progress: boolean;
  state?: string;
}) {
  return <div className="flex min-w-0 items-center gap-1.5 tabular-nums">
    <Icon aria-hidden size={16} className="shrink-0 text-(--gray-11)" />
    <div className="min-w-0 flex-1">
      {state ?? <>
        {spec && <div>{spec}</div>}
        {usage && <div className="flex items-center gap-1 text-xs">
          {progress && <ProgressBar value={value} h="h-1" />}
          <span>{formatPercent(value)}</span>
        </div>}
      </>}
    </div>
  </div>;
}

interface NodeTableRowProps {
  showLatency: boolean;
  node: NodeData;
  enableSwap: boolean;
  enableListItemProgressBar: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
}

const NodeTableRow = memo(function NodeTableRow({
  node,
  showLatency,
  enableSwap,
  enableListItemProgressBar,
  selectTrafficProgressStyle,
}: NodeTableRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const showDetails = isOpen && node.detailAvailability === "ok";

  const {
    stats,
    isConfirmedOffline,
    tagList,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    expired_at,
  } = useNodeCommons(node);
  const { enableInstanceDetail, enablePingChart, isShowValueUnderProgressBar, tableExpiredAtDisplay, tableUptimeDisplay, localSettings } = useAppConfig();
  const display = localSettings.cardDisplay;
  const hardware = isShowValueUnderProgressBar && display.hardware;
  const { t } = useLocale();

  return (
    <Card
      className={
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      }>
      <div
        onClick={event => {
          if (node.detailAvailability === "ok" && !(event.target as Element).closest("a,button,summary")) setIsOpen(open => !open);
        }}
        className={`grid grid-cols-(--node-table-columns) text-start gap-4 p-3 text-nowrap items-center text-primary transition-colors duration-200 ${node.detailAvailability === "ok" ? "cursor-pointer" : ""}`}>
        <div className="flex items-center text-left min-w-0">
          {node.detailAvailability === "ok" && (
            <button type="button" aria-label={t("node.details", { name: node.name })} aria-expanded={showDetails}
              className="theme-button-ghost grid size-10 shrink-0 place-items-center rounded-lg"
              onClick={event => { event.stopPropagation(); setIsOpen(open => !open); }}>
              <ChevronRight className={cn("size-5 transition-transform", showDetails && "rotate-90")} />
            </button>
          )}
          <Flag region={node.regionBadge} />
          <div className="ml-2 w-[85%] space-y-1 min-w-0">
            <a
              href={node.detailAvailability === "ok" ? window.DStatusTheme.router.href("node", { sid: node.uuid }) : undefined}
              onClick={(e) => e.stopPropagation()}
              className="text-inherit transition-opacity duration-200 hover:opacity-80">
              <div className="text-base font-bold truncate md:whitespace-normal md:break-words">{node.name}</div>
            </a>
            {display.tags && <Tag className="text-xs" tags={tagList} />}
            {display.time && <NodeCardTimes stats={stats} expiry={expired_at} expiryMode={tableExpiredAtDisplay} uptimeMode={tableUptimeDisplay} />}
          </div>
        </div>
        {(hardware || display.resources) && <>
          <ResourceCell icon={CpuIcon} spec={hardware ? (Number.isFinite(node.cpu_cores) ? node.cpu_cores + " " + t("node.cores") : "—") : null}
            value={cpuUsage} usage={display.resources} progress={enableListItemProgressBar} />
          <ResourceCell icon={MemoryStickIcon} spec={hardware ? formatBytes(node.mem_total) : null}
            value={memUsage} usage={display.resources} progress={enableListItemProgressBar} />
          {enableSwap && <ResourceCell icon={MemoryStickIcon} spec={hardware && node.swap_total > 0 ? formatBytes(node.swap_total) : null}
            value={swapUsage} usage={display.resources} progress={enableListItemProgressBar}
            state={node.swap_total > 0 ? undefined : t(node.swap_total === 0 ? "node.off" : "node.notAvailable")} />}
          <ResourceCell icon={HardDriveIcon} spec={hardware ? formatBytes(node.disk_total) : null}
            value={diskUsage} usage={display.resources} progress={enableListItemProgressBar} />
        </>}
        {display.network && <>
          <div className="node-table-network col-span-1 text-left tabular-nums">
            <div className="node-table-upload" title={t("chart.upload")}>
              {t("node.uploadPrefix")}{" "}
              {stats ? formatBytes(stats.net_out, true) : t("node.notAvailable")}
            </div>
            <div className="node-table-download" title={t("chart.download")}>
              {t("node.downloadPrefix")}{" "}
              {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
            </div>
            <NodeSpeedSparkline sid={node.uuid} className="node-table-speed-chart" />
          </div>
          <div className="col-span-1 text-left">
            {node.traffic ? (
              <div className="grid justify-items-start gap-1 text-xs">
                <span className="text-secondary-foreground">{t("node.periodTraffic")}</span>
                <PeriodTraffic traffic={node.traffic} style={selectTrafficProgressStyle} />
              </div>
            ) : (
              <div className="text-xs">
                <span className="text-secondary-foreground">{t("node.sinceBoot")}</span>
                <div>{t("node.uploadPrefix")} {formatBytes(stats?.net_total_up ?? NaN)}</div>
                <div>{t("node.downloadPrefix")} {formatBytes(stats?.net_total_down ?? NaN)}</div>
              </div>
            )}
          </div>
        </>}
        {showLatency && <div className="min-w-0 whitespace-normal"><NodeCardLatency sid={node.uuid} table /></div>}
        {display.load && <NodeCardLoad load={load} table />}
      </div>
      {showDetails && (
        <div
          className={cn(
            "grid gap-4 p-2",
            enablePingChart ? "grid-cols-3" : ""
          )}>
          {enableInstanceDetail && (
            <div className="col-span-1 @container">
              <Instance node={node} />
            </div>
          )}
          {enablePingChart && (
            <div className={enableInstanceDetail ? "col-span-2" : "col-span-3"}>
              <NodePingPreview node={node} />
            </div>
          )}
          {!enableInstanceDetail && !enablePingChart && (
            <div className="flex items-center justify-center">
              <div className="text-lg">{t("homePage.noDetailsAvailable")}</div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
});
