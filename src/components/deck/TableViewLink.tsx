"use client";
/**
 * The way from a deck's page to its table view, the list alone for a second
 * screen beside a webcam (I-50 requirement 6.1).
 *
 * Deck building (ui), shared by the public deck page and the share page.
 *
 * @module components/deck/TableViewLink
 */
import { useTranslations } from "next-intl";
import { Webcam } from "lucide-react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { cn } from "@/components/ui/utils";

interface TableViewLinkProps {
  /** The table view's path, without its locale. */
  readonly href: string;
  readonly className?: string;
}

/** The link, dressed as the quiet buttons it stands beside. */
export function TableViewLink({ href, className }: TableViewLinkProps) {
  const t = useTranslations("deck.tableView");
  return (
    <ButtonLink
      href={href}
      variant="secondary"
      className={cn("[@media(pointer:coarse)]:min-h-11", className)}
    >
      <Webcam className="h-4 w-4" aria-hidden="true" />
      {t("open")}
    </ButtonLink>
  );
}
