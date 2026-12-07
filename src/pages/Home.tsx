import { Button } from "@/components/ui/button";
import { StatsBar } from "@/components/sections/StatsBar";
import { NodeGridContainer } from "@/components/sections/NodeGrid";
import { NodeCompactContainer } from "@/components/sections/NodeCompact";
import { NodeTable } from "@/components/sections/NodeTable";
import Loading from "@/components/loading";
import type { NodeData } from "@/types/node";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";
import { cn } from "@/utils";
import type { GroupChoice } from "@/services/home-nodes";
import type { SortKey, StatsSnapshot } from "@/components/sections/StatsBar/types";

interface HomePageProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredNodes: NodeData[];
  selectedGroup: string | null;
  setSelectedGroup: (group: string | null) => void;
  stats: StatsSnapshot;
  groups: GroupChoice[];
  sortKey: SortKey;
  sortOrder: "asc" | "desc";
  handleSort: (key: SortKey) => void;
}

const HomePage: React.FC<HomePageProps> = ({
  searchTerm,
  setSearchTerm,
  filteredNodes,
  selectedGroup,
  setSelectedGroup,
  stats,
  groups,
  handleSort,
  sortKey,
  sortOrder,
}) => {
  const { viewMode, statusCardsVisibility, setStatusCardsVisibility } =
    useTheme();
  const { nodes, loading, error, stale, refreshNodes } = useNodeData();
  const {
    enableGroupedBar,
    enableStatsBar,
    enableSwap,
    enableListItemProgressBar,
    selectTrafficProgressStyle,
    isShowStatsInHeader,
    mergeGroupsWithStats,
  } = useAppConfig();
  const { t } = useLocale();

  const isMobile = useIsMobile();

  const hasSearchTerm = searchTerm.trim().length > 0;

  if (loading) {
    return <Loading text={t("homePage.loadingData")} />;
  }

  if (error && !nodes.length) {
    return <Card className="my-4 mx-auto max-w-md" role="status">
      <CardHeader>
        <CardTitle>{t("homePage.errorFetchingNodes")}</CardTitle>
        <CardDescription>{error}</CardDescription>
      </CardHeader>
      {window.DStatusTheme.nodes.get().availability === "ok" &&
        <CardFooter><Button onClick={() => void refreshNodes()}>{t("search.retry")}</Button></CardFooter>}
    </Card>;
  }

  const renderContent = () => {
    if (viewMode === "grid") {
      return (
        <NodeGridContainer
          nodes={filteredNodes}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    if (viewMode === "compact") {
      return <NodeCompactContainer nodes={filteredNodes} />;
    }
    if (viewMode === "table") {
      return (
        <NodeTable
          nodes={filteredNodes}
          enableSwap={enableSwap}
          enableListItemProgressBar={enableListItemProgressBar}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    return null;
  };

  return (
    <div className="fade-in my-4">
      {stale && <p role="status" className="mb-2 text-sm text-secondary-foreground">{t("homePage.lastKnown")}</p>}
      {enableStatsBar && (!isShowStatsInHeader || isMobile) && (
        <StatsBar
          displayOptions={statusCardsVisibility}
          setDisplayOptions={setStatusCardsVisibility}
          stats={stats}
          loading={loading}
          isShowStatsInHeader={isShowStatsInHeader}
          enableGroupedBar={enableGroupedBar}
          groups={groups}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          sortKey={sortKey}
          sortDirection={sortOrder}
          onSort={handleSort}
        />
      )}

      {enableGroupedBar && !mergeGroupsWithStats && (
        <div className="flex purcarte-blur theme-card-style overflow-auto whitespace-nowrap overflow-x-auto items-center min-w-[300px] text-primary space-x-4 px-4 my-4">
          <span>{t("group.name")}</span>
          {[null, ...groups].map(group => (
            <Button
              key={group ? `group-${group.id}` : "all"}
              variant={selectedGroup === (group?.id ?? null) ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setSelectedGroup(group?.id ?? null)}>
              {group?.label ?? t("group.all")}
            </Button>
          ))}
        </div>
      )}

      {hasSearchTerm && filteredNodes.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--color-panel-solid) px-3 py-1 text-sm text-(--gray-12)">
          <span role="status">{t("search.results", { count: filteredNodes.length, total: nodes.length })}</span>
          <Button variant="ghost" size="sm" className="min-h-10" onClick={() => setSearchTerm("")}>{t("search.clear")}</Button>
        </div>
      )}

      <div className={cn("space-y-4", viewMode === "table" && "-mx-2 -mb-2")}>
        {filteredNodes.length > 0 ? (
          renderContent()
        ) : (
          <div className="flex flex-grow items-center justify-center">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  {hasSearchTerm || selectedGroup !== null ? t("search.no_results") : t("homePage.noNodes")}
                </CardTitle>
                <CardDescription>
                  {hasSearchTerm ? t("search.try_different") : selectedGroup !== null ? t("search.tryChangingFilters") : t("homePage.noPublicNodes")}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                {hasSearchTerm ? (
                  <Button onClick={() => setSearchTerm("")} className="w-full">{t("search.clear")}</Button>
                ) : selectedGroup !== null ? (
                  <Button onClick={() => setSelectedGroup(null)} className="w-full">{t("group.all")}</Button>
                ) : null}
              </CardFooter>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomePage;
