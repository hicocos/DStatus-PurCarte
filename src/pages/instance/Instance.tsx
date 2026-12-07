import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { NodeData } from "@/types/node";
import { memo, useMemo, type ReactNode } from "react";
import { Activity, Database, HardDrive, MemoryStick, type LucideIcon } from "lucide-react";
import { PeriodTraffic } from "@/components/sections/PeriodTraffic";
import { useHostStore } from "@/hooks/useHostStore";
import { useAppConfig, useLocale } from "@/config/hooks";
import type { NodeHandle, TrafficSummary, UsageValue } from "@/dstatus-theme";

interface InfoItemProps {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  wide?: boolean;
}

const InfoItem = ({ label, value, icon: Icon, wide }: InfoItemProps) => (
  <div className={wide ? "node-info-field node-info-wide" : "node-info-field"}>
    <dt>{Icon && <Icon aria-hidden size={14} />}{label}</dt>
    <dd>{value}</dd>
  </div>
);

interface InstanceProps {
  node: NodeData;
  embedded?: boolean;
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
  return <PeriodTraffic traffic={period ?? summary} style={selectTrafficProgressStyle} />;
}

const Instance = memo(({ node, embedded = false }: InstanceProps) => {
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

  const fields = (
    <div className="node-info">
      <dl className="node-info-list">
        <InfoItem wide label={t("instancePage.cpu")}
          value={[view.cpu.model, cores != null ? `×${cores}` : ""].filter(Boolean).join(" ") || "—"} />
        <InfoItem label={t("instancePage.os")} value={format.os(view.os).text} />
        {view.protocol && <InfoItem label={t("node.protocol")} value={format.protocol(view.protocol).text} />}
      </dl>
      <dl className="node-info-resources">
        <InfoItem icon={MemoryStick} label={t("instancePage.mem")} value={capacity(view.memory)} />
        <InfoItem icon={Database} label={t("instancePage.swap")}
          value={view.swapState === "disabled" ? t("node.off") : capacity(view.swap)} />
        <InfoItem icon={HardDrive} label={t("instancePage.disk")} value={capacity(view.disk)} />
        <InfoItem icon={Activity} label={t("instancePage.load")}
          value={format.load(view.online && view.loadState.availability === "ok" && view.loadState.readState === "ok" ? view.load : null).text} />
      </dl>
      <dl className="node-info-list">
        <InfoItem label={t("instancePage.realtimeNetwork")}
          value={directions(format.speed(view.online ? view.net.outSpeed : null).text, format.speed(view.online ? view.net.inSpeed : null).text)} />
        <InfoItem label={t("node.sinceBoot")} value={directions(format.bytes(view.net.outTotal).text, format.bytes(view.net.inTotal).text)} />
        {view.traffic.availability === "ok" && <InfoItem wide label={t("node.periodTraffic")}
          value={<DetailTraffic handle={handle} summary={view.traffic} />} />}
        {view.online && <InfoItem label={t("instancePage.runtime")} value={format.uptime(view.uptime, { style: "detail" }).text} />}
        <InfoItem label={t("node.lastSeen")} value={format.dateTime(view.lastOnlineAt, "datetime").text} />
      </dl>
    </div>
  );

  if (embedded) return fields;
  return (
    <Card>
      <CardHeader className="pb-1"><CardTitle>{t("instancePage.title")}</CardTitle></CardHeader>
      <CardContent>{fields}</CardContent>
    </Card>
  );
});

export default Instance;
