/**
 * HTML written as a template whose every value is escaped.
 *
 * Shared kernel, pure. For a page a route handler answers as a string, where
 * React does not escape for us. A value reaches the page as text unless it is
 * itself the result of a template, so forgetting to escape is not possible:
 * there is no way to mark a string as safe.
 * Not responsible for: a URL's scheme, or text inside `<style>` or `<script>`,
 * which HTML does not read entities in.
 *
 * @module text/html-template
 */
import { escapeHtml } from "./escape-html";

/** Markup made by {@link safeHtml}; only that function creates it. */
class HtmlMarkup {
  readonly #markup: string;

  constructor(markup: string) {
    this.#markup = markup;
  }

  toString(): string {
    return this.#markup;
  }
}

/** Markup safe to place in a page or in another template. */
export type SafeHtml = InstanceType<typeof HtmlMarkup>;

/** What a template takes: text, markup of another template, a list of it, or nothing. */
export type HtmlValue = string | number | SafeHtml | readonly SafeHtml[] | null;

/** One value as markup: a template's own as it is, anything else escaped. */
function markupOf(value: HtmlValue): string {
  if (value === null) return "";
  if (value instanceof HtmlMarkup) return value.toString();
  if (typeof value === "string") return escapeHtml(value);
  if (typeof value === "number") return String(value);
  return value.map(markupOf).join("");
}

/**
 * Tag of an HTML template: `` safeHtml`<h1>${name}</h1>` ``.
 *
 * It is not named `html`, which Prettier takes as leave to break the markup
 * over lines: that would change what the page and the copied code say.
 *
 * @param parts - the template's own markup, written by us
 * @param values - its values; text is escaped for element content and for a
 *   quoted attribute, so always quote an attribute that holds one
 * @returns the markup, to nest in another template or to write out with
 *   `toString()`
 */
export function safeHtml(
  parts: TemplateStringsArray,
  ...values: readonly HtmlValue[]
): SafeHtml {
  return new HtmlMarkup(
    parts.reduce(
      (markup, part, index) =>
        markup + markupOf(values[index - 1] ?? null) + part
    )
  );
}
