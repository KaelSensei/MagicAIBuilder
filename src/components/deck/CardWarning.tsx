"use client";
/**
 * A warning about a deck card as an icon, where a line has no room for words:
 * its words go to a screen reader and to the hover title.
 *
 * Deck building (ui), for the lines of the list, Stacks and Table views.
 *
 * @module deck/CardWarning
 */
import type { LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/utils";

interface CardWarningProps {
  readonly icon: LucideIcon;
  /** What the icon means, in the player's language. */
  readonly label: string;
  /** The icon's colour and its place; red unless the caller says otherwise. */
  readonly className?: string;
}

/** The icon and its words. */
export function CardWarning({
  icon: Icon,
  label,
  className,
}: CardWarningProps) {
  return (
    <span
      title={label}
      className={cn("relative shrink-0 text-[var(--tone-danger)]", className)}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
