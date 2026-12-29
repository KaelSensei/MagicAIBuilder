// @vitest-environment node
/**
 * Bulk Edit on a build (I-55 3.5): what a saved list makes of the build, in one edit, and the lists
 * refused with the lines named.
 *
 * Sociable with the text's parser and export, the main build's comparison and the build's own
 * rules; MSW stands for Scryfall (ADR 0005).
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { exportToText, parseTextDecklist } from "@/lib/deck/import";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { PrintingColumns } from "@/lib/deck/types";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { editFromList } from "./build-bulk-edit";
import { deckOfBuild } from "./build-deck";
import type { EditableBuild } from "./build-edit";
import { editTakingBack } from "./build-edit-undo";
import { editBuild } from "./build-edits";
import { inSlot } from "./build-moves";
import { buildCardOf, changesBetween, type BuildCard } from "./build-rows";
import { buildView } from "./build-view";

const card = (name: string, facts: Partial<NewDeckCard> = {}): BuildCard =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));
const LEGEND = "Legendary Creature — Human";

const ATRAXA = inSlot(card("Atraxa", { typeLine: LEGEND }), "commander");
const FOREST = card("Forest", {
  quantity: 6,
  typeLine: "Basic Land — Forest",
  scryfallId: "forest-main",
  price: 1.25,
  priceEur: 0.9,
});
const STUDY = card("Rhystic Study");
const SOL_RING = card("Sol Ring", { zone: "sideboard" });
const MAIN = [ATRAXA, FOREST, STUDY, SOL_RING];

const found = (name: string, facts: Partial<ScryfallCard> = {}) =>
  aScryfallCard({ id: `found-${name}`, name, type_line: "Artifact", ...facts });
const PARTNER = { type_line: LEGEND, oracle_text: "Partner" };
const CATALOG = [
  found("Forest", { type_line: "Basic Land — Forest" }),
  found("Forest", {
    id: "forest-neo",
    set: "neo",
    collector_number: "301",
    type_line: "Basic Land — Forest",
  }),
  found("Atraxa", { type_line: LEGEND }),
  found("Atraxa", {
    id: "atraxa-c16",
    set: "c16",
    collector_number: "28",
    type_line: LEGEND,
  }),
  found("Rhystic Study"),
  found("Sol Ring"),
  found("Mystic Remora"),
  found("Thrasios", PARTNER),
  found("Tymna", PARTNER),
  found("Krenko", { type_line: LEGEND }),
];
const LOOKUP = z.object({
  identifiers: z.array(
    z.object({
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});

setupMsw(
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = LOOKUP.parse(await request.json());
    const data = identifiers.flatMap(
      ({ name, set, collector_number }) =>
        CATALOG.find((known) =>
          name === undefined
            ? known.set === set && known.collector_number === collector_number
            : known.name === name
        ) ?? []
    );
    return HttpResponse.json({ object: "list", not_found: [], data });
  })
);

const columns = (
  scryfallId: string,
  printingSource: PrintingColumns["printingSource"]
): PrintingColumns => ({
  scryfallId,
  imageUri: "",
  artCropUri: "",
  price: 2,
  priceEur: 1.6,
  printingSource,
});

let ruled: ReadonlyMap<string, PrintingColumns>;
let owned: PrintingColumns | null;
let ruleAskedFor: readonly string[];
beforeEach(() => {
  ruled = new Map();
  owned = null;
  ruleAskedFor = [];
});

const aBuild = (wanted: readonly BuildCard[] = MAIN): EditableBuild => ({
  format: "commander",
  main: MAIN,
  changes: changesBetween(MAIN, wanted),
});

/** The text the dialog opens on. */
function textOf(build: EditableBuild): string {
  const deck = deckOfBuild(build, "Table B2");
  const { commander, partner, companion } = deck;
  return exportToText(commander, partner, cardsFromZoneSource(deck), companion);
}

const read = (build: EditableBuild, text: string) =>
  editFromList(build, parseTextDecklist(text), {
    ownedPrinting: async () => owned,
    printingsByRule: async (names) => {
      ruleAskedFor = names;
      return ruled;
    },
    onLookUp: () => undefined,
  });

/** The build once the text is saved, and the edit that saved it. */
async function saved(build: EditableBuild, text: string) {
  const list = await read(build, text);
  if (list.status !== "ready") throw new Error(JSON.stringify(list));
  const result = editBuild(build, [list.edit]);
  if (result.kind === "refused") throw new Error(result.reason);
  return { edit: list.edit, build: { ...build, changes: result.changes } };
}
const changesOf = ({ changes }: EditableBuild) =>
  changes.map(({ change }) =>
    change.target === "line"
      ? `${change.value?.quantity ?? 0} ${change.name} (${change.zone})`
      : `${change.slot}: ${change.value}`
  );
const printingIn = (build: EditableBuild, name: string) =>
  buildView(build).lines.find((line) => line.card.name === name)?.card;

describe("saving a build's list", () => {
  it("opens on the build's own cards, in the main build's text format", () => {
    const build = aBuild([ATRAXA, { ...FOREST, quantity: 4 }, SOL_RING]);

    expect(textOf(build)).toBe(
      "Commander\n1 Atraxa\n\nDeck\n4 Forest\n\nSideboard\n1 Sol Ring"
    );
  });

  it("changes nothing when the text is left as it is", async () => {
    const build = aBuild([ATRAXA, { ...FOREST, quantity: 4 }]);

    expect(await read(build, textOf(build))).toEqual({ status: "unchanged" });
  });

  it("keeps the differences from the main build only, and one undo takes them all back", async () => {
    const before = aBuild([ATRAXA, { ...FOREST, quantity: 4 }, STUDY]);

    const { build, edit } = await saved(
      before,
      "Commander\n1 Atraxa\n\nDeck\n6 Forest\n1 Mystic Remora\n\nSideboard\n1 Sol Ring"
    );

    expect(changesOf(build)).toEqual([
      "0 Rhystic Study (main)",
      "1 Mystic Remora (main)",
    ]);
    const back = editTakingBack(before, edit);
    const undone = back && editBuild(build, [back]);
    expect(
      undone?.kind === "edited" &&
        changesOf({ ...before, changes: undone.changes }).toSorted()
    ).toEqual(changesOf(before).toSorted());
  });

  it("moves a card to another zone in the printing it has", async () => {
    const { build } = await saved(
      aBuild(),
      "Commander\n1 Atraxa\n\nDeck\n1 Rhystic Study\n\nSideboard\n1 Sol Ring\n6 Forest"
    );

    expect(changesOf(build)).toEqual([
      "0 Forest (main)",
      "6 Forest (sideboard)",
    ]);
    expect(printingIn(build, "Forest")).toMatchObject({
      scryfallId: "forest-main",
      price: 1.25,
      priceEur: 0.9,
    });
  });

  it("takes the printing a line names as the player's choice", async () => {
    const { build } = await saved(
      aBuild(),
      "Commander\n1 Atraxa\n\nDeck\n6 Forest (NEO) 301\n1 Rhystic Study\n\nSideboard\n1 Sol Ring"
    );

    expect(printingIn(build, "Forest")).toMatchObject({
      scryfallId: "forest-neo",
      quantity: 6,
      printingSource: "explicit",
    });
    expect(build.changes).toHaveLength(1);
  });

  it("gives a card new to the deck the rule's printing, else an owned one (I-57)", async () => {
    const text = `${textOf(aBuild())}\n1 Mystic Remora`;
    owned = columns("owned", "owned");
    const mine = await saved(aBuild(), text);
    expect(printingIn(mine.build, "Mystic Remora")?.scryfallId).toBe("owned");

    ruled = new Map([["Mystic Remora", columns("ruled", "rule")]]);
    const { build } = await saved(aBuild(), text);
    expect(printingIn(build, "Mystic Remora")).toMatchObject({
      scryfallId: "ruled",
      printingSource: "rule",
    });
    expect(ruleAskedFor).toEqual(["Mystic Remora"]);
  });

  it("changes the commanders of the build", async () => {
    const { build } = await saved(
      aBuild(),
      "Commander\n1 Thrasios\n\nPartner\n1 Tymna\n\nDeck\n6 Forest\n1 Rhystic Study\n\nSideboard\n1 Sol Ring"
    );

    expect(changesOf(build)).toEqual(["commander: Thrasios", "partner: Tymna"]);
  });

  it("leaves alone a line the main build changed since the text was shown", async () => {
    const list = await read(
      aBuild(),
      "Commander\n1 Atraxa\n\nDeck\n6 Forest\n\nSideboard\n1 Sol Ring"
    );
    if (list.status !== "ready") throw new Error(list.status);
    const main = [...MAIN, card("Opt")];

    const result = editBuild({ ...aBuild(), main }, [list.edit]);

    expect(
      result.kind === "edited" &&
        changesOf({ ...aBuild(), changes: result.changes })
    ).toEqual(["0 Rhystic Study (main)"]);
  });
});

describe("a list refused", () => {
  const listing = (line: string) => `${textOf(aBuild())}\n${line}`;

  it.each([
    [
      "names every card nobody knows",
      listing("1 Sol Rign\n2 Forrest"),
      { status: "unknownCards", names: ["Sol Rign", "Forrest"] },
    ],
    [
      "names a line without a card",
      listing("1 <b></b>"),
      { status: "unreadLines", lines: [expect.stringContaining("1 <b></b>")] },
    ],
    [
      "names a printing nobody knows",
      listing("1 Mystic Remora (XXX) 1"),
      { status: "unknownPrintings", lines: ["Mystic Remora (XXX) 1"] },
    ],
    [
      "names a card asked for in two printings of one zone",
      "Commander\n1 Atraxa\n\nDeck\n5 Forest\n1 Forest (NEO) 301\n1 Rhystic Study\n\nSideboard\n1 Sol Ring",
      { status: "twoPrintings", name: "Forest" },
    ],
    [
      "names the main build's commander in another printing",
      "Commander\n1 Atraxa (C16) 28\n\nDeck\n6 Forest\n1 Rhystic Study\n\nSideboard\n1 Sol Ring",
      { status: "slotPrinting", name: "Atraxa" },
    ],
    [
      "names a partner the commander cannot lead with (CR 702.124)",
      "Commander\n1 Krenko\n\nPartner\n1 Tymna\n\nDeck\n6 Forest\n1 Rhystic Study",
      { status: "invalidPartner", name: "Tymna" },
    ],
  ])("%s", async (_what, text, rejection) => {
    expect(await read(aBuild(), text)).toEqual(rejection);
  });

  it("when it changes a line the main build changed since, or passes the copy limit", async () => {
    const overtaken = {
      ...aBuild([ATRAXA, { ...FOREST, quantity: 4 }, STUDY, SOL_RING]),
      main: [ATRAXA, { ...FOREST, quantity: 9 }, STUDY, SOL_RING],
    };
    const text = textOf(overtaken).replace("9 Forest", "3 Forest");
    const list = await read(overtaken, text);
    expect(
      list.status === "ready" && editBuild(overtaken, [list.edit])
    ).toMatchObject({ reason: "held", subject: "Forest" });

    const twice = await read(aBuild(), listing("1 Rhystic Study"));
    expect(
      twice.status === "ready" && editBuild(aBuild(), [twice.edit])
    ).toMatchObject({ reason: "copy-limit", subject: "Rhystic Study" });
  });
});
