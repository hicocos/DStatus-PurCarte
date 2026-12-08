import { memo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getOSImage } from "@/utils";
import type { NodeData } from "@/types/node";

import { Info } from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { NodeCardLatency } from "./NodeCardLatency";
import { NodeCardResources } from "./NodeCardResources";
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
  const current = useNodeCommons(node);
  const { stats, isConfirmedOffline, tagList, load, expired_at } = current;
  const { localSettings, gridExpiredAtDisplay, gridUptimeDisplay } = useAppConfig();
  const { cardDisplay } = localSettings;
  const { t } = useLocale();

  return (
    <Card
      data-card-type="grid"
      className={`node-monitor-card flex flex-col mx-auto w-full max-w-sm ${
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
      <CardContent className="node-card-body">
        {cardDisplay.tags && tagList.length > 0 && <div data-section="tags"><Tag tags={tagList} /></div>}
        <NodeCardResources node={node} current={current} enableSwap={enableSwap} />
        {cardDisplay.network && <NodeCardNetwork sid={node.uuid} stats={stats} traffic={node.traffic} style={selectTrafficProgressStyle} />}
        <NodeCardLatency sid={node.uuid} />
        {cardDisplay.load && <NodeCardLoad load={load} />}
        {cardDisplay.time && <NodeCardTimes stats={stats} expiry={expired_at} expiryMode={gridExpiredAtDisplay} uptimeMode={gridUptimeDisplay} />}
      </CardContent>
    </Card>
  );
});
