import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { NodeData } from "@/types/node";
import { memo, useMemo, type ReactNode } from "react";
import { PeriodTraffic } from "@/components/sections/PeriodTraffic";
import { useHostStore } from "@/hooks/useHostStore";
import { useAppConfig, useLocale } from "@/config/hooks";
import type { NodeHandle, TrafficSummary, UsageValue } from "@/dstatus-theme";

interface InfoItemProps {
  label: string;
  value: ReactNode;
  className?: string;
}

const InfoItem = ({ label, value, className }: InfoItemProps) => (
  <div className={`min-w-0 space-y-1 border-t border-(--gray-a4) pt-2 wrap-anywhere ${className ?? ""}`}>
    <dt className="text-xs text-secondary-foreground">{label}</dt>
    <dd className="text-sm leading-snug tabular-nums">{value}</dd>
  </div>
);

interface InstanceProps {
  node: NodeData;
}

function DetailTraffic({ handle, summary }: { handle: NodeHandle; summary: TrafficSummary }) {
  const { selectTrafficProgressStyle } = useAppConfig();
  const { t } = useLocale();
  const { format } = window.DStatusTheme;
  // Some hosts omit the period ledger in a detail frame. Only an open detail
  // needs the dedicated store. Its SDK gate clears revoked data and stops I/O.
  const needsLedger = summary.availability === "ok" && summary.readState !== "ok" && summary.readState !== "unsupported";
  const ledger = useHostStore(needsLedger ? handle.traffic : null);
  if (ledger && ledger.availability !== "ok") return <span>{format.availability(ledger.availability).text}</span>;
  const period = ledger?.data?.period;
  if (ledger && !period) {
    return <span role="status">{ledger.error ? format.error(ledger.error).text
      : t(ledger.phase === "loading" ? "chart.loadingData" : "chart.noData")}</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PeriodTraffic traffic={period ?? summary} style={selectTrafficProgressStyle} />
      {ledger?.freshness === "stale" && <span role="status">{t("displayPrefs.stale")}</span>}
    </div>
  );
}

const Instance = memo(({ node }: InstanceProps) => {
  const sdk = window.DStatusTheme;
  const handle = useMemo(() => sdk.node(node.uuid), [sdk, node.uuid]);
  const resource = useHostStore(handle.detail);
  const { t } = useLocale();
  const format = sdk.format;
  if (resource.availability !== "ok" || !resource.data) {
    const message = resource.availability !== "ok" ? format.availability(resource.availability).text
      : resource.error ? format.error(resource.error).text
      : t(resource.phase === "loading" ? "instancePage.loadingNodeInfo" : "homePage.noDetailsAvailable");
    return <p className="p-4 text-sm" role="status">{message}</p>;
  }
  const view = resource.data.view;
  const cores = view.cpu.logicalCores ?? view.cpu.cores;
  const capacity = (value: UsageValue | null) =>
    `${format.bytes(view.online ? value?.used : null).text} / ${format.bytes(value?.total).text}`;
  const directions = (up: string, down: string) =>
    <div className="flex flex-wrap gap-x-3"><span>{t("node.uploadPrefix")} {up}</span><span>{t("node.downloadPrefix")} {down}</span></div>;

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle>{t("instancePage.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        {resource.freshness === "stale" && <p role="status" className="mb-2 text-sm">{t("displayPrefs.stale")}</p>}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 @md:grid-cols-3 @lg:grid-cols-4">
          <InfoItem className="col-span-2" label={t("instancePage.cpu")}
            value={[view.cpu.model, cores != null ? `×${cores}` : ""].filter(Boolean).join(" ") || "—"} />
          <InfoItem label={t("instancePage.os")} value={format.os(view.os).text} />
          {view.protocol && <InfoItem label={t("node.protocol")} value={format.protocol(view.protocol).text} />}
          <InfoItem label={t("instancePage.mem")} value={capacity(view.memory)} />
          <InfoItem label={t("instancePage.swap")} value={view.swapState === "disabled" ? t("node.off") : capacity(view.swap)} />
          <InfoItem label={t("instancePage.disk")} value={capacity(view.disk)} />
          <InfoItem label={t("instancePage.load")}
            value={format.load(view.online && view.loadState.availability === "ok" && view.loadState.readState === "ok" ? view.load : null).text} />
          <InfoItem className="col-span-2" label={t("instancePage.realtimeNetwork")}
            value={directions(format.speed(view.online ? view.net.outSpeed : null).text, format.speed(view.online ? view.net.inSpeed : null).text)} />
          <InfoItem className="col-span-2" label={t("node.sinceBoot")}
            value={directions(format.bytes(view.net.outTotal).text, format.bytes(view.net.inTotal).text)} />
          {view.traffic.availability === "ok" && <InfoItem className="col-span-2" label={t("node.periodTraffic")}
            value={<DetailTraffic handle={handle} summary={view.traffic} />} />}
          {view.online && <InfoItem label={t("instancePage.runtime")} value={format.uptime(view.uptime, { style: "detail" }).text} />}
          <InfoItem label={t("node.lastSeen")} value={format.dateTime(view.lastOnlineAt, "datetime").text} />
        </dl>
      </CardContent>
    </Card>
  );
});

export default Instance;
