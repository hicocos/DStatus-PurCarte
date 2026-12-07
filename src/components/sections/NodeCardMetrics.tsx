import { ArrowDown, ArrowUp } from "lucide-react";
import type { DisplayMode } from "@/config/default";
import { useLocale } from "@/config/hooks";
import type { TrafficSummary } from "@/dstatus-theme";
import type { RpcNodeStatus } from "@/types/rpc";
import { formatBytes, formatLastSeen, formatUptime } from "@/utils";
import { PeriodTraffic } from "./PeriodTraffic";
import "./node-card.css";

export function NodeCardNetwork({ stats, traffic, style }: {
  stats?: RpcNodeStatus;
  traffic: TrafficSummary | null;
  style: "circular" | "linear";
}) {
  const { t } = useLocale();
  return (
    <div className="node-card-network" data-section="traffic">
      <table>
        <caption className="sr-only">{t("node.network")}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col"><span><ArrowUp aria-hidden />{t("chart.upload")}</span></th>
            <th scope="col"><span><ArrowDown aria-hidden />{t("chart.download")}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("statsBar.networkSpeedShort")}</th>
            <td>{formatBytes(stats?.net_out ?? NaN, true)}</td>
            <td>{formatBytes(stats?.net_in ?? NaN, true)}</td>
          </tr>
          <tr>
            <th scope="row">{t("node.sinceBoot")}</th>
            <td>{formatBytes(stats?.net_total_up ?? NaN)}</td>
            <td>{formatBytes(stats?.net_total_down ?? NaN)}</td>
          </tr>
        </tbody>
      </table>
      {traffic && (
        <div className="node-card-period">
          <span>{t("node.periodTraffic")}</span>
          <PeriodTraffic traffic={traffic} style={style} />
        </div>
      )}
    </div>
  );
}

export function NodeCardLoad({ load, table = false }: { load: readonly [number, number, number] | null; table?: boolean }) {
  const { t } = useLocale();
  return (
    <div className={table ? "node-card-load node-table-load" : "node-card-load"}>
      {!table && <span>{t("node.load")}</span>}
      {load && load.some(Number.isFinite) ? (
        <dl>
          {load.map((sample, index) => {
            const minutes = [1, 5, 15][index];
            return <div key={minutes}>
              <dt title={t("time.durationMinute", { count: minutes })}>{minutes} {t("nodeCard.time_minute")}</dt>
              <dd>{Number.isFinite(sample) ? sample.toFixed(2) : "—"}</dd>
            </div>;
          })}
        </dl>
      ) : <span>{t("node.notAvailable")}</span>}
    </div>
  );
}

export function NodeCardTimes({ stats, expiry, expiryMode, uptimeMode }: {
  stats?: RpcNodeStatus;
  expiry: string;
  expiryMode: DisplayMode;
  uptimeMode: DisplayMode;
}) {
  const { t } = useLocale();
  const showExpiry = expiryMode === "show" || (expiryMode === "hideUnset" && expiry !== t("node.notSet"));
  const hasTime = stats?.online ? Number.isFinite(stats.uptime) : Boolean(stats?.time);
  const showTime = uptimeMode === "show" || (uptimeMode === "hideUnset" && hasTime);
  if (!showExpiry && !showTime) return null;
  const time = stats?.online ? formatUptime(stats.uptime, t)
    : stats?.time ? formatLastSeen(stats.time, t)
    : t(stats?.online === false ? "node.offline" : "node.notAvailable");
  return (
    <dl className="node-card-times">
      {showExpiry && <div><dt>{t("node.expiredAt")}</dt><dd>{expiry}</dd></div>}
      {showTime && <div><dt>{t(stats?.online === false ? "node.lastSeen" : "node.uptime")}</dt><dd>{time}</dd></div>}
    </dl>
  );
}
