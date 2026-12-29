/**
 * One button of the bar under the builder's panels, on a phone
 * (`BuilderPhoneToolbar`) and on a tablet (`BuilderPanelPairBar`), so that both
 * bars mark what is on screen the same way.
 *
 * @module components/builder/PanelBarButton
 */
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/components/ui/utils";

/** Props of {@link PanelBarButton}. */
export interface PanelBarButtonProps extends Omit<
  ComponentProps<"button">,
  "type" | "children" | "onClick" | "aria-pressed"
> {
  /** Whether what the button shows is on screen; left out for a button that shows no panel. */
  readonly active?: boolean;
  /** The icons above the label, one per panel shown. */
  readonly icons: readonly LucideIcon[];
  readonly label: string;
  readonly onPress: () => void;
}

/**
 * A button at least 48 px tall (design audit S3, 2026-11-25). The active one is
 * pressed for screen readers (WCAG 2.2 SC 4.1.2,
 * https://www.w3.org/TR/WCAG22/#name-role-value, read 2026-11-26) and carries a
 * 2 px bar on top, so it does not rely on its fill colour alone (SC 1.4.1,
 * https://www.w3.org/TR/WCAG22/#use-of-color). A label too long for its share
 * of the bar takes a second line rather than being cut.
 */
export function PanelBarButton({
  active,
  icons,
  label,
  onPress,
  className,
  ...button
}: Readonly<PanelBarButtonProps>) {
  return (
    <button
      {...button}
      type="button"
      aria-pressed={active}
      onClick={onPress}
      className={cn(
        "relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2.5 text-center text-xs transition-colors",
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent-text)] before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-[var(--accent-text)]"
          : "text-[var(--text-secondary)]",
        className
      )}
    >
      <span className="flex gap-1.5">
        {icons.map((Icon) => (
          <Icon key={Icon.displayName} className="w-4 h-4" />
        ))}
      </span>
      {label}
    </button>
  );
}
