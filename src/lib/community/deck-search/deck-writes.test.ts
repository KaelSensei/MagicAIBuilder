// @vitest-environment node
/**
 * The inventory of every write of a deck, its cards or an account that the search row does not
 * follow, and why it need not (I-75 8.5). A new write path that does not call `syncDeckSearchRows`
 * in its transaction fails here until it does, or until someone says why the row cannot change.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  productionSources,
  unsyncedDeckWrites,
  type SourceText,
} from "./testing/deck-writes";

const BORN_PRIVATE = "a new deck is private, so it has no row yet";
const DELETED_WITH_ROW = "the database deletes the row with its deck";
/** The row holds the author's id, which never changes, and never a name. */
const NOT_READ = "writes no account column the row is computed from";

/** Each write without a sync, by file and function, and why the row cannot change by it. */
const WITHOUT_SYNC: Readonly<Record<string, string>> = {
  "app/api/auth/signup/route.ts#POST": "a new account has no deck",
  "app/api/decks/[id]/duplicate/route.ts#POST": BORN_PRIVATE,
  "app/api/decks/[id]/fork/route.ts#POST": BORN_PRIVATE,
  "app/api/decks/[id]/route.ts#DELETE": DELETED_WITH_ROW,
  "app/api/decks/route.ts#create": BORN_PRIVATE,
  "app/api/user/onboarding/route.ts#DELETE": NOT_READ,
  "app/api/user/onboarding/route.ts#POST": NOT_READ,
  "app/api/user/profile/route.ts#updateProfile": NOT_READ,
  "app/api/user/username/route.ts#updateUsername": NOT_READ,
  "lib/account-deletion/prisma-account-store.ts#erase": `${DELETED_WITH_ROW}; the name it takes off the copies is not in their rows`,
  "lib/auth/google-link/prisma-google-link-store.ts#link": NOT_READ,
  "lib/auth/google-link/prisma-google-link-store.ts#noteVerified": NOT_READ,
  "lib/auth/helpers.ts#provisionPlaywrightUser": NOT_READ,
  "lib/auth/prisma-password-hash-store.ts#replaceHash": NOT_READ,
};

describe("the writes of decks, cards and accounts", () => {
  it("all bring the search row along, or cannot change it", () => {
    expect(unsyncedDeckWrites(productionSources("src"))).toEqual(
      Object.keys(WITHOUT_SYNC)
    );
  });

  it("may count on a new deck being private, and on a deleted one taking its row", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    const modelOf = (name: string) =>
      new RegExp(`^model ${name} \\{[^}]*\\}`, "m").exec(schema)?.[0];

    expect(modelOf("Deck")).toMatch(/isPublic\s+Boolean\s+@default\(false\)/);
    expect(modelOf("PublicDeckSearch")).toMatch(
      /deck\s+Deck.*onDelete: Cascade/
    );
  });
});

/** What the scan says of one file. */
function scan(text: string, ...others: readonly SourceText[]) {
  return unsyncedDeckWrites([{ file: "a.ts", text }, ...others]);
}

describe("the scan itself", () => {
  it.each([
    [
      "a write outside a transaction",
      `async function save() { await prisma.deck.update({}); }`,
    ],
    [
      "a write whose sync is outside its transaction",
      `async function save() {
        await prisma.deck.update({});
        await syncDeckSearchRows(prisma, ["a"]);
      }`,
    ],
    [
      "a transaction that forgets the row",
      `const save = () => client.$transaction(async (tx) => { await tx.deckCard.deleteMany({}); });`,
    ],
    [
      "a transaction beside one that remembers it",
      `function save() {
        return client.$transaction(async (tx) => { await tx.deck.update({}); });
      }
      const other = () => client.$transaction(async (tx) => {
        await tx.deck.update({});
        await syncDeckSearchRows(tx, ["a"]);
      });`,
    ],
    [
      "raw SQL on a deck",
      'async function save(tx) { await tx.$executeRaw`UPDATE "Deck" SET x = 1`; }',
    ],
    [
      "raw SQL on a table named at run time",
      "async function save(tx) { await tx.$executeRaw`UPDATE ${TABLE[kind]} SET x = 1`; }",
    ],
    ["a change of an account", `const save = () => tx.user.update({});`],
    [
      "a step whose caller forgets the row",
      `function step(tx) { return tx.deck.update({}); }
       const save = () => client.$transaction(async (tx) => { await step(tx); });`,
    ],
  ])("finds %s", (_what, text) => {
    expect(scan(text)).toEqual(["a.ts#save"]);
  });

  it.each([
    [
      "a transaction that ends with the sync",
      `const save = () => client.$transaction(async (tx) => {
        await forEachSequential(rows, (row) => tx.deckCard.update(row));
        await syncDeckSearchRows(tx, ["a"]);
      });`,
    ],
    [
      "a versioned write, which syncs for its caller",
      `const save = () => versionedWrite(client, target, (tx) => tx.deck.update({}));`,
    ],
    [
      "a lock",
      'const hold = () => tx.$executeRaw`SELECT 1 FROM "Deck" FOR NO KEY UPDATE`;',
    ],
    [
      "a write of another table",
      'const save = () => tx.$executeRaw`UPDATE "DeckComment" SET x = 1`;',
    ],
    ["a read", `const read = () => prisma.deck.findMany({});`],
  ])("accepts %s", (_what, text) => {
    expect(scan(text)).toEqual([]);
  });

  it("names each file that forgets the row, under one function name too", () => {
    const text = `async function PATCH() { await prisma.deck.update({}); }`;

    expect(scan(text, { file: "b.ts", text })).toEqual([
      "a.ts#PATCH",
      "b.ts#PATCH",
    ]);
  });

  it("follows a step into the files that call it", () => {
    const step = `export function step(tx) { return tx.deck.update({}); }`;
    const forgets = `import { step } from "./a";
      const move = () => client.$transaction((tx) => step(tx));`;

    expect(scan(step, { file: "b.ts", text: forgets })).toEqual(["b.ts#move"]);
  });

  it("does not take a function of the same name for the step", () => {
    const step = `function step(tx) { return tx.deck.update({}); }
      const save = () => versionedWrite(client, target, (tx) => step(tx));`;
    const other = `const step = usePress(); const press = () => step();`;

    expect(scan(step, { file: "b.ts", text: other })).toEqual([]);
  });
});
