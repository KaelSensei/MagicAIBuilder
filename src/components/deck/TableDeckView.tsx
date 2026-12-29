"use client";
/**
 * The table view of a deck (`/deck/[id]/table`, `/share/[token]/table`): the
 * list a player keeps open beside a webcam game (I-50 requirement 6.1).
 *
 * Deck building (ui), shared by the public deck and the share link. This is
 * the page around the deck; `TableDeckReader` is the deck itself. Nothing here
 * edits a deck.
 *
 * @module components/deck/TableDeckView
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { TableDeck } from "@/lib/deck/table-deck";
import { DECK_PAGE_CLASS } from "./deck-showcase-layout";
import { TableDeckReader } from "./TableDeckReader";
import { TOUCH_HEIGHT } from "./TableSearchableDeck";

/** The way back to the deck's page, and the page's status. */
function TableTopBar({ deckHref }: { readonly deckHref: string }) {
  const t = useTranslations("deck");
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[var(--line)] px-4 text-[0.8125rem] text-[var(--text-secondary)] safe-pt-0 md:px-6">
      <Link
        href={deckHref}
        className={cn(
          "inline-flex min-h-6 items-center gap-1.5 transition-colors hover:text-[var(--text-primary)]",
          TOUCH_HEIGHT
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("tableView.back")}
      </Link>
      <span>{t("share.readOnly")}</span>
    </div>
  );
}

interface TableDeckViewProps {
  readonly deck: TableDeck;
  /** The build of the deck the list is, when it is not the main one (I-55 9.2). */
  readonly buildName?: string;
  /** Said above the list: the build asked for is not shown. */
  readonly notice?: ReactNode;
  /** The page this view belongs to, without its locale. */
  readonly deckHref: string;
}

/**
 * The table view's content.
 *
 * @param props - the deck as `tableDeckOf` builds it, and the way back
 */
export function TableDeckView({
  deck,
  buildName,
  notice,
  deckHref,
}: TableDeckViewProps) {
  const t = useTranslations("deck.shownBuilds");
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <TableTopBar deckHref={deckHref} />
      <main id="main-content" className={DECK_PAGE_CLASS}>
        {notice}
        {buildName ? (
          <p className="mb-2 text-sm [overflow-wrap:anywhere] text-[var(--text-secondary)]">
            {t("ofDeck", { deck: deck.name, build: buildName })}
          </p>
        ) : null}
        <TableDeckReader deck={deck} />
      </main>
      <ReportProblemLine className="px-4 pb-8 md:px-6" />
    </div>
  );
}
