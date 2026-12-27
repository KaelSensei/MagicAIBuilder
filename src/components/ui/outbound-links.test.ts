/**
 * Every link to another site opens outside an installed app's window (I-40
 * requirement 2.3), because it goes through `OutboundLink`. This guard reads
 * the shipped TSX of `src/app`, `src/components` and `src/modules` and holds
 * two rules:
 *
 * 1. A raw anchor appears only where it cannot leave the origin: the in-page
 *    and same-site anchors of {@link IN_APP_ANCHORS}, each with its reason. A
 *    new one fails, and its author picks `OutboundLink` for another site or
 *    next-intl's `Link` for a page of the app, which stays in the window.
 * 2. No element but `OutboundLink` takes an absolute http(s) URL written in
 *    the source as its `href`, so a `Link` or a `ButtonLink` cannot open
 *    another site inside the window.
 *
 * It reads the source, so it cannot follow an href computed elsewhere, such as
 * a stored URL handed to a `Link`. Rule 1 still catches every raw anchor.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SCANNED_ROOTS = ["src/app", "src/components", "src/modules"] as const;

/** The component every link to another site goes through; it holds the one anchor that may. */
const OUTBOUND_LINK_FILE = "src/components/ui/OutboundLink.tsx";

/** Raw anchors that stay on the origin, by file: how many, and why each is not outbound. */
const IN_APP_ANCHORS: Readonly<
  Record<string, { readonly count: number; readonly reason: string }>
> = {
  "src/app/global-error.tsx": {
    count: 1,
    reason:
      "the report form, a page of this site that must load whole: the layout failed",
  },
  "src/components/deck/RuleZeroCalculatedColumn.tsx": {
    count: 1,
    reason: "the in-page anchor to the bracket estimate",
  },
  "src/components/layout/SkipLink.tsx": {
    count: 1,
    reason: "the in-page anchor past the header",
  },
  "src/components/methods/MethodsView.tsx": {
    count: 1,
    reason: "the contents' in-page anchors",
  },
  "src/components/profile/PrimerBlocks.tsx": {
    count: 1,
    reason: "an author's link that the primer classified as same-site",
  },
  "src/components/profile/PublicDeckPrimer.tsx": {
    count: 2,
    reason: "the contents' in-page anchors and the primer's own download",
  },
  "src/components/offline/OfflineLinks.tsx": {
    count: 2,
    reason:
      "the offline page's ways to the live site, paths of this site that must load a whole page",
  },
  "src/components/offline/SavedStep.tsx": {
    count: 1,
    reason:
      "the offline page, a page of this site outside the localized routes",
  },
  "src/components/settings/AccountDeletionSection.tsx": {
    count: 1,
    reason: "a fragment link to the download button on the same page",
  },
  "src/components/whats-new/ReleaseNotesView.tsx": {
    count: 1,
    reason:
      "the release notes' Atom feed, a document of this site outside the localized routes",
  },
};

/** The opening of a raw anchor element. */
const RAW_ANCHOR = /<a(?=[\s>])/g;

/** An `href` written as an absolute http(s) URL: a string or a template literal. */
const ABSOLUTE_HREF = /href=\{?["'`]https?:\/\//g;

/** The tag an attribute at `index` belongs to: the nearest element opened before it. */
function tagAround(source: string, index: number): string {
  const opening = source.lastIndexOf("<", index);
  return /^<([A-Za-z][\w.]*)/.exec(source.slice(opening))?.[1] ?? "";
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return full.endsWith(".tsx") && !full.includes(".test.") ? [full] : [];
  });
}

const SHIPPED_TSX = SCANNED_ROOTS.flatMap(walk).map((path) => ({
  path,
  source: readFileSync(path, "utf8"),
}));

describe("links to another site", () => {
  it("leaves raw anchors only where they cannot leave the origin", () => {
    const rawAnchors = Object.fromEntries(
      SHIPPED_TSX.filter(({ path }) => path !== OUTBOUND_LINK_FILE)
        .map(({ path, source }) => [
          path,
          source.match(RAW_ANCHOR)?.length ?? 0,
        ])
        .filter(([, count]) => count !== 0)
    );

    expect(rawAnchors).toEqual(
      Object.fromEntries(
        Object.entries(IN_APP_ANCHORS).map(([path, { count }]) => [path, count])
      )
    );
  });

  it("gives an absolute http(s) href to OutboundLink alone", () => {
    const offenders = SHIPPED_TSX.flatMap(({ path, source }) =>
      [...source.matchAll(ABSOLUTE_HREF)]
        .map((match) => tagAround(source, match.index))
        .filter((tag) => tag !== "OutboundLink")
        .map((tag) => `${path}: <${tag}>`)
    );

    expect(offenders).toEqual([]);
  });

  it.each([
    'href="https://scryfall.com"',
    "href={`https://edhrec.com/commanders/${slug}`}",
    'href={"http://example.org"}',
  ])("reads %s as an absolute href", (attribute) => {
    expect(attribute.match(ABSOLUTE_HREF)).toHaveLength(1);
  });

  it.each(['href="/decks"', "href={`/builder/${id}`}", 'href="#top"'])(
    "leaves %s alone",
    (attribute) => {
      expect(attribute.match(ABSOLUTE_HREF)).toBeNull();
    }
  );
});
