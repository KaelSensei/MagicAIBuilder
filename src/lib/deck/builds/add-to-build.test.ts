// @vitest-environment node
/**
 * Adding a card to a build (I-55 3.3): one copy more, in the printing the deck has, the player owns
 * or their saved rule gives (I-57).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { DeckZone, PrintingColumns } from "@/lib/deck/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { addToBuild } from "./add-to-build";
import {
  buildKey,
  createBuildEditor,
  shownBuild,
  type BuildEditor,
} from "./build-editor";
import { buildCardOf } from "./build-rows";
import { buildView } from "./build-view";

const TABLE = { deckId: "deck-1", slug: "table-b2" };
const MAIN = [
  buildCardOf(
    newDeckCard("Forest", {
      quantity: 6,
      typeLine: "Basic Land — Forest",
      scryfallId: "forest-unhinged",
    })
  ),
  buildCardOf(newDeckCard("Sol Ring")),
];
const columns = (
  scryfallId: string,
  printingSource: "owned" | "rule"
): PrintingColumns => ({
  scryfallId,
  imageUri: `${scryfallId}.webp`,
  artCropUri: "",
  price: 1,
  priceEur: 0.8,
  printingSource,
});

let editor: BuildEditor;
let owned: PrintingColumns | null;
let ruled: PrintingColumns | undefined;
let ruleAskedFor: string[];

beforeEach(async () => {
  owned = null;
  ruled = undefined;
  ruleAskedFor = [];
  editor = createBuildEditor({
    read: async () => ({
      build: {
        id: "b",
        slug: "table-b2",
        name: "Table B2",
        changeCount: 0,
        targetBracket: null,
        manualBracket: null,
      },
      deckName: "Atraxa",
      mainTargetBracket: 3,
      format: "commander",
      mainFingerprint: "f",
      main: MAIN,
      changes: [],
      reviewedSnapshotId: null,
    }),
    // Never answers: only what the page shows matters here.
    save: () => new Promise(() => undefined),
    review: async () => [],
    markReviewed: async () => "",
    pause: async () => undefined,
    onFailure: () => undefined,
  });
  await editor.open(TABLE);
});

const add = async (name: string, zone: DeckZone = "main") => {
  const refusal = await addToBuild(
    { address: TABLE, card: aScryfallCard({ id: "found", name }), zone },
    {
      editor,
      ownedPrinting: async () => owned,
      printingByRule: async (_deckId, asked) => {
        ruleAskedFor.push(asked);
        return ruled;
      },
    }
  );
  await Promise.resolve();
  return refusal;
};
const lines = () => {
  const entry = editor.entries.getState()[buildKey(TABLE)];
  if (entry?.kind !== "open") throw new Error("not open");
  return buildView(shownBuild(entry.build)).lines.map(
    ({ card: { name, zone, quantity, scryfallId } }) =>
      `${quantity} ${name} ${zone} ${scryfallId}`
  );
};

describe("adding a card to a build", () => {
  it("adds a copy to the line the build has, in its printing", async () => {
    owned = columns("mine", "owned");
    ruled = columns("ruled", "rule");

    expect(await add("Forest")).toBeNull();

    expect(lines()).toContain("7 Forest main forest-unhinged");
    expect(ruleAskedFor).toEqual([]);
  });

  it("keeps the deck's printing of a card added to another zone", async () => {
    await add("Forest", "sideboard");

    expect(lines()).toContain("1 Forest sideboard forest-unhinged");
  });

  it("brings back a card the build left out, as the main build has it", async () => {
    editor.edit(TABLE, {
      kind: "setLine",
      name: "Sol Ring",
      zone: "main",
      quantity: 0,
      card: null,
    });

    await add("Sol Ring");

    const entry = editor.entries.getState()[buildKey(TABLE)];
    expect(entry?.kind === "open" && shownBuild(entry.build).changes).toEqual(
      []
    );
  });

  it("takes the printing found for a card new to the deck without a rule", async () => {
    await add("Mystic Remora");

    expect(lines()).toContain("1 Mystic Remora main found");
  });

  it("takes the printing the player owns, then the one their rule gives", async () => {
    owned = columns("mine", "owned");
    await add("Mystic Remora");
    expect(lines()).toContain("1 Mystic Remora main mine");

    ruled = columns("ruled", "rule");
    await add("Ponder", "maybeboard");
    expect(lines()).toContain("1 Ponder maybeboard ruled");
    expect(ruleAskedFor).toEqual(["Mystic Remora", "Ponder"]);
  });

  it("says when the deck may hold no more copies, and asks no rule", async () => {
    expect(await add("Sol Ring")).toEqual({
      reason: "copy-limit",
      subject: "Sol Ring",
    });
    expect(ruleAskedFor).toEqual([]);
  });
});
