/**
 * The text of a help article: plain words, and the parts that must follow the
 * site, which are named rather than typed (I-64 requirement 1.3).
 *
 * Site context, pure. A text is written with the {@link text} tag:
 *
 * ```ts
 * text`Press ${ui("common.nav.import")} at the top of the page.`
 * ```
 *
 * The page then shows the words the button has that day, in the reader's
 * language, and `article-check.ts` fails when the button is gone or renamed.
 *
 * @module help/rich-text
 */
import type { HelpFact } from "./help-facts";

/** A part of a text that is read from the site when the page is built. */
export type Inline =
  /** The words of a button, a field or a tab, by their full message key. */
  | { readonly kind: "label"; readonly key: string }
  /** A limit or a name the code holds (`help-facts.ts`). */
  | { readonly kind: "fact"; readonly name: HelpFact }
  /** A link to a page of this site, by its locale-free path. */
  | { readonly kind: "link"; readonly path: string; readonly words: string }
  /** A word of the glossary, linked to its definition. */
  | { readonly kind: "term"; readonly id: string; readonly words: string };

/** A sentence or a paragraph, in the order it is read. */
export type RichText = readonly (string | Inline)[];

/** The words of a control, as the interface shows them. */
export function ui(key: string): Inline {
  return { kind: "label", key };
}

/** A limit or a name read from the code. */
export function fact(name: HelpFact): Inline {
  return { kind: "fact", name };
}

/** A link to a page of this site. */
export function link(path: string, words: string): Inline {
  return { kind: "link", path, words };
}

/** A glossary word, in the form the sentence needs. */
export function term(id: string, words: string): Inline {
  return { kind: "term", id, words };
}

/** Template tag that keeps the named parts apart from the words around them. */
export function text(
  words: TemplateStringsArray,
  ...parts: readonly Inline[]
): RichText {
  return words
    .flatMap((piece, index): RichText => {
      const part = parts[index];
      return part === undefined ? [piece] : [piece, part];
    })
    .filter((piece) => piece !== "");
}
