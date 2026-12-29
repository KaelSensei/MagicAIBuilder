/**
 * The help row of the builder's card search (I-64 requirement 6.4): when it
 * comes, where it leads, and what it leaves alone while its code is away.
 *
 * Sociable: the real row, glossary and matching; MSW stands at the network and
 * records what the page asks for.
 */
import { act, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CardSearchHelpRow } from "@/components/help/CardSearchHelpRow";
import { SEARCH_INDEX } from "@/content/help/testing/search-index";
import type { SupportedLocale } from "@/i18n/routing";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { CardSearchHelpSlot } from "./CardSearchHelpSlot";

let asked: string[] = [];

setupMsw(
  http.get("*/:locale/help/search-index.json", ({ request, params }) => {
    asked.push(request.url);
    return HttpResponse.json(
      SEARCH_INDEX[params.locale === "fr" ? "fr" : "en"]
    );
  })
);

beforeEach(() => {
  asked = [];
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderSearch(typed: string, locale: SupportedLocale = "en") {
  return renderWithProviders(<CardSearchHelpSlot typed={typed} wanted />, {
    session: null,
    locale,
  });
}

describe("the help row of the card search", () => {
  it.each([
    ["en", "GC", /^Help: Game Changer \(/, "/help/glossary#game-changer"],
    ["fr", "categorie", /^Aide\s: Catégorie/, "/fr/help/glossary#bracket"],
  ] as const)(
    "leads to the word typed, in a tab of its own: %s",
    async (locale, typed, name, address) => {
      renderSearch(typed, locale);

      const row = await screen.findByRole("link", { name });
      expect(row).toHaveAttribute("href", address);
      expect(row).toHaveAttribute("target", "_blank");
      expect(row).toHaveClass("[@media(pointer:coarse)]:min-h-11");
      // A screen reader hears it come: the region was there before it.
      expect(row.closest("[aria-live=polite]")).not.toBeNull();
      expect(asked.filter((url) => url.includes(typed))).toEqual([]);
    }
  );

  it("goes with the word", async () => {
    const { rerender } = renderSearch("proxy");
    await screen.findByRole("link", { name: /^Help: Proxy/ });

    rerender(<CardSearchHelpSlot typed="proxy war" wanted />);

    await waitFor(() => expect(screen.queryByRole("link")).toBeNull());
  });
});

describe("the row's code", () => {
  function renderWith(wanted: boolean) {
    const { importCode, calls } = controlledImport<typeof CardSearchHelpRow>();
    renderWithProviders(
      <CardSearchHelpSlot
        typed="proxy"
        wanted={wanted}
        code={onDemandPart("CardSearchHelpRow", importCode)}
      />,
      { session: null }
    );
    return calls;
  }

  it("is not asked for before the player searches", () => {
    expect(renderWith(false)).toHaveLength(0);
  });

  it("leaves no trace when it does not arrive: the cards are what matters", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderWith(true);
    expect(calls).toHaveLength(1);

    await act(async () => calls[0].reject(aChunkLoadError()));

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
