/**
 * A player's decks to look at again, each linked to its editor with the reason (I-48 slice 4).
 *
 * Rules reference context, `ui/`. Presentational: the page reads the decks.
 *
 * @module rules-reference/ui/DecksToReviewView
 */
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type {
  DeckToReview,
  ReviewBracket,
} from "@/modules/rules-reference/domain/decks-to-review";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";
import { StandingLines } from "@/modules/rules-reference/ui/StandingLines";

/** The decks, or null when they could not be read. */
export interface DecksToReviewViewProps {
  readonly decks: readonly DeckToReview[] | null;
  /** The newest announcement's day, `YYYY-MM-DD`. */
  readonly announcedOn: string;
  /** The estimates by deck id; a deck without one shows none. */
  readonly brackets: ReadonlyMap<string, ReviewBracket>;
}

/** The "Your decks" section of `/rules/changes`. */
export function DecksToReviewView({
  decks,
  announcedOn,
  brackets,
}: DecksToReviewViewProps) {
  const t = useTranslations("rules.changes.yourDecks");

  return (
    <section
      aria-labelledby="your-decks"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3"
    >
      <h2 id="your-decks" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <DeckList decks={decks} announcedOn={announcedOn} brackets={brackets} />
      {brackets.size > 0 && (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("bracket.limits")}
        </p>
      )}
    </section>
  );
}

function DeckList({ decks, announcedOn, brackets }: DecksToReviewViewProps) {
  const t = useTranslations("rules.changes.yourDecks");
  const format = useFormatter();
  if (decks === null) return <p className="text-sm">{t("failed")}</p>;
  if (decks.length === 0) {
    return (
      <p className="text-sm">
        {t("none", { date: announcementDayText(format, announcedOn) })}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3 text-sm">
      {decks.map(({ deckId, deckName, standing }) => (
        <li key={deckId} className="flex flex-col gap-1">
          <Link
            href={`/builder/${deckId}`}
            className="w-fit font-medium underline"
          >
            {deckName}
          </Link>
          <StandingLines standing={standing} />
          <BracketLine bracket={brackets.get(deckId)} />
        </li>
      ))}
    </ul>
  );
}

/** The estimate before and after, and the target when the deck is now above it. */
function BracketLine({
  bracket,
}: {
  readonly bracket: ReviewBracket | undefined;
}) {
  const t = useTranslations("rules.changes.yourDecks.bracket");
  if (bracket === undefined) return null;
  const { before, now, target } = bracket;

  return (
    <p>
      {before === now ? t("unmoved", { now }) : t("moved", { before, now })}
      {target !== null && now > target && ` ${t("aboveTarget", { target })}`}
    </p>
  );
}
