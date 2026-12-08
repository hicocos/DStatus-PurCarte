import { ArrowDown, ArrowUp, Infinity as InfinityIcon } from "lucide-react";
import { NodeSpeedSparkline } from "./NodeSpeedSparkline";
import type { DisplayMode } from "@/config/default";
import { useLocale } from "@/config/hooks";
import type { TrafficSummary } from "@/dstatus-theme";
import type { RpcNodeStatus } from "@/types/rpc";
import { formatBytes, formatLastSeen, formatUptime } from "@/utils";
import { PeriodTraffic } from "./PeriodTraffic";
import "./node-card.css";

export function NodeCardNetwork({ sid, stats, traffic, style }: {
  sid: string;
  stats?: RpcNodeStatus;
  traffic: TrafficSummary | null;
  style: "circular" | "linear";
}) {
  const { t } = useLocale();
  const { format } = window.DStatusTheme;
  const upTotal = stats?.net_total_up ?? NaN;
  const downTotal = stats?.net_total_down ?? NaN;
  const sum = upTotal + downTotal;
  const upShare = Number.isFinite(sum) && upTotal >= 0 && downTotal >= 0 && sum > 0 ? upTotal / sum * 100 : null;
  const splitLabel = upShare !== null ? [
    t("node.sinceBoot"),
    `${t("chart.upload")} ${format.percent(upShare, 1).text}`,
    `${t("chart.download")} ${format.percent(100 - upShare, 1).text}`,
  ].join(" · ") : "";
  return (
    <section className="node-card-network" data-section="traffic" aria-label={t("node.network")}>
      <dl className="node-rate-pair">
        {[
          { direction: "up", Icon: ArrowUp, label: t("chart.upload"), speed: stats?.net_out },
          { direction: "down", Icon: ArrowDown, label: t("chart.download"), speed: stats?.net_in },
        ].map(({ direction, Icon, label, speed }) => {
          const value = format.speed(speed);
          return <div key={direction} className={`node-rate node-rate-${direction}`}>
            <dt><Icon aria-hidden />{label}</dt>
            <dd><span className="node-rate-number">{value.num}</span>{value.unit && <span className="node-rate-unit">{value.unit}</span>}</dd>
          </div>;
        })}
      </dl>
      <NodeSpeedSparkline sid={sid} className="node-bandwidth-trend" />
      <div className="node-boot-traffic">
        <span>{t("node.sinceBoot")}</span>
        <div className="node-boot-values">
          <span><ArrowUp aria-hidden /><span className="sr-only">{t("chart.upload")} </span>{formatBytes(upTotal)}</span>
          <span><ArrowDown aria-hidden /><span className="sr-only">{t("chart.download")} </span>{formatBytes(downTotal)}</span>
        </div>
        {upShare !== null && <div className="node-boot-split" role="img" title={splitLabel} aria-label={splitLabel}>
          <span style={{ width: `${upShare}%` }} />
        </div>}
      </div>
      {traffic && <div className="node-card-period">
        <span>{t("node.periodTraffic")}</span>
        {traffic.availability === "ok" && traffic.readState === "ok" && traffic.unlimited === true ? (
          <div className="node-period-unlimited">
            <strong>{format.bytes(traffic.used).text}</strong>
            <span><InfinityIcon aria-hidden />{t("format.trafficLimitInfinite")}</span>
          </div>
        ) : <PeriodTraffic traffic={traffic} style={style} />}
      </div>}
    </section>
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
