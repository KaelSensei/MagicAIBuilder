/**
 * The search box of the help index (I-64 requirement 6): what answers the
 * player's words, article or glossary word, as they type.
 *
 * Site context, ui. It runs in the browser on the index the page was built
 * with, so it sends no request. Without JavaScript the box does nothing, and
 * the list of articles below it still leads everywhere.
 * Not responsible for: finding and ordering, in `src/lib/help/search.ts`.
 *
 * @module components/help/HelpSearch
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BODY_CLASS, LINK_CLASS } from "@/components/methods/MethodLayout";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import {
  findHelp,
  type FoundTerm,
  type HelpFind,
  type HelpSearchIndex,
} from "@/lib/help/search";
import { CARD_NOTE_CLASS, HelpCard } from "./HelpCards";

const FIELD_ID = "help-search";

/** A glossary word, with its definition: often all the player came for. */
function TermCard({ term }: { readonly term: FoundTerm }) {
  const t = useTranslations("glossary");
  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3">
        <Link href={`${GLOSSARY_PATH}#${term.id}`} className={LINK_CLASS}>
          {term.name}
        </Link>
        <span className={CARD_NOTE_CLASS}>{t("title")}</span>
      </div>
      <p className={`${BODY_CLASS} text-[var(--text-secondary)]`}>
        {term.definition}
      </p>
    </li>
  );
}

function Result({ found }: { readonly found: HelpFind }) {
  const t = useTranslations("help.search");
  switch (found.kind) {
    case "term":
      return <TermCard term={found.term} />;
    case "article":
      return (
        <HelpCard
          card={found.card}
          note={
            found.through === undefined
              ? undefined
              : t("through", { word: found.through })
          }
        />
      );
    default: {
      const exhaustive: never = found;
      return exhaustive;
    }
  }
}

/** How many results answer; nothing while the query has no word to search. */
function Outcome({ count }: { readonly count: number | undefined }) {
  const t = useTranslations("help.search");
  if (count === undefined) return null;
  return count === 0 ? t("none") : t("count", { count });
}

/** What identifies a result among the others. */
function keyOf(found: HelpFind): string {
  return found.kind === "article"
    ? `article-${found.card.slug}`
    : `term-${found.term.id}`;
}

/**
 * The field, how many results answer, and the results.
 *
 * @param index - the help centre in the reader's language
 */
export function HelpSearch({ index }: { readonly index: HelpSearchIndex }) {
  const t = useTranslations("help.search");
  const [query, setQuery] = useState("");
  const found = findHelp(index, query);

  return (
    <search className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={FIELD_ID} className="text-sm font-medium">
          {t("label")}
        </label>
        <Input
          id={FIELD_ID}
          type="search"
          autoComplete="off"
          value={query}
          placeholder={t("placeholder")}
          onChange={(event) => setQuery(event.target.value)}
          className={`w-full max-w-md ${TOUCH_MIN_HEIGHT}`}
        />
        {/* Always in the page: a screen reader only announces what changes in a region it knows. */}
        <output className="block text-sm text-[var(--text-secondary)]">
          <Outcome count={found?.length} />
        </output>
      </div>
      {found === null || found.length === 0 ? null : (
        <ul aria-label={t("results")} className="flex flex-col gap-4">
          {found.map((result) => (
            <Result key={keyOf(result)} found={result} />
          ))}
        </ul>
      )}
    </search>
  );
}
