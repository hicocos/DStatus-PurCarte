import { forwardRef } from "react";
import { useAppConfig } from "@/config";
import { Card } from "../ui/card";
import { cn } from "@/utils";
import { useIsMobile } from "@/hooks/useMobile";
import { useHostStore } from "@/hooks/useHostStore";

const Footer = forwardRef<HTMLElement, { isSettingsOpen: boolean }>(({ isSettingsOpen }, ref) => {
  const { selectedFooterStyle } = useAppConfig();
  const isMobile = useIsMobile();
  const host = window.DStatusTheme;
  const { branding, footer, site } = useHostStore(host.configuration).data ?? host.config;
  return (
    <footer ref={ref} className={cn(
      selectedFooterStyle === "levitation" ? "fixed" : selectedFooterStyle === "followContent" ? "mb-4 w-(--main-width) max-w-screen-2xl mx-auto" : "",
      "bottom-0 left-0 right-0 flex z-10"
    )} style={{ right: isSettingsOpen && !isMobile ? "var(--setting-width)" : "0" }}>
      <Card className="p-2 w-full min-w-0 flex flex-col items-center gap-1 text-sm text-secondary-foreground theme-text-shadow text-center">
        {footer.customText && <div className="whitespace-pre-line">{footer.customText}</div>}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {branding.showDStatusLink && <a href={branding.href} rel="noopener noreferrer" target="_blank">{branding.text}</a>}
          {footer.showVersion && site.version && <span>{site.version}</span>}
          {footer.links.map((link) => <a key={link.url+link.text} href={link.url} target={link.newWindow ? "_blank" : undefined} rel="noopener noreferrer">{link.text}</a>)}
          {footer.showGithub && footer.githubUrl && <a href={footer.githubUrl} rel="noopener noreferrer" target="_blank">GitHub</a>}
          <a href="https://github.com/hicocos/DStatus-PurCarte" rel="noopener noreferrer" target="_blank">PurCarte Plus</a>
        </div>
      </Card>
    </footer>
  );
});
export default Footer;
