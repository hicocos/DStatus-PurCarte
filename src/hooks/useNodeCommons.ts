import { useMemo, useState } from "react";
import { formatPrice } from "@/utils";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { useNodeData } from "@/contexts/NodeDataContext";
import { summarizeNodes } from "@/services/home-nodes";
import type { SortKey } from "@/components/sections/StatsBar/types";
import { useLocale, useAppConfig } from "@/config/hooks";

type SortOrder = "asc" | "desc";

const sortFields = {
  trafficUp: "net_total_up",
  trafficDown: "net_total_down",
  speedUp: "net_out",
  speedDown: "net_in",
} as const;

export const useNodeListCommons = (searchTerm: string) => {
  const {
    nodes: projectedNodes,
    loading,
    groups,
  } = useNodeData();
  const { isOfflineNodesBehind, defaultSelectedGroup } = useAppConfig();
  const [chosenGroup, setSelectedGroup] = useState<string | null | undefined>(undefined);
  const selectedGroup = (chosenGroup === undefined
    ? groups.find(group => group.id === defaultSelectedGroup) ?? groups.find(group => group.name === defaultSelectedGroup)
    : groups.find(group => group.id === chosenGroup))?.id ?? null;
  const [sortKey, setSortKey] = useState<SortKey>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortOrder("desc");
    }
  };

  const searchWords = useMemo(() => searchTerm.normalize("NFKC").trim().toLowerCase().split(/\s+/u).filter(Boolean), [searchTerm]);

  const filteredNodes = useMemo(() => {
    const nodes = projectedNodes.filter(node => {
      if (selectedGroup !== null && !node.groups.some(group => group.id === selectedGroup)) return false;
      if (searchWords.length === 0) return true;
      const text = [node.name, node.uuid, node.region, node.regionName, node.regionCode, ...node.groups.map(group => group.name), ...node.tags.map(tag => tag.name), node.cpu_name, node.os]
        .join("\n").normalize("NFKC").toLowerCase();
      return searchWords.every(word => text.includes(word));
    });

    // The host already applies offline-last in its recommended order.
    if (sortKey) {
      const field = sortFields[sortKey];
      nodes.sort((a, b) => {
        if (isOfflineNodesBehind && a.stats.online !== b.stats.online) {
          return a.stats.online ? -1 : 1;
        }
        const aValue = a.stats[field];
        const bValue = b.stats[field];
        if (!Number.isFinite(aValue)) return Number.isFinite(bValue) ? 1 : 0;
        if (!Number.isFinite(bValue)) return -1;
        return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
      });
    }

    return nodes;
  }, [
    projectedNodes,
    selectedGroup,
    searchWords,
    sortKey,
    sortOrder,
    isOfflineNodesBehind,
  ]);

  const stats = useMemo(() => summarizeNodes(filteredNodes), [filteredNodes]);

  return {
    loading,
    groups,
    filteredNodes,
    stats,
    selectedGroup,
    setSelectedGroup,
    handleSort,
    sortKey,
    sortOrder,
  };
};

export const useNodeCommons = (node: NodeData & { stats?: RpcNodeStatus }) => {
  const { stats } = node;
  const { t } = useLocale();
  const isOnline = stats ? stats.online : false;
  const isConfirmedOffline = stats?.online === false;
  const price = formatPrice(node.price, node.currency, node.billing_cycle, t);

  const cpuUsage = isOnline ? (stats?.cpu ?? NaN) : NaN;
  const memUsage = isOnline ? (stats?.memoryUsage ?? NaN) : NaN;
  const swapUsage = isOnline ? (stats?.swapUsage ?? NaN) : NaN;
  const diskUsage = isOnline ? (stats?.diskUsage ?? NaN) : NaN;
  const loadValues = [stats?.load, stats?.load5, stats?.load15];
  const load = isOnline && loadValues.every(Number.isFinite)
    ? loadValues.map(value => value!.toFixed(2)).join(" | ")
    : t("node.notAvailable");

  const expiry = node.expiry;
  const hasExpiry = expiry && expiry.state !== "unset";
  const format = window.DStatusTheme.format;
  const expired_at = hasExpiry ? format.expiry(expiry, "date").text : t("node.notSet");
  const tagList = [
    ...(price ? [{ name: price }] : []),
    ...(hasExpiry ? [{
      name: format.expiry(expiry, "remaining").text,
      color: expiry.severity === "critical" ? "red" : expiry.severity === "warn" ? "orange" : "green",
    }] : []),
    ...node.tags,
  ];

  return {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    price,
    expired_at,
  };
};
