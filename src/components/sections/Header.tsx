import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  X,
  Grid3X3,
  Table2,
  Rows3,
  Moon,
  Sun,
  SunMoon,
  CircleUserIcon,
  Menu,
  Compass,
  Activity,
  DollarSign,
  Globe,
} from "lucide-react";
import { forwardRef, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import { useHostStore } from "@/hooks/useHostStore";
import { useIsMobile } from "@/hooks/useMobile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  MobileMenuSection,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/config/hooks";

import { StatsBar } from "../sections/StatsBar";
import type { StatsBarProps } from "../sections/StatsBar";
import EditButton from "../settings/EditButton";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Card } from "../ui/card";
import { cn } from "@/utils";

interface HeaderProps extends Partial<StatsBarProps> {
  isPrivate?: boolean;
  searchTerm?: string;
  setSearchTerm?: (term: string) => void;
  setIsSettingsOpen?: (isOpen: boolean) => void;
  isSettingsOpen?: boolean;
}

const ViewModeIcons = {
  grid: Grid3X3,
  compact: Rows3,
  table: Table2,
};

const ThemeIcons = {
  light: Sun,
  dark: Moon,
  system: SunMoon,
};

const ViewMenuItems = ({
  viewMode, setViewMode,
}: {
  viewMode: "grid" | "compact" | "table";
  setViewMode: (mode: "grid" | "compact" | "table") => void;
}) => {
  const { t } = useLocale();
  return (
    <DropdownMenuRadioGroup value={viewMode} onValueChange={mode => setViewMode(mode as typeof viewMode)}>
      <DropdownMenuRadioItem value="grid">
        <Grid3X3 className="size-4 mr-2 text-primary" />
        <span>{t("header.grid")}</span>
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="compact">
        <Rows3 className="size-4 mr-2 text-primary" />
        <span>{t("header.compact")}</span>
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="table">
        <Table2 className="size-4 mr-2 text-primary" />
        <span>{t("header.table")}</span>
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
};

const ThemeMenuItems = ({
  rawAppearance, setAppearance,
}: {
  rawAppearance: "light" | "dark" | "system";
  setAppearance: (appearance: "light" | "dark" | "system") => void;
}) => {
  const { t } = useLocale();
  return (
    <DropdownMenuRadioGroup value={rawAppearance} onValueChange={mode => setAppearance(mode as typeof rawAppearance)}>
      <DropdownMenuRadioItem value="light">
        <Sun className="size-4 mr-2 text-primary" />
        <span>{t("header.lightMode")}</span>
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="dark">
        <Moon className="size-4 mr-2 text-primary" />
        <span>{t("header.darkMode")}</span>
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="system">
        <SunMoon className="size-4 mr-2 text-primary" />
        <span>{t("header.systemMode")}</span>
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
};

const ViewModeSwitcher = () => {
  const { viewMode, setViewMode } = useTheme();
  const { t } = useLocale();
  const { enableViewModeSwitcher } = useAppConfig();
  const Icon = ViewModeIcons[viewMode] || Grid3X3;

  if (!enableViewModeSwitcher) return null;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={t("header.toggleView")} title={t("header.toggleView")}>
          <Icon className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
        <ViewMenuItems viewMode={viewMode} setViewMode={setViewMode} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const ThemeSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { rawAppearance, setAppearance } = useTheme();
  const { t } = useLocale();
  const { enableThemeColorSwitcher } = useAppConfig();
  const Icon = ThemeIcons[rawAppearance] || SunMoon;

  if (!enableThemeColorSwitcher) return null;

  if (isMobile) {
    return (
      <MobileMenuSection label={t("header.toggleTheme")} icon={<Icon className="size-4" />}>
        <ThemeMenuItems rawAppearance={rawAppearance} setAppearance={setAppearance} />
      </MobileMenuSection>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("header.toggleTheme")} title={t("header.toggleTheme")}>
          <Icon className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
        <ThemeMenuItems rawAppearance={rawAppearance} setAppearance={setAppearance} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

function SiteLinks({ mobile = false }: { mobile?: boolean }) {
  const host = window.DStatusTheme;
  const { navigation } = useHostStore(host.configuration).data ?? host.config;
  const home = host.router.href("home").split("?")[0];
  const network = host.router.href("network-quality").split("?")[0];
  const links = navigation.items.filter((item) => ![home, network].includes(item.href.split("?")[0]));
  const { t } = useLocale();
  if (!links.length) return null;
  const items = links.map(item => (
    <DropdownMenuItem asChild key={item.id}>
      <a href={item.href} target={item.newWindow ? "_blank" : undefined} rel="noopener noreferrer">{item.label}</a>
    </DropdownMenuItem>
  ));
  if (mobile) return <>{items}</>;
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild><Button aria-label={t("displayPrefs.navigation")} variant="ghost" size="icon"><Compass className="size-5"/></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">{items}</DropdownMenuContent>
  </DropdownMenu>;
}

const AdminButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableAdminButton } = useAppConfig();

  if (!enableAdminButton) return null;

  if (isMobile) {
    return (
      <DropdownMenuItem asChild>
        <a
          href={window.DStatusTheme.config.viewer.loginHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center">
          <CircleUserIcon className="size-4 mr-2 text-primary" />
          <span>{t("header.admin")}</span>
        </a>
      </DropdownMenuItem>
    );
  }

  return (
    <a href={window.DStatusTheme.config.viewer.loginHref} target="_blank" rel="noopener noreferrer">
      <Button variant="ghost" size="icon" aria-label={t("header.admin")}>
        <CircleUserIcon className="size-5 text-primary" />
      </Button>
    </a>
  );
};

const FinanceWidgetButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableFinanceWidget } = useAppConfig();

  if (!enableFinanceWidget) return null;

  const handleClick = () => {
    window.dispatchEvent(new CustomEvent("toggle-finance-widget"));
  };

  if (isMobile) {
    return (
      <DropdownMenuItem onClick={handleClick}>
        <DollarSign className="size-4 mr-2 text-primary" />
        <span>{t("header.financeWidget")}</span>
      </DropdownMenuItem>
    );
  }

  return (
    <Button aria-label={t("header.financeWidget")} title={t("header.financeWidget")} variant="ghost" size="icon" onClick={handleClick}>
      <DollarSign className="size-5 text-primary" />
    </Button>
  );
};

const EarthGlobeButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableEarthGlobe } = useAppConfig();

  if (!enableEarthGlobe) return null;

  const handleClick = () => {
    window.dispatchEvent(new CustomEvent("toggle-earth-globe"));
  };

  if (isMobile) {
    return (
      <DropdownMenuItem onClick={handleClick}>
        <Globe className="size-4 mr-2 text-primary" />
        <span>{t("header.earthGlobe")}</span>
      </DropdownMenuItem>
    );
  }

  return (
    <Button aria-label={t("header.earthGlobe")} title={t("header.earthGlobe")} variant="ghost" size="icon" onClick={handleClick}>
      <Globe className="size-5 text-primary" />
    </Button>
  );
};

const PingOverviewButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { enablePingOverview } = useAppConfig();

  if (!enablePingOverview) return null;

  if (isMobile) {
    return (
      <DropdownMenuItem onClick={() => navigate("/network-quality")}>
        <Activity className="size-4 mr-2 text-primary" />
        <span>{t("pingOverview.entry")}</span>
      </DropdownMenuItem>
    );
  }

  return (
    <Button aria-label={t("pingOverview.entry")} title={t("pingOverview.entry")} variant="ghost" size="icon" onClick={() => navigate("/network-quality")}>
      <Activity className="size-5 text-primary" />
    </Button>
  );
};

export const Header = forwardRef<HTMLElement, HeaderProps>((props, ref) => {
  const {
    isPrivate,
    searchTerm,
    setSearchTerm,
    setIsSettingsOpen,
    isSettingsOpen,
  } = props;
  const { t } = useLocale();
  const location = useLocation();
  const isInstancePage = location.pathname.startsWith("/node/");
  const isPingOverviewPage = location.pathname === "/network-quality";
  const isSubPage = isInstancePage || isPingOverviewPage;
  const {
    selectedHeaderStyle,
    enableTitle,
    enableSearchButton,
    titleText,
    enableLogo,
    logoUrl,
    logoShape,
    isShowStatsInHeader,
    isShowConfigEditButtonInLogined,
  } = useAppConfig();
  const isMobile = useIsMobile();
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const showSearch = !isSubPage && enableSearchButton && typeof setSearchTerm === "function";
  const closeSearch = () => {
    setSearchOpen(false);
    searchButton.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (showSearch && searchOpen) inputRef.current?.focus({ preventScroll: true });
  }, [searchOpen, showSearch]);

  useEffect(() => {
    if (titleText) {
      document.title = titleText;
    }
  }, [titleText]);

  return (
    <header
      ref={ref}
      className={cn(
        selectedHeaderStyle === "levitation" ? "fixed" : "sticky",
        "top-0 left-0 right-0 flex z-10"
      )}
      style={{
        right: isSettingsOpen && !isMobile ? "var(--setting-width)" : "0",
      }}>
      <Card className="rounded-none w-full flex flex-col items-center justify-center">
        <div className="w-[calc(100%-1.5rem)] md:w-(--main-width) max-w-screen-2xl py-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center theme-text-shadow text-accent-foreground">
            <a href={window.DStatusTheme.config.navigation.logoHref || window.DStatusTheme.router.href("home")} className="flex min-w-0 items-center gap-2 text-2xl font-bold">
              {enableLogo && logoUrl && (
                <img src={logoUrl} alt="logo" className={logoShape === "original" ? "h-8 w-auto object-contain" : "h-8 w-8 rounded-full object-cover"} />
              )}
              {enableTitle && <span className="truncate">{titleText}</span>}
            </a>
          </div>

          {!isSubPage &&
            isShowStatsInHeader &&
            !isMobile &&
            !isPrivate && (
              <div className="min-w-0 flex-1 flex justify-center">
                <StatsBar {...(props as Required<StatsBarProps>)} />
              </div>
            )}

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {showSearch && (
              <button ref={searchButton} type="button" className="theme-button-ghost relative grid size-11 place-items-center rounded-md"
                aria-label={t("search._")} title={t("search._")} aria-expanded={searchOpen} aria-controls={searchOpen ? "node-search" : undefined}
                onClick={() => setSearchOpen(open => !open)}>
                <Search className="size-5 text-primary" />
                {searchTerm?.trim() && <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-(--accent-indicator)" />}
              </button>
            )}
            {!isSubPage && <ViewModeSwitcher />}
            {isMobile ? (
              <>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11" aria-label={t("displayPrefs.navigation")}>
                      <Menu className="size-5 text-primary" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
                    <SiteLinks mobile />
                    <FinanceWidgetButton isMobile />
                    <EarthGlobeButton isMobile />
                    <PingOverviewButton isMobile />
                    <ThemeSwitcher isMobile />
                    <LanguageSwitcher isMobile />
                    <AdminButton isMobile />
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <SiteLinks />
                <FinanceWidgetButton />
                <EarthGlobeButton />
                <PingOverviewButton />
                <ThemeSwitcher />
                <LanguageSwitcher />
                <AdminButton />
              </>
            )}

            {isShowConfigEditButtonInLogined && !isPrivate && (
                <EditButton
                  onClick={() => setIsSettingsOpen && setIsSettingsOpen(true)}
                />
              )}
          </div>
        </div>
        {showSearch && searchOpen && (
          <form role="search" id="node-search" className="w-(--main-width) max-w-screen-2xl pb-2"
            onSubmit={event => { event.preventDefault(); closeSearch(); }}
            onKeyDown={event => {
              if (event.key === "Escape" && !event.nativeEvent.isComposing) { event.preventDefault(); closeSearch(); }
            }}>
            <div className="mx-auto flex max-w-2xl items-center rounded-lg border border-(--gray-a7) bg-(--color-panel-solid) px-1 focus-within:border-(--accent-9)">
              <Search aria-hidden className="ml-2 size-4 shrink-0 text-(--gray-11)" />
              <Input ref={inputRef} type="text" inputMode="search" enterKeyHint="done" autoComplete="off"
                aria-label={t("search.placeholder")} placeholder={t("search.placeholder")}
                className="h-11 min-w-0 bg-transparent text-base text-(--gray-12)"
                value={searchTerm ?? ""} onChange={event => setSearchTerm(event.target.value)} />
              {searchTerm && <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("search.clear")}
                onClick={() => { setSearchTerm(""); inputRef.current?.focus(); }}><X className="size-4" /></Button>}
            </div>
          </form>
        )}
      </Card>
    </header>
  );
});
