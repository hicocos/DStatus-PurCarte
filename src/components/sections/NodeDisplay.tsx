import { useCallback, useState, useRef, useLayoutEffect, useId } from "react";
import type { NodeData } from "@/types/node";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import Instance from "@/pages/instance/Instance";
import { NodePingPreview } from "./NodePingPreview";
import { Server, X } from "lucide-react";

interface NodeDetailModalProps {
  node: NodeData;
  opener: HTMLButtonElement;
  onClose: () => void;
}

const NodeDetailModal = ({ node, opener, onClose }: NodeDetailModalProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  const region = node.regionBadge;
  const country = region?.kind === "country" ? region.code : null;
  const { appearance } = useTheme();
  const { enableInstanceDetail, enablePingChart } = useAppConfig();
  const { t } = useLocale();
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  return (
    <dialog ref={dialog} className="node-detail-modal" data-appearance={appearance} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onPointerDown={event => { pressedOutside.current = event.target === event.currentTarget; }}
      onPointerCancel={() => { pressedOutside.current = false; }}
      onClick={event => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose();
        pressedOutside.current = false;
      }}>
      <div className="node-detail-panel">
        <header className="node-detail-header">
          <span className="node-detail-symbol" title={country && region ? window.DStatusTheme.format.region(region).text : undefined}>
            {country ? country.toUpperCase() : <Server aria-hidden size={20} />}
          </span>
          <h2 id={titleId} title={node.name}>
            {t("node.details", { name: node.name })}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("close")}
            className="node-detail-close">
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <div className="node-detail-scroll">
          <div className="space-y-5 @container">
            {enableInstanceDetail && <Instance node={node} embedded />}
            {enablePingChart && <NodePingPreview node={node} />}
            {!enableInstanceDetail && !enablePingChart && <p>{t("homePage.noDetailsAvailable")}</p>}
          </div>
        </div>
      </div>
    </dialog>
  );
};

export type ShowNodeDetails = (sid: string, opener: HTMLButtonElement) => void;

interface NodeDisplayContainerProps {
  nodes: NodeData[];
  children: (node: NodeData, onShowDetails: ShowNodeDetails) => React.ReactNode;
  viewType?: "grid" | "compact";
}

export const NodeDisplayContainer = ({
  nodes,
  children,
  viewType = "grid",
}: NodeDisplayContainerProps) => {
  const [selection, setSelection] = useState<{ sid: string; opener: HTMLButtonElement } | null>(null);
  const showDetails = useCallback<ShowNodeDetails>((sid, opener) => setSelection({ sid, opener }), []);
  const selectedNode = nodes.find(node => node.uuid === selection?.sid && node.detailAvailability === "ok");
  if (selection && !selectedNode) setSelection(null);

  return (
    <>
      <div
        className="node-live-surface grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-4"
        data-view-type={viewType}>
        {nodes.map(node => children(node, showDetails))}
      </div>
      {selection && selectedNode && (
        <NodeDetailModal
          node={selectedNode}
          opener={selection.opener}
          onClose={() => setSelection(null)}
        />
      )}
    </>
  );
};
