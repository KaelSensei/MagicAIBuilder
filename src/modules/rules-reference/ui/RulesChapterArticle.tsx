/**
 * One chapter of the Comprehensive Rules, as the rules page shows it (I-47 3.3 and 3.4).
 *
 * Rules reference context, `ui/`, rendered on the server. Each rule paragraph carries the id its
 * address names and a link to itself; rule numbers in its text link to those rules.
 *
 * @module rules-reference/ui/RulesChapterArticle
 */
import { Link } from "@/i18n/navigation";
import { cn } from "@/components/ui/utils";
import {
  ruleAnchorId,
  ruleHref,
  ruleTextSegments,
  type RulesChapter,
} from "@/modules/rules-reference";

/** Rule text with each rule it refers to as a link (I-47 3.4). */
function LinkedRuleText({ text }: { readonly text: string }) {
  return ruleTextSegments(text).map((segment, index) =>
    segment.rule === undefined ? (
      segment.text
    ) : (
      // The pieces never reorder, so the index is a stable key.
      // eslint-disable-next-line react/no-array-index-key
      <Link key={index} href={ruleHref(segment.rule)} className="underline">
        {segment.text}
      </Link>
    )
  );
}

/** One chapter: each rule with its id, its cross-references as links and its own link (I-47 3.3, 3.4). */
export function RulesChapterArticle({
  chapter,
  currentRule,
  linkLabel,
}: {
  readonly chapter: RulesChapter;
  readonly currentRule: string | undefined;
  readonly linkLabel: (rule: string) => string;
}) {
  return (
    <article className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">
        {chapter.number}. {chapter.title}
      </h2>
      {chapter.paragraphs.map((p, index) => {
        const isSubrule = p.ref !== null && /[a-z]$/.test(p.ref);
        const isExample = p.ref === null;
        return (
          <p
            key={p.ref ?? `${chapter.number}-${index}`}
            id={p.ref === null ? undefined : ruleAnchorId(p.ref)}
            aria-current={
              p.ref !== null && p.ref === currentRule ? "location" : undefined
            }
            className={cn(
              "scroll-mt-6 aria-[current=location]:rounded aria-[current=location]:bg-[var(--accent)]/10",
              "text-sm leading-relaxed text-[var(--text-primary)]",
              isSubrule && "ml-5",
              isExample && "ml-5 italic text-[var(--text-secondary)]"
            )}
          >
            <LinkedRuleText text={p.text} />
            {p.ref !== null && (
              <>
                {" "}
                <Link
                  href={ruleHref(p.ref)}
                  aria-label={linkLabel(p.ref)}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  #
                </Link>
              </>
            )}
          </p>
        );
      })}
    </article>
  );
}
