import type { HTMLAttributes } from "react";
import { cn } from "@/components/ui/utils";

/** A panel lifted off the canvas by its fill and a hairline; it casts no shadow. */
export const cardSurfaceClassName =
  "rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--lumen-shadow-sm)]";

/**
 * A panel on the shared surface.
 *
 * @param props - native div attributes; className is merged onto the surface
 * @returns the card element
 */
export function Card({
  className,
  ...props
}: Readonly<HTMLAttributes<HTMLDivElement>>) {
  return <div className={cn(cardSurfaceClassName, className)} {...props} />;
}
