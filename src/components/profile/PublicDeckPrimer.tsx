"use client";
/**
 * A public deck's primer: the owner's Markdown description, reduced to headings, lists,
 * paragraphs, links and videos, with a contents bar and copy and download actions.
 *
 * Community context, mounted by `PublicDeckView`. The owner writes the text and every visitor
 * reads it, so it is never parsed as HTML: `lib/community/primer-markdown` parses it into a tree
 * whose links are already classified, and `PrimerBody` renders that tree, linking each
 * `[[Card Name]]` mention to the deck card it names.
 * Not responsible for: the Markdown subset or the link policy, which live in `lib/community`.
 *
 * @module profile/PublicDeckPrimer
 */
import { useMemo, type ReactNode } from "react";
import { Check, Copy, Download } from "lucide-react";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import {
  parsePrimer,
  primerHeadings,
  type PrimerHeading,
} from "@/lib/community/primer-markdown";
import {
  primerCardIndex,
  type PrimerDeckCard,
} from "@/lib/community/primer-card-links";
import { formatPrimerTimestamp } from "@/lib/community/primer-timestamp";
import { useLinkedSection } from "@/hooks/useLinkedSection";
import { PrimerBody } from "./PrimerBody";

interface PrimerLabels {
  readonly contents: string;
  readonly copy: string;
  readonly copied: string;
  readonly download: string;
}

interface PublicDeckPrimerProps {
  readonly description: string;
  /** The deck's cards, which `[[Card Name]]` mentions link to; none when left out. */
  readonly cards?: readonly PrimerDeckCard[];
  readonly labels?: PrimerLabels;
}

const NO_CARDS: readonly PrimerDeckCard[] = [];

const DEFAULT_LABELS: PrimerLabels = {
  contents: "Primer contents",
  copy: "Copy primer",
  copied: "Primer copied",
  download: "Download primer",
};

const ACTION_CLASS =
  "rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]";

/**
 * The contents bar: one anchor per heading, labelled with the heading as written, and with its
 * time when the primer has a video to start there (I-36 requirement 4.4). Shown only
 * when there is something to navigate between, so a one-heading primer gets an empty slot that
 * keeps the actions on the right.
 */
function PrimerContents({
  headings,
  hasVideo,
  label,
}: {
  readonly headings: readonly PrimerHeading[];
  readonly hasVideo: boolean;
  readonly label: string;
}): ReactNode {
  if (headings.length <= 1) return <span />;
  return (
    <nav aria-label={label} className="flex flex-wrap gap-x-3 gap-y-1">
      {headings.map((heading) => (
        <a
          key={heading.id}
          href={`#${heading.id}`}
          className="text-xs wrap-anywhere text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
        >
          {heading.text}
          {hasVideo && heading.startSeconds !== null
            ? ` ${formatPrimerTimestamp(heading.startSeconds)}`
            : null}
        </a>
      ))}
    </nav>
  );
}

/**
 * Copy the original Markdown to the clipboard, or download it as `deck-primer.md`. A copy the
 * browser refuses is answered on a line of its own under the two actions.
 */
function PrimerActions({
  description,
  labels,
}: {
  readonly description: string;
  readonly labels: PrimerLabels;
}): ReactNode {
  const [copied, copy, refused] = useCopyToClipboard();
  const downloadHref = useMemo(
    () => `data:text/markdown;charset=utf-8,${encodeURIComponent(description)}`,
    [description]
  );

  return (
    <>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copy(description)}
          aria-label={copied ? labels.copied : labels.copy}
          className={ACTION_CLASS}
        >
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </button>
        <a
          href={downloadHref}
          download="deck-primer.md"
          aria-label={labels.download}
          className={ACTION_CLASS}
        >
          <Download className="h-4 w-4" />
        </a>
      </div>
      {refused && (
        <CopyRefusedNotice
          instead="download"
          className="basis-full text-right"
        />
      )}
    </>
  );
}

/** Render a public deck primer with a safe, focused Markdown subset. */
export function PublicDeckPrimer({
  description,
  cards = NO_CARDS,
  labels = DEFAULT_LABELS,
}: PublicDeckPrimerProps) {
  const blocks = useMemo(() => parsePrimer(description), [description]);
  const headings = useMemo(() => primerHeadings(blocks), [blocks]);
  const cardIndex = useMemo(() => primerCardIndex(cards), [cards]);
  useLinkedSection(useMemo(() => headings.map(({ id }) => id), [headings]));

  return (
    <section className="border-t border-[var(--line)] pt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PrimerContents
          headings={headings}
          hasVideo={blocks.some(({ kind }) => kind === "video")}
          label={labels.contents}
        />
        <PrimerActions description={description} labels={labels} />
      </div>
      <PrimerBody blocks={blocks} cards={cardIndex} />
    </section>
  );
}
