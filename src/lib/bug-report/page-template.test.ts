// @vitest-environment node
/**
 * Which page a problem report names: the route's template, never the address
 * the player had open (I-52 requirement 3.1).
 */
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUEST_BUILDER_PATH,
  PAGE_TEMPLATES,
  reportedPageOf,
} from "./page-template";

const PAGES_DIR = join(process.cwd(), "src", "app", "[locale]");

/** Every page under `[locale]`, as its locale-free template. */
function templatesOnDisk(dir: string = PAGES_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return templatesOnDisk(join(dir, entry.name));
    if (entry.name !== "page.tsx") return [];
    return [`/${relative(PAGES_DIR, dir).split(sep).join("/")}`];
  });
}

describe("the page a problem report names", () => {
  it("knows every page of the site, and no page that is gone", () => {
    const named = PAGE_TEMPLATES.filter((path) => path !== GUEST_BUILDER_PATH);

    expect([...named].sort()).toEqual(templatesOnDisk().sort());
  });

  it.each([
    ["/share/abc123", "/share/[token]"],
    ["/share/abc123/table", "/share/[token]/table"],
    ["/wishlist/abc123?page=2", "/wishlist/[token]"],
    ["/wishlist/manage#key", "/wishlist/manage"],
    ["/u/kael", "/u/[username]"],
    ["/commanders/atraxa/decks", "/commanders/[slug]/decks"],
    ["/precons/lines/fdc", "/precons/lines/[line]"],
    ["/precons/fdc-calling-all-angels", "/precons/[deck]"],
    ["/rules/changes", "/rules/changes"],
    ["/rules/changes/2026-02-09", "/rules/changes/[date]"],
    ["/builder/guest", "/builder/guest"],
    ["/", "/"],
  ])("%s is reported as %s", (path, template) => {
    expect(reportedPageOf(path)).toEqual({
      template,
      deckId: null,
      helpArticle: null,
    });
  });

  it.each([
    ["/deck/deck-1", "/deck/[id]"],
    ["/deck/deck-1/table", "/deck/[id]/table"],
    ["/builder/deck-1", "/builder/[deckId]"],
    ["/decks/deck-1/complete", "/decks/[deckId]/complete"],
  ])("%s also names the deck, for the player to attach", (path, template) => {
    expect(reportedPageOf(path)).toEqual({
      template,
      deckId: "deck-1",
      helpArticle: null,
    });
  });

  it("names the article of a help page, whose address is the same for everyone", () => {
    expect(reportedPageOf("/help/import-a-deck")).toEqual({
      template: "/help/[slug]",
      deckId: null,
      helpArticle: "import-a-deck",
    });
  });

  it("drops a query string, a fragment and a trailing slash", () => {
    expect(reportedPageOf("/share/abc123/?key=secret#cards")).toEqual({
      template: "/share/[token]",
      deckId: null,
      helpArticle: null,
    });
  });

  it("names an unknown address without repeating any of it", () => {
    expect(reportedPageOf("/reset/s3cr3t-value")).toEqual({
      template: "/[...unknown]",
      deckId: null,
      helpArticle: null,
    });
  });
});
