import { type ReactNode, useEffect } from "react";
import { useAppConfig } from "@/config";
import { useHostStore } from "@/hooks/useHostStore";

export function DynamicContent({ children }: { children: ReactNode }) {
  const { backgroundImage, videoBackgroundUrl, enableBlur, blurValue, blurBackgroundColor } = useAppConfig();
  const appearance = useHostStore(window.DStatusTheme.appearance);
  useEffect(() => {
    const [light, dark] = blurBackgroundColor.split("|");
    const style = document.documentElement.style;
    style.setProperty("--card-light", light);
    style.setProperty("--card-dark", dark);
    style.setProperty("--purcarte-blur", (enableBlur ? blurValue : 0) + "px");
    const wallpaper = appearance.wallpaper;
    const escapedImage = backgroundImage ? "url(" + JSON.stringify(backgroundImage) + ")" : "none";
    style.setProperty("--body-background-url", escapedImage);
    const background = document.getElementById("image-background");
    if (background) {
      background.style.backgroundImage = escapedImage;
      background.style.backgroundColor = wallpaper.dominantColor || (appearance.mode === "dark" ? appearance.surfaceColorDark : appearance.surfaceColor);
      background.style.backgroundSize = wallpaper.size === "repeat" ? "auto" : wallpaper.size;
      background.style.backgroundRepeat = wallpaper.size === "repeat" ? "repeat" : "no-repeat";
      background.style.backgroundPosition = "center";
      background.style.filter = wallpaper.enabled ? `brightness(${wallpaper.brightness}%) blur(${wallpaper.blurPx}px)` : "";
    }
    const video = document.getElementById("video-background") as HTMLVideoElement | null;
    if (video) {
      if (videoBackgroundUrl && video.getAttribute("src") !== videoBackgroundUrl) video.src = videoBackgroundUrl;
      if (!videoBackgroundUrl && video.hasAttribute("src")) { video.removeAttribute("src"); video.load(); }
      video.style.display = videoBackgroundUrl ? "block" : "none";
      video.poster = wallpaper.poster || "";
    }
  }, [appearance, backgroundImage, videoBackgroundUrl, enableBlur, blurValue, blurBackgroundColor]);
  return <div className="fade-in">{children}</div>;
}
