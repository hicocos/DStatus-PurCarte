import {
  createContext, useContext, useCallback, useMemo,
  type ReactNode,
} from "react";
import type { NodeView, NodesValue, Resource, ResourceStore } from "@/dstatus-theme";
import type { RpcNodeStatusMap } from "@/types/rpc";
import { toThemeNode, toThemeStatus } from "@/services/api";

import { useHostStore } from "@/hooks/useHostStore";

function useNodesInternal() {
  const sdk = window.DStatusTheme;
  const route = useHostStore(sdk.router.route);
  const { data: config } = useHostStore(sdk.configuration);
  const sid = route.page === "node" ? route.params.sid : undefined;
  // A shared detail is independently authorized and may not exist in the public list.
  // Swapping the store also releases its previous socket and clears the previous route's snapshot.
  const source = useMemo<ResourceStore<NodeView | NodesValue>>(
    () => sid ? sdk.node(sid).view : sdk.nodes,
    [sdk, sid]
  );
  const resource: Resource<NodeView | NodesValue> = useHostStore(source);
  const { nodes, liveData } = useMemo(() => {
    const raw = resource.availability === "ok" ? resource.data : null;
    if (!raw || !config) return { nodes: [], liveData: null };
    const frames = "list" in raw ? raw.list : [raw];
    const statuses: RpcNodeStatusMap = Object.create(null);
    const nodes = frames.map((frame, index) => {
      statuses[frame.sid] = toThemeStatus(frame, resource.receivedAt, config, Boolean(sid));
      return toThemeNode(frame, index, config, Boolean(sid));
    });
    return { nodes, liveData: statuses };
  }, [resource, config, sid]);
  const refreshNodes = useCallback(() => source.refresh(), [source]);
  const getGroups = useCallback(() => Array.from(new Set(
    nodes.flatMap(node => node.group.split(";")).filter(Boolean)
  )), [nodes]);
  const loading = resource.phase === "loading" && !resource.data;
  const error = resource.availability !== "ok"
    ? sdk.format.availability(resource.availability).text
    : resource.error ? sdk.format.error(resource.error).text : null;
  const stale = Boolean(resource.data) && resource.freshness === "stale";
  return { nodes, liveData, loading, error, stale, refreshNodes, getGroups };
}

export type NodeDataContextType = ReturnType<typeof useNodesInternal>;
const NodeDataContext = createContext<NodeDataContextType | null>(null);

export function useNodeData() {
  const value = useContext(NodeDataContext);
  if (!value) throw new Error("NodeDataProvider is missing");
  return value;
}

export function NodeDataProvider({ children }: { children: ReactNode }) {
  const data = useNodesInternal();
  return <NodeDataContext.Provider value={data}>{children}</NodeDataContext.Provider>;
}
