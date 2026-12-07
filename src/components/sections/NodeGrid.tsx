import { memo } from "react";
import { formatPercent } from "@/utils/formatHelper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBytes,
  getOSImage,
} from "@/utils";
import type { NodeData } from "@/types/node";

import { CpuIcon, MemoryStickIcon, HardDriveIcon, Info } from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { ProgressBar } from "../ui/progress-bar";
import { NodeCardLoad, NodeCardNetwork, NodeCardTimes } from "./NodeCardMetrics";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer, type ShowNodeDetails } from "./NodeDisplay";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";

interface NodeGridContainerProps {
  nodes: NodeData[];
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
}

export const NodeGridContainer = ({
  nodes,
  enableSwap,
  selectTrafficProgressStyle,
}: NodeGridContainerProps) => {
  useRowHeightAlignment({
    containerSelector: '[data-view-type="grid"]',
    cardSelector: '[data-card-type="grid"]',
    tagsSelector: '[data-section="tags"]',
    enabled: true,
  });

  return (
    <NodeDisplayContainer nodes={nodes} viewType="grid">
      {(node, onShowDetails) => (
        <NodeGrid
          key={node.uuid}
          node={node}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeGridProps {
  node: NodeData;
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
  onShowDetails: ShowNodeDetails;
}

export const NodeGrid = memo(function NodeGrid({
  node,
  enableSwap,
  selectTrafficProgressStyle,
  onShowDetails,
}: NodeGridProps) {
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
  const { isShowHWBarInCard, isShowValueUnderProgressBar, gridExpiredAtDisplay, gridUptimeDisplay } = useAppConfig();
  const { t } = useLocale();

  return (
    <Card
      data-card-type="grid"
      className={`flex flex-col mx-auto w-full max-w-sm ${
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      }`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <a
          href={node.detailAvailability === "ok" ? window.DStatusTheme.router.href("node", { sid: node.uuid }) : undefined}
          className="min-w-0 text-inherit transition-opacity duration-200 hover:opacity-80">
          <div className="flex items-center gap-2">
            <Flag region={node.regionBadge} />
            <img
              src={getOSImage(node.os)}
              alt={node.os}
              className="w-6 h-6 object-contain flex-shrink-0"
              loading="lazy"
            />
            <CardTitle title={node.name} className="text-base leading-tight font-bold truncate md:whitespace-normal md:wrap-anywhere">{node.name}</CardTitle>
          </div>
        </a>
        {node.detailAvailability === "ok" && <button type="button" onClick={event => onShowDetails(node.uuid, event.currentTarget)} aria-label={t("node.details", { name: node.name })} aria-haspopup="dialog"
          className="theme-button-ghost -my-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg">
          <Info className="h-5 w-5" />
        </button>}
      </CardHeader>
      <CardContent className="grid content-start gap-2 text-sm tabular-nums">
        {tagList.length > 0 && <div data-section="tags"><Tag tags={tagList} /></div>}
        {isShowHWBarInCard && isShowValueUnderProgressBar && (
          <div className="flex items-center justify-around whitespace-nowrap">
            <div className="flex items-center gap-1">
              <CpuIcon className="size-4 text-blue-600 flex-shrink-0" />
              <span>
                {Number.isFinite(node.cpu_cores) ? node.cpu_cores : "—"} {t("node.cores")}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <MemoryStickIcon className="size-4 text-green-600 flex-shrink-0" />
              <span>{formatBytes(node.mem_total)}</span>
            </div>
            <div className="flex items-center gap-1">
              <HardDriveIcon className="size-4 text-red-600 flex-shrink-0" />
              <span>{formatBytes(node.disk_total)}</span>
            </div>
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <span>{t("node.cpu")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={cpuUsage} />
              <span className="w-12 text-right">{formatPercent(cpuUsage)}</span>
            </div>
          </div>
          {isShowValueUnderProgressBar && !isShowHWBarInCard && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {Number.isFinite(node.cpu_cores) ? node.cpu_cores : "—"} {t("node.cores")}
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <span>{t("node.mem")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={memUsage} />
              <span className="w-12 text-right">{formatPercent(memUsage)}</span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {node.mem_total > 0
                  ? `${formatBytes(node.mem_total)}`
                  : t("node.notAvailable")}
              </span>
              <span>
                {stats ? `${formatBytes(stats.ram)}` : t("node.notAvailable")}
              </span>
            </div>
          )}
        </div>
        {enableSwap && (
          <div className="min-w-0">
            <div className="flex items-center justify-between">
              <span>{t("node.swap")}</span>
              <div className="w-3/4 flex items-center gap-2">
                <ProgressBar value={swapUsage} />
                {node.swap_total > 0 ? (
                  <span className="w-12 text-right">
                    {formatPercent(swapUsage)}
                  </span>
                ) : (
                  <span className="w-12 text-right">{t(node.swap_total === 0 ? "node.off" : "node.notAvailable")}</span>
                )}
              </div>
            </div>
            {isShowValueUnderProgressBar && (
              <div className="flex text-xs items-center justify-between text-secondary-foreground">
                <span>
                  {node.swap_total > 0
                    ? `${formatBytes(node.swap_total)}`
                    : t(node.swap_total === 0 ? "node.notEnabled" : "node.notAvailable")}
                </span>
                <span>
                  {stats
                    ? `${formatBytes(stats.swap)}`
                    : t("node.notAvailable")}
                </span>
              </div>
            )}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <span>{t("node.disk")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={diskUsage} />
              <span className="w-12 text-right">{formatPercent(diskUsage)}</span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {node.disk_total > 0
                  ? `${formatBytes(node.disk_total)}`
                  : t("node.notAvailable")}
              </span>
              <span>
                {stats ? `${formatBytes(stats.disk)}` : t("node.notAvailable")}
              </span>
            </div>
          )}
        </div>
        <NodeCardNetwork stats={stats} traffic={node.traffic} style={selectTrafficProgressStyle} />
        <NodeCardLoad load={load} />
        <NodeCardTimes stats={stats} expiry={expired_at} expiryMode={gridExpiredAtDisplay} uptimeMode={gridUptimeDisplay} />
      </CardContent>
    </Card>
  );
});
