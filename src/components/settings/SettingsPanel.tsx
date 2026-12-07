import { AlignHorizontalDistributeCenter, ChartNoAxesGantt, MessageCircle, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { useAppConfig } from "@/config";
import { localDefaults } from "@/config/ConfigProvider";
import { useLocale } from "@/config/hooks";
import { useIsMobile } from "@/hooks/useMobile";
import { useTheme } from "@/hooks/useTheme";
import "./settings.css";

const minWidth = 65;
const maxWidth = 98;

function isBackdrop(event: MouseEvent<HTMLDialogElement> | PointerEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

export default function SettingsPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { localSettings, saveLocalSettings } = useAppConfig();
  const { t } = useLocale();
  const { appearance } = useTheme();
  const isMobile = useIsMobile();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();
  const widthId = useId();

  useLayoutEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    const element = dialog.current;
    element?.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, isMobile]);

  useEffect(() => {
    if (!isOpen || isMobile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog:modal")) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isMobile, onClose]);

  if (!isOpen) return null;
  const content = <>
    <header className="prefs-heading">
      <SlidersHorizontal className="prefs-heading-icon" aria-hidden="true" />
      <h2 id={titleId}>{t("displayPrefs.title")}</h2>
      <button ref={closeButton} className="prefs-close" type="button" aria-label={t("displayPrefs.close")} onClick={onClose}>
        <X size={19} aria-hidden="true" />
      </button>
    </header>
    <div className="prefs-body">
      <div className="prefs-controls">
        <div className="prefs-width">
          <label className="prefs-width-label" htmlFor={widthId}>
            <AlignHorizontalDistributeCenter aria-hidden="true" />
            <span>{t("displayPrefs.width")}</span>
            <span className="prefs-value" aria-hidden="true">{localSettings.mainWidth}%</span>
          </label>
          <input id={widthId} className="prefs-slider" type="range"
            min={minWidth} max={maxWidth} value={localSettings.mainWidth}
            aria-valuetext={localSettings.mainWidth + "%"}
            style={{ "--prefs-fill": (localSettings.mainWidth - minWidth) * 100 / (maxWidth - minWidth) + "%" } as CSSProperties}
            onChange={event => saveLocalSettings({ ...localSettings, mainWidth: Number(event.target.value) })} />
        </div>
        <label className="prefs-option">
          <MessageCircle aria-hidden="true" />
          <span>{t("displayPrefs.welcome")}</span>
          <input className="prefs-switch" type="checkbox" role="switch" checked={localSettings.enableWelcomeBubble}
            onChange={event => saveLocalSettings({ ...localSettings, enableWelcomeBubble: event.target.checked })} />
        </label>
        <label className="prefs-option">
          <ChartNoAxesGantt aria-hidden="true" />
          <span>{t("displayPrefs.linear")}</span>
          <input className="prefs-switch" type="checkbox" role="switch" checked={localSettings.selectTrafficProgressStyle === "linear"}
            onChange={event => saveLocalSettings({ ...localSettings, selectTrafficProgressStyle: event.target.checked ? "linear" : "circular" })} />
        </label>
      </div>
      <button className="prefs-reset" type="button" onClick={() => saveLocalSettings(localDefaults)}>
        <RotateCcw size={15} aria-hidden="true" />{t("displayPrefs.reset")}
      </button>
    </div>
  </>;

  return isMobile ? (
    <dialog ref={dialog} className="prefs-sheet prefs-mobile" data-appearance={appearance} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onPointerDown={event => { pressedBackdrop.current = isBackdrop(event); }}
      onClick={event => { if (pressedBackdrop.current && isBackdrop(event)) onClose(); }}>
      {content}
    </dialog>
  ) : (
    <aside className="prefs-rail" aria-labelledby={titleId}>
      <div className="prefs-sheet prefs-desktop" data-appearance={appearance}>{content}</div>
    </aside>
  );
}
