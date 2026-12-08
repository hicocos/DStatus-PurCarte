import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale } from "@/config/hooks";
import { useNodeCardLatency } from "@/contexts/HomeLatencyContext";
import "./node-card-latency.css";

const previewCount = 4;

export function NodeCardLatency({ sid, table = false }: { sid: string; table?: boolean }) {
  const readings = useNodeCardLatency(sid);
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const { t } = useLocale();
  if (!readings.length) return null;
  const { format } = window.DStatusTheme;
  const shown = expanded ? readings : readings.slice(0, previewCount);
  const more = readings.length - previewCount;
  const toggle = more > 0 && <button type="button" className="node-card-latency-toggle" aria-expanded={expanded} aria-controls={listId}
    aria-label={t(expanded ? "cardDisplay.lessLines" : "cardDisplay.moreLines", { count: more })}
    onClick={event => { event.stopPropagation(); setExpanded(value => !value); }}>
    {expanded ? null : `+${more}`}<ChevronDown aria-hidden size={13} />
  </button>;
  return <div className="node-card-latency">
    {!table && <div className="node-card-latency-header"><span>{t("cardDisplay.latency")}</span>{toggle}</div>}
    <dl id={listId} aria-label={t("cardDisplay.latency")} className="node-card-latency-lines">
      {shown.map(item => {
        const text = item.unresponsive ? t("cardDisplay.noResponse")
          : item.latencyMs === null ? "—" : format.latency(item.latencyMs).text;
        const hint = item.latencyMs === null && !item.unresponsive
          ? item.state === "fresh" || item.state === "partial" ? t("chart.noData") : format.state("network", item.state).text
          : text;
        return <div key={item.id} title={`${item.name} · ${hint}`}>
          <dt>{item.name}</dt><dd data-state={item.unresponsive ? "loss" : item.latencyMs === null ? "unknown" : undefined}>
            {text}
          </dd>
        </div>;
      })}
    </dl>
    {table && toggle}
  </div>;
}
