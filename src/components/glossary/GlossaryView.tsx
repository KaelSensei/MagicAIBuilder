/**
 * The glossary at `/help/glossary`: every word at its own anchor, in the
 * alphabet of the reader's language, with a filter (I-64 requirement 2.7).
 *
 * Site context, ui. The server renders every word, so the page and its anchors
 * work without JavaScript; only the filter needs it.
 * Not responsible for: the words, in `src/content/glossary/terms.ts`.
 *
 * @module components/glossary/GlossaryView
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import {
  termsMatching,
  type LocalizedTerm,
  type TermLink,
} from "@/lib/glossary/term";
import { ruleHref } from "@/modules/rules-reference";

const FILTER_ID = "glossary-filter";

const LINK_CLASS = `inline-flex min-h-6 items-center ${TOUCH_MIN_HEIGHT} text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4`;

/** One source: a rule or a page of this site, or a page of another. */
function SourceLink({ link }: { readonly link: TermLink }) {
  const t = useTranslations("glossary");

  switch (link.kind) {
    case "rule":
      return (
        <Link href={ruleHref(link.rule)} className={LINK_CLASS}>
          {t("rule", { rule: link.rule })}
        </Link>
      );
    case "page":
      return (
        <Link href={link.path} className={LINK_CLASS}>
          {link.label}
        </Link>
      );
    case "web":
      return (
        <OutboundLink href={link.url} className={LINK_CLASS}>
          {link.label}
        </OutboundLink>
      );
    default: {
      const exhaustive: never = link;
      return exhaustive;
    }
  }
}

/** One word, at the anchor other pages lead to. */
function TermSection({ term }: { readonly term: LocalizedTerm }) {
  const t = useTranslations("glossary");
  const headingId = `${term.id}-name`;

  return (
    <section
      id={term.id}
      aria-labelledby={headingId}
      className="flex scroll-mt-20 flex-col gap-2 border-t border-[var(--line)] pt-5"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-lg font-semibold">
          {term.name}
        </h2>
        <span className="text-[0.8125rem] text-[var(--text-secondary)]">
          {t(`basis.${term.basis}`)}
        </span>
      </div>
      <p className="max-w-[64ch] text-[0.9375rem] leading-6">
        {term.definition}
      </p>
      {term.aliases.length === 0 ? null : (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("aliases", { aliases: term.aliases.join(", ") })}
        </p>
      )}
      {term.links.length === 0 ? null : (
        <ul
          aria-label={t("sources", { name: term.name })}
          className="flex flex-wrap gap-x-5 text-sm"
        >
          {term.links.map((link) => (
            <li key={link.kind === "rule" ? link.rule : link.label}>
              <SourceLink link={link} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Every word the site explains, and a box that keeps those whose name or
 * other names hold what the reader types.
 *
 * @param terms - in the reader's language, in the order to show them
 */
export function GlossaryView({
  terms,
}: {
  readonly terms: readonly LocalizedTerm[];
}) {
  const t = useTranslations("glossary");
  const [query, setQuery] = useState("");
  const shown = termsMatching(terms, query);

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-10 pb-20 sm:px-8"
    >
      <div className="flex flex-col gap-3">
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight">
          {t("title")}
        </h1>
        <p className="max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("intro")}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={FILTER_ID} className="text-sm font-medium">
          {t("filter.label")}
        </label>
        <Input
          id={FILTER_ID}
          type="search"
          autoComplete="off"
          value={query}
          placeholder={t("filter.placeholder")}
          onChange={(event) => setQuery(event.target.value)}
          className={`w-full max-w-md ${TOUCH_MIN_HEIGHT}`}
        />
        <output className="block text-sm text-[var(--text-secondary)]">
          {shown.length === 0 ? t("none") : t("count", { count: shown.length })}
        </output>
      </div>
      {shown.map((term) => (
        <TermSection key={term.id} term={term} />
      ))}
    </main>
  );
}
