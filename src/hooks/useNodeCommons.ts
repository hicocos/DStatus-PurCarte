import { useMemo, useState } from "react";
import { formatPrice, isTrafficLimitInfinite } from "@/utils";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import type { NodeDataContextType } from "@/contexts/NodeDataContext";
import type { LiveDataContextType } from "@/contexts/LiveDataContext";
import { useLocale, useAppConfig } from "@/config/hooks";
import type { AdvancedSearchState } from "@/types/advancedSearch";
import { isStateDefault } from "@/types/advancedSearch";
import { applyAdvancedFilters } from "@/hooks/useAdvancedSearchFilter";
import { useExchangeRates } from "@/components/enhanced/useExchangeRates";

type SortKey = "trafficUp" | "trafficDown" | "speedUp" | "speedDown" | null;
type SortOrder = "asc" | "desc";

export const ALL_GROUP = "__all__";

export const useNodeListCommons = (searchTerm: string, advancedSearchState?: AdvancedSearchState | null) => {
  const {
    nodes: staticNodes,
    loading,
    getGroups,
  } = useNodeData() as NodeDataContextType;
  const { liveData } = useLiveData() as LiveDataContextType;
  const { isOfflineNodesBehind, defaultSelectedGroup, freeTag } = useAppConfig();
  const price = advancedSearchState?.price;
  const needsRates = Boolean(price && (price.exactValue || price.rangeFrom || price.rangeTo));
  const { rates } = useExchangeRates("CNY", needsRates);
  const [selectedGroup, setSelectedGroup] = useState(
    defaultSelectedGroup || ALL_GROUP
  );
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

  const liveDataReady = liveData !== null;

  const combinedNodes = useMemo(() => {
    if (!staticNodes) return [];
    return staticNodes.map((node: NodeData) => {
      const stats = liveData ? liveData[node.uuid] : undefined;
      return {
        ...node,
        stats: stats,
        _liveDataReady: liveDataReady,
      };
    });
  }, [staticNodes, liveData, liveDataReady]);

  const groups = useMemo(
    () => [ALL_GROUP, ...getGroups()],
    [getGroups]
  );

  const filteredNodes = useMemo(() => {
    // 先按分组过滤
    let nodes = combinedNodes.filter(
      (node: NodeData & { stats?: any }) =>
        selectedGroup === ALL_GROUP || (node.group && node.group.split(";").map(g => g.trim()).includes(selectedGroup))
    );

    // 高级搜索激活时，使用高级过滤替代简单名称搜索
    if (advancedSearchState && !isStateDefault(advancedSearchState)) {
      nodes = applyAdvancedFilters(nodes, advancedSearchState, rates, freeTag) as typeof nodes;
    } else {
      // 简单搜索：名称模糊匹配
      nodes = nodes.filter((node: NodeData) =>
        node.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (isOfflineNodesBehind || sortKey) {
      nodes.sort((a, b) => {
        if (isOfflineNodesBehind) {
          const aOnline = a.stats?.online || false;
          const bOnline = b.stats?.online || false;
          if (aOnline !== bOnline) {
            return aOnline ? -1 : 1;
          }
        }

        if (sortKey) {
          const sortMap: { [key in SortKey & string]: keyof RpcNodeStatus } = {
            trafficUp: "net_total_up",
            trafficDown: "net_total_down",
            speedUp: "net_out",
            speedDown: "net_in",
          };
          const statsKey = sortMap[sortKey];

          const aValue = Number(a.stats?.[statsKey] || 0);
          const bValue = Number(b.stats?.[statsKey] || 0);

          if (sortOrder === "asc") {
            return aValue - bValue;
          } else {
            return bValue - aValue;
          }
        }

        return 0;
      });
    }

    return nodes;
  }, [
    combinedNodes,
    selectedGroup,
    searchTerm,
    advancedSearchState,
    rates,
    freeTag,
    sortKey,
    sortOrder,
    isOfflineNodesBehind,
  ]);

  const stats = useMemo(() => {
    const sumSamples = (key: "net_out" | "net_in" | "net_total_up" | "net_total_down") => {
      const values = filteredNodes.map(node => node.stats?.[key])
        .filter((value): value is number => Number.isFinite(value));
      return values.length ? values.reduce((sum, value) => sum + value, 0) : NaN;
    };
    return {
      onlineCount: filteredNodes.filter((n) => n.stats?.online).length,
      totalCount: filteredNodes.length,
      uniqueRegions: new Set(filteredNodes.map(n => n.region).filter(Boolean)).size,
      totalTrafficUp: sumSamples("net_total_up"),
      totalTrafficDown: sumSamples("net_total_down"),
      currentSpeedUp: sumSamples("net_out"),
      currentSpeedDown: sumSamples("net_in"),
    };
  }, [filteredNodes]);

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

export const useNodeCommons = (node: NodeData & { stats?: any; _liveDataReady?: boolean }) => {
  const { stats, _liveDataReady } = node;
  const { t } = useLocale();
  const isOnline = stats ? stats.online : false;
  const trafficLimitInfinite = isTrafficLimitInfinite(node.traffic_limit);
  const trafficLimitEnabled = Boolean(node.traffic_limit);
  // 离线确认：liveData 已到达且节点不在线（包括 stats 为 undefined 的从未上线节点）
  const isConfirmedOffline = _liveDataReady ? !isOnline : false;
  const price = formatPrice(node.price, node.currency, node.billing_cycle, t);

  const cpuUsage = isOnline ? (stats?.cpu ?? NaN) : NaN;
  const memUsage = isOnline ? (stats?.memoryUsage ?? NaN) : NaN;
  const swapUsage = isOnline ? (stats?.swapUsage ?? NaN) : NaN;
  const diskUsage = isOnline ? (stats?.diskUsage ?? NaN) : NaN;
  const loadValues = [stats?.load, stats?.load5, stats?.load15];
  const load = isOnline && loadValues.every(Number.isFinite)
    ? loadValues.map(value => value.toFixed(2)).join(" | ")
    : t("node.notAvailable");

  const daysLeft =
    node.expired_at && new Date(node.expired_at).getTime() > 0
      ? Math.ceil(
          (new Date(node.expired_at).getTime() - new Date().getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

  let daysLeftTag = node.permanent ? `${t("node.longTerm")}<green>` : null;
  if (daysLeft !== null) {
    const daysLeftText = t("node.daysLeft", { daysLeft: daysLeft });
    if (daysLeft < 0) {
      daysLeftTag = `${t("node.expired")}<red>`;
    } else if (daysLeft <= 7) {
      daysLeftTag = `${daysLeftText}<red>`;
    } else if (daysLeft <= 15) {
      daysLeftTag = `${daysLeftText}<orange>`;
    } else if (daysLeft < 36500) {
      daysLeftTag = `${daysLeftText}<green>`;
    } else {
      daysLeftTag = `${t("node.longTerm")}<green>`;
    }
  }

  const expired_at =
    node.permanent || (daysLeft !== null && daysLeft > 36500)
      ? t("node.longTerm")
      : node.expired_at && new Date(node.expired_at).getTime() > 0
      ? new Date(node.expired_at).toLocaleDateString(undefined, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
      : t("node.notSet");

  const publicRemarkTagList = node.public_remark
    ? node.public_remark
        .split(";")
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];

  const priceTagIndex = price ? publicRemarkTagList.length : -1;

  const tagList = [
    ...publicRemarkTagList,
    ...(price ? [price] : []),
    ...(daysLeftTag ? [daysLeftTag] : []),
    ...(typeof node.tags === "string"
      ? node.tags
          .split(";")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : []),
  ];

  // DStatus accounts for the traffic billing period independently of since-boot NIC totals.
  const trafficPercentage = node.traffic_usage ?? NaN;

  return {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    priceTagIndex,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    price,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
  };
};
