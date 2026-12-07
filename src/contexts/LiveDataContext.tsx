import { useNodeData, type NodeDataContextType } from "./NodeDataContext";

export type LiveDataContextType = Pick<NodeDataContextType, "liveData">;

// DStatus publishes both the node identity and its metrics in the same snapshot.
export const useLiveData = (): LiveDataContextType => useNodeData();
