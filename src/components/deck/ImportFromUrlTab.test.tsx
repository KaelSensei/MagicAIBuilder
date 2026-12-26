import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen } from "@testing-library/react";
import { logger } from "@/lib/logger";
import { renderWithIntl } from "@/test/render-with-intl";
import { ImportFromUrlTab } from "./ImportFromUrlTab";

vi.mock("@/lib/deck/store", () => ({
  useDeckStore: (select: (state: object) => unknown) =>
    select({
      activeDeckId: "deck-1",
      addCard: vi.fn(),
      setCommander: vi.fn(),
      setPartner: vi.fn(),
      setCompanion: vi.fn(),
    }),
}));

/** @returns the answer /api/import/url gives when Moxfield refused the app */
function refusedResponse(): Response {
  return new Response(
    JSON.stringify({
      error: "Moxfield refused MagicAIBuilder's request.",
      code: "moxfield_refused",
    }),
    { status: 422, headers: { "content-type": "application/json" } }
  );
}

describe("ImportFromUrlTab when Moxfield refuses", () => {
  afterEach(() => vi.restoreAllMocks());

  it("points the player to the Plain Text tab to paste the list", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(refusedResponse());
    renderWithIntl(<ImportFromUrlTab format="commander" />);

    await user.type(
      screen.getByRole("textbox", { name: /moxfield publicId/ }),
      "https://moxfield.com/decks/abc123"
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText(
        "Moxfield refused MagicAIBuilder's request, so this deck can't be fetched from here. To import it anyway, open the deck on moxfield.com, use Export to copy the list as text, then paste it in the Plain Text tab."
      )
    ).toBeInTheDocument();
  });

  it("gives the same way out in French, naming the French tab", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(refusedResponse());
    renderWithIntl(<ImportFromUrlTab format="commander" />, { locale: "fr" });

    await user.type(
      screen.getByRole("textbox", { name: /publicId moxfield/ }),
      "https://moxfield.com/decks/abc123"
    );
    await user.click(screen.getByRole("button", { name: "Importer" }));

    expect(
      await screen.findByText(/collez-la dans l’onglet Texte brut\.$/)
    ).toBeInTheDocument();
  });
});

describe("ImportFromUrlTab when the deck cannot be imported", () => {
  beforeEach(() => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  // AC-10-02: a catalogue string, never the route's English text or a status code.
  it.each([
    [
      "deck_not_found",
      422,
      "Aucun deck à cette adresse. Vérifiez l’adresse, et que le deck est public.",
    ],
    [
      "deck_private",
      422,
      "Le site refuse de montrer ce deck : il est peut-être privé. Rendez-le public, ou collez sa liste dans l’onglet Texte brut.",
    ],
    [
      "no_cards",
      422,
      "Aucune carte trouvée à cette adresse. Vérifiez que le deck n’est pas vide.",
    ],
    [
      "source_blocked",
      422,
      "Ce site bloque les accès automatiques. Ouvrez le deck dans votre navigateur, copiez sa liste, puis collez-la dans l’onglet Texte brut.",
    ],
    [
      "source_unavailable",
      502,
      "Le site n’a pas répondu. Rien n’a été importé ; réessayez plus tard.",
    ],
    ["import_failed", 500, "Échec de l’import."],
    ["a_code_of_a_later_version", 422, "Échec de l’import."],
    [
      undefined,
      429,
      "Trop d’imports à la suite. Attendez une minute, puis réessayez.",
    ],
    [
      undefined,
      400,
      "Cette adresse est illisible, peut-être trop longue. Collez plutôt la liste du deck dans l’onglet Texte brut.",
    ],
    [undefined, 500, "Échec de l’import."],
  ])(
    "explains the code %s with status %s in French",
    async (code, status, message) => {
      const user = userEvent.setup();
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        Response.json({ error: "The route's English text", code }, { status })
      );
      renderWithIntl(<ImportFromUrlTab format="commander" />, { locale: "fr" });

      await user.type(
        screen.getByRole("textbox", { name: /publicId moxfield/ }),
        "https://archidekt.com/decks/123"
      );
      await user.click(screen.getByRole("button", { name: "Importer" }));

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(
        screen.queryByText(/The route's English text|HTTP/)
      ).not.toBeInTheDocument();
    }
  );

  it("names the sites it reads when the route does not know the address", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        { error: "URL not recognised.", code: "source_not_recognised" },
        { status: 422 }
      )
    );
    renderWithIntl(<ImportFromUrlTab format="commander" />, { locale: "fr" });

    await user.type(
      screen.getByRole("textbox", { name: /publicId moxfield/ }),
      "https://archidekt.com/decks/123"
    );
    await user.click(screen.getByRole("button", { name: "Importer" }));

    expect(
      await screen.findByText(
        "Source non reconnue. Sources prises en charge : Moxfield, Archidekt, MTGTop8, MTGDecks, EDHRec."
      )
    ).toBeInTheDocument();
  });

  it("says the import got no answer when the request itself fails, not the browser's words", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("Failed to fetch")
    );
    renderWithIntl(<ImportFromUrlTab format="commander" />, { locale: "fr" });

    await user.type(
      screen.getByRole("textbox", { name: /publicId moxfield/ }),
      "https://archidekt.com/decks/123"
    );
    await user.click(screen.getByRole("button", { name: "Importer" }));

    expect(
      await screen.findByText(
        "L’import n’a pas eu de réponse. Vérifiez votre connexion, puis réessayez."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/Failed to fetch/)).not.toBeInTheDocument();
  });

  it("says a TappedOut address cannot be read as soon as it is typed, and gives the way out", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ImportFromUrlTab format="commander" />, { locale: "fr" });

    await user.type(
      screen.getByRole("textbox", { name: /publicId moxfield/ }),
      "https://tappedout.net/mtg-decks/my-deck/"
    );

    expect(
      screen.getByText(
        "Ce site bloque les accès automatiques. Ouvrez le deck dans votre navigateur, copiez sa liste, puis collez-la dans l’onglet Texte brut."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/TappedOut détecté/)).not.toBeInTheDocument();
  });
});
