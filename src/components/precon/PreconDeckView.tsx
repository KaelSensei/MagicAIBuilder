/**
 * One precon's own page (I-17 slice 2): the sealed list as a public deck's page
 * shows a deck, the way to open it as one's own, and what the player changed.
 *
 * Rendered on the server around the client parts. It says no level, no price
 * and no rating: the catalogue holds none.
 *
 * @module precon/PreconDeckView
 */
import type { ReactNode } from "react";
import { GitCompareArrows } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { DeckShowcase } from "@/components/deck/DeckShowcase";
import { DECK_PAGE_CLASS } from "@/components/deck/deck-showcase-layout";
import type { ReadOnlyCard } from "@/components/deck/ReadOnlyCardGroups";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { PreconDeck } from "@/lib/precon/precon-deck";
import { BoughtPrecon } from "./BoughtPrecon";
import { CALENDAR_DAY } from "./calendar-day";
import { OpenPreconButton } from "./OpenPreconButton";
import { PreconChanges } from "./PreconChanges";

const CHANGES_ID = "changes";

const TEXT_LINK_CLASS = cn(
  "inline-flex items-center text-[var(--accent-text)] underline underline-offset-2",
  TOUCH_MIN_HEIGHT
);

/** The page's content, under the app's header. */
export function PreconDeckView({ deck }: { readonly deck: PreconDeck }) {
  const t = useTranslations("precon.deck");
  const { summary, list, rows, unreadCount } = deck;
  const main = rows.filter((row) => !row.isCommander);

  return (
    <main id="main-content" className={DECK_PAGE_CLASS}>
      <DeckShowcase
        // Every published precon is a Commander deck.
        deck={{ name: summary.name, format: "commander" }}
        commandZone={useCommandZone(deck)}
        cards={main}
        header={<PreconDeckHeader deck={deck} />}
        actions={
          <>
            <OpenPreconButton summary={summary} list={list} />
            <div className="mt-3">
              <BoughtPrecon summary={summary} list={list} />
            </div>
            <ButtonLink
              href={`#${CHANGES_ID}`}
              variant="secondary"
              className={cn("mt-3 w-full", TOUCH_MIN_HEIGHT)}
            >
              <GitCompareArrows
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              {t("seeChanges")}
            </ButtonLink>
          </>
        }
      >
        {unreadCount > 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            {t("unread", { count: unreadCount })}
          </p>
        )}
        <PreconChanges
          id={CHANGES_ID}
          sealed={rows}
          isWhole={unreadCount === 0}
        />
      </DeckShowcase>
    </main>
  );
}

/** The commander's row, or its picture alone when its card could not be read. */
function useCommandZone({
  summary,
  commander,
  rows,
}: PreconDeck): readonly ReadOnlyCard[] {
  const t = useTranslations("precon");
  const read = rows.filter((row) => row.isCommander);
  if (read.length > 0) return read;
  return [
    {
      id: summary.id,
      name: t("commanderPicture", { deck: summary.name }),
      category: "commander",
      quantity: 1,
      zone: "main",
      manaCost: "",
      imageUri: commander.imageUri,
      isGameChanger: false,
      isCommander: true,
      isPartner: false,
    },
  ];
}

/** The deck's name, its commander and where its list comes from. */
function PreconDeckHeader({
  deck: { summary, setName, commander, hasSiblings },
}: {
  readonly deck: PreconDeck;
}) {
  const t = useTranslations("precon");
  const format = useFormatter();
  const dayOf = (stored: string) =>
    format.dateTime(new Date(stored), CALENDAR_DAY);

  return (
    <header>
      <Link href="/precons" className={cn(TEXT_LINK_CLASS, "text-sm")}>
        {t("comparison.back")}
      </Link>
      <h1 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance text-[var(--text-primary)] md:text-[2.25rem]">
        {summary.name}
      </h1>
      {commander.name !== null && (
        <p className="mt-1.5 text-[var(--text-secondary)]">
          {t("deck.ledBy", { commander: commander.name })}
        </p>
      )}
      <Facts>
        <span>
          {setName === null
            ? t("set", { set: summary.setCode.toUpperCase() })
            : t("deck.productOf", { set: setName })}
        </span>
        <span>{t("released", { date: dayOf(summary.releaseDate) })}</span>
        <span>{t("cards", { count: summary.cardCount })}</span>
        <span>{t("version", { version: summary.version })}</span>
      </Facts>
      <Facts>
        <span>{t("sourceRead", { date: dayOf(summary.sourceReadAt) })}</span>
        <OutboundLink href={summary.sourceUrl} className={TEXT_LINK_CLASS}>
          {t("source")}
        </OutboundLink>
        {hasSiblings && (
          <Link
            href={`/precons/lines/${encodeURIComponent(summary.setCode)}`}
            className={TEXT_LINK_CLASS}
          >
            {t("compareLine")}
          </Link>
        )}
      </Facts>
    </header>
  );
}

/** One line of facts, which wraps on a phone. */
function Facts({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-[var(--text-secondary)] tabular-nums">
      {children}
    </div>
  );
}
