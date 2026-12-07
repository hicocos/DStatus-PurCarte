import type { DiskHistoryValue } from "@/dstatus-theme";

// Newer 0.4 hosts include stable public mount IDs. Older hosts expose only the
// display name. Keep duplicate legacy names separately selectable as well.
type MountSeries = DiskHistoryValue["series"][number] & { mountId?: string | null };
type DiskHistory = DiskHistoryValue & { principalMountId?: string | null };

export function diskOptions(history: DiskHistory | null) {
  const series: MountSeries[] = history?.series ?? [];
  const occurrences = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const item of series) counts.set(item.mount, (counts.get(item.mount) ?? 0) + 1);
  return series.map(item => {
    const number = (occurrences.get(item.mount) ?? 0) + 1;
    occurrences.set(item.mount, number);
    return {
      key: item.mountId ? JSON.stringify(["id", item.mountId]) : JSON.stringify(["name", item.mount, number]),
      label: counts.get(item.mount)! > 1 ? item.mount + " (" + number + ")" : item.mount,
      principal: history?.principalMountId ? item.mountId === history.principalMountId : item.mount === history?.principalMount,
      series: item,
    };
  });
}
