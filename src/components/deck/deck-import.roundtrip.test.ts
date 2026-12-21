/**
 * Round trip (I-50 requirement 2.5; I-10 for Magic Online's `.dek`): a deck
 * holding one card of each multi-face layout, exported to each target whose
 * file the app's own import reads (every target but Cockatrice and XMage)
 * with its export context, comes back as the same cards when the app's own
 * importer reads the downloaded file. For plain text, this is what marks its
 * name rules verified (`exports/name-rules.ts`).
 *
 * The import runs as the import dialog runs it: `readDecklistFile` (the
 * `.dek` or `.txt` download), `parseTextDecklist`, `fetchInBatches` through
 * the real Scryfall client, `getUnmatchedImportedNames` and `planTextImport`.
 * MSW answers Scryfall's collection endpoint from answers recorded on
 * 2026-12-04 (`layout-collection-v1.ts`). The six cards sit in the main deck,
 * which every target keeps; zones and the command zone have their own tests.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  EXPORT_TARGETS,
  exportContextOf,
  exportDeck,
  type ExportTarget,
} from "@/lib/deck/export";
import { fetchInBatches } from "@/lib/deck/batch-fetch";
import { parseTextDecklist, type ImportResult } from "@/lib/deck/import";
import { readDecklistFile } from "@/lib/import/decklist-files";
import { LAYOUT_COLLECTION_RECORDED } from "@/lib/scryfall/fixtures/layout-collection-v1";
import {
  buildScryfallNameIndex,
  getUnmatchedImportedNames,
} from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";
import { setupMsw } from "@/test/msw";
import { planTextImport, type DeckImportPlan } from "./deck-import";

const COLLECTION_REQUEST = z.object({
  identifiers: z.array(z.object({ name: z.string() })),
});

/** Identifier names the recording does not hold; a test that sends one fails. */
const unrecorded: string[] = [];

setupMsw(
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    const data: ScryfallCard[] = [];
    const notFound: { name: string }[] = [];
    for (const { name } of identifiers) {
      const card = LAYOUT_COLLECTION_RECORDED.get(name);
      if (card === undefined) unrecorded.push(name);
      if (card) data.push(card);
      else notFound.push({ name });
    }
    return HttpResponse.json({ object: "list", not_found: notFound, data });
  })
);

/** The recorded card Scryfall answers `name` with. */
function recorded(name: string): ScryfallCard {
  const card = LAYOUT_COLLECTION_RECORDED.get(name);
  if (!card) throw new Error(`No recorded card answers ${name}`);
  return card;
}

/** One card of each multi-face layout, as Scryfall answered them. */
const LAYOUT_CARDS: readonly ScryfallCard[] = [
  recorded("Fire"),
  recorded("Bonecrusher Giant"),
  recorded("Akki Lavarunner"),
  recorded("Delver of Secrets"),
  recorded("Esika, God of the Tree"),
  recorded("Bruna, the Fading Light"),
];

/** The deck as the builder loads it: Scryfall's full names, printing ids, no layout. */
const DECK = aDeck({
  name: "Every Layout",
  cards: LAYOUT_CARDS.map((card) =>
    aDeckCard({ id: card.id, name: card.name, scryfallId: card.id })
  ),
});

/** The layout of each printing, as `GET /api/cards/platform` answers it. */
const CONTEXT = exportContextOf(
  LAYOUT_CARDS.map((card) =>
    aCardPlatformInfo({ scryfallId: card.id, layout: card.layout ?? null })
  )
);

/** The names the import dialog sends to Scryfall for a parsed decklist. */
function importedNames(parsed: ImportResult): string[] {
  const commandZone = [parsed.commander, parsed.partner, parsed.companion];
  return [
    ...commandZone.flatMap((name) => (name ? [name] : [])),
    ...new Set(parsed.cards.map((card) => card.name)),
  ];
}

/** What an import adds, as `"<quantity> <Scryfall name> [<zone>]"`, sorted. */
function addedCards(plan: DeckImportPlan): string[] {
  return [
    ...plan.commandZone.map(({ slot, card }) => `1 ${card.name} [${slot}]`),
    ...plan.lines.map(
      ({ quantity, card, zone }) => `${quantity} ${card.name} [${zone}]`
    ),
  ].sort((left, right) => left.localeCompare(right));
}

/** Imports decklist text as the import dialog does: the names it could not match, and what it adds. */
async function importDecklist(text: string) {
  const parsed = parseTextDecklist(text);
  const names = importedNames(parsed);
  const found = await fetchInBatches(names.map((name) => ({ name })));
  return {
    missing: getUnmatchedImportedNames(names, buildScryfallNameIndex(found)),
    added: addedCards(planTextImport(parsed, found)),
  };
}

/** Exports the deck to `target`, then imports the downloaded file back. */
async function roundTrip(target: ExportTarget) {
  const exported = exportDeck(DECK, target, CONTEXT);
  const read = readDecklistFile(exported.fileName, exported.content);
  if (!read.ok) throw new Error(`${exported.fileName} was refused`);
  return importDecklist(read.text);
}

const DECK_CARDS = DECK.cards
  .map((card) => `1 ${card.name} [main]`)
  .sort((left, right) => left.localeCompare(right));

/**
 * Targets whose file the app's own import does not read: Cockatrice's `.cod`,
 * XMage's and Forge's `.dck` and Tabletop Simulator's `.json`. Reading them is I-10's (I-50 non-goals);
 * their name rules are read in the clients' own source code instead
 * (`name-rules.ts`).
 */
const NOT_IMPORTED: ReadonlySet<ExportTarget> = new Set([
  "cockatrice",
  "xmage",
  "forge",
  "tts",
]);

/** The targets whose downloaded file the app's own import reads back. */
const IMPORTED_TARGETS = EXPORT_TARGETS.filter(
  (target) => !NOT_IMPORTED.has(target)
);

beforeEach(() => {
  unrecorded.length = 0;
});

describe("export, then import with the app's own importer", () => {
  it.each(IMPORTED_TARGETS)(
    "gives back every layout's card after an export to %s",
    async (target) => {
      const { missing, added } = await roundTrip(target);

      expect(unrecorded).toEqual([]);
      expect(missing).toEqual([]);
      expect(added).toEqual(DECK_CARDS);
    }
  );

  it("imports a card whose own name holds a slash under that name", async () => {
    const { missing, added } = await importDecklist("1 Summon: Choco/Mog");

    expect(unrecorded).toEqual([]);
    expect(missing).toEqual([]);
    expect(added).toEqual(["1 Summon: Choco/Mog [main]"]);
  });
});
