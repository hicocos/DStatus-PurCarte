import { X } from "lucide-react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { localDefaults } from "@/config/ConfigProvider";
import { Button } from "@/components/ui/button";

export default function SettingsPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { localSettings, saveLocalSettings } = useAppConfig();
  const { t } = useLocale();
  if (!isOpen) return null;
  return <aside aria-label={t("displayPrefs.title")} className="fixed inset-0 z-30 p-5 purcarte-blur md:static md:w-(--setting-width) md:h-dvh bg-(--color-panel-solid) text-primary">
    <div className="flex items-center justify-between mb-6">
      <h2 className="text-xl font-semibold">{t("displayPrefs.title")}</h2>
      <Button aria-label={t("displayPrefs.close")} size="icon" variant="ghost" onClick={onClose}><X /></Button>
    </div>
    <div className="space-y-5">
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
  </aside>;
}
