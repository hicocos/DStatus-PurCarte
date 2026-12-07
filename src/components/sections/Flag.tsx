import { Globe, House } from "lucide-react";
import type { RegionView } from "@/dstatus-theme";

export default function Flag({ region, small }: { region: RegionView | null; small?: boolean }) {
  if (!region || region.kind === "unknown") return null;
  const label = window.DStatusTheme.format.region(region).text;
  const className = small ? "size-4 shrink-0 object-contain" : "size-6 shrink-0 object-contain";
  if (region.kind === "country" && region.flagUrl) {
    return <img src={region.flagUrl} alt={label} className={className} loading="lazy" />;
  }
  const Icon = region.kind === "local" ? House : Globe;
  return <Icon role="img" aria-label={label} className={className} />;
}
