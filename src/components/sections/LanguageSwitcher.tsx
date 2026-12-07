import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  MobileMenuSection,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "react-i18next";
import { availableLanguages } from "@/i18n/config";
import { useAppConfig } from "@/config";

const LanguageMenuItems = ({
  currentLang,
  changeLanguage,
}: {
  currentLang: string;
  changeLanguage: (lang: string) => void;
}) => (
  <>
    {availableLanguages.map(({ code, name }) => (
      <DropdownMenuItem
        key={code}
        onClick={() => changeLanguage(code)}
        className={currentLang === code ? "bg-(--accent-a5)" : ""}>
        <span>{name}</span>
      </DropdownMenuItem>
    ))}
  </>
);

export const LanguageSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { i18n, t } = useTranslation();
  const { enableLanguageSwitcher } = useAppConfig();

  if (!enableLanguageSwitcher) return null;

  if (isMobile) {
    return (
      <MobileMenuSection label={t("header.toggleLanguage")} icon={<Languages className="size-4" />}>
        <LanguageMenuItems currentLang={i18n.language} changeLanguage={lang => i18n.changeLanguage(lang)} />
      </MobileMenuSection>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("header.toggleLanguage")} title={t("header.toggleLanguage")}>
          <Languages className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
        <LanguageMenuItems
          currentLang={i18n.language}
          changeLanguage={(lang) => i18n.changeLanguage(lang)}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
