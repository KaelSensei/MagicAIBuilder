// @vitest-environment node
/**
 * A build is private until its owner shows it (I-55 9.1).
 *
 * Prisma answers a relation only when a query names it, so a page, a share link, a fork, a
 * comparison, an embed or an export can send a build only from a file that names the tables or the
 * relation. This suite lists those files. What the public reads really send is checked in
 * `lib/deck/deck-theme-privacy.test.ts`, on a deck that has a build.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

/** The delegates, the SQL table names and the relation of `Deck`. */
const READS_BUILDS =
  /\.deckBuild(?:Change)?\b|"DeckBuild(?:Change)?"|\bbuilds:\s*(?:true\b|\{)/;

const ALLOWED = [
  // The owner's own archive (I-38 requirement 7).
  "lib/account-export/prisma-account-rows.ts",
  "lib/deck/builds/prisma-build-rows.ts",
  // The count of the copies the owner needs (8.1), for their own collection.
  "lib/deck/builds/prisma-counted-builds.ts",
  "lib/deck/builds/prisma-deck-build-store.ts",
  "lib/deck/builds/prisma-main-rewrite.ts",
  // The one read for others: it asks for the builds shown, and for a deck they may read.
  "lib/deck/builds/prisma-shown-builds.ts",
];

const sources = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
  .map((entry) => relative(SRC, join(entry.parentPath, entry.name)))
  .map((path) => path.split(sep).join("/"))
  .filter((path) => !/\.test\.tsx?$/.test(path));

describe("a deck's builds", () => {
  it("are read by the owner's routes and archive, and by one module for others", () => {
    const readers = sources.filter((path) =>
      READS_BUILDS.test(readFileSync(join(SRC, path), "utf8"))
    );

    expect(readers.toSorted()).toEqual(ALLOWED);
  });
});
