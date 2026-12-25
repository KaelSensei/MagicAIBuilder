"use client";

/**
 * The read-only precon catalogue (I-17 slice 1).
 *
 * Shows each stored version: set, commander id, release day, source and
 * card count. There is no edit, no bundle and no price. A deck whose line has
 * another deck links to the line's comparison (I-106 3.1). An empty catalogue
 * says the lists have not been loaded; I-67 slice 13 brings the first set.
 *
 * @module precon/PreconCatalogueView
 */
import { useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { Catalogue, PreconVersion } from "@/lib/precon/catalogue";
import { preconAnchorId } from "./precon-anchor";

interface PreconCatalogueViewProps {
  /** The versions to show, in the order they were recorded. */
  readonly catalogue: Catalogue;
}

/** The signed-out catalogue page's list. */
export function PreconCatalogueView({ catalogue }: PreconCatalogueViewProps) {
  const t = useTranslations("precon");
  const comparable = linesWithSeveralDecks(catalogue);

  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        {t("readOnly")}
      </p>
      {catalogue.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--text-secondary)]">
          {t("empty")}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {catalogue.map((version) => (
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
function linesWithSeveralDecks(catalogue: Catalogue): ReadonlySet<string> {
  const firstDeck = new Map<string, string>();
  const several = new Set<string>();
  for (const { id, setCode } of catalogue) {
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
  readonly version: PreconVersion;
  /** Whether its line has another deck to compare it with. */
  readonly isComparable: boolean;
}) {
  const t = useTranslations("precon");
  const copies = version.cards.reduce((sum, card) => sum + card.quantity, 0);

  return (
    <article
      id={preconAnchorId(version)}
      className="scroll-mt-20 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">
        {version.name}
      </h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        {t("set", { set: version.setCode })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("released", { date: version.releaseDate })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("version", { version: version.version })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("cards", { count: copies })}
      </p>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("sourceRead", { date: version.sourceReadAt })}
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
