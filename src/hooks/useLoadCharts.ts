import { useHostStore } from "@/hooks/useHostStore";
import { useMemo } from "react";
import type { DiskHistoryRange, HistoryRange } from "@/dstatus-theme";
import { diskOptions } from "@/services/disk-series";
import { historyPlot } from "@/services/history-plot";
import { bounds, readResource } from "@/services/dstatus-history";

export function useLoadCharts(sid: string, range: HistoryRange, diskRange: DiskHistoryRange, selectedMount: string) {
  const handle = useMemo(() => window.DStatusTheme.node(sid), [sid]);
  const loadStore = useMemo(() => handle.history(range, "load"), [handle, range]);
  const speedStore = useMemo(() => handle.history(range, "speed"), [handle, range]);
  const diskStore = useMemo(() => handle.diskHistory(diskRange), [handle, diskRange]);
  const load = readResource(useHostStore(loadStore));
  const speed = readResource(useHostStore(speedStore));
  const disk = readResource(useHostStore(diskStore));
  const loadSeries = load.data;
  const speedSeries = speed.data;
  const diskSeries = disk.data;
  const mounts = useMemo(() => diskOptions(diskSeries), [diskSeries]);
  const selected = mounts.find(item => item.key === selectedMount) ?? mounts.find(item => item.principal) ?? mounts[0];
  const partition = selected?.series;

  const loadPlot = useMemo(() => historyPlot(loadSeries, {
    cpu: loadSeries?.cpu, ram: loadSeries?.memory, swap: loadSeries?.swap,
  }, loadSeries?.gaps), [loadSeries]);
  const speedPlot = useMemo(() => historyPlot(speedSeries, {
    net_in: speedSeries?.inSpeed, net_out: speedSeries?.outSpeed,
  }, speedSeries?.gaps), [speedSeries]);
  const diskPlot = useMemo(() => historyPlot(diskSeries, { disk: partition?.usage }, partition?.gaps),
    [diskSeries, partition]);

  return {
    loadPlot, speedPlot, diskPlot, load, speed, disk, mounts, selected,
    loadBounds: bounds(loadSeries), speedBounds: bounds(speedSeries), diskBounds: bounds(diskSeries),
  };
}
