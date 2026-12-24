import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as http from "@/lib/http";
import { detectSource, importFromUrl } from "./url-import";

describe("detectSource", () => {
  // ─── Moxfield ───────────────────────────────────────────────────────────────
  it("detects moxfield deck URL", () => {
    expect(detectSource("https://www.moxfield.com/decks/AbCdEfGhIj"))
      .toEqual({ source: "moxfield", id: "AbCdEfGhIj" });
  });

  it("detects moxfield without www", () => {
    expect(detectSource("https://moxfield.com/decks/xyz-123"))
      .toEqual({ source: "moxfield", id: "xyz-123" });
  });

  it("accepts supported deck URLs pasted without a scheme", () => {
    expect(detectSource("moxfield.com/decks/xyz-123"))
      .toEqual({ source: "moxfield", id: "xyz-123" });
    expect(detectSource("www.archidekt.com/decks/42"))
      .toEqual({ source: "archidekt", id: "42" });
    expect(detectSource("example.com/decks/42")).toBeNull();
  });

  it("detects raw moxfield publicId (non-numeric)", () => {
    expect(detectSource("AbCdEfGhIj")).toEqual({ source: "moxfield", id: "AbCdEfGhIj" });
  });

  it("does not treat purely numeric raw input as moxfield id", () => {
    expect(detectSource("12345678")).toBeNull();
  });

  // ─── Archidekt ──────────────────────────────────────────────────────────────
  it("detects archidekt /decks/ URL", () => {
    expect(detectSource("https://archidekt.com/decks/12345678"))
      .toEqual({ source: "archidekt", id: "12345678" });
  });

  it("detects archidekt /deck/ singular", () => {
    expect(detectSource("https://www.archidekt.com/deck/42"))
      .toEqual({ source: "archidekt", id: "42" });
  });

  // ─── TappedOut ──────────────────────────────────────────────────────────────
  it("detects tappedout URL", () => {
    expect(detectSource("https://tappedout.net/mtg-decks/my-cool-deck/"))
      .toEqual({ source: "tappedout", id: "my-cool-deck" });
  });

  it("detects tappedout without trailing slash", () => {
    expect(detectSource("https://www.tappedout.net/mtg-decks/atraxa-stax"))
      .toEqual({ source: "tappedout", id: "atraxa-stax" });
  });

  // ─── MTGTop8 ────────────────────────────────────────────────────────────────
  it("detects mtgtop8 deck URL with d param", () => {
    const result = detectSource("https://www.mtgtop8.com/event?e=1234&d=5678");
    expect(result).toEqual({ source: "mtgtop8", id: "5678" });
  });

  it("detects mtgtop8 with d param first", () => {
    const result = detectSource("https://www.mtgtop8.com/event?d=9999&e=1111");
    expect(result).toEqual({ source: "mtgtop8", id: "9999" });
  });

  // ─── MTGDecks ────────────────────────────────────────────────────────────────
  it("detects mtgdecks URL", () => {
    expect(detectSource("https://mtgdecks.net/Commander/atraxa-superfriends"))
      .toEqual({ source: "mtgdecks", id: "atraxa-superfriends" });
  });

  it("detects an AetherHub deck-builder URL", () => {
    expect(detectSource("https://aetherhub.com/Deck/Builder?m=1%20Sol%20Ring&t=cmd"))
      .toMatchObject({ source: "aetherhub" });
  });

  // ─── EDHRec ──────────────────────────────────────────────────────────────────
  it("detects edhrec commander URL", () => {
    expect(detectSource("https://edhrec.com/commanders/atraxa-praetors-voice"))
      .toEqual({ source: "edhrec", id: "atraxa-praetors-voice" });
  });

  it("detects edhrec without www", () => {
    expect(detectSource("https://edhrec.com/commanders/edgar-markov"))
      .toEqual({ source: "edhrec", id: "edgar-markov" });
  });

  // ─── Invalid URLs ────────────────────────────────────────────────────────────
  it("returns null for unknown domain", () => {
    expect(detectSource("https://deckstats.net/decks/123")).toBeNull();
  });

  it("returns null for moxfield without deck id", () => {
    expect(detectSource("https://www.moxfield.com/")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(detectSource("")).toBeNull();
  });

  it("returns null for plain text", () => {
    expect(detectSource("not a url")).toBeNull();
  });

  it("returns null for archidekt profile URL", () => {
    expect(detectSource("https://archidekt.com/u/someuser")).toBeNull();
  });

  it("returns null for edhrec non-commander URL", () => {
    expect(detectSource("https://edhrec.com/cards/sol-ring")).toBeNull();
  });
});

// ─── importFromUrl ──────────────────────────────────────────────────────────
describe("importFromUrl", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("imports AetherHub commander and main-deck cards from its URL payload", async () => {
    const result = await importFromUrl(
      "https://aetherhub.com/Deck/Builder?m=1%20Sol%20Ring&sb=1%20Atraxa%2C%20Praetors%27%20Voice&t=cmd"
    );

    expect(result.source).toBe("aetherhub");
    expect(result.cards).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Sol Ring", zone: "main" }),
      expect.objectContaining({ name: "Atraxa, Praetors' Voice", isCommander: true }),
    ]));
  });

  it("keeps a regular AetherHub sideboard and discloses its format", async () => {
    const result = await importFromUrl(
      "https://aetherhub.com/Deck/Builder?m=1%20Sol%20Ring&sb=2%20Negate"
    );

    expect(result.formatNotice).toEqual({ kind: "not-commander" });
    expect(result.cards).toContainEqual(
      expect.objectContaining({ name: "Negate", quantity: 2, zone: "sideboard" })
    );
  });

  it("rejects an AetherHub URL without cards", async () => {
    await expect(importFromUrl("https://aetherhub.com/Deck/Builder?m=")).rejects
      .toThrow("does not contain any cards");
  });

  it("throws when URL is not recognised", async () => {
    await expect(importFromUrl("https://example.com/deck/1")).rejects.toThrow(
      "URL not recognised"
    );
  });

  it("imports Moxfield deck JSON", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Mox Test",
          format: "commander",
          commanders: {
            k: { quantity: 1, card: { name: "Kenrith" } },
          },
          mainboard: {
            s: { quantity: 1, card: { name: "Sol Ring" } },
          },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://moxfield.com/decks/abc123");
    expect(result.source).toBe("moxfield");
    expect(result.name).toBe("Mox Test");
    expect(result.cards.some((c) => c.isCommander && c.name === "Kenrith")).toBe(true);
    expect(result.cards.find((c) => c.name === "Kenrith")?.zone).toBe("main");
    expect(result.formatNotice).toBeUndefined();
  });

  it("Moxfield: imports boards main + sideboard + maybeboard", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Mox Boards",
          format: "commander",
          boards: {
            commanders: { cards: { c: { quantity: 1, card: { name: "Esika, God of the Tree" } } } },
            mainboard: { cards: { m: { quantity: 2, card: { name: "Sol Ring" } } } },
            sideboard: { cards: { s: { quantity: 1, card: { name: "Delver of Secrets" } } } },
            maybeboard: { cards: { x: { quantity: 1, card: { name: "Ponder" } } } },
          },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("8wdob7tqoUujv-Ifp0S3cw");
    expect(result.source).toBe("moxfield");
    expect(result.name).toBe("Mox Boards");
    expect(result.cards).toEqual([
      { name: "Esika, God of the Tree", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Sol Ring", quantity: 2, isCommander: false, isPartner: false, zone: "main" },
      { name: "Delver of Secrets", quantity: 1, isCommander: false, isPartner: false, zone: "sideboard" },
      { name: "Ponder", quantity: 1, isCommander: false, isPartner: false, zone: "maybeboard" },
    ]);
  });

  it("Moxfield: preserves companion board cards as companions", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Mox Companion",
          format: "commander",
          boards: {
            commanders: { cards: { c: { quantity: 1, card: { name: "Alela, Artful Provocateur" } } } },
            companions: { cards: { l: { quantity: 1, card: { name: "Lurrus of the Dream-Den" } } } },
          },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://moxfield.com/decks/companion-id");

    expect(result.cards).toContainEqual({
      name: "Lurrus of the Dream-Den",
      quantity: 1,
      isCommander: false,
      isPartner: false,
      isCompanion: true,
      zone: "main",
    });
  });

  // `scryfall_id` is the field public clients of this API read; Moxfield refuses this app's own
  // requests, so its answer was not recorded (2026-12-22).
  it("Moxfield: keeps the printing each card names, on every board", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Mox Printings",
          format: "commander",
          boards: {
            commanders: { cards: { c: { quantity: 1, card: { name: "Atraxa, Praetors' Voice", scryfall_id: "d0d33d52-3d28-4635-b985-51e126289259" } } } },
            sideboard: { cards: { s: { quantity: 2, card: { name: "Negate", scryfall_id: null } } } },
          },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://moxfield.com/decks/printings");

    expect(result.cards).toStrictEqual([
      {
        name: "Atraxa, Praetors' Voice",
        quantity: 1,
        isCommander: true,
        isPartner: false,
        zone: "main",
        printing: { scryfallId: "d0d33d52-3d28-4635-b985-51e126289259" },
      },
      { name: "Negate", quantity: 2, isCommander: false, isPartner: false, zone: "sideboard" },
    ]);
  });

  it("names the format of a non-commander Moxfield format", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Standard pile",
          format: "Standard",
          commanders: {},
          mainboard: { a: { quantity: 1, card: { name: "Plains" } } },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://www.moxfield.com/decks/z99");
    expect(result.formatNotice).toEqual({ kind: "other-format", format: "Standard" });
  });

  it("imports Archidekt deck", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Arch Test",
          deckFormat: 3,
          cards: [
            {
              quantity: 1,
              categories: ["Commander"],
              card: { oracleCard: { name: "Niv-Mizzet" } },
            },
            {
              quantity: 1,
              categories: ["Maybeboard"],
              card: { oracleCard: { name: "Mountain" } },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/555");
    expect(result.source).toBe("archidekt");
    expect(result.cards.find((c) => c.name === "Niv-Mizzet")?.isCommander).toBe(true);
  });

  it("Archidekt: cards in a not-included category leave the main deck", async () => {
    // Archidekt's categories metadata is the source of truth: any category with
    // includedInDeck false (Maybeboard, Considering, custom names…) holds cards
    // the deck does not run. Importing them into the main zone silently changes
    // the deck's contents.
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Zones",
          deckFormat: 3,
          categories: [
            { name: "Commander", includedInDeck: true, isPremier: true },
            { name: "Considering", includedInDeck: false, isPremier: false },
            { name: "Sideboard", includedInDeck: false, isPremier: false },
          ],
          cards: [
            { quantity: 1, categories: ["Commander"], card: { oracleCard: { name: "Niv-Mizzet" } } },
            { quantity: 1, categories: ["Considering"], card: { oracleCard: { name: "Ponder" } } },
            { quantity: 1, categories: ["Sideboard"], card: { oracleCard: { name: "Pyroblast" } } },
            { quantity: 1, categories: [], card: { oracleCard: { name: "Island" } } },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/556");
    const zones = Object.fromEntries(result.cards.map((c) => [c.name, c.zone]));
    expect(zones).toEqual({
      "Niv-Mizzet": "main",
      Ponder: "maybeboard",
      Pyroblast: "sideboard",
      Island: "main",
    });
  });

  it("Archidekt: falls back to well-known category names when the metadata is absent", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "No meta",
          deckFormat: 3,
          cards: [
            { quantity: 1, categories: ["Maybeboard"], card: { oracleCard: { name: "Ponder" } } },
            { quantity: 1, categories: ["Sideboard"], card: { oracleCard: { name: "Pyroblast" } } },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/557");
    expect(result.cards.find((c) => c.name === "Ponder")?.zone).toBe("maybeboard");
    expect(result.cards.find((c) => c.name === "Pyroblast")?.zone).toBe("sideboard");
  });

  // The first card is as Archidekt's API answered on 2026-12-22, cut to the fields the importer
  // reads. `oracleCard.uid` is the card's Oracle id, which names no printing.
  it("Archidekt: keeps the printing each card names, by its Scryfall id, else its set and number", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Cat",
          deckFormat: 3,
          cards: [
            {
              quantity: 1,
              categories: ["Land"],
              modifier: "Normal",
              card: {
                uid: "a73297d2-580c-4174-a427-265f6916d09f",
                collectorNumber: "521",
                edition: { editioncode: "trc", editionname: "Star Trek Commander" },
                oracleCard: { name: "Command Tower", uid: "0895c9b7-ae7d-4bb3-af17-3b75deb50a25" },
              },
            },
            {
              quantity: 2,
              categories: ["Sideboard"],
              modifier: "Foil",
              card: { collectorNumber: "68", edition: { editioncode: "mom" }, oracleCard: { name: "Negate" } },
            },
            {
              quantity: 1,
              categories: [],
              card: { uid: null, edition: null, oracleCard: { name: "Ponder", uid: "0895c9b7-ae7d-4bb3-af17-3b75deb50a25" } },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/25314868");

    expect(result.cards).toStrictEqual([
      {
        name: "Command Tower",
        quantity: 1,
        isCommander: false,
        isPartner: false,
        zone: "main",
        printing: { scryfallId: "a73297d2-580c-4174-a427-265f6916d09f" },
      },
      {
        name: "Negate",
        quantity: 2,
        isCommander: false,
        isPartner: false,
        zone: "sideboard",
        printing: { setCode: "mom", collectorNumber: "68" },
      },
      { name: "Ponder", quantity: 1, isCommander: false, isPartner: false, zone: "main" },
    ]);
  });

  it("Archidekt: the second commander imports as the partner", async () => {
    // Archidekt has no partner flag — both halves of a pair sit in the
    // Commander category. Importing both as isCommander made the second
    // overwrite the first and the deck lose its partner.
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Partners",
          deckFormat: 3,
          cards: [
            { quantity: 1, categories: ["Commander"], card: { oracleCard: { name: "Thrasios, Triton Hero" } } },
            { quantity: 1, categories: ["Commander"], card: { oracleCard: { name: "Tymna the Weaver" } } },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/558");
    expect(result.cards).toEqual([
      { name: "Thrasios, Triton Hero", quantity: 1, isCommander: true, isPartner: false, zone: "main" },
      { name: "Tymna the Weaver", quantity: 1, isCommander: false, isPartner: true, zone: "main" },
    ]);
  });

  it("Archidekt: says so when deck is not Commander format", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "Casual 60",
          deckFormat: 1,
          cards: [
            {
              quantity: 4,
              categories: [],
              card: { oracleCard: { name: "Forest" } },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://archidekt.com/decks/777");
    expect(result.formatNotice).toEqual({ kind: "not-commander" });
  });

  // Archidekt's own names for its codes, in its site bundle: `EDH: 3`, `ONE_V_ONE_COMMANDER: 11`,
  // `DUEL_COMMANDER: 12` (https://archidekt.com/search/decks, read 2026-12-24).
  it.each([
    { deckFormat: 12, format: "duel", formatNotice: undefined },
    { deckFormat: 3, format: undefined, formatNotice: undefined },
    // 1v1 Commander is a format of its own, with another ban list.
    {
      deckFormat: 11,
      format: undefined,
      formatNotice: { kind: "not-commander" },
    },
  ])(
    "Archidekt: reads deck format $deckFormat as $format",
    async ({ deckFormat, format, formatNotice }) => {
      vi.spyOn(http, "httpGet").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            name: "Ezuri",
            deckFormat,
            cards: [
              {
                quantity: 1,
                categories: ["Commander"],
                card: { oracleCard: { name: "Ezuri, Renegade Leader" } },
              },
            ],
          }),
          { status: 200 }
        )
      );

      const result = await importFromUrl("https://archidekt.com/decks/23088237");

      expect(result.format).toBe(format);
      expect(result.formatNotice).toEqual(formatNotice);
    }
  );

  it("TappedOut: throws when export is empty", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("  \n\t  ", { status: 200 })
    );

    await expect(
      importFromUrl("https://tappedout.net/mtg-decks/empty-deck")
    ).rejects.toThrow("empty");
  });

  it("TappedOut: throws when no card lines", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("# Only comments\n// no cards\n", { status: 200 })
    );

    await expect(
      importFromUrl("https://www.tappedout.net/mtg-decks/nocards")
    ).rejects.toThrow("No cards found");
  });

  it("TappedOut: parses deck name and card lines", async () => {
    const txt = [
      "# My Cool List",
      "# Commander",
      "1 Kenrith, the Returned King",
      "// Mainboard",
      "10 Island  (TMP) 1",
      "1 Discovery // Dispersal | note",
      "2x Sol Ring",
      "// Sideboard",
      "2 Negate",
      "// Considering",
      "1 Ponder",
    ].join("\n");

    vi.spyOn(http, "httpGet").mockResolvedValueOnce(new Response(txt, { status: 200 }));

    const result = await importFromUrl("https://tappedout.net/mtg-decks/cool-list");
    expect(result.source).toBe("tappedout");
    expect(result.name).toBe("My Cool List");
    const commander = result.cards.find((c) => c.name.includes("Kenrith"));
    expect(commander?.isCommander).toBe(true);
    expect(result.cards.some((c) => c.name === "Island")).toBe(true);
    expect(result.cards.some((c) => c.name === "Discovery")).toBe(true);
    expect(result.cards.some((c) => c.name === "Sol Ring")).toBe(true);
    expect(result.cards.find((c) => c.name === "Negate")?.zone).toBe("sideboard");
    expect(result.cards.find((c) => c.name === "Ponder")?.zone).toBe("maybeboard");
  });

  it("MTGTop8: uses plain-text export when present", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("15 Island\n1 Sol Ring\n", { status: 200 })
    );

    const result = await importFromUrl("https://www.mtgtop8.com/event?e=9&d=4242");
    expect(result.source).toBe("mtgtop8");
    expect(result.cards.length).toBeGreaterThanOrEqual(2);
  });

  it("MTGTop8: reports an export with no card as a deck not found, without a second request", async () => {
    const spy = vi.spyOn(http, "httpGet");
    spy.mockResolvedValueOnce(new Response("\n", { status: 200 }));

    await expect(
      importFromUrl("https://www.mtgtop8.com/event?e=2&d=8002")
    ).rejects.toThrow("Deck not found or is private.");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("MTGDecks: imports txt list", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("1 Forest\n40 Island\n", { status: 200 })
    );

    const result = await importFromUrl("https://mtgdecks.net/Commander/sea-monster");
    expect(result.source).toBe("mtgdecks");
    expect(result.name).toContain("sea-monster");
    expect(result.cards.length).toBeGreaterThanOrEqual(2);
  });

  it("MTGDecks: preserves the deck format when loading its text export", async () => {
    const request = vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("4 Lightning Bolt\n", { status: 200 })
    );

    const result = await importFromUrl("https://mtgdecks.net/Modern/burn-list");

    expect(result.cards).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Lightning Bolt", quantity: 4 }),
    ]));
    expect(request).toHaveBeenCalledWith(
      "https://mtgdecks.net/Modern/burn-list/txt",
      { headers: { Accept: "text/plain, text/html" } }
    );
  });

  it("MTGDecks: throws when txt has no cards", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response("# header only\n", { status: 200 })
    );

    await expect(
      importFromUrl("https://www.mtgdecks.net/Commander/bare")
    ).rejects.toThrow("No cards found");
  });

  it("EDHRec: builds deck from json", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          container: {
            json_dict: {
              card: { name: "Wilhelt, the Rotcleaver" },
              cardlists: [
                {
                  tag: "cards",
                  cardviews: [{ name: "Zombie Token" }, { name: "Undead Augur" }],
                },
              ],
            },
          },
        }),
        { status: 200 }
      )
    );

    const result = await importFromUrl("https://edhrec.com/commanders/wilhelt-the-rotcleaver");
    expect(result.source).toBe("edhrec");
    expect(result.formatNotice).toEqual({ kind: "average-deck" });
    expect(result.cards[0].isCommander).toBe(true);
    expect(result.cards.some((c) => c.name === "Undead Augur")).toBe(true);
  });

  it("EDHRec: keeps unique average-deck cards across recommendation categories", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(new Response(JSON.stringify({
      container: { json_dict: {
        card: { name: "Wilhelt, the Rotcleaver" },
        cardlists: [
          { tag: "popular", cardviews: [{ name: "Sol Ring" }, { name: "Undead Augur" }] },
          { tag: "synergy", cardviews: [{ name: "sol ring" }, { name: "Wilhelt, the Rotcleaver" }, { name: "Arcane Signet" }] },
        ],
      } },
    }), { status: 200 }));

    const imported = await importFromUrl("https://edhrec.com/commanders/wilhelt-the-rotcleaver");

    expect(imported.cards.map(({ name }) => name)).toEqual([
      "Wilhelt, the Rotcleaver",
      "Sol Ring",
      "Undead Augur",
      "Arcane Signet",
    ]);
  });

  it("EDHRec: throws when json_dict missing", async () => {
    vi.spyOn(http, "httpGet").mockResolvedValueOnce(
      new Response(JSON.stringify({ container: {} }), { status: 200 })
    );

    await expect(
      importFromUrl("https://edhrec.com/commanders/broken")
    ).rejects.toThrow("unexpected");
  });
});
