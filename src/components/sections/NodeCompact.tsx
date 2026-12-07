import { memo } from "react";
import { formatPercent } from "@/utils/formatHelper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getOSImage } from "@/utils";
import type { NodeData } from "@/types/node";

import {
  CpuIcon,
  MemoryStickIcon,
  HardDriveIcon,
  Info,
} from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { NodeCardLoad, NodeCardNetwork, NodeCardTimes } from "./NodeCardMetrics";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer, type ShowNodeDetails } from "./NodeDisplay";
import { useAppConfig } from "@/config";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";

interface NodeCompactContainerProps {
  nodes: NodeData[];
}

export const NodeCompactContainer = ({ nodes }: NodeCompactContainerProps) => {
  useRowHeightAlignment({
    containerSelector: '[data-view-type="compact"]',
    cardSelector: '[data-card-type="compact"]',
    tagsSelector: '[data-section="tags"]',
    enabled: true,
  });

  return (
    <NodeDisplayContainer nodes={nodes} viewType="compact">
      {(node, onShowDetails) => (
        <NodeCompact
          key={node.uuid}
          node={node}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeCompactProps {
  node: NodeData;
  onShowDetails: ShowNodeDetails;
}

export const NodeCompact = memo(function NodeCompact({ node, onShowDetails }: NodeCompactProps) {
  const {
    stats,
    isConfirmedOffline,
    tagList,
    cpuUsage,
    memUsage,
    diskUsage,
    load,
    expired_at,
  } = useNodeCommons(node);
  const { t } = useLocale();
  const { compactExpiredAtDisplay, compactUptimeDisplay, selectTrafficProgressStyle } = useAppConfig();

  return (
    <Card
      data-card-type="compact"
      className={`flex flex-col mx-auto w-full max-w-sm ${
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      }`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
        <a
          href={node.detailAvailability === "ok" ? window.DStatusTheme.router.href("node", { sid: node.uuid }) : undefined}
          className="min-w-0 text-inherit transition-opacity duration-200 hover:opacity-80">
          <div className="flex items-center gap-2 min-w-0">
            <Flag region={node.regionBadge} small />
            <img
              src={getOSImage(node.os)}
              alt={node.os}
              className="size-4 object-contain flex-shrink-0"
              loading="lazy"
            />
            <CardTitle title={node.name} className="text-sm leading-tight font-bold truncate md:whitespace-normal md:wrap-anywhere">{node.name}</CardTitle>
          </div>
        </a>
        {node.detailAvailability === "ok" && <button type="button" onClick={event => onShowDetails(node.uuid, event.currentTarget)} aria-label={t("node.details", { name: node.name })} aria-haspopup="dialog"
          className="theme-button-ghost -my-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg">
          <Info className="size-4" />
        </button>}
      </CardHeader>
      <CardContent className="grid content-start gap-2 text-xs tabular-nums">
        {tagList.length > 0 && <div data-section="tags"><Tag tags={tagList} /></div>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <CpuIcon className="size-4 text-blue-600" />
            <span>{formatPercent(cpuUsage)}</span>
          </div>
          <div className="flex items-center gap-1">
            <MemoryStickIcon className="size-4 text-green-600" />
            <span>{formatPercent(memUsage)}</span>
          </div>
          <div className="flex items-center gap-1">
            <HardDriveIcon className="size-4 text-red-600" />
            <span>{formatPercent(diskUsage)}</span>
          </div>
        </div>
        <NodeCardNetwork stats={stats} traffic={node.traffic} style={selectTrafficProgressStyle} />
        <NodeCardLoad load={load} />
        <NodeCardTimes stats={stats} expiry={expired_at} expiryMode={compactExpiredAtDisplay} uptimeMode={compactUptimeDisplay} />
      </CardContent>
    </Card>
  );
});
