/**
 * The link to the public GitHub issue that follows a problem report.
 *
 * @module components/bug-report/IssueLink
 */
import type { ReactNode } from "react";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { issueAddress } from "@/lib/bug-report/github-issue";

interface IssueLinkProps {
  readonly issueNumber: number;
  readonly children: ReactNode;
}

/** The issue, in a tab of its own. */
export function IssueLink({ issueNumber, children }: IssueLinkProps) {
  return (
    <OutboundLink
      href={issueAddress(issueNumber)}
      className={cn(
        "inline-flex min-h-6 items-center text-[var(--accent-text)] underline underline-offset-2",
        TOUCH_MIN_HEIGHT
      )}
    >
      {children}
    </OutboundLink>
  );
}
