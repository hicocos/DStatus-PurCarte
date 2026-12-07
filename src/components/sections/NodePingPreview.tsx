import { lazy, Suspense } from "react";
import { useAppConfig, useLocale } from "@/config/hooks";
import type { NodeData } from "@/types/node";
import { pingPreviewRange, useNetworkRanges } from "@/services/dstatus-history";

const PingChart = lazy(() => import("@/pages/instance/PingChart"));

export function NodePingPreview({ node }: { node: NodeData }) {
  const { t } = useLocale();
  const { pingChartTimeInPreview } = useAppConfig();
  const { available, unavailable } = useNetworkRanges();
  const range = pingPreviewRange(pingChartTimeInPreview, available);
  if (!range) return <p role="status">{unavailable || t("chart.noData")}</p>;
  return (
    <Suspense fallback={<p role="status" className="p-4 text-center">{t("chart.loadingData")}</p>}>
      <PingChart node={node} range={range} />
    </Suspense>
  );
}
