import { useAppConfig } from "@/config";
import { WelcomeBubble } from "./WelcomeBubble";
import { FinanceWidget } from "./FinanceWidget";
import { lazy, Suspense, useEffect, useState } from "react";
import { ScrollHelpers } from "./ScrollHelpers";
import { AnnouncementModal } from "./AnnouncementModal";
import "./enhanced.css";

const OpenMap = lazy(() => import("./EarthGlobe"));

function EarthGlobe() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const toggle = () => setOpen(previous => !previous);
    window.addEventListener("toggle-earth-globe", toggle);
    return () => window.removeEventListener("toggle-earth-globe", toggle);
  }, []);
  return open ? <Suspense fallback={null}><OpenMap onClose={() => setOpen(false)} /></Suspense> : null;
}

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
