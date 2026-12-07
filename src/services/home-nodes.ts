import type { GroupView } from "@/dstatus-theme";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";

export type GroupChoice = GroupView & { label: string };

export function listGroups(nodes: NodeData[]): GroupChoice[] {
  const byId = new Map<string, GroupView>();
  for (const node of nodes) {
    for (const group of node.groups) byId.set(group.id, group);
  }
  const choices = Array.from(byId.values(), group => ({ ...group, label: group.name }));
  const byName = new Map<string, GroupChoice[]>();
  for (const choice of choices) {
    const siblings = byName.get(choice.name);
    if (siblings) siblings.push(choice);
    else byName.set(choice.name, [choice]);
  }
  for (const siblings of byName.values()) {
    if (siblings.length < 2) continue;
    // Preserve menu order while keeping ordinals stable when nodes change order.
    siblings.sort((a, b) => a.id < b.id ? -1 : 1);
    siblings.forEach((choice, index) => {
      choice.label = `${choice.name} · ${index + 1}/${siblings.length}`;
    });
  }
  return choices;
}

export function summarizeNodes(nodes: (NodeData & { stats?: RpcNodeStatus })[]) {
  const online = nodes.flatMap(node => node.stats?.online ? [node.stats] : []);
  const sum = (key: "net_in" | "net_out" | "net_total_up" | "net_total_down") => {
    if (!nodes.length) return 0;
    let total = NaN;
    for (const stats of online) {
      const value = stats[key];
      if (Number.isFinite(value)) total = Number.isNaN(total) ? value : total + value;
    }
    return total;
  };
  return {
    onlineCount: online.length,
    totalCount: nodes.length,
    uniqueRegions: new Set(nodes.map(node => node.regionCode).filter(Boolean)).size,
    totalTrafficUp: sum("net_total_up"),
    totalTrafficDown: sum("net_total_down"),
    currentSpeedUp: sum("net_out"),
    currentSpeedDown: sum("net_in"),
  };
}
