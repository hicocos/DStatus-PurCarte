import { formatPercent } from "@/utils/formatHelper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBytes,
  formatUptime,
  formatLastSeen,
  getOSImage,
  formatTrafficLimit,
} from "@/utils";
import type { NodeData } from "@/types/node";

import { CpuIcon, MemoryStickIcon, HardDriveIcon, Info } from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { ProgressBar } from "../ui/progress-bar";
import { CircleProgress } from "../ui/progress-circle";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer } from "./NodeDisplay";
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
    trafficSelector: '[data-section="traffic"]',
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
  onShowDetails: () => void;
}

export const NodeGrid = ({
  node,
  enableSwap,
  selectTrafficProgressStyle,
  onShowDetails,
}: NodeGridProps) => {
  const {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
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
            <Flag flag={node.region}></Flag>
            <img
              src={getOSImage(node.os)}
              alt={node.os}
              className="w-6 h-6 object-contain flex-shrink-0"
              loading="lazy"
            />
            <CardTitle title={node.name} className="text-base leading-tight font-bold truncate md:whitespace-normal md:wrap-anywhere">{node.name}</CardTitle>
          </div>
        </a>
        {node.detailAvailability === "ok" && <button type="button" onClick={onShowDetails} aria-label={t("node.details", { name: node.name })} aria-haspopup="dialog"
          className="theme-button-ghost -my-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg">
          <Info className="h-5 w-5" />
        </button>}
      </CardHeader>
      <CardContent className="flex-grow space-y-3 text-sm text-nowrap">
        <div className="flex flex-wrap gap-1 mb-2" data-section="tags">
          <Tag
            tags={tagList}
          />
        </div>
        <div className="border-t border-(--gray-a4) my-2"></div>
        {isShowHWBarInCard && (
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
        <div className={`${isShowValueUnderProgressBar ? "mb-1" : ""}`}>
          <div className="flex items-center justify-between">
            <span>{t("node.cpu")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={cpuUsage} />
              <span className="w-12 text-right">{formatPercent(cpuUsage)}</span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {Number.isFinite(node.cpu_cores) ? node.cpu_cores : "—"} {t("node.cores")}
              </span>
            </div>
          )}
        </div>
        <div className={`${isShowValueUnderProgressBar ? "mb-1" : ""}`}>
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
          <div className={`${isShowValueUnderProgressBar ? "mb-1" : ""}`}>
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
        <div className={`${isShowValueUnderProgressBar ? "mb-1" : ""}`}>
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
        {selectTrafficProgressStyle === "linear" && (
          <div className="mb-1">
            <div className="flex items-center justify-between">
              <span>{t("node.traffic")}</span>
              <div className="w-3/4 flex items-center gap-2">
                <ProgressBar
                  value={trafficLimitInfinite ? 0 : trafficPercentage}
                />
                <span className="w-12 text-right">
                  {trafficLimitInfinite
                    ? "∞"
                    : trafficLimitEnabled
                    ? formatPercent(trafficPercentage)
                    : t(node.swap_total === 0 ? "node.off" : "node.notAvailable")}
                </span>
              </div>
            </div>
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {formatTrafficLimit(
                  node.traffic_limit,
                  node.traffic_limit_type,
                  t
                )}
              </span>
              <span>
                {stats
                  ? `${t("node.uploadPrefix")} ${formatBytes(
                      stats.net_total_up
                    )} ${t("node.downloadPrefix")} ${formatBytes(
                      stats.net_total_down
                    )}`
                  : t("node.notAvailable")}
              </span>
            </div>
          </div>
        )}
        <div className="border-t border-(--gray-a4) my-2"></div>
        <div data-section="traffic">
          <div className="flex justify-between text-xs">
            <span>{t("node.network")}</span>
            <div>
              <span>
                {t("node.uploadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_out, true)
                  : t("node.notAvailable")}
              </span>
              <span className="ml-2">
                {t("node.downloadPrefix")}{" "}
                {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
              </span>
            </div>
          </div>
          {selectTrafficProgressStyle === "circular" && (
            <div className="flex items-center justify-between text-xs mt-2">
              <span className="w-1/5">{t("node.traffic")}</span>
              <div className="flex items-center justify-between w-4/5">
                <div className="flex items-center justify-center w-1/4 h-8">
                  {trafficLimitEnabled && (
                    <CircleProgress
                      value={trafficLimitInfinite ? 0 : trafficPercentage}
                      maxValue={100}
                      size={32}
                      strokeWidth={4}
                      showPercentage={true}
                    />
                  )}
                </div>
                <div className="w-3/4 text-right">
                  <div>
                    <span>
                      {t("node.uploadPrefix")}{" "}
                      {stats
                        ? formatBytes(stats.net_total_up)
                        : t("node.notAvailable")}
                    </span>
                    <span className="ml-2">
                      {t("node.downloadPrefix")}{" "}
                      {stats
                        ? formatBytes(stats.net_total_down)
                        : t("node.notAvailable")}
                    </span>
                  </div>
                  {trafficLimitEnabled && isOnline && stats && (
                    <div className="text-right">
                      {formatTrafficLimit(
                        node.traffic_limit,
                        node.traffic_limit_type,
                        t
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-between text-xs">
          <span>{t("node.load")}</span>
          <span>{load}</span>
        </div>
        {(() => {
          const showExpiry = gridExpiredAtDisplay === "show" ||
            (gridExpiredAtDisplay === "hideUnset" && expired_at !== t("node.notSet"));
          const showUptime = gridUptimeDisplay === "show" ||
            (gridUptimeDisplay === "hideUnset" && (isOnline ? stats : stats?.time));
          if (!showExpiry && !showUptime) return null;
          return (
            <div className="flex justify-between text-xs">
              {showExpiry && (
                <div className="flex justify-start w-full">
                  <span className="mr-1">{t("node.expiredAt")}</span>
                  <span>{expired_at}</span>
                </div>
              )}
              {showExpiry && showUptime && (
                <div className="border-l border-(--gray-a4) mx-2"></div>
              )}
              {showUptime && (
                <div className={`flex w-full ${showExpiry ? "justify-end" : "justify-start"}`}>
                  <span>
                    {isOnline && stats ? (
                      <>
                        <span className="mr-1">{t("node.uptime")}</span>
                        <span>{formatUptime(stats.uptime, t)}</span>
                      </>
                    ) : stats?.time ? (
                      <>
                        <span className="mr-1">{t("node.lastSeen")}</span>
                        <span>{formatLastSeen(stats.time, t)}</span>
                      </>
                    ) : (
                      t(isConfirmedOffline ? "node.offline" : "node.notAvailable")
                    )}
                  </span>
                </div>
              )}
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
};
