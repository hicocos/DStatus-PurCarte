import { AlignHorizontalDistributeCenter, ChartNoAxesGantt, ChevronDown, Layers3, MessageCircle, Spline, Activity, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { useAppConfig } from "@/config";
import { cardSections, localDefaults, toggleCardTarget } from "@/config/card-display";
import { useHomeLatencyTargets } from "@/contexts/HomeLatencyContext";
import { useHostStore } from "@/hooks/useHostStore";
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

function CardDisplayOptions() {
  const { t } = useLocale();
  const { localSettings, saveLocalSettings } = useAppConfig();
  const { cardDisplay } = localSettings;
  const trendStyleId = useId();
  const site = useHostStore(window.DStatusTheme.configuration);
  const config = site.availability === "ok" && site.data?.pageAccess.home.availability === "ok" ? site.data : null;
  const targets = useHomeLatencyTargets();
  const fields = config?.home.fields;
  const available = {
    tags: true,
    hardware: fields?.resourceValues,
    resources: true,
    network: true,
    load: true,
    time: fields?.uptime || fields?.expireTime,
    latency: config?.home.networkHasTargets && fields?.latency,
  };
  const update = (change: Partial<typeof cardDisplay>) => {
    saveLocalSettings({ ...localSettings, cardDisplay: { ...cardDisplay, ...change } });
  };
  return <div className="prefs-card-options">
    <div className="prefs-card-fields">
      {cardSections.filter(key => available[key]).map(key => (
        <label key={key} className="prefs-card-field">
          <input type="checkbox" checked={cardDisplay[key]} onChange={event => update({ [key]: event.target.checked })} />
          <span>{t(`cardDisplay.${key}`)}</span>
        </label>
      ))}
    </div>
    {(cardDisplay.network || (available.latency && cardDisplay.latency)) && (
      <fieldset className="prefs-trend-style">
        <legend>{t("cardDisplay.trendStyle")}</legend>
        <div>{(["wave", "line"] as const).map(style => {
          const Icon = style === "wave" ? Spline : Activity;
          return <label key={style}>
            <input type="radio" name={trendStyleId} value={style} checked={cardDisplay.trendStyle === style}
              onChange={() => update({ trendStyle: style })} />
            <span><Icon size={15} aria-hidden />{t("cardDisplay." + style)}</span>
          </label>;
        })}</div>
      </fieldset>
    )}
    {available.latency && cardDisplay.latency && targets.length > 0 && (
      <fieldset className="prefs-targets">
        <legend>{t("cardDisplay.targets")}</legend>
        <div>
          <button type="button" aria-pressed={cardDisplay.targetIds === null} onClick={() => update({ targetIds: null })}>
            {t("cardDisplay.allTargets")}
          </button>
          {targets.map(target => (
            <button key={target.id} type="button" aria-pressed={cardDisplay.targetIds?.includes(target.id) ?? false}
              onClick={() => update({ targetIds: toggleCardTarget(cardDisplay.targetIds, target.id) })}>
              {target.name}
            </button>
          ))}
        </div>
      </fieldset>
    )}
  </div>;
}

function CardDisplayDisclosure() {
  const { t } = useLocale();
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  return <section className="prefs-disclosure">
    <button type="button" aria-expanded={expanded} aria-controls={contentId}
      onClick={() => setExpanded(open => !open)}>
      <Layers3 aria-hidden="true" /><span>{t("cardDisplay.title")}</span><ChevronDown aria-hidden="true" />
    </button>
    <div id={contentId} hidden={!expanded}>{expanded && <CardDisplayOptions />}</div>
  </section>;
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
      <CardDisplayDisclosure />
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
