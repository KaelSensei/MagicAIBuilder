/**
 * The rows of a deck's builds behind a stubbed Prisma client, for the tests of the pages and routes
 * others read (I-55 9.2 to 9.5). The real filters are pinned on PostgreSQL by
 * `prisma-shown-builds.prisma.test.ts`; here a row is answered when it holds every value the query
 * names, so a read that forgot to ask who may see a build is told of the private one.
 *
 * Deck building, test support.
 *
 * @module deck/builds/testing/shown-build-rows
 */
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { BuildVisibility } from "@/lib/deck/builds/build-visibility";
import { changeColumns } from "@/lib/deck/builds/stored-change";

type Row = Readonly<Record<string, unknown>>;

interface StoredBuild {
  readonly slug: string;
  readonly name: string;
  readonly visibility: BuildVisibility;
  readonly main: readonly NewDeckCard[];
  readonly wanted: readonly NewDeckCard[];
  readonly targetBracket?: number;
}

/** A build as its row answers a read, with its changes and the deck's cards. */
export const storedBuildRow = ({
  main,
  wanted,
  targetBracket,
  ...build
}: StoredBuild): Row => ({
  ...build,
  id: `id-of-${build.slug}`,
  description: `About ${build.name}`,
  targetBracket: targetBracket ?? null,
  changes: changesBetween(main.map(buildCardOf), wanted.map(buildCardOf)).map(
    changeColumns
  ),
  deck: { cards: main },
});

/** Whether the row holds every value the filter names. */
export const rowMatches = (row: Row, where: unknown): boolean =>
  Object.entries(where ?? {}).every(([key, value]) => row[key] === value);

interface BuildQuery {
  readonly where: Row;
  readonly select: Row;
}

/** The row with the columns the query names, its relations whole. */
const selected = (row: Row, select: Row): Row =>
  Object.fromEntries(Object.entries(row).filter(([key]) => key in select));

/** `deckBuild.findMany` over the builds of one deck. */
export const findManyBuilds =
  (stored: () => { readonly deck: Row; readonly builds: readonly Row[] }) =>
  async ({ where, select }: BuildQuery): Promise<Row[]> => {
    const { deck, builds } = stored();
    const { deck: ofDeck, ...ofBuild } = where;
    return rowMatches(deck, ofDeck)
      ? builds
          .filter((build) => rowMatches(build, ofBuild))
          .map((build) => selected(build, select))
      : [];
  };
