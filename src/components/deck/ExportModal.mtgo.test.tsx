/**
 * The export dialog's MTGO row (I-50 slice 6, requirements 2.3 and 3.4).
 * Once the export context is read, each `.dek` line whose printing Magic
 * Online lists carries that printing's Magic Online catalogue id as its
 * `CatID`; a printing Magic Online does not list keeps `CatID="0"`, and the
 * row lists it. Where MTGO wants the commanders is open question 1, so they
 * stay in the main deck here. Lines are checked for presence, not
 * visibility: the dialog fades in (`Modal`'s motion), so its opacity depends
 * on how fast the read answered.
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer
 * (`platformRouteStandIn`) over real printings, read on Scryfall's API on
 * 2026-12-10 (https://api.scryfall.com/cards/<set>/<number>):
 * - Teferi, Hero of Dominaria, DOM 207: on Magic Online, `mtgo_id` 67879;
 * - Fire // Ice, DMR 215: on Magic Online, `mtgo_id` 107951;
 * - Sol Ring, CC2 7: paper only, no `mtgo_id`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ExportModal } from "./ExportModal";

const TEFERI_ID = "5d10b752-d9cb-419d-a5c4-d4ee1acb655e";
const FIRE_ICE_ID = "18303862-4726-4136-814f-157aa7006579";
const PAPER_SOL_RING_ID = "acce65cc-9093-45a6-8c86-97edce545050";

const PRINTINGS = [
  aScryfallCard({
    id: TEFERI_ID,
    name: "Teferi, Hero of Dominaria",
    set: "dom",
    collector_number: "207",
    games: ["arena", "paper", "mtgo"],
    mtgo_id: 67879,
    layout: "normal",
  }),
  aScryfallCard({
    id: FIRE_ICE_ID,
    name: "Fire // Ice",
    set: "dmr",
    collector_number: "215",
    games: ["paper", "mtgo"],
    mtgo_id: 107951,
    layout: "split",
  }),
  aScryfallCard({
    id: PAPER_SOL_RING_ID,
    name: "Sol Ring",
    set: "cc2",
    collector_number: "7",
    games: ["paper"],
    mtgo_id: null,
    layout: "normal",
  }),
];

const DECK: Deck = aDeck({
  name: "Teferi Control",
  commander: aDeckCard({
    id: "teferi",
    name: "Teferi, Hero of Dominaria",
    scryfallId: TEFERI_ID,
    category: "commander",
  }),
  cards: [
    aDeckCard({ id: "fire-ice", name: "Fire // Ice", scryfallId: FIRE_ICE_ID }),
    aDeckCard({
      id: "sol-ring",
      name: "Sol Ring",
      scryfallId: PAPER_SOL_RING_ID,
    }),
  ],
});

setupMsw(platformRouteStandIn(PRINTINGS).handler);

/** The locales whose catalog is written by hand; the others reuse English. */
type WrittenLocale = Extract<TestLocale, "en" | "fr">;

interface MtgoLabels {
  readonly copy: string;
  readonly notOnMtgo: string;
}

const LABELS: Readonly<Record<WrittenLocale, MtgoLabels>> = {
  en: {
    copy: "Copy for MTGO",
    notOnMtgo: "1 card in a printing MTGO does not have, written by name only",
  },
  fr: {
    copy: "Copier pour MTGO",
    notOnMtgo:
      "1 carte dans une édition absente de MTGO, écrite sous son seul nom",
  },
};

/** Opens the dialog in `locale` and waits until it offers MTGO. */
async function openReadyDialog(locale: WrittenLocale): Promise<HTMLElement> {
  renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
    locale,
  });
  const copy = screen.getByRole("button", { name: LABELS[locale].copy });
  await waitFor(() => expect(copy).toBeEnabled());
  return copy;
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

describe("ExportModal MTGO row", () => {
  it("copies each printing's Magic Online catalogue id as its CatID, or 0 when Magic Online does not list it", async () => {
    const user = userEvent.setup();
    await user.click(await openReadyDialog("en"));

    const lines = (await navigator.clipboard.readText())
      .split("\n")
      .filter((line) => line.includes("<Cards "));
    expect(lines).toEqual([
      '  <Cards CatID="67879" Quantity="1" Sideboard="false" Name="Teferi, Hero of Dominaria" />',
      '  <Cards CatID="107951" Quantity="1" Sideboard="false" Name="Fire/Ice" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Sol Ring" />',
    ]);
  });

  it.each<WrittenLocale>(["en", "fr"])(
    "lists the cards whose printing Magic Online does not have (%s)",
    async (locale) => {
      await openReadyDialog(locale);

      expect(await openNotices(LABELS[locale].notOnMtgo)).toEqual([
        "1 Sol Ring",
      ]);
    }
  );
});
