import { Badge } from "@radix-ui/themes";
import { cn } from "@/utils";
import { useAppConfig } from "@/config/hooks";
import { allColors, type ColorType } from "@/config/default";

interface DisplayTag {
  name: string;
  color?: string | null;
  href?: string | null;
  newWindow?: boolean;
}

export function Tag({ tags, className }: { tags: DisplayTag[]; className?: string }) {
  const { enableTransparentTags, tagDefaultColorList } = useAppConfig();
  const palette = tagDefaultColorList.split(",").map(color => color.trim() as ColorType)
    .filter(color => allColors.includes(color));

  return (
    <div className={cn("flex min-w-0 flex-wrap gap-1", className)}>
      {tags.map((tag, index) => {
        const color = allColors.includes(tag.color as ColorType)
          ? tag.color as ColorType : palette[index % (palette.length || 1)] ?? "gray";
        const hostColor = tag.color && /^(?:#[a-f\d]{3}|#[a-f\d]{6})$/i.test(tag.color) ? tag.color : null;
        const content = <span className="min-w-0 whitespace-normal wrap-anywhere">{tag.name}</span>;
        return (
          <Badge key={index} color={hostColor ? "gray" : color} variant="surface" asChild
            style={hostColor ? {
              backgroundColor: `color-mix(in srgb, ${hostColor} ${enableTransparentTags ? 11 : 17}%, transparent)`,
              color: `color-mix(in srgb, ${hostColor} 45%, var(--gray-12))`,
            } : undefined}
            className={cn("max-w-full !text-xs", enableTransparentTags && "rt-Badge-tag-transparent",
              tag.href && "hover:underline focus-visible:outline-2")}>
            {tag.href ? (
              <a href={tag.href} target={tag.newWindow ? "_blank" : undefined}
                rel={tag.newWindow ? "noopener noreferrer" : undefined}
                onClick={event => event.stopPropagation()}>
                {content}
              </a>
            ) : content}
          </Badge>
        );
      })}
    </div>
  );
}
