import React, { useRef, useState } from "react";
import { Info } from "lucide-react";
import { Popover, Dialog } from "@radix-ui/themes";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";

interface TipsProps {
  size?: string;
  color?: string;
  children?: React.ReactNode;
  trigger?: React.ReactNode;
  mode?: "popup" | "dialog" | "auto";
  side?: "top" | "right" | "bottom" | "left";
}

const Tips: React.FC<TipsProps & React.HTMLAttributes<HTMLDivElement>> = ({
  size = "16",
  color = "var(--theme-text-muted-color)",
  trigger,
  children,
  side = "bottom",
  mode = "popup",
  ...props
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLDialogElement | null>(null);
  const isMobile = useIsMobile();
  const { t } = useLocale();

  // determine whether to render a Dialog instead of a Popover
  const isDialog = mode === "dialog" || (mode === "auto" && isMobile);

  const changeOpen = (open: boolean) => {
    // A portal under document.body would be behind an open native dialog and inert.
    if (open) setPortalContainer(wrapper.current?.closest("dialog") ?? null);
    setIsOpen(open);
  };

  return (
    <div ref={wrapper} className="relative inline-block" {...props}>
      {isDialog ? (
        <Dialog.Root open={isOpen} onOpenChange={changeOpen}>
          <Dialog.Trigger>
            <button type="button" aria-label={trigger ? undefined : t("common.help")}
              className="flex items-center justify-center rounded-full font-bold">
              {trigger ?? <Info color={color} size={size} />}
            </button>
          </Dialog.Trigger>
          <Dialog.Content container={portalContainer} aria-describedby={undefined}>
            <div className="flex flex-col gap-2">
              <Dialog.Title className="sr-only">{t("common.help")}</Dialog.Title>
              <div>{children}</div>
            </div>
          </Dialog.Content>
        </Dialog.Root>
      ) : (
        <Popover.Root open={isOpen} onOpenChange={changeOpen}>
          <Popover.Trigger>
            <button type="button" aria-label={trigger ? undefined : t("common.help")}
              className="flex max-w-full items-center justify-center rounded-full font-bold"
              onMouseEnter={!isMobile ? () => changeOpen(true) : undefined}
              onMouseLeave={!isMobile ? () => changeOpen(false) : undefined}>
              {trigger ?? <Info color={color} size={size} />}
            </button>
          </Popover.Trigger>
          <Popover.Content
            container={portalContainer}
            aria-label={t("common.help")}
            side={side}
            sideOffset={5}
            onMouseEnter={!isMobile ? () => changeOpen(true) : undefined}
            onMouseLeave={!isMobile ? () => changeOpen(false) : undefined}
            className="purcarte-blur theme-card-style z-50"
            style={{
              minWidth: isMobile ? "12rem" : "16rem",
              maxWidth: isMobile ? "80vw" : "16rem",
              backgroundColor: "var(--card)",
            }}>
            <div className="relative text-sm text-secondary-foreground">
              {children}
            </div>
          </Popover.Content>
        </Popover.Root>
      )}
    </div>
  );
};

export default Tips;
