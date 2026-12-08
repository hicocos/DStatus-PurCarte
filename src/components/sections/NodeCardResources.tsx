import { Cpu, HardDrive, MemoryStick, Repeat2 } from "lucide-react";
import { useAppConfig, useLocale } from "@/config/hooks";
import type { useNodeCommons } from "@/hooks/useNodeCommons";
import type { NodeData } from "@/types/node";
import { formatBytes, formatPercent } from "@/utils/formatHelper";

interface NodeCardResourcesProps {
  node: NodeData;
  current: ReturnType<typeof useNodeCommons>;
  enableSwap?: boolean;
  compact?: boolean;
}

export function NodeCardResources({ node, current, enableSwap, compact }: NodeCardResourcesProps) {
  const { localSettings, isShowValueUnderProgressBar } = useAppConfig();
  const { t } = useLocale();
  const showHardware = localSettings.cardDisplay.hardware && isShowValueUnderProgressBar;
  const showUsage = localSettings.cardDisplay.resources;
  if (!showHardware && !showUsage) return null;

  const { stats } = current;
  const capacity = (used: number | undefined, total: number) => {
    if (!showHardware) return null;
    const hasTotal = Number.isFinite(total);
    if (!compact && showUsage && typeof used === "number" && Number.isFinite(used)) {
      return `${formatBytes(used)} / ${formatBytes(total)}`;
    }
    return hasTotal ? formatBytes(total) : null;
  };
  const resources = [
    { key: "cpu", Icon: Cpu, value: current.cpuUsage,
      detail: showHardware && Number.isFinite(node.cpu_cores) ? `${node.cpu_cores} ${t("node.cores")}` : null },
    { key: "mem", Icon: MemoryStick, value: current.memUsage, detail: capacity(stats?.ram, node.mem_total) },
    ...(enableSwap ? [{
      key: "swap", Icon: Repeat2, value: current.swapUsage,
      detail: node.swap_total === 0 ? (showHardware ? t("node.notEnabled") : null) : capacity(stats?.swap, node.swap_total),
    }] : []),
    { key: "disk", Icon: HardDrive, value: current.diskUsage, detail: capacity(stats?.disk, node.disk_total) },
  ];
  return (
    <dl className={compact ? "node-resources node-resources-compact" : "node-resources"} data-section="resources">
      {resources.map(({ key, Icon, value, detail }) => (
        <div key={key} className="node-resource" data-metric={key}>
          <dt><Icon aria-hidden />{t(`node.${key}`)}</dt>
          {showUsage && (
            <dd className="node-resource-reading">
              {key === "swap" && node.swap_total === 0 ? t("node.off") : formatPercent(value)}
            </dd>
          )}
          {showUsage && !compact && (
            <dd className="node-resource-track" data-known={Number.isFinite(value)} aria-hidden>
              {Number.isFinite(value) && <span className={value > 90 ? "critical" : value > 50 ? "warning" : undefined}
                style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />}
            </dd>
          )}
          {showHardware && (detail || !showUsage) && <dd className="node-resource-detail">{detail ?? "—"}</dd>}
        </div>
      ))}
    </dl>
  );
}
