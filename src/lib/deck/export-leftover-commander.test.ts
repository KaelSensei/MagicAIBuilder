/**
 * What each export does with the commander a deck kept from another format (`setFormat` keeps it),
 * once its format has none: Standard, Pioneer, Modern, Legacy, Vintage and Pauper.
 *
 * CR 903.3 gives a commander to the Commander variants only, so in these formats the card is one of
 * the deck's cards: a file lists it in the main deck, never under a command-zone heading or mark,
 * and loses no copy. Sociable: run through `exportDeck` and the sheet's export, as the dialog does.
 */
import { describe, expect, it } from "vitest";
import {
  arenaCoverage,
  EXPORT_TARGETS,
  exportDeck,
  NO_EXPORT_CONTEXT,
  registrationSheetExport,
  type ExportNotice,
  type ExportTarget,
} from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { ENGLISH_REGISTRATION_LABELS } from "./exports/fixtures/registration-sheet-v1";
import { ALL_FORMATS, FORMAT_CONFIG, type DeckFormat } from "./formats";
import { parseTextDecklist } from "./import";

const TYMNA = aDeckCard({
  id: "tymna",
  name: "Tymna the Weaver",
  category: "commander",
  notes: "Draws cards",
});
const THRASIOS = aDeckCard({
  id: "thrasios",
  name: "Thrasios, Triton Hero",
  category: "commander",
});
const BOLT = aDeckCard({
  id: "bolt",
  name: "Lightning Bolt",
  category: "removal",
  quantity: 4,
});
const NEGATE = aDeckCard({
  id: "negate",
  name: "Negate",
  category: "protection",
  quantity: 2,
  zone: "sideboard",
});

/** Two partners left from a Commander deck, on a list of this format. */
function deckIn(format: DeckFormat) {
  return aDeck({
    name: "Leftover",
    format,
    commander: TYMNA,
    partner: THRASIOS,
    cards: [BOLT, NEGATE],
  });
}

const CONSTRUCTED = ALL_FORMATS.filter(
  (format) => !FORMAT_CONFIG[format].hasCommander
);

/** One notice per leftover commander, first commander first. */
const BOTH_MOVED: readonly ExportNotice[] = [TYMNA, THRASIOS].map(
  ({ name }) => ({
    kind: "cardMoved",
    cardName: name,
    quantity: 1,
    from: "commandZone",
    to: "mainDeck",
  })
);

/** What each text target writes for the Modern deck. */
const MODERN_FILES: readonly (readonly [ExportTarget, readonly string[]])[] = [
  [
    "moxfield",
    [
      "// Deck",
      "1 Tymna the Weaver",
      "1 Thrasios, Triton Hero",
      "4 Lightning Bolt",
      "",
      "// Sideboard",
      "2 Negate",
    ],
  ],
  [
    "arena",
    [
      "Deck",
      "1 Tymna the Weaver",
      "1 Thrasios, Triton Hero",
      "4 Lightning Bolt",
      "",
      "Sideboard",
      "2 Negate",
    ],
  ],
  // Archidekt reads "[Commander]" as the command zone: the card goes without a category.
  [
    "archidekt",
    [
      "Mainboard (6)",
      "1x Tymna the Weaver",
      "1x Thrasios, Triton Hero",
      "4x Lightning Bolt [Removal]",
      "",
      "Sideboard (2)",
      "2x Negate [Protection]",
    ],
  ],
  [
    "tappedout",
    ["1x Tymna the Weaver", "1x Thrasios, Triton Hero", "4x Lightning Bolt"],
  ],
  // MTGGoldfish reads what follows the blank line as the sideboard.
  [
    "goldfish",
    ["1 Tymna the Weaver", "1 Thrasios, Triton Hero", "4 Lightning Bolt"],
  ],
  [
    "plaintext",
    [
      "Deck",
      "1 Tymna the Weaver",
      "// Note: Draws cards",
      "1 Thrasios, Triton Hero",
      "4 Lightning Bolt",
      "",
      "Sideboard",
      "2 Negate",
    ],
  ],
];

describe("the export of a deck that kept a commander its format does not have", () => {
  it.each(MODERN_FILES)(
    "lists it first in the main deck of the %s file",
    (target, lines) => {
      const { content } = exportDeck(
        deckIn("modern"),
        target,
        NO_EXPORT_CONTEXT
      );

      expect(content.split("\n")).toEqual(lines);
    }
  );

  it.each(MODERN_FILES.map(([target]) => target))(
    "says that %s moved it to the main deck",
    (target) => {
      const { notices } = exportDeck(
        deckIn("modern"),
        target,
        NO_EXPORT_CONTEXT
      );

      expect(notices.filter(({ kind }) => kind === "cardMoved")).toEqual(
        BOTH_MOVED
      );
    }
  );

  it.each(CONSTRUCTED)("never writes a command zone in %s", (format) => {
    const files = EXPORT_TARGETS.filter((target) => target !== "tts").map(
      (target) => exportDeck(deckIn(format), target, NO_EXPORT_CONTEXT).content
    );

    expect(
      files.filter((file) => /commander|partner|cmdr/i.test(file))
    ).toEqual([]);
  });

  it.each(CONSTRUCTED)(
    "gives the app's own importer every copy back in %s, with no commander",
    (format) => {
      const { content } = exportDeck(
        deckIn(format),
        "plaintext",
        NO_EXPORT_CONTEXT
      );

      expect(parseTextDecklist(content)).toMatchObject({
        commander: null,
        partner: null,
        cards: [
          { name: "Tymna the Weaver", quantity: 1 },
          { name: "Thrasios, Triton Hero", quantity: 1 },
          { name: "Lightning Bolt", quantity: 4 },
          { name: "Negate", quantity: 2, zone: "sideboard" },
        ],
      });
    }
  );

  it("counts it among the copies of the Arena export", () => {
    expect(arenaCoverage(deckIn("modern"), NO_EXPORT_CONTEXT).total).toBe(8);
  });

  it("prints it in the main deck of the registration sheet, in its total, with a notice", () => {
    const sheet = registrationSheetExport(
      deckIn("modern"),
      ENGLISH_REGISTRATION_LABELS
    );
    const page = new DOMParser().parseFromString(sheet.content, "text/html");
    const [mainDeck, sideboard, ...others] = [
      ...page.querySelectorAll("section"),
    ].map((section) =>
      [...section.querySelectorAll("h2, li, .total")].map(
        (line) => line.textContent
      )
    );

    expect(mainDeck).toEqual([
      ENGLISH_REGISTRATION_LABELS.mainDeck,
      "4 Lightning Bolt",
      "1 Thrasios, Triton Hero",
      "1 Tymna the Weaver",
      ENGLISH_REGISTRATION_LABELS.total(6),
    ]);
    expect(sideboard).toEqual([
      ENGLISH_REGISTRATION_LABELS.sideboard,
      "2 Negate",
      ENGLISH_REGISTRATION_LABELS.total(2),
    ]);
    expect(others).toEqual([]);
    expect(sheet.notices).toEqual(BOTH_MOVED);
  });

  it("lists a second commander left alone too", () => {
    const deck = { ...deckIn("pauper"), commander: null };

    expect(
      exportDeck(deck, "moxfield", NO_EXPORT_CONTEXT).content.split("\n")
    ).toEqual([
      "// Deck",
      "1 Thrasios, Triton Hero",
      "4 Lightning Bolt",
      "",
      "// Sideboard",
      "2 Negate",
    ]);
  });

  it("changes nothing in the deck itself", () => {
    const deck = deckIn("modern");

    exportDeck(deck, "moxfield", NO_EXPORT_CONTEXT);

    expect(deck).toEqual(deckIn("modern"));
  });
});

// Brawl (CR 903.12) and Oathbreaker (https://oathbreakermtg.org/rules/, read 2026-12-23) are led
// by a card of the command zone, as Commander is.
describe("the export of a deck whose format has a command zone", () => {
  it.each(["commander", "brawl", "oathbreaker"] as const)(
    "keeps the leaders apart in %s, with nothing moved",
    (format) => {
      const { content, notices } = exportDeck(
        deckIn(format),
        "moxfield",
        NO_EXPORT_CONTEXT
      );

      expect(content.split("\n").slice(0, 7)).toEqual([
        "// Commander",
        "1 Tymna the Weaver",
        "",
        "// Partner",
        "1 Thrasios, Triton Hero",
        "",
        "// Deck",
      ]);
      expect(notices).toEqual([]);
    }
  );
});
