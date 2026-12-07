import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useLocale } from "@/config/hooks";
import { useHostStore } from "@/hooks/useHostStore";

export function FinanceWidget() {
  const [open, setOpen] = useState(false);
  const { t } = useLocale();
  const host = window.DStatusTheme;
  const resource = useHostStore(open ? host.assetPreview : null);
  useEffect(() => {
    const toggle = () => setOpen(v => !v);
    window.addEventListener("toggle-finance-widget", toggle);
    return () => window.removeEventListener("toggle-finance-widget", toggle);
  }, []);
  if (!open) return null;
  const asset = resource?.availability === "ok" ? resource.data : null;
  const amount = (value: number | null | undefined) => host.format.money(value ?? null, "CNY", host.config.home.assetPreview.digits).text;
  return (
    <div id="finance-widget" className="finance-widget show">
      <div className="bubble-header">
        <h3 className="bubble-title">{t("header.financeWidget")}</h3>
        <button className="bubble-close" aria-label={t("displayPrefs.close")} onClick={() => setOpen(false)}><X size={16}/></button>
      </div>
      <div className="p-4 space-y-2">
        <div className="finance-row"><span>{t("statsBar.remainingValueShort")}</span><span>{amount(asset?.remaining)}</span></div>
        <div className="finance-row"><span>{t("displayPrefs.createdValue")}</span><span>{amount(asset?.created)}</span></div>
        <div className="finance-row"><span>{t("enhanced.finance.monthlyExpense")}</span><span>{amount(asset?.monthlyCost30d)}</span></div>
        {asset && <p className="text-xs">{host.format.state("assetCoverage", asset.coverage).text}</p>}
      </div>
    </div>
  );
}
