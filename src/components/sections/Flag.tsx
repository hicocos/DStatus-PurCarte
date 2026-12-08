import { Globe, House } from "lucide-react";
import { useState } from "react";
import type { RegionView } from "@/dstatus-theme";

export default function Flag({ region, small }: { region: RegionView | null; small?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!region || region.kind === "unknown") return null;
  const label = window.DStatusTheme.format.region(region).text;
  const className = small ? "size-4 shrink-0 object-contain" : "size-6 shrink-0 object-contain";
  if (region.kind === "country") {
    const url = region.flagUrl;
    if (url && failedUrl !== url) {
      return <img src={url} alt={label} className={className} loading="lazy" onError={() => setFailedUrl(url)} />;
    }
    if (region.code) return <span role="img" aria-label={label} title={label}
      className={`inline-grid shrink-0 place-items-center rounded-sm text-(--gray-11) font-semibold ${small ? "size-4 text-[.55rem]" : "size-6 text-[.65rem]"}`}>
      {region.code.toUpperCase()}
    </span>;
  }
  const Icon = region.kind === "local" ? House : Globe;
  return <Icon role="img" aria-label={label} className={className} />;
}
