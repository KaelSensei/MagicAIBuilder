/**
 * The read-only precon catalogue (I-17 slice 1).
 *
 * Shows each stored version: its commander's picture, set, release day, source,
 * card count and the link to its own page (slice 2). There is no edit, no
 * bundle and no price. A deck whose line has another deck links to
 * the line's comparison (I-106 3.1). An empty catalogue says the lists have not
 * been loaded.
 *
 * Rendered on the server. It takes summaries, so of the list only the
 * commander's printing, its picture's address, reaches the browser.
 *
 * @module precon/PreconCatalogueView
 */
import { useFormatter, useTranslations } from "next-intl";
import { WholeCard } from "@/components/deck/WholeCard";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { PreconSummary } from "@/lib/precon/catalogue";
import { preconPath } from "@/lib/precon/precon-path";
import { buildScryfallImageUrl } from "@/lib/scryfall/images";
import { CALENDAR_DAY } from "./calendar-day";
import { preconAnchorId } from "./precon-anchor";

interface PreconCatalogueViewProps {
  /** The versions to show, in the order they were recorded. */
  readonly precons: readonly PreconSummary[];
}

/** The decks on screen as the page opens on a computer; the other pictures wait for the scroll. */
const FIRST_PICTURES = 2;

/** The signed-out catalogue page's list. */
export function PreconCatalogueView({ precons }: PreconCatalogueViewProps) {
  const t = useTranslations("precon");
  const comparable = linesWithSeveralDecks(precons);

  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        {t("readOnly")}
      </p>
      {precons.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--text-secondary)]">
          {t("empty")}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {precons.map((version, index) => (
            <li key={`${version.id}:${version.version}`}>
              <PreconVersionArticle
                version={version}
                isComparable={comparable.has(version.setCode)}
                loadsFirst={index < FIRST_PICTURES}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

/** The set codes holding two decks or more; a corrected list is still one deck. */
function linesWithSeveralDecks(
  precons: readonly PreconSummary[]
): ReadonlySet<string> {
  const firstDeck = new Map<string, string>();
  const several = new Set<string>();
  for (const { id, setCode } of precons) {
    const first = firstDeck.get(setCode);
    if (first === undefined) firstDeck.set(setCode, id);
    else if (first !== id) several.add(setCode);
  }
  return several;
}

/** One stored version. No controls that would change it. */
function PreconVersionArticle({
  version,
  isComparable,
  loadsFirst,
}: {
  readonly version: PreconSummary;
  /** Whether its line has another deck to compare it with. */
  readonly isComparable: boolean;
  /** Whether its picture is on screen as the page opens. */
  readonly loadsFirst: boolean;
}) {
  const t = useTranslations("precon");

  return (
    <article
      id={preconAnchorId(version)}
      className="flex scroll-mt-20 gap-4 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      {version.commanderPrintingId !== null && (
        <div className="w-24 shrink-0 self-start sm:w-32">
          <WholeCard
            name={t("commanderPicture", { deck: version.name })}
            imageUri={buildScryfallImageUrl(version.commanderPrintingId)}
            loadsFirst={loadsFirst}
          />
        </div>
      )}
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          {version.name}
        </h2>
        <Link
          href={preconPath(version.id)}
          aria-label={t("seeListNamed", { deck: version.name })}
          className={cn(
            "mt-1 inline-flex items-center text-sm font-medium text-[var(--accent-text)] underline",
            TOUCH_MIN_HEIGHT
          )}
        >
          {t("seeList")}
        </Link>
        <VersionFacts version={version} />
        {/* Another site, so it opens outside an installed app's window (I-40 2.3). */}
        <OutboundLink
          className="mt-2 inline-flex [@media(pointer:coarse)]:min-h-11 items-center text-sm text-[var(--accent-text)] underline"
          href={version.sourceUrl}
        >
          {t("source")}
        </OutboundLink>
        {isComparable && (
          <p>
            <Link
              href={`/precons/lines/${encodeURIComponent(version.setCode)}`}
              className={cn(
                "mt-2 inline-flex items-center text-sm text-[var(--accent-text)] underline",
                TOUCH_MIN_HEIGHT
              )}
            >
              {t("compareLine")}
            </Link>
          </p>
        )}
      </div>
    </article>
  );
}

/** Its set, release day, version, card count and the day its source was read. */
function VersionFacts({ version }: { readonly version: PreconSummary }) {
  const t = useTranslations("precon");
  const format = useFormatter();
  const dayOf = (stored: string) =>
    format.dateTime(new Date(stored), CALENDAR_DAY);

  return (
    <>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        {t("set", { set: version.setCode.toUpperCase() })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("released", { date: dayOf(version.releaseDate) })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("version", { version: version.version })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("cards", { count: version.cardCount })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("sourceRead", { date: dayOf(version.sourceReadAt) })}
      </p>
    </>
  );
}
