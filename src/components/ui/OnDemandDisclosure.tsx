"use client";
/**
 * A section closed at first, whose content is code loaded on the first opening
 * (I-71 slice 7).
 *
 * The page's first load holds the button only (`perf-budgets.json`). Closing
 * the section unmounts its content, which stops whatever it was doing.
 *
 * @module ui/OnDemandDisclosure
 */
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { focusRingClassName } from "@/components/ui/focus";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import type { OnDemandPart } from "@/lib/async/on-demand-part";

interface OnDemandContentProps<Content> {
  /** The content's code, in a chunk of its own. */
  readonly code: OnDemandPart<Content>;
  /** What is said while that code is on its way. */
  readonly loading: string;
  /** Renders the content once its code is there. */
  readonly children: (content: Content) => ReactNode;
}

interface OnDemandDisclosureProps<
  Content,
> extends OnDemandContentProps<Content> {
  readonly title: string;
  /** The heading's level: one under the heading of the part it is in. */
  readonly heading: "h2" | "h3" | "h4";
}

/**
 * The title, a button that opens and closes the section (WAI-ARIA APG,
 * https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read 2026-11-12), 44 px
 * high for a finger (I-117 requirement 6.1), and the content while it is open.
 */
export function OnDemandDisclosure<Content>({
  title,
  heading: Heading,
  ...content
}: OnDemandDisclosureProps<Content>) {
  const [isOpen, setIsOpen] = useState(false);
  const Chevron = isOpen ? ChevronUp : ChevronDown;
  return (
    <>
      <Heading className="text-xs text-[var(--text-secondary)]">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={cn(
            focusRingClassName,
            "flex w-full items-center justify-between gap-2 text-left transition-colors hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
          )}
        >
          {title}
          <Chevron className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </Heading>
      {isOpen && <OnDemandContent {...content} />}
    </>
  );
}

/** The content once its code is there; until then, a loading sentence. */
function OnDemandContent<Content>({
  code,
  loading,
  children,
}: OnDemandContentProps<Content>) {
  const content = useOnDemandPart(code, true);
  if (content.status === "ready") return children(content.value);
  if (content.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {loading}
    </output>
  );
}
