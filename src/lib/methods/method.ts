/**
 * What the methods page says of a figure, and the figures as one reader sees
 * them (I-34 requirements 6.1 to 6.4).
 *
 * Site context, pure. The figures are written by hand in
 * `src/content/methods/`, and the test beside them checks each one. Not
 * responsible for: the limits and settings a text quotes (`method-facts.ts`),
 * or computing any figure.
 *
 * @module methods/method
 */
import type { SupportedLocale } from "@/i18n/routing";
import {
  fillFacts,
  linkOf,
  type Localized,
  type TermLink,
  type TermSource,
} from "@/lib/glossary/term";

/** The page every method is on, without its locale. */
export const METHODS_PATH = "/methods";

/**
 * What a figure rests on, in the guides' words (I-34 requirement 1.1):
 * - `computed`: worked out by this site;
 * - `data`: measured or collected by someone else, whom the page names;
 * - `community`: given by the players of this site.
 */
export const METHOD_EVIDENCE = ["computed", "data", "community"] as const;

/** One of those labels. */
export type MethodEvidence = (typeof METHOD_EVIDENCE)[number];

/**
 * One figure, in every served language. A limit or a setting of the code is
 * never typed in a text but quoted as a `{fact}` of `method-facts.ts`.
 */
export interface Method {
  /** The figure's anchor, the same in every language. Links use it: do not rename it. */
  readonly id: string;
  readonly name: Localized<string>;
  readonly evidence: MethodEvidence;
  /** The panel that shows the figure. */
  readonly shownIn: Localized<string>;
  readonly definition: Localized<string>;
  /** What is counted: the numerator of a share. */
  readonly counted: Localized<string>;
  /** What it is a share of: the denominator. Absent for a figure that is no share. */
  readonly outOf?: Localized<string>;
  /** When the site gives no figure, or holds back a verdict. */
  readonly threshold: Localized<string>;
  /** The known biases, and what the figure does not say. */
  readonly limits: Localized<readonly [string, ...string[]]>;
  readonly sources: readonly [TermSource, ...TermSource[]];
}

/** A service whose data a figure rests on, and what the site takes from it. */
export interface DataSupplier {
  readonly name: string;
  readonly url: string;
  readonly supplies: Localized<string>;
}

/** Where the decks behind the figures come from (I-34 requirement 6.4). */
export interface Corpus {
  readonly paragraphs: Localized<readonly string[]>;
  readonly suppliers: readonly DataSupplier[];
}

/** A version of the methods, which a citation names (I-34 requirement 6.2). */
export interface MethodsVersion {
  readonly version: number;
  /** The day it was written, `YYYY-MM-DD`. */
  readonly date: string;
  readonly changes: Localized<string>;
}

/** Everything the methods page says. */
export interface MethodsContent {
  readonly methods: readonly Method[];
  /** What each evidence label means. */
  readonly evidence: Readonly<Record<MethodEvidence, Localized<string>>>;
  readonly corpus: Corpus;
  /** Newest first; the first one is in force. */
  readonly versions: readonly [MethodsVersion, ...MethodsVersion[]];
}

/** A figure in the reader's language, every fact filled in. */
export interface LocalizedMethod {
  readonly id: string;
  readonly name: string;
  readonly evidence: MethodEvidence;
  readonly shownIn: string;
  readonly definition: string;
  readonly counted: string;
  /** Null for a figure that is no share. */
  readonly outOf: string | null;
  readonly threshold: string;
  readonly limits: readonly string[];
  readonly links: readonly TermLink[];
}

/** A version of the methods in the reader's language. */
export interface LocalizedMethodsVersion {
  readonly version: number;
  readonly date: string;
  readonly changes: string;
}

/** Everything the page shows, in one language. */
export interface LocalizedMethods {
  readonly methods: readonly LocalizedMethod[];
  readonly evidence: readonly {
    readonly label: MethodEvidence;
    readonly meaning: string;
  }[];
  readonly corpus: {
    readonly paragraphs: readonly string[];
    readonly suppliers: readonly {
      readonly name: string;
      readonly url: string;
      readonly supplies: string;
    }[];
  };
  readonly versions: readonly [
    LocalizedMethodsVersion,
    ...LocalizedMethodsVersion[],
  ];
}

/**
 * The page's content in one language, so that a page sends its reader no
 * other language.
 *
 * @param facts - the values of the `{fact}`s the texts quote, in the same language
 */
export function localizeMethods(
  { methods, evidence, corpus, versions }: MethodsContent,
  locale: SupportedLocale,
  facts: Readonly<Record<string, string>>
): LocalizedMethods {
  const filled = (text: Localized<string>) => fillFacts(text[locale], facts);
  const versionOf = ({ version, date, changes }: MethodsVersion) => ({
    version,
    date,
    changes: filled(changes),
  });
  const [current, ...earlier] = versions;

  return {
    methods: methods.map((method) => ({
      id: method.id,
      name: filled(method.name),
      evidence: method.evidence,
      shownIn: filled(method.shownIn),
      definition: filled(method.definition),
      counted: filled(method.counted),
      outOf: method.outOf === undefined ? null : filled(method.outOf),
      threshold: filled(method.threshold),
      limits: method.limits[locale].map((limit) => fillFacts(limit, facts)),
      links: method.sources.flatMap((source) => linkOf(source, locale)),
    })),
    evidence: METHOD_EVIDENCE.map((label) => ({
      label,
      meaning: filled(evidence[label]),
    })),
    corpus: {
      paragraphs: corpus.paragraphs[locale].map((text) =>
        fillFacts(text, facts)
      ),
      suppliers: corpus.suppliers.map(({ name, url, supplies }) => ({
        name,
        url,
        supplies: filled(supplies),
      })),
    },
    versions: [versionOf(current), ...earlier.map(versionOf)],
  };
}
