import { X } from "lucide-react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { localDefaults } from "@/config/ConfigProvider";
import { Button } from "@/components/ui/button";
import { useId, useLayoutEffect, useRef } from "react";
import { useIsMobile } from "@/hooks/useMobile";

export default function SettingsPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { localSettings, saveLocalSettings } = useAppConfig();
  const { t } = useLocale();
  const isMobile = useIsMobile();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    if (!isOpen || !isMobile) return;
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, isMobile]);
  if (!isOpen) return null;
  const content = <>
    <div className="flex shrink-0 items-center justify-between mb-6">
      <h2 id={titleId} className="text-xl font-semibold">{t("displayPrefs.title")}</h2>
      <Button aria-label={t("displayPrefs.close")} size="icon" variant="ghost" className="size-11" onClick={onClose}><X /></Button>
    </div>
    <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain">
      <label className="block">{t("displayPrefs.width")} · {localSettings.mainWidth}%
        <input className="block w-full mt-2" type="range" min="65" max="98" value={localSettings.mainWidth} onChange={e => saveLocalSettings({ ...localSettings, mainWidth: Number(e.target.value) })}/>
      </label>
      <label className="flex items-center justify-between gap-3">
        {t("displayPrefs.welcome")}
        <input type="checkbox" checked={localSettings.enableWelcomeBubble}
          onChange={e => saveLocalSettings({ ...localSettings, enableWelcomeBubble: e.target.checked })} />
      </label>
      <label className="flex items-center justify-between gap-2">
        {t("displayPrefs.linear")}
        <input type="checkbox" checked={localSettings.selectTrafficProgressStyle === "linear"} onChange={e => saveLocalSettings({ ...localSettings, selectTrafficProgressStyle: e.target.checked ? "linear" : "circular" })} />
      </label>
      <Button variant="secondary" onClick={() => saveLocalSettings(localDefaults)}>{t("displayPrefs.reset")}</Button>
    </div>
  </>;
  return isMobile ? (
    <dialog ref={dialog} aria-labelledby={titleId} className="display-prefs-modal text-primary"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      {content}
    </dialog>
  ) : (
    <aside aria-labelledby={titleId} className="flex h-dvh w-(--setting-width) flex-col p-5 purcarte-blur text-primary">
      {content}
    </aside>
  );
}
