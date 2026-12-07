import { useAppConfig } from "@/config";
import { WelcomeBubble } from "./WelcomeBubble";
import { FinanceWidget } from "./FinanceWidget";
import { EarthGlobe } from "./EarthGlobe";
import { ScrollHelpers } from "./ScrollHelpers";
import { AnnouncementModal } from "./AnnouncementModal";
import "./enhanced.css";

export function EnhancedFeatures() {
  const {
    enableWelcomeBubble,
    enableFinanceWidget,
    enableEarthGlobe,
    enableScrollHelpers,
    enableAnnouncement,
  } = useAppConfig();

  return (
    <>
      {enableWelcomeBubble && <WelcomeBubble />}
      {enableFinanceWidget && <FinanceWidget />}
      {enableEarthGlobe && <EarthGlobe />}
      {enableScrollHelpers && <ScrollHelpers />}
      {enableAnnouncement && <AnnouncementModal />}
    </>
  );
}

/**
 * 用于 private-unauthenticated 状态下的简化版本
 * 仅展示公告
 */
export function EnhancedFeaturesPrivate() {
  const { enableAnnouncement } = useAppConfig();

  return (
    <>
      {enableAnnouncement && <AnnouncementModal />}
    </>
  );
}
