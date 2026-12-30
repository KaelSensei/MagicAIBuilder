/**
 * The page a problem report names, as its route template.
 *
 * An address can hold a share token, a username or a query string, so a report
 * carries `/share/[token]` and never `/share/abc123` (I-52 requirements 3.1
 * and 3.4). The template comes out of a fixed list, never out of the address:
 * an address the list does not know is reported as the "page not found" page.
 *
 * Pure. The header reads it on every page, so it stays small.
 *
 * @module bug-report/page-template
 */

/** The builder without an account. It shares its route with the saved decks but has no deck id. */
export const GUEST_BUILDER_PATH = "/builder/guest";

/** The page of one help article, whose last part names the article. */
export const HELP_ARTICLE_PAGE = "/help/[slug]";

/** The page shown for an address the site does not have. */
const UNKNOWN_PAGE = "/[...unknown]";

/**
 * Every page of the site, locale-free. A fixed path comes before a template
 * that would match it. `page-template.test.ts` compares the list with the
 * folders of `src/app/[locale]`.
 */
export const PAGE_TEMPLATES = [
  "/",
  "/account-deleted",
  "/api-changelog",
  "/auth/change-password",
  "/auth/signin",
  "/auth/signup",
  "/auth/two-step",
  GUEST_BUILDER_PATH,
  "/builder/[deckId]",
  "/collection",
  "/collection/wanted",
  "/projects",
  "/projects/[id]",
  "/commanders/[slug]/decks",
  "/deck/[id]",
  "/deck/[id]/table",
  "/decks",
  "/decks/[deckId]/complete",
  "/help",
  "/help/glossary",
  HELP_ARTICLE_PAGE,
  "/install",
  "/methods",
  "/moderation/bug-reports",
  "/moderation/reports",
  "/precons",
  "/precons/[deck]",
  "/precons/lines/[line]",
  "/profile",
  "/report-problem",
  "/rules/changes",
  "/rules/changes/[date]",
  "/rules/comprehensive",
  "/rules/game-changers",
  "/saved-decks",
  "/settings/account",
  "/settings/api-keys",
  "/settings/my-reports",
  "/settings/notifications",
  "/settings/printings",
  "/settings/security",
  "/share/[token]",
  "/share/[token]/table",
  "/wishlist/manage",
  "/wishlist/[token]",
  "/stats",
  "/u/[username]",
  "/whats-new",
  UNKNOWN_PAGE,
] as const;

/** A page of the site, as a report names it. */
export type PageTemplate = (typeof PAGE_TEMPLATES)[number];

/** The pages that show one deck by its id, where the player may attach it. */
const DECK_PAGES: ReadonlySet<string> = new Set<PageTemplate>([
  "/builder/[deckId]",
  "/deck/[id]",
  "/deck/[id]/table",
  "/decks/[deckId]/complete",
]);

/** What a report can say of the page it is about. */
export interface ReportedPage {
  readonly template: PageTemplate;
  /** The deck the page shows; null on any other page, share links included. */
  readonly deckId: string | null;
  /** The last part of a help article's address, not checked; null on any other page. */
  readonly helpArticle: string | null;
}

/** Whether a value is one of the {@link PAGE_TEMPLATES}. */
export function isPageTemplate(value: string | null): value is PageTemplate {
  const templates: readonly (string | null)[] = PAGE_TEMPLATES;
  return templates.includes(value);
}

/** Whether a deck may be attached to a report about this page. */
export function showsOneDeck(template: PageTemplate): boolean {
  return DECK_PAGES.has(template);
}

/**
 * The page an address belongs to.
 *
 * @param path - a locale-free path; its query string and fragment are ignored
 */
export function reportedPageOf(path: string): ReportedPage {
  const segments = segmentsOf(path.split(/[?#]/, 1)[0] ?? "");
  const template =
    PAGE_TEMPLATES.find((candidate) =>
      matches(segmentsOf(candidate), segments)
    ) ?? UNKNOWN_PAGE;
  // Every page of one deck, and that of a help article, says which one in the second segment.
  const shown = segments[1] ?? null;
  return {
    template,
    deckId: showsOneDeck(template) ? shown : null,
    helpArticle: template === HELP_ARTICLE_PAGE ? shown : null,
  };
}

function segmentsOf(path: string): readonly string[] {
  return path.split("/").filter((segment) => segment !== "");
}

/** Whether a path has the template's segments, any value standing for a parameter. */
function matches(
  template: readonly string[],
  path: readonly string[]
): boolean {
  return (
    template.length === path.length &&
    template.every(
      (segment, index) => segment.startsWith("[") || segment === path[index]
    )
  );
}
