/**
 * What a help article is, and the articles as one reader sees them (I-64
 * requirements 1 and 3).
 *
 * Site context, pure. The articles are written by hand in `src/content/help/`,
 * and `article-check.ts` compares each one with the site. Not responsible for:
 * the inline parts of a text (`rich-text.ts`) or the facts it quotes
 * (`help-facts.ts`).
 *
 * @module help/article
 */
import type { SupportedLocale } from "@/i18n/routing";
import {
  GLOSSARY_PATH,
  linkOf,
  type Localized,
  type TermLink,
  type TermSource,
} from "@/lib/glossary/term";
import type { HelpFact } from "./help-facts";
import type { HelpSlug } from "./help-paths";
import type { RichText } from "./rich-text";

/**
 * The parts of the index, in the order it shows them (I-64 requirement 3.2).
 * An area joins the list with its first article.
 */
export const HELP_AREAS = [
  "start",
  "brackets",
  "collection",
  "playtest",
  "import",
  "sharing",
  "account",
  "troubleshooting",
] as const;

/** One part of the index. */
export type HelpArea = (typeof HELP_AREAS)[number];

/** A name and what is said of it, such as a site and how its address is read. */
export interface Entry<Text> {
  readonly name: string;
  readonly text: Text;
}

/** One block of a section. */
type BlockOf<Text> =
  | { readonly kind: "paragraph"; readonly text: Text }
  /** What to do, in order. */
  | { readonly kind: "steps"; readonly items: readonly Text[] }
  | { readonly kind: "list"; readonly items: readonly Text[] }
  | { readonly kind: "entries"; readonly entries: readonly Entry<Text>[] }
  /** Lines to type or paste, shown as they are. */
  | { readonly kind: "sample"; readonly lines: string };

/** A part of an article, at its own anchor. */
interface SectionOf<Text> {
  /** The same in every language. Links use it: do not rename it. */
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly BlockOf<Text>[];
}

/** One block as it is written. */
export type ArticleBlock = BlockOf<RichText>;

/** An article in one language, as it is written. */
export interface ArticleText {
  readonly title: string;
  /** One sentence, also the description search engines show. */
  readonly summary: string;
  /** The last day someone read this text beside the site, `YYYY-MM-DD`. */
  readonly checkedOn: string;
  readonly sections: readonly [SectionOf<RichText>, ...SectionOf<RichText>[]];
}

/**
 * A control an article names. The words are those the article was written
 * with: when the site's own change, `article-check.ts` fails and the article
 * is read again (I-64 requirement 1.4).
 */
export interface QuotedLabel extends Localized<string> {
  /** The component that shows the control. */
  readonly file: string;
}

/** An article, in every language it is written in. */
export interface HelpArticle {
  readonly slug: HelpSlug;
  readonly area: HelpArea;
  /** The initiative that owns what the article describes, such as `I-10`. */
  readonly initiative: string;
  /** Every control the texts name, by its full message key. */
  readonly labels: Readonly<Record<string, QuotedLabel>>;
  readonly related: readonly HelpSlug[];
  readonly sources: readonly [TermSource, ...TermSource[]];
  /** English always; a language left out offers the English article instead (I-64 8.3). */
  readonly texts: Readonly<Partial<Record<SupportedLocale, ArticleText>>> & {
    readonly en: ArticleText;
  };
}

/** A piece of a text, ready to show. */
export type Segment =
  | { readonly kind: "text" | "label"; readonly text: string }
  | { readonly kind: "link"; readonly text: string; readonly path: string };

/** A text ready to show. */
export type LocalizedText = readonly Segment[];

/** A section ready to show. */
export type LocalizedSection = SectionOf<LocalizedText>;

/** A block ready to show. */
export type LocalizedBlock = BlockOf<LocalizedText>;

/** An article in the reader's language. */
export interface LocalizedArticle {
  readonly title: string;
  readonly summary: string;
  readonly checkedOn: string;
  readonly sections: readonly LocalizedSection[];
  /** The glossary words the text uses, in the order it meets them. */
  readonly terms: readonly { readonly id: string; readonly name: string }[];
  readonly links: readonly TermLink[];
}

/** An article as a list names it. */
export interface ArticleCard {
  readonly slug: HelpSlug;
  readonly area: HelpArea;
  readonly title: string;
  readonly summary: string;
  /** The language of the title and of the article behind it. */
  readonly language: SupportedLocale;
}

/** What the site says, in the reader's language. */
export interface SiteWords {
  /** The words of a control, by its full message key. */
  readonly label: (key: string) => string;
  /** A glossary word's name, by its id. */
  readonly termName: (id: string) => string;
  readonly facts: Readonly<Record<HelpFact, string>>;
}

/** Every text of an article in one language, in the order it is read. */
export function textsOf({ sections }: ArticleText): readonly RichText[] {
  return sections.flatMap(({ blocks }) => blocks.flatMap(textsOfBlock));
}

/** The glossary words a text uses, by id, each once, in the order it meets them. */
export function termIdsOf(text: ArticleText): readonly string[] {
  const ids = textsOf(text)
    .flat()
    .flatMap((piece) =>
      typeof piece !== "string" && piece.kind === "term" ? [piece.id] : []
    );
  return [...new Set(ids)];
}

function textsOfBlock(block: ArticleBlock): readonly RichText[] {
  switch (block.kind) {
    case "paragraph":
      return [block.text];
    case "steps":
    case "list":
      return block.items;
    case "entries":
      return block.entries.map((entry) => entry.text);
    case "sample":
      return [];
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

/** A text with its named parts read from the site. */
function localizeText(text: RichText, words: SiteWords): LocalizedText {
  return text.map((piece): Segment => {
    if (typeof piece === "string") return { kind: "text", text: piece };
    switch (piece.kind) {
      case "label":
        return { kind: "label", text: words.label(piece.key) };
      case "fact":
        return { kind: "text", text: words.facts[piece.name] };
      case "link":
        return { kind: "link", text: piece.words, path: piece.path };
      case "term":
        return {
          kind: "link",
          text: piece.words,
          path: `${GLOSSARY_PATH}#${piece.id}`,
        };
      default: {
        const exhaustive: never = piece;
        return exhaustive;
      }
    }
  });
}

function localizeBlock(block: ArticleBlock, words: SiteWords): LocalizedBlock {
  switch (block.kind) {
    case "paragraph":
      return { kind: "paragraph", text: localizeText(block.text, words) };
    case "steps":
    case "list":
      return {
        kind: block.kind,
        items: block.items.map((item) => localizeText(item, words)),
      };
    case "entries":
      return {
        kind: "entries",
        entries: block.entries.map(({ name, text }) => ({
          name,
          text: localizeText(text, words),
        })),
      };
    case "sample":
      return block;
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

/**
 * An article in one language, so that a page sends its reader no other.
 *
 * @param words - what the site says, in the same language
 * @returns null when the article is not written in that language
 */
export function localizeArticle(
  { texts, sources }: HelpArticle,
  locale: SupportedLocale,
  words: SiteWords
): LocalizedArticle | null {
  const written = texts[locale];
  if (written === undefined) return null;
  const { title, summary, checkedOn, sections } = written;
  return {
    title,
    summary,
    checkedOn,
    sections: sections.map((section) => ({
      id: section.id,
      title: section.title,
      blocks: section.blocks.map((block) => localizeBlock(block, words)),
    })),
    terms: termIdsOf(written).map((id) => ({ id, name: words.termName(id) })),
    links: sources.flatMap((source) => linkOf(source, locale)),
  };
}

/** The article as a list names it: in the reader's language, or in English when it has no other. */
export function articleCard(
  { slug, area, texts }: HelpArticle,
  locale: SupportedLocale
): ArticleCard {
  const written = texts[locale];
  const { title, summary } = written ?? texts.en;
  return {
    slug,
    area,
    title,
    summary,
    language: written === undefined ? "en" : locale,
  };
}
