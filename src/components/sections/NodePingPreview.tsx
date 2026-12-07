import { lazy, Suspense } from "react";
import { useAppConfig, useLocale } from "@/config/hooks";
import type { NodeData } from "@/types/node";
import { pingPreviewRange } from "@/services/dstatus-history";

const PingChart = lazy(() => import("@/pages/instance/PingChart"));

export function NodePingPreview({ node }: { node: NodeData }) {
  const { t } = useLocale();
  const { pingChartTimeInPreview } = useAppConfig();
  return (
    <Suspense fallback={<p role="status" className="p-4 text-center">{t("chart.loadingData")}</p>}>
      <PingChart node={node} range={pingPreviewRange(pingChartTimeInPreview)} />
    </Suspense>
  );
}
