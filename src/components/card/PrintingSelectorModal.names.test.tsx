/**
 * What a screen reader hears in the printing selector, in French: each printing
 * under the name it prints, and the large preview without the English words it
 * used to carry (I-04 AC-04-07, WCAG 2.2 SC 1.1.1 and 2.4.6).
 *
 * Sociable: the real dialog, hook and catalogs; Scryfall answers with one French
 * printing.
 */
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { PrintingSelectorModal } from "./PrintingSelectorModal";

const BOLT = aScryfallCard({ id: "en-bolt", name: "Lightning Bolt" });

setupMsw(
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({
      ...EMPTY_SEARCH_RESPONSE,
      total_cards: 1,
      data: [
        {
          ...BOLT,
          id: "fr-bolt",
          lang: "fr",
          printed_name: "Foudre",
          set_name: "Magic 2010",
        },
      ],
    })
  )
);

it("names each printing and the large preview in French", async () => {
  renderWithProviders(
    <PrintingSelectorModal card={BOLT} onSelect={vi.fn()} onClose={vi.fn()} />,
    { locale: "fr" }
  );

  expect(
    await screen.findByRole("button", { name: "Foudre — Magic 2010" })
  ).toBeVisible();
  expect(screen.getByRole("img", { name: "Aperçu de Foudre" })).toBeVisible();
});
