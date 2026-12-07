import { useLocale } from "@/config/hooks";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal } from "lucide-react";

interface EditButtonProps {
  onClick: () => void;
}

const EditButton = ({ onClick }: EditButtonProps) => {
  const { t } = useLocale();
  return (
    <Button aria-label={t("displayPrefs.title")} title={t("displayPrefs.title")}
      onClick={event => { event.currentTarget.focus({ preventScroll: true }); onClick(); }}
      variant="ghost" size="icon">
      <SlidersHorizontal className="h-5 w-5" />
    </Button>
  );
};

export default EditButton;
