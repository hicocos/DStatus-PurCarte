import {
  createContext, useContext, useCallback, useMemo, useState,
  type ReactNode,
} from "react";
import type { NodeView, NodesValue, Resource, ResourceStore } from "@/dstatus-theme";
import type { RpcNodeStatusMap } from "@/types/rpc";
import { createNodeProjector } from "@/services/api";

import { collectHomeSpeeds, emptySpeedHistories } from "@/services/home-speed-history";
import { listGroups } from "@/services/home-nodes";
import { useHostStore } from "@/hooks/useHostStore";

function useNodesInternal() {
  const sdk = window.DStatusTheme;
  const route = useHostStore(sdk.router.route);
  const configuration = useHostStore(sdk.configuration);
  const config = configuration.data;
  const sid = route.page === "node" ? route.params.sid : undefined;
  // A shared detail is independently authorized and may not exist in the public list.
  // Swapping the store also releases its previous socket and clears the previous route's snapshot.
  const source = useMemo<ResourceStore<NodeView | NodesValue>>(
    () => sid ? sdk.node(sid).view : sdk.nodes,
    [sdk, sid]
  );
  const resource: Resource<NodeView | NodesValue> = useHostStore(source);
  const onPublicHome = route.page === "home" && configuration.availability === "ok"
    && config?.pageAccess.home.availability === "ok";
  const connection = useHostStore(onPublicHome ? sdk.connection : null);
  const interrupted = Boolean(connection?.paused || connection?.state === "offline" || connection?.state === "reconnecting");
  const homeSnapshot = onPublicHome && resource.data && "list" in resource.data ? resource as Resource<NodesValue> : null;
  const [speed, setSpeed] = useState(() => ({
    snapshot: homeSnapshot, interrupted, histories: collectHomeSpeeds(emptySpeedHistories, homeSnapshot, interrupted),
  }));
  // Derive from the last observed SDK snapshot before rendering consumers.
  // This also clears the old series on the same render that revokes access.
  let speedHistories = speed.histories;
  if (speed.snapshot !== homeSnapshot || speed.interrupted !== interrupted) {
    speedHistories = collectHomeSpeeds(speed.histories, homeSnapshot, interrupted);
    setSpeed({ snapshot: homeSnapshot, interrupted, histories: speedHistories });
  }
  const project = useMemo(() => config ? createNodeProjector(config, Boolean(sid)) : null, [config, sid]);
  const { nodes, liveData } = useMemo(() => {
    const raw = resource.availability === "ok" ? resource.data : null;
    if (!raw || !project) return { nodes: [], liveData: null };
    const frames = "list" in raw ? raw.list : [raw];
    const statuses: RpcNodeStatusMap = Object.create(null);
    const nodes = frames.map(project);
    for (const node of nodes) statuses[node.uuid] = node.stats;
    return { nodes, liveData: statuses };
  }, [resource, project]);
  const refreshNodes = useCallback(() => source.refresh(), [source]);
  const groups = useMemo(() => listGroups(nodes), [nodes]);
  const loading = resource.phase === "loading" && !resource.data;
  const error = resource.availability !== "ok"
    ? sdk.format.availability(resource.availability).text
    : resource.error ? sdk.format.error(resource.error).text : null;
  return { nodes, liveData, loading, error, refreshNodes, groups, speedHistories };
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
