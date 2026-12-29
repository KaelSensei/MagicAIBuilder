import { describe, expect, it } from "vitest";
import {
  makeDeckCard,
  printingColumns,
  rebuildCardFaces,
} from "./store-card-faces";
import type { ScryfallCard, ScryfallImageUris } from "@/lib/scryfall/types";
import {
  ADVENTUROUS_EATER,
  BONECRUSHER_GIANT,
  BUDOKA_GARDENER,
  CUT_RIBBONS,
  MURDEROUS_RIDER,
} from "./fixtures/two-part-cards";

const CDN = "https://cards.scryfall.io";
const SOL_RING_ID = "fc817e07-c1f3-469f-9cf7-0945dea7400f";
const DELVER_ID = "6904ea20-e504-47da-95a0-08739fdde260";

/** The image versions Scryfall listed for a face on 2026-11-10: JPEG and WebP side by side. */
function listedUris(
  id: string,
  side: "front" | "back",
  stamp: string
): ScryfallImageUris {
  const path = `${side}/${id[0]}/${id[1]}/${id}`;
  return {
    normal: `${CDN}/normal/${path}.jpg?${stamp}`,
    art_crop: `${CDN}/art_crop/${path}.jpg?${stamp}`,
    grid: `${CDN}/grid/${path}.webp?${stamp}`,
    art: `${CDN}/art/${path}.webp?${stamp}`,
    jpeg: `${CDN}/normal/${path}.jpg?${stamp}`,
  };
}

const solRing: ScryfallCard = {
  id: SOL_RING_ID,
  name: "Sol Ring",
  layout: "normal",
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "{T}: Add {C}{C}.",
  color_identity: [],
  image_uris: listedUris(SOL_RING_ID, "front", "1793021181"),
};

const delver: ScryfallCard = {
  id: DELVER_ID,
  name: "Delver of Secrets // Insectile Aberration",
  layout: "transform",
  cmc: 1,
  type_line: "Creature — Human Wizard // Creature — Human Insect",
  color_identity: ["U"],
  card_faces: [
    {
      name: "Delver of Secrets",
      mana_cost: "{U}",
      type_line: "Creature — Human Wizard",
      image_uris: listedUris(DELVER_ID, "front", "1783908173"),
    },
    {
      name: "Insectile Aberration",
      mana_cost: "",
      type_line: "Creature — Human Insect",
      image_uris: listedUris(DELVER_ID, "back", "1783908173"),
    },
  ],
};

describe("makeDeckCard — a card with two parts on one side (CR 709, 710, 716)", () => {
  it("keeps the text of both parts, joined as a stored field", () => {
    expect(makeDeckCard(BONECRUSHER_GIANT).oracleText).toBe(
      "Whenever this creature becomes the target of a spell, this creature deals 2 damage to that spell's controller. // Damage can't be prevented this turn. Stomp deals 2 damage to any target."
    );
  });

  it("files a split card by what its first part does", () => {
    expect(makeDeckCard(CUT_RIBBONS).category).toBe("removal");
  });

  it("files an adventurer by its creature, not by the removal of its adventure", () => {
    expect(makeDeckCard(MURDEROUS_RIDER).category).toBe("creature");
  });

  it.each([
    ["flip", BUDOKA_GARDENER],
    ["preparation", ADVENTUROUS_EATER],
  ])("keeps both parts' texts of a %s card", (_kind, card) => {
    expect(makeDeckCard(card).oracleText).toBe(
      card.card_faces?.map((face) => face.oracle_text).join(" // ")
    );
  });

  it("keeps an empty text for a card Scryfall sends without any", () => {
    expect(
      makeDeckCard({ ...solRing, oracle_text: undefined }).oracleText
    ).toBe("");
  });
});

describe("makeDeckCard printing", () => {
  // I-01: the save swaps `id` for the server's row id; the printing must survive it.
  it("holds the card's printing in scryfallId as well as in the provisional id", () => {
    const card = makeDeckCard(solRing);

    expect(card).toMatchObject({ id: SOL_RING_ID, scryfallId: SOL_RING_ID });
  });
});

describe("makeDeckCard status", () => {
  it("keeps Scryfall's Game Changer mark and Commander ban", () => {
    expect(
      makeDeckCard({
        ...solRing,
        game_changer: true,
        legalities: { commander: "banned" },
      })
    ).toMatchObject({ isGameChanger: true, isBanned: true });
  });

  it("marks nothing when the card's data says nothing", () => {
    expect(
      makeDeckCard({
        ...solRing,
        game_changer: undefined,
        legalities: undefined,
      })
    ).toMatchObject({ isGameChanger: false, isBanned: false });
  });
});

describe("makeDeckCard images", () => {
  it("keeps the grid and art WebP Scryfall lists for a single-faced card", () => {
    const card = makeDeckCard(solRing);

    expect(card.imageUri).toBe(
      `${CDN}/grid/front/f/c/${SOL_RING_ID}.webp?1793021181`
    );
    expect(card.artCropUri).toBe(
      `${CDN}/art/front/f/c/${SOL_RING_ID}.webp?1793021181`
    );
  });

  it("keeps each face's WebP for a double-faced card", () => {
    const card = makeDeckCard(delver);

    expect(card.imageUri).toBe(
      `${CDN}/grid/front/6/9/${DELVER_ID}.webp?1783908173`
    );
    expect(card.artCropUri).toBe(
      `${CDN}/art/front/6/9/${DELVER_ID}.webp?1783908173`
    );
    expect(card.cardFaces?.[1].imageUri).toBe(
      `${CDN}/grid/back/6/9/${DELVER_ID}.webp?1783908173`
    );
    expect(card.cardFaces?.[1].artCropUri).toBe(
      `${CDN}/art/back/6/9/${DELVER_ID}.webp?1783908173`
    );
  });
});

describe("makeDeckCard price", () => {
  it("keeps Scryfall's USD price as the number the deck totals sum", () => {
    const card = makeDeckCard({ ...solRing, prices: { usd: "1.25" } });

    expect(card.price).toBe(1.25);
  });

  it("stores no price when Scryfall has none for the printing", () => {
    expect(
      makeDeckCard({ ...solRing, prices: { usd: null } }).price
    ).toBeNull();
    expect(makeDeckCard(solRing).price).toBeNull();
  });

  // A deck card's price is summed into the deck total and persisted with the
  // deck, so a string that is not a price must become "no price", not NaN.
  it("stores no price, not NaN, when Scryfall's price string is not a number", () => {
    const card = makeDeckCard({ ...solRing, prices: { usd: "N/A" } });

    expect(card.price).toBeNull();
  });
});

// I-96 slice 4: the euros are Scryfall's own figure for the same printing, never the dollars converted.
describe("makeDeckCard euro price", () => {
  it("keeps Scryfall's euro price beside its dollar price", () => {
    const card = makeDeckCard({
      ...solRing,
      prices: { usd: "1.25", eur: "0.90" },
    });

    expect(card).toMatchObject({ price: 1.25, priceEur: 0.9 });
  });

  it.each([
    ["sends none", { usd: "1.25", eur: null }],
    ["sends a text that is no price", { usd: "1.25", eur: "N/A" }],
  ])("stores no euros, not zero, when Scryfall %s", (_, prices) => {
    expect(makeDeckCard({ ...solRing, prices }).priceEur).toBeNull();
  });
});

describe("printingColumns euro price", () => {
  it("takes the new printing's euros with its dollars", () => {
    expect(
      printingColumns(
        { ...solRing, prices: { usd: "1.25", eur: "0.90" } },
        "explicit"
      )
    ).toMatchObject({ price: 1.25, priceEur: 0.9 });
  });

  it("says that the new printing has no euros, so the previous ones go", () => {
    expect(
      printingColumns({ ...solRing, prices: { usd: "1.25" } }, "explicit")
        .priceEur
    ).toBeNull();
  });
});

describe("printingColumns price", () => {
  // A printing swap writes the row's price with the new printing (I-57), and
  // the row is summed into the deck total, so it follows makeDeckCard's rule.
  it("stores no price, not NaN, when the new printing's price string is not a number", () => {
    const columns = printingColumns(
      { ...solRing, prices: { usd: "N/A" } },
      "explicit"
    );

    expect(columns.price).toBeNull();
  });

  it("keeps the new printing's USD price as a number", () => {
    expect(
      printingColumns({ ...solRing, prices: { usd: "1.25" } }, "explicit").price
    ).toBe(1.25);
  });
});

describe("rebuildCardFaces images", () => {
  it("points the faces of a stored double-faced card at Scryfall's WebP", () => {
    const faces = rebuildCardFaces(
      DELVER_ID,
      "Delver of Secrets // Insectile Aberration",
      "Creature — Human Wizard // Creature — Human Insect",
      "{U}",
      "At the beginning of your upkeep, look at the top card of your library. // Flying"
    );

    expect(faces?.map((face) => [face.imageUri, face.artCropUri])).toEqual([
      [
        `${CDN}/grid/front/6/9/${DELVER_ID}.webp`,
        `${CDN}/art/front/6/9/${DELVER_ID}.webp`,
      ],
      [
        `${CDN}/grid/back/6/9/${DELVER_ID}.webp`,
        `${CDN}/art/back/6/9/${DELVER_ID}.webp`,
      ],
    ]);
  });

  // Applying a community package wrote its cards with neither a text nor a cost.
  it("keeps both faces of a stored double-faced card that has neither text nor cost", () => {
    const faces = rebuildCardFaces(
      DELVER_ID,
      "Delver of Secrets // Insectile Aberration",
      "Creature — Human Wizard // Creature — Human Insect",
      "",
      ""
    );

    expect(faces?.map((face) => face.name)).toEqual([
      "Delver of Secrets",
      "Insectile Aberration",
    ]);
  });
});
