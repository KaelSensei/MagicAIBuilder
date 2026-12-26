/**
 * The read-only precon catalogue (I-17 slice 1).
 *
 * Shows each stored version: set, release day, source and card count. There is
 * no edit, no bundle and no price. A deck whose line has another deck links to
 * the line's comparison (I-106 3.1). An empty catalogue says the lists have not
 * been loaded.
 *
 * Rendered on the server. It takes summaries, so no printing id reaches the
 * browser in the page's payload.
 *
 * @module precon/PreconCatalogueView
 */
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { PreconSummary } from "@/lib/precon/catalogue";
import { CALENDAR_DAY } from "./calendar-day";
import { preconAnchorId } from "./precon-anchor";

interface PreconCatalogueViewProps {
  /** The versions to show, in the order they were recorded. */
  readonly precons: readonly PreconSummary[];
}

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
          {precons.map((version) => (
            <li key={`${version.id}:${version.version}`}>
              <PreconVersionArticle
                version={version}
                isComparable={comparable.has(version.setCode)}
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
}: {
  readonly version: PreconSummary;
  /** Whether its line has another deck to compare it with. */
  readonly isComparable: boolean;
}) {
  const t = useTranslations("precon");
  const format = useFormatter();
  const dayOf = (stored: string) =>
    format.dateTime(new Date(stored), CALENDAR_DAY);

  return (
    <article
      id={preconAnchorId(version)}
      className="scroll-mt-20 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">
        {version.name}
      </h2>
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
      {/* Another site, so it opens outside an installed app's window (I-40 2.3). */}
      <OutboundLink
        className="mt-2 inline-block text-sm text-[var(--accent-text)] underline"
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
    </article>
  );
}
