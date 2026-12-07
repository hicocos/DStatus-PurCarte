import type { GroupChoice } from "@/services/home-nodes";

export type DisplayOptions = {
  currentTime: boolean;
  currentOnline: boolean;
  regionOverview: boolean;
  trafficOverview: boolean;
  networkSpeed: boolean;
  assetValue: boolean;
  monthlyExpense: boolean;
};

export type StatsSnapshot = {
  onlineCount: number;
  totalCount: number;
  uniqueRegions: number;
  totalTrafficUp: number;
  totalTrafficDown: number;
  currentSpeedUp: number;
  currentSpeedDown: number;
};

export type SortKey =
  | "trafficUp"
  | "trafficDown"
  | "speedUp"
  | "speedDown"
  | null;

export interface StatsBarProps {
  displayOptions: DisplayOptions;
  setDisplayOptions: (options: Partial<DisplayOptions>) => void;
  stats: StatsSnapshot;
  loading: boolean;
  enableGroupedBar?: boolean;
  groups?: GroupChoice[];
  selectedGroup?: string | null;
  onSelectGroup?: (group: string | null) => void;
  isShowStatsInHeader?: boolean;
  onSort?: (key: SortKey) => void;
  sortKey?: SortKey;
  sortDirection?: "asc" | "desc";
}
