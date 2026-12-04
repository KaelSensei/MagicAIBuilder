/**
 * The export dialog reads the deck's export context before it offers any
 * output (I-50 requirement 2.1): the card names each target reads depend on
 * the layout of each printing, which the deck does not store. When the read
 * fails, the dialog still offers every export, under the stored names, and
 * says once that the names could not be checked.
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer over
 * in-memory printings (`platformRouteStandIn`); the deck is loaded the way
 * the builder holds a saved deck, without a `layout` on any card.
 */
import { onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ExportModal } from "./ExportModal";

/** Fire // Ice (DMR 215): https://scryfall.com/card/dmr/215/fire-ice, read 2026-12-04. */
const FIRE_ICE_ID = "18303862-4726-4136-814f-157aa7006579";

const DECK: Deck = aDeck({
  name: "Izzet Spells",
  cards: [
    aDeckCard({
      id: "row-1",
      name: "Fire // Ice",
      scryfallId: FIRE_ICE_ID,
      category: "instant",
    }),
  ],
});

const route = platformRouteStandIn([
  aScryfallCard({ id: FIRE_ICE_ID, name: "Fire // Ice", layout: "split" }),
]);
const server = setupMsw(route.handler);

/** The locales whose catalog is written by hand; the others reuse English. */
type WrittenLocale = Extract<TestLocale, "en" | "fr">;

interface DialogLabels {
  readonly copyMtgo: string;
  readonly checking: string;
  readonly unchecked: string;
}

const LABELS: Readonly<Record<WrittenLocale, DialogLabels>> = {
  en: {
    copyMtgo: "Copy for MTGO",
    checking: "Checking card names…",
    unchecked:
      "Card names could not be checked for this export. Cards with several faces keep their full name.",
  },
  fr: {
    copyMtgo: "Copier pour MTGO",
    checking: "Vérification des noms de cartes…",
    unchecked:
      "Les noms des cartes n’ont pas pu être vérifiés pour cet export. Les cartes à plusieurs faces gardent leur nom complet.",
  },
};

/** Opens the dialog, waits until it offers MTGO, copies it and returns the clipboard text. */
async function copiedMtgoText(locale: WrittenLocale): Promise<string> {
  const user = userEvent.setup();
  renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
    locale,
  });
  const copy = screen.getByRole("button", { name: LABELS[locale].copyMtgo });
  await waitFor(() => expect(copy).toBeEnabled());
  await user.click(copy);
  return navigator.clipboard.readText();
}

describe("ExportModal card names", () => {
  it("says it is checking the card names and offers no output until it knows them", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent(LABELS.en.checking);
    expect(
      screen.getByRole("button", { name: LABELS.en.copyMtgo })
    ).toBeDisabled();
  });

  it("offers Magic Online the split card as Fire/Ice once the names are checked", async () => {
    const text = await copiedMtgoText("en");

    expect(text).toContain('Name="Fire/Ice"');
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("offers the stored names at once when the browser is offline", async () => {
    server.use(http.get("*/api/cards/platform", () => HttpResponse.error()));
    onlineManager.setOnline(false);
    try {
      const text = await copiedMtgoText("en");

      expect(text).toContain('Name="Fire // Ice"');
      expect(screen.getAllByText(LABELS.en.unchecked)).toHaveLength(1);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it.each<WrittenLocale>(["en", "fr"])(
    "offers the stored names and says once that they could not be checked when the route fails (%s)",
    async (locale) => {
      server.use(
        http.get("*/api/cards/platform", () =>
          HttpResponse.json({ error: "platform-unavailable" }, { status: 500 })
        )
      );

      const text = await copiedMtgoText(locale);

      expect(text).toContain('Name="Fire // Ice"');
      expect(screen.getAllByText(LABELS[locale].unchecked)).toHaveLength(1);
    }
  );
});
