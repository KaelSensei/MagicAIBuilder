// @vitest-environment node
/**
 * The inventory of every read of content a moderator can hide (I-38
 * requirement 3.1). A new file that reads one of these tables fails here until
 * someone says whether the public meets what it reads: a public read takes its
 * filter from `public-content.ts`.
 */
import { describe, expect, it } from "vitest";
import { contentReadsOf, scanContentReads } from "./testing/content-reads";

/** Files whose rows reach someone other than their author. */
const PUBLIC_READS: readonly string[] = [
  "app/api/community/card-packages/route.ts",
  "app/api/community/card-packages/[packageId]/apply/route.ts",
  "app/api/community/card-packages/[packageId]/preview/route.ts",
  "app/api/decks/[id]/fork/route.ts",
  "app/sitemap.ts",
  "lib/community/comment-store.ts",
  "lib/community/deck-search/prisma-public-deck-search-rebuild.ts",
  "lib/community/deck-search/prisma-public-deck-search-store.ts",
  "lib/community/prisma-commander-deck-reader.ts",
  "lib/community/prisma-deck-facts-reader.ts",
  "lib/community/prisma-rating-store.ts",
  "lib/community/prisma-saved-deck-library.ts",
  "lib/community/visible-deck.ts",
  "lib/deck/builds/prisma-shown-builds.ts",
  "lib/deck/deck-for-viewer.ts",
  "lib/deck/public-fork-source.ts",
  "lib/deck/public-fork-store.ts",
  "lib/deck/shared-deck-lookup.ts",
  "lib/deck/social-image.ts",
  "lib/seo/discord-embed-deck.ts",
  "lib/seo/link-author.ts",
  "lib/social/prisma-follow-store.ts",
  "lib/social/public-profile-lookup.ts",
];

/** Files that read the tables for their owner or the server, and why that is safe. */
const PRIVATE_READS: Readonly<Record<string, string>> = {
  "app/api/auth/signup/route.ts": "sign-up: whether an e-mail address is taken",
  "app/api/deck-folders/[folderId]/route.ts": "the caller's own decks",
  "app/api/decks/[id]/cards/route.ts": "behind the deck's ownership check",
  "app/api/decks/[id]/command-zone/route.ts":
    "behind the deck's ownership check",
  "app/api/decks/[id]/duplicate/route.ts":
    "behind the deck's ownership check; refuses to copy a hidden deck",
  "app/api/decks/[id]/legality/route.ts": "behind the deck's ownership check",
  "app/api/decks/[id]/playtest-sessions/route.ts":
    "behind the deck's ownership check",
  "app/api/decks/[id]/route.ts": "behind the deck's ownership check",
  "app/api/decks/[id]/share/route.ts": "behind the deck's ownership check",
  "app/api/decks/folders/route.ts": "the caller's own decks",
  "app/api/decks/route.ts": "the caller's own decks",
  "app/api/user/init/route.ts": "the caller's own account",
  "app/api/user/onboarding/route.ts": "the caller's own account",
  "app/api/user/username/route.ts":
    "whether a username is taken, a hidden profile's included",
  "app/api/v1/decks/[id]/route.ts": "the key's owner's own deck",
  "app/api/v1/decks/route.ts": "the key's owner's own decks",
  "lib/account-deletion/prisma-account-store.ts": "the account being deleted",
  "lib/account-export/account-row-selects.ts": "the account's own archive",
  "lib/account-export/prisma-account-rows.ts": "the account's own archive",
  "lib/account-export/prisma-build-rows.ts": "the account's own archive",
  "lib/api/copy-rule-deck-owner.ts": "behind the deck's ownership check",
  "lib/auth/account-lock.ts": "the signed-in account's own row, to hold it",
  "lib/auth/config.ts": "the account signing in",
  "lib/auth/helpers.ts":
    "the session's account, and the ownership check itself",
  "lib/auth/is-moderator.ts": "the caller's own flag",
  "lib/auth/passkeys/prisma-passkey-store.ts":
    "the account's own ways in, and who holds a passkey",
  "lib/auth/reauthentication/prisma-credentials-store.ts":
    "the session's own account, to check who is there",
  "lib/auth/session-registry/current-session.ts": "the session's own account",
  "lib/auth/session-registry/prisma-session-store.ts":
    "the session's own account",
  "lib/collection/prisma-acquisition-plan.ts": "the caller's own decks",
  "lib/collection/prisma-commitment-rows.ts": "the caller's own decks",
  "lib/collection/prisma-printing-usage.ts": "the caller's own decks",
  "lib/collection/wanted/fill/prisma-plan-reader.ts": "the caller's own decks",
  "lib/community/moderation/prisma-decision-store.ts":
    "moderators: the ids of the hidden items",
  "lib/community/prisma-saved-deck-store.ts": "the caller's own folder",
  "lib/community/reports/prisma-report-store.ts":
    "moderators: the reporter's name",
  "lib/community/reports/prisma-report-targets.ts":
    "finds what is reported, by the state it is in",
  "lib/community/reports/prisma-reported-items.ts":
    "moderators read a hidden item to restore it",
  "lib/deck/bracket-shift-read.ts": "the caller's own decks",
  "lib/deck/builds/prisma-build-rows.ts": "the caller's own decks",
  "lib/deck/builds/prisma-compared-decks.ts": "the caller's own decks",
  "lib/deck/builds/prisma-counted-builds.ts": "the caller's own decks",
  "lib/deck/builds/prisma-deck-build-store.ts": "the caller's own decks",
  "lib/deck/change-set/prisma-change-set-store.ts":
    "behind the deck's ownership check",
  "lib/deck/completion-read.ts": "behind the deck's ownership check",
  "lib/deck/completion-write-check.ts": "behind the deck's ownership check",
  "lib/deck/deck-library-card-search.ts": "the caller's own decks",
  "lib/deck/deck-repository.ts": "behind the deck's ownership check",
  "lib/deck/player-stats-read.ts": "the caller's own decks",
  "lib/deck/projects/prisma-project-decks.ts": "the caller's own decks",
  "lib/deck/prisma-snapshot-store.ts": "behind the deck's ownership check",
  "lib/deck/forget-share-page.ts": "the link whose kept page is dropped",
  "lib/printing/deck-printing-rule-store.ts": "the caller's own decks",
  "lib/social/own-username.ts": "the caller's own account",
};

const found = scanContentReads("src");

describe("the reads of content a moderator can hide", () => {
  it("are all in the inventory, public or private", () => {
    const known = new Set([...PUBLIC_READS, ...Object.keys(PRIVATE_READS)]);
    const files = found.map(({ file }) => file);
    expect(
      found.filter(({ reads, file }) => reads && !known.has(file))
    ).toEqual([]);
    expect([...known].filter((file) => !files.includes(file))).toEqual([]);
  });

  it("take the shared filter wherever the public meets the row", () => {
    const withoutFilter = found
      .filter(({ file }) => PUBLIC_READS.includes(file))
      .filter(({ importsPublicContent }) => !importsPublicContent)
      .map(({ file }) => file);
    expect(withoutFilter).toEqual([]);
  });

  it("never spell the public filter by hand", () => {
    const handWritten = found
      .filter(
        ({ file }) => file !== "lib/account-deletion/prisma-account-store.ts"
      )
      .filter(({ handWrittenFilters }) => handWrittenFilters > 0)
      .map(({ file }) => file);
    expect(handWritten).toEqual([]);
  });

  it("never select an author's name without the state that masks it", () => {
    const unmasked = found
      .filter(({ unmaskedAuthors }) => unmaskedAuthors > 0)
      // Its query leaves the hidden profiles out, so no name needs a mask.
      .filter(({ file }) => file !== "app/sitemap.ts")
      .filter(({ file }) => !(file in PRIVATE_READS))
      .map(({ file }) => file);
    expect(unmasked).toEqual([]);
  });
});

describe("the scan itself", () => {
  it.each([
    ["a filter", `db.deck.findMany({ where: { isPublic: true } })`, 1],
    [
      "a nested filter",
      `db.user.findMany({ select: { decks: { where: { isPublic: true } } } })`,
      1,
    ],
    [
      "a filter built apart",
      `function forksWhere() { return { isPublic: true }; }`,
      1,
    ],
    ["a select", `db.deck.findMany({ select: { isPublic: true } })`, 0],
  ])("counts %s", (_case, source, handWrittenFilters) => {
    expect(contentReadsOf("a.ts", source)).toMatchObject({
      handWrittenFilters,
    });
  });

  it.each([
    [`db.deckComment.findMany({})`, true],
    ['client.$queryRaw`SELECT "id" FROM "Deck"`', true],
    [`db.deck.update({})`, false],
    [`db.metaCache.findMany({})`, false],
  ])("reads %s", (source, reads) => {
    expect(contentReadsOf("a.ts", source).reads).toBe(reads);
  });
});
