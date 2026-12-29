/**
 * The checklist of a project as a CSV (I-113 4.3), from the project as its page shows it.
 */
import { expect, it } from "vitest";
import { projectChecklistCsv } from "./project-checklist";
import { projectViewOf } from "./project-view";
import { anOwnedDeck } from "./testing/in-memory-project-decks";

const SKIES = anOwnedDeck({ deckId: "skies", name: "Skies" });

/** A project of the 5 shards, or of another template, over these decks. */
const slotsOf = (
  project: Partial<Parameters<typeof projectViewOf>[0]> = {},
  decks: Parameters<typeof projectViewOf>[1] = []
) =>
  projectViewOf(
    { id: "p", name: "Shards", template: "pairs10", decisions: [], ...project },
    decks
  ).slots;

/** The lines of the file, the mark that Excel needs left out. */
const linesOf = (csv: string) => csv.replace(/^\uFEFF/, "").split("\n");

it("blank, has every slot by its identity, with room to write and nothing of the player's", () => {
  const slots = slotsOf(
    {
      template: "identities32",
      decisions: [{ key: "C", skipped: true }],
    },
    [SKIES]
  );

  const csv = projectChecklistCsv(slots, "blank");
  const lines = linesOf(csv);

  // Without it, Excel misreads the accents of a name.
  expect(csv).toMatch(/^\uFEFF/);
  expect(lines).toHaveLength(33);
  expect(lines.slice(0, 3)).toEqual([
    "Colour identity,Letters,Done,Deck,Commander,Note",
    '"Colourless","C","","","",""',
    '"White","W","","","",""',
  ]);
  expect(lines[7]).toBe('"White, Blue","WU","","","",""');
  expect(lines[32]).toBe(
    '"White, Blue, Black, Red, Green","WUBRG","","","",""'
  );
});

it("filled, says the state of each slot, with its deck and both its commanders", () => {
  const partners = anOwnedDeck({
    deckId: "pair",
    name: "Pair",
    commanders: ["Tymna the Weaver", "Thrasios, Triton Hero"],
    colorIdentity: ["U", "B"],
  });
  const decisions = [{ key: "BR", skipped: true }];

  const lines = linesOf(
    projectChecklistCsv(slotsOf({ decisions }, [SKIES, partners]), "filled")
  );

  expect(lines).toHaveLength(11);
  expect(lines.slice(0, 5)).toEqual([
    "Colour identity,Letters,State,Deck,Commander,Note,No longer fits",
    '"White, Blue","WU","Built","Skies","Brago, King Eternal","",""',
    '"Blue, Black","UB","Built","Pair","Tymna the Weaver; Thrasios, Triton Hero","",""',
    '"Black, Red","BR","Skipped","","","",""',
    '"Red, Green","RG","Empty","","","",""',
  ]);
});

it("filled, names the commander planned with its note, which a spreadsheet cannot run", () => {
  const plan = {
    commanderOracleId: "oracle",
    commanderName: "Talrand, Sky Summoner",
    note: '=HYPERLINK("https://example.org")',
  };
  const slots = slotsOf({ decisions: [{ key: "WU", plan, skipped: false }] });

  expect(linesOf(projectChecklistCsv(slots, "filled"))[1]).toBe(
    `"White, Blue","WU","Planned","","Talrand, Sky Summoner","'=HYPERLINK(""https://example.org"")",""`
  );
});

it.each([
  [
    "its identity",
    { colorIdentity: ["B", "G"] },
    "Colour identity: Black, Green",
  ],
  ["its format", { isCommanderDeck: false }, "Not a Commander deck"],
] as const)(
  "filled, says that a chosen deck no longer fits by %s",
  (_why, change, reason) => {
    const slots = slotsOf(
      { decisions: [{ key: "WU", pinnedDeckId: "skies", skipped: false }] },
      [{ ...SKIES, ...change }]
    );

    expect(linesOf(projectChecklistCsv(slots, "filled"))[1]).toBe(
      `"White, Blue","WU","Built","Skies","Brago, King Eternal","","${reason}"`
    );
  }
);

it.each([
  [
    "a commander without a note",
    { commanderName: "Krenko, Mob Boss" },
    '"Krenko, Mob Boss",""',
  ],
  ["a note alone", { note: "goblins" }, '"","goblins"'],
])(
  "filled, leaves empty what a plan does not say: %s",
  (_what, plan, cells) => {
    const [slot] = slotsOf();

    expect(
      linesOf(
        projectChecklistCsv([{ ...slot, state: "planned", plan }], "filled")
      )[1]
    ).toBe(`"White, Blue","WU","Planned","",${cells},""`);
  }
);
