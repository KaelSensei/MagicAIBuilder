/**
 * The export dialog's MTG Arena row (I-50 slice 3, requirements 2.3 and
 * 3.5). Once the export context is read, the Arena copy carries each
 * printing's Arena set code and collector number, or neither, and no
 * sideboard; the row lists the cards whose printing Arena does not have and
 * the cards not legal in Brawl; and it always says how many of the cards
 * Arena has (open question 6). When the read fails, the copy holds the names
 * alone and the row says the cards were not checked. When the route reads the
 * printings but not their sets, the copy holds the names alone too: a
 * Scryfall set code in place of Arena's (`DOM` for `DAR`) would name a set
 * Arena does not know. Lines are checked for
 * presence, not visibility: the dialog fades in (`Modal`'s motion), so its
 * opacity depends on how fast the read answered.
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer
 * (`platformRouteStandIn`) over real printings and sets, read on Scryfall on
 * 2026-12-04:
 * - Lurrus of the Dream-Den, IKO 226: on Arena, legal in Brawl; Ikoria's
 *   `arena_code` is `iko`;
 * - Teferi, Hero of Dominaria, DOM 207: on Arena, legal in Brawl;
 *   Dominaria's `arena_code` is `dar`;
 * - Nexus of Fate, SPG 122: on Arena, banned in Brawl; Special Guests has no
 *   `arena_code`;
 * - Sol Ring, C21 263, and Fire // Ice, DMR 215: paper and Magic Online
 *   only, not legal in Brawl.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import type { PlatformSetSource } from "@/lib/scryfall/card-platform";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ExportModal } from "./ExportModal";

const LURRUS_ID = "5ad36fb2-c44e-4085-ba0d-54277841ad3a";
const TEFERI_ID = "5d10b752-d9cb-419d-a5c4-d4ee1acb655e";
const NEXUS_ID = "506dab4a-9b63-4f9f-897f-7bb06fea871f";
const SOL_RING_ID = "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021";
const FIRE_ICE_ID = "18303862-4726-4136-814f-157aa7006579";

const PRINTINGS = [
  aScryfallCard({
    id: LURRUS_ID,
    name: "Lurrus of the Dream-Den",
    set: "iko",
    collector_number: "226",
    games: ["arena", "paper", "mtgo"],
    layout: "normal",
    legalities: { brawl: "legal" },
  }),
  aScryfallCard({
    id: TEFERI_ID,
    name: "Teferi, Hero of Dominaria",
    set: "dom",
    collector_number: "207",
    games: ["arena", "paper", "mtgo"],
    layout: "normal",
    legalities: { brawl: "legal" },
  }),
  aScryfallCard({
    id: NEXUS_ID,
    name: "Nexus of Fate",
    set: "spg",
    collector_number: "122",
    games: ["paper", "arena", "mtgo"],
    layout: "normal",
    legalities: { brawl: "banned" },
  }),
  aScryfallCard({
    id: SOL_RING_ID,
    name: "Sol Ring",
    set: "c21",
    collector_number: "263",
    games: ["paper", "mtgo"],
    layout: "normal",
    legalities: { brawl: "not_legal" },
  }),
  aScryfallCard({
    id: FIRE_ICE_ID,
    name: "Fire // Ice",
    set: "dmr",
    collector_number: "215",
    games: ["paper", "mtgo"],
    layout: "split",
    legalities: { brawl: "not_legal" },
  }),
];

const SETS: readonly PlatformSetSource[] = [
  { code: "iko", arena_code: "iko", mtgo_code: "iko" },
  { code: "dom", arena_code: "dar", mtgo_code: "dar" },
  { code: "spg", arena_code: null, mtgo_code: null },
  { code: "c21", arena_code: "c21", mtgo_code: "c21" },
  { code: "dmr", arena_code: null },
];

const DECK: Deck = aDeck({
  name: "Teferi Brawl",
  companion: aDeckCard({
    id: "lurrus",
    name: "Lurrus of the Dream-Den",
    scryfallId: LURRUS_ID,
    category: "companion",
  }),
  commander: aDeckCard({
    id: "teferi",
    name: "Teferi, Hero of Dominaria",
    scryfallId: TEFERI_ID,
    category: "commander",
  }),
  cards: [
    aDeckCard({ id: "nexus", name: "Nexus of Fate", scryfallId: NEXUS_ID }),
    aDeckCard({ id: "sol-ring", name: "Sol Ring", scryfallId: SOL_RING_ID }),
    aDeckCard({ id: "fire-ice", name: "Fire // Ice", scryfallId: FIRE_ICE_ID }),
    aDeckCard({ id: "negate", name: "Negate", zone: "sideboard" }),
  ],
});

const server = setupMsw(platformRouteStandIn(PRINTINGS, SETS).handler);

/** The Arena copy of {@link DECK} with no set code or collector number. */
const NAMES_ONLY_COPY = [
  "Companion",
  "1 Lurrus of the Dream-Den",
  "",
  "Commander",
  "1 Teferi, Hero of Dominaria",
  "",
  "Deck",
  "1 Nexus of Fate",
  "1 Sol Ring",
  "1 Fire // Ice",
].join("\n");

/** The locales whose catalog is written by hand; the others reuse English. */
type WrittenLocale = Extract<TestLocale, "en" | "fr">;

interface ArenaLabels {
  readonly copy: string;
  readonly coverage: string;
  readonly notOnArena: string;
  readonly brawlIllegal: string;
  readonly coverageUnchecked: string;
  readonly namesUnchecked: string;
}

const LABELS: Readonly<Record<WrittenLocale, ArenaLabels>> = {
  en: {
    copy: "Copy for MTG Arena",
    coverage: "3 of 5 cards on MTG Arena in the printings this deck uses",
    notOnArena:
      "2 cards in a printing MTG Arena does not have, written by name only",
    brawlIllegal: "3 cards not legal in Brawl, kept in the list",
    coverageUnchecked:
      "0 of 5 cards on MTG Arena in the printings this deck uses; 5 cards not checked",
    namesUnchecked:
      "Card names could not be checked for this export. Cards with several faces keep their full name.",
  },
  fr: {
    copy: "Copier pour MTG Arena",
    coverage:
      "3 cartes sur 5 disponibles dans MTG Arena avec les éditions de ce deck",
    notOnArena:
      "2 cartes dans une édition absente de MTG Arena, écrites sous leur seul nom",
    brawlIllegal: "3 cartes non autorisées en Brawl, gardées dans la liste",
    coverageUnchecked:
      "0 carte sur 5 disponible dans MTG Arena avec les éditions de ce deck ; 5 cartes non vérifiées",
    namesUnchecked:
      "Les noms des cartes n’ont pas pu être vérifiés pour cet export. Les cartes à plusieurs faces gardent leur nom complet.",
  },
};

/** Opens the dialog in `locale` and waits until it offers MTG Arena. */
async function openReadyDialog(locale: WrittenLocale): Promise<HTMLElement> {
  renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
    locale,
  });
  const copy = screen.getByRole("button", { name: LABELS[locale].copy });
  await waitFor(() => expect(copy).toBeEnabled());
  return copy;
}

/** Copies the deck for MTG Arena and returns the clipboard text. */
async function copiedArenaText(locale: WrittenLocale): Promise<string> {
  const user = userEvent.setup();
  await user.click(await openReadyDialog(locale));
  return navigator.clipboard.readText();
}

/** The items of the notice list a summary opens. */
async function openNotices(summary: string): Promise<string[]> {
  const user = userEvent.setup();
  await user.click(await screen.findByText(summary));
  const list = screen.getByRole("list", { name: summary });
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

function failPlatformReads(): void {
  server.use(
    http.get("*/api/cards/platform", () =>
      HttpResponse.json({ error: "platform-unavailable" }, { status: 500 })
    )
  );
}

describe("ExportModal MTG Arena row", () => {
  it("copies each printing's Arena set code and collector number, or neither, and no Sideboard", async () => {
    expect(await copiedArenaText("en")).toBe(
      [
        "Companion",
        "1 Lurrus of the Dream-Den (IKO) 226",
        "",
        "Commander",
        "1 Teferi, Hero of Dominaria (DAR) 207",
        "",
        "Deck",
        "1 Nexus of Fate (SPG) 122",
        "1 Sol Ring",
        "1 Fire // Ice",
      ].join("\n")
    );
  });

  it.each<WrittenLocale>(["en", "fr"])(
    "lists the cards whose printing Arena does not have (%s)",
    async (locale) => {
      await openReadyDialog(locale);

      expect(await openNotices(LABELS[locale].notOnArena)).toEqual([
        "1 Sol Ring",
        "1 Fire // Ice",
      ]);
    }
  );

  it.each<WrittenLocale>(["en", "fr"])(
    "lists the cards not legal in Brawl (%s)",
    async (locale) => {
      await openReadyDialog(locale);

      expect(await openNotices(LABELS[locale].brawlIllegal)).toEqual([
        "1 Nexus of Fate",
        "1 Sol Ring",
        "1 Fire // Ice",
      ]);
    }
  );

  it.each<WrittenLocale>(["en", "fr"])(
    "says how many of the cards Arena has in their printings (%s)",
    async (locale) => {
      await openReadyDialog(locale);

      expect(
        await screen.findByText(LABELS[locale].coverage)
      ).toBeInTheDocument();
    }
  );

  it.each<WrittenLocale>(["en", "fr"])(
    "copies the names alone and says nothing was checked when the route fails (%s)",
    async (locale) => {
      failPlatformReads();

      const text = await copiedArenaText(locale);

      expect(text).toBe(NAMES_ONLY_COPY);
      expect(screen.getAllByText(LABELS[locale].namesUnchecked)).toHaveLength(
        1
      );
      expect(
        screen.getByText(LABELS[locale].coverageUnchecked)
      ).toBeInTheDocument();
    }
  );

  it("copies the names alone when the route read the printings but not their sets", async () => {
    // A route holding no set answers as the real sets reader does when
    // Scryfall's `/sets` read fails with no rate limit: no set object
    // (`platform-set-reader.ts`).
    server.use(platformRouteStandIn(PRINTINGS).handler);

    expect(await copiedArenaText("en")).toBe(NAMES_ONLY_COPY);
  });
});
