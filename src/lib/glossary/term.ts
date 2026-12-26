/**
 * What a glossary term is, and the terms as one reader sees them (I-64
 * requirement 2).
 *
 * Site context, pure. The terms are written by hand in
 * `src/content/glossary/terms.ts`, and the test beside them checks each one.
 * Not responsible for: the bracket facts a definition quotes
 * (`bracket-facts.ts`), or keyword abilities, which are not glossary terms
 * (I-64 requirement 2.5).
 *
 * @module glossary/term
 */
import type { SupportedLocale } from "@/i18n/routing";
import { foldForLookup } from "@/lib/text/fold-for-lookup";

/** The page every term is on, without its locale. */
export const GLOSSARY_PATH = "/help/glossary";

/**
 * Whose definition it is:
 * - `official`: Wizards', from the rules or an announcement;
 * - `product`: this site's own, for what its code does;
 * - `community`: a word of the players;
 * - `computed`: a figure worked out from decks.
 */
export type TermBasis = "official" | "product" | "community" | "computed";

/** One text in every served language: a missing one does not compile. */
export type Localized<Text> = Readonly<Record<SupportedLocale, Text>>;

/** A source the reader can open. */
type SourceLink<Text> =
  /** A rule of the Comprehensive Rules, such as `903.4`, on this site's rules page. */
  | { readonly kind: "rule"; readonly rule: string }
  /** A page of this site, by its locale-free path. */
  | { readonly kind: "page"; readonly path: string; readonly label: Text }
  /** A page of another site. */
  | { readonly kind: "web"; readonly url: string; readonly label: Text };

/** Where a definition comes from. */
export type TermSource =
  | SourceLink<Localized<string>>
  /** The file whose behaviour a product definition describes; not shown to the reader. */
  | {
      readonly kind: "code";
      readonly file: string;
      /** The initiative that owns the behaviour, such as `I-16` (I-64 requirement 2.3). */
      readonly initiative?: string;
    };

/** A term as it is written, in every served language. */
export interface GlossaryTerm {
  /** The term's anchor on the page, the same in every language. Links use it: do not rename it. */
  readonly id: string;
  readonly name: Localized<string>;
  /** Other words the filter finds the term by, shown beside the name. */
  readonly aliases: Localized<readonly string[]>;
  /**
   * One or two plain sentences, 280 characters at most once filled. A bracket's
   * name, number or limit is never written here but quoted as a
   * `{fact}` of `bracket-facts.ts` (I-64 requirement 2.4).
   */
  readonly short: Localized<string>;
  readonly basis: TermBasis;
  readonly sources: readonly [TermSource, ...TermSource[]];
}

/** A source to open, in the reader's language. */
export type TermLink = SourceLink<string>;

/** A term in the reader's language. */
export interface LocalizedTerm {
  readonly id: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly definition: string;
  readonly basis: TermBasis;
  readonly links: readonly TermLink[];
}

/** `text` with each `{fact}` replaced by its value. A name `facts` does not hold stays as written. */
export function fillFacts(
  text: string,
  facts: Readonly<Record<string, string>>
): string {
  return Object.entries(facts).reduce(
    (filled, [fact, value]) => filled.replaceAll(`{${fact}}`, value),
    text
  );
}

/** The source in one language; none for a source the reader cannot open. */
export function linkOf(
  source: TermSource,
  locale: SupportedLocale
): readonly TermLink[] {
  switch (source.kind) {
    case "code":
      return [];
    case "rule":
      return [source];
    case "page":
    case "web":
      return [{ ...source, label: source.label[locale] }];
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

/**
 * The terms in one language, in that language's alphabetical order, so that a
 * page sends its reader no other language.
 *
 * @param facts - the values of the `{fact}`s the definitions quote, in the same language
 */
export function localizeTerms(
  terms: readonly GlossaryTerm[],
  locale: SupportedLocale,
  facts: Readonly<Record<string, string>>
): readonly LocalizedTerm[] {
  const { compare } = new Intl.Collator(locale);
  return terms
    .map(({ id, name, aliases, short, basis, sources }) => ({
      id,
      name: name[locale],
      aliases: aliases[locale],
      definition: fillFacts(short[locale], facts),
      basis,
      links: sources.flatMap((source) => linkOf(source, locale)),
    }))
    .toSorted((left, right) => compare(left.name, right.name));
}

/**
 * The terms whose name or alias holds what the reader typed, whatever its
 * accents and capitals. A blank query keeps them all.
 */
export function termsMatching(
  terms: readonly LocalizedTerm[],
  query: string
): readonly LocalizedTerm[] {
  const wanted = foldForLookup(query);
  return terms.filter(({ name, aliases }) =>
    [name, ...aliases].some((word) => foldForLookup(word).includes(wanted))
  );
}
