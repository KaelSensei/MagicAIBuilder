"use client";
/**
 * Whom a copied deck credits, on its public page: the original and its author, and the build it was
 * copied from while that one is shown (I-36 requirement 6.3, I-55 9.5).
 *
 * Deck building (ui). `forkCreditOf` decides the credit; this file writes and links it.
 *
 * @module profile/ForkCreditLine
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pathOnBuild } from "@/lib/deck/builds/build-path";
import type { ForkCredit } from "@/lib/deck/fork-credit";

interface ForkSourceLinkProps {
  /** The public page of the deck, or of its build, this one was forked from. */
  readonly href: string;
  /** The link text: the chunks of the message's `<link>` tag. */
  readonly children: ReactNode;
}

/**
 * Links the fork credit to the source deck's public page, in the reader's
 * locale: the localized `Link` adds the `/fr` prefix a plain anchor dropped
 * (#1842).
 */
function ForkSourceLink({ href, children }: ForkSourceLinkProps) {
  return (
    <Link
      href={href}
      className="font-medium text-[var(--accent-text)] hover:underline"
    >
      {children}
    </Link>
  );
}

/**
 * The `<link>` tag handler of `deck.public.forkedFrom`. It is built out here,
 * so no component is declared while one renders (Sonar S6478), and the source
 * deck reaches the link as a prop. Without a deck to link, the names stay text.
 */
function forkSourceLinkTag(href: string | null) {
  return function renderForkSource(chunks: ReactNode) {
    return href === null ? (
      chunks
    ) : (
      <ForkSourceLink href={href}>{chunks}</ForkSourceLink>
    );
  };
}

/** The "Forked from" line, linked while the source deck is public (I-36 requirement 6.3). */
export function ForkCreditLine({ credit }: { readonly credit: ForkCredit }) {
  const t = useTranslations("deck.public");
  const tBuilds = useTranslations("deck.shownBuilds");
  const { author, linkedDeckId, build } = credit;
  const name = build
    ? tBuilds("ofDeck", { deck: credit.name, build: build.name })
    : credit.name;
  const href =
    linkedDeckId === null
      ? null
      : pathOnBuild(`/deck/${linkedDeckId}`, build?.slug);

  return (
    <p className="pb-1 text-xs text-[var(--text-secondary)]">
      {t.rich("forkedFrom", {
        source: author ? t("forkSource", { name, author }) : name,
        link: forkSourceLinkTag(href),
      })}
    </p>
  );
}
