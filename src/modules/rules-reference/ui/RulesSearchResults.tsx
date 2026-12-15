/**
 * The rules page's search results, each rule result linked to its rule (I-47 3.4).
 *
 * Rules reference context, `ui/`, rendered on the server.
 *
 * @module rules-reference/ui/RulesSearchResults
 */
import { Link } from "@/i18n/navigation";
import { ruleHref, type RulesSearchResult } from "@/modules/rules-reference";

interface RulesSearchResultsProps {
  readonly results: readonly RulesSearchResult[];
  readonly title: string;
  /** What to say when nothing matched. */
  readonly empty: string;
}

/** The results of one search, in the order the search gives them. */
export function RulesSearchResults({
  results,
  title,
  empty,
}: RulesSearchResultsProps) {
  return (
    <section
      aria-labelledby="rules-search-results"
      className="flex flex-col gap-3"
    >
      <h2
        id="rules-search-results"
        className="text-lg font-semibold text-[var(--text-primary)]"
      >
        {title}
      </h2>
      {results.map((result) => (
        <article
          key={`${result.kind}-${result.reference}`}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3"
        >
          <p className="text-xs font-semibold text-[var(--accent-text)]">
            {result.kind === "rule" ? (
              <Link href={ruleHref(result.reference)} className="underline">
                {result.reference}
              </Link>
            ) : (
              result.reference
            )}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
            {result.text}
          </p>
        </article>
      ))}
      {results.length === 0 && (
        <p className="text-sm text-[var(--text-secondary)]">{empty}</p>
      )}
    </section>
  );
}
