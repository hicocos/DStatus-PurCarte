import { useState, useRef, useLayoutEffect, useId } from "react";
import type { NodeData } from "@/types/node";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import Instance from "@/pages/instance/Instance";
import { NodePingPreview } from "./NodePingPreview";
import { X } from "lucide-react";

interface NodeDetailModalProps {
  node: NodeData;
  onClose: () => void;
}

export const NodeDetailModal = ({ node, onClose }: NodeDetailModalProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { enableInstanceDetail, enablePingChart } = useAppConfig();
  const { t } = useLocale();
  useLayoutEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={dialog} className="node-detail-modal" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div className="flex items-center justify-between gap-3 border-b border-(--gray-a5) px-4 py-2">
        <h2 id={titleId} className="min-w-0 text-lg leading-snug font-semibold wrap-anywhere line-clamp-2">
          {t("node.details", { name: node.name })}
        </h2>
        <button type="button" onClick={onClose} aria-label={t("close")}
          className="theme-button-ghost grid size-11 shrink-0 place-items-center rounded-lg">
          <X className="size-5" />
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5">
        <div className="space-y-4 @container">
          {enableInstanceDetail && <Instance node={node} />}
          {enablePingChart && <NodePingPreview node={node} />}
          {!enableInstanceDetail && !enablePingChart && <p>{t("homePage.noDetailsAvailable")}</p>}
        </div>
      </div>
    </dialog>
  );
};

interface NodeDisplayContainerProps {
  nodes: NodeData[];
  children: (node: NodeData, onShowDetails: () => void) => React.ReactNode;
  viewType?: "grid" | "compact";
}

export const NodeDisplayContainer = ({
  nodes,
  children,
  viewType = "grid",
}: NodeDisplayContainerProps) => {
  const [selectedSid, setSelectedSid] = useState<string | null>(null);
  const selectedNode = nodes.find(node => node.uuid === selectedSid && node.detailAvailability === "ok");

  return (
    <>
      <div
        className="node-live-surface grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-4"
        data-view-type={viewType}>
        {nodes.map((node) => children(node, () => setSelectedSid(node.uuid)))}
      </div>
      {selectedNode && (
        <NodeDetailModal
          node={selectedNode}
          onClose={() => setSelectedSid(null)}
        />
      )}
    </>
  );
};
