import { useHostStore } from "@/hooks/useHostStore";
import { useMemo } from "react";
import type { DiskHistoryRange, HistoryRange } from "@/dstatus-theme";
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
  const partition = diskSeries?.series.find(item => item.mount === selectedMount)
    ?? diskSeries?.series.find(item => item.mount === diskSeries.principalMount)
    ?? diskSeries?.series[0];

  const chartData = useMemo(() => loadSeries?.t.map((time, i) => ({
    time, cpu: loadSeries.cpu?.[i] ?? null, ram: loadSeries.memory?.[i] ?? null,
    swap: loadSeries.swap?.[i] ?? null,
  })) ?? [], [loadSeries]);
  const speedData = useMemo(() => speedSeries?.t.map((time, i) => ({
    time, net_in: speedSeries.inSpeed?.[i] ?? null, net_out: speedSeries.outSpeed?.[i] ?? null,
  })) ?? [], [speedSeries]);
  const diskData = useMemo(() => diskSeries?.t.map((time, i) => ({
    time, disk: partition?.usage[i] ?? null,
  })) ?? [], [partition, diskSeries]);

  return {
    chartData, speedData, diskData, load, speed, disk, mount: partition?.mount,
    loadBounds: bounds(loadSeries), speedBounds: bounds(speedSeries), diskBounds: bounds(diskSeries),
  };
}
