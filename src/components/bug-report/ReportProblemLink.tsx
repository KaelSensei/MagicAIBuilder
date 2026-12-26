"use client";
/**
 * The way to the report form from any page (I-52 requirement 2.1). The link
 * says which page the player is on, by its template.
 *
 * App shell. The header renders it on every page, so it brings no more than
 * the page list; the form is a page of its own.
 *
 * @module components/bug-report/ReportProblemLink
 */
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import {
  reportAddress,
  type ReportOrigin,
} from "@/lib/bug-report/report-address";

interface ReportProblemLinkProps extends Omit<ReportOrigin, "path"> {
  readonly className?: string;
  readonly onClick?: () => void;
  /** For a link that shows only an icon. */
  readonly "aria-label"?: string;
  readonly title?: string;
  readonly children: ReactNode;
}

/** A link to the form, about the page it is on. */
export function ReportProblemLink({
  errorDigest,
  errorEventId,
  children,
  ...link
}: ReportProblemLinkProps) {
  const path = usePathname();
  return (
    <Link
      href={reportAddress({ path, errorDigest, errorEventId })}
      // Rarely followed: the form's code waits for the press.
      prefetch={false}
      {...link}
    >
      {children}
    </Link>
  );
}
