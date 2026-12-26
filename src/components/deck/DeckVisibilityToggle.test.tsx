/**
 * Pins the deck visibility toggle's "View" link: once a deck is public, the owner opens its public
 * page in a new tab, in the owner's own language. Pins the switch's answers too: a refused change
 * is told, so an owner never believes a public deck is private (I-08).
 *
 * The real localized `Link` renders here, so the href shows the locale prefix the app routes with
 * (`localePrefix: "as-needed"`, English at the root).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";
import { DeckVisibilityToggle } from "./DeckVisibilityToggle";

const DECK_ROUTE = "*/api/decks/deck-1";

const server = setupMsw();
const addToast = recordToasts();

/** Shows the switch of the public deck "deck-1" and asks to make it private. */
async function askForPrivate(locale: TestLocale = "en"): Promise<void> {
  renderWithProviders(
    <DeckVisibilityToggle deckId="deck-1" initialIsPublic username="kael" />,
    { locale }
  );
  await userEvent.click(screen.getByRole("switch"));
}

describe("DeckVisibilityToggle", () => {
  beforeEach(() => {
    addToast.mockClear();
  });

  describe("changing who can see the deck", () => {
    it("shows the deck private once the server took the change, without a message", async () => {
      const sent: unknown[] = [];
      server.use(
        http.patch(DECK_ROUTE, async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json({ id: "deck-1" });
        })
      );

      await askForPrivate();

      expect(await screen.findByText("Private")).toBeInTheDocument();
      expect(screen.getByRole("switch")).not.toBeChecked();
      expect(sent).toEqual([{ isPublic: false }]);
      expect(addToast).not.toHaveBeenCalled();
    });

    it.each([
      [
        500,
        "Could not change who can see this deck. Reload the page to see its current setting, then try again.",
      ],
      [
        401,
        "Your session has ended. Sign in again to change who can see this deck.",
      ],
      [404, "This deck no longer exists."],
    ])(
      "tells the owner the deck did not become private after a %i, and still shows it public",
      async (status, message) => {
        server.use(
          http.patch(DECK_ROUTE, () => HttpResponse.json({}, { status }))
        );

        await askForPrivate();

        await waitFor(() =>
          expect(recordedToasts(addToast)).toEqual([["error", message]])
        );
        expect(screen.getByRole("switch")).toBeChecked();
        expect(screen.getByRole("switch")).toBeEnabled();
      }
    );

    it("tells a French owner in French when the network drops", async () => {
      server.use(http.patch(DECK_ROUTE, () => HttpResponse.error()));

      await askForPrivate("fr");

      await waitFor(() =>
        expect(recordedToasts(addToast, "fr")).toEqual([
          [
            "error",
            "Impossible de changer qui peut voir ce deck. Rechargez la page pour voir son réglage actuel, puis réessayez.",
          ],
        ])
      );
      expect(screen.getByRole("switch")).toBeChecked();
    });
  });

  describe("the View link of a public deck", () => {
    // I-08: a hand-built `/deck/{id}` anchor dropped the owner's locale, so a
    // French owner landed on the English page (same defect as #1842).
    it("opens the French page for a French owner", () => {
      renderWithProviders(
        <DeckVisibilityToggle
          deckId="deck-1"
          initialIsPublic
          username="kael"
        />,
        { locale: "fr" }
      );

      expect(screen.getByRole("link", { name: "Voir" })).toHaveAttribute(
        "href",
        "/fr/deck/deck-1"
      );
    });

    it("opens the unprefixed page for an English owner", () => {
      renderWithProviders(
        <DeckVisibilityToggle deckId="deck-1" initialIsPublic username="kael" />
      );

      expect(screen.getByRole("link", { name: "View" })).toHaveAttribute(
        "href",
        "/deck/deck-1"
      );
    });

    it("opens in a new tab without handing the opener to the page", () => {
      renderWithProviders(
        <DeckVisibilityToggle deckId="deck-1" initialIsPublic username="kael" />
      );

      const link = screen.getByRole("link", { name: "View" });
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

  // A public deck of a player without a username is on no profile. The notice
  // said so and led nowhere: no screen let the player choose one.
  describe("the username a public deck's profile needs", () => {
    /** The route answering what the player chose, and how often it was asked. */
    function ownUsername(username: string | null): { readonly asked: number } {
      const calls = { asked: 0 };
      server.use(
        http.get("*/api/user/username", () => {
          calls.asked += 1;
          return HttpResponse.json({ username });
        })
      );
      return calls;
    }

    it("leads a player without one to the place where they choose it", async () => {
      ownUsername(null);
      renderWithProviders(
        <DeckVisibilityToggle deckId="deck-1" initialIsPublic />,
        { locale: "fr" }
      );

      expect(
        await screen.findByRole("link", {
          name: "Choisir un nom d’utilisateur",
        })
      ).toHaveAttribute("href", "/fr/settings/account#username");
    });

    it("asks nothing of a player who has one", async () => {
      const calls = ownUsername("kael");
      renderWithProviders(
        <DeckVisibilityToggle deckId="deck-1" initialIsPublic />
      );

      await waitFor(() => expect(calls.asked).toBe(1));
      await act(() => Promise.resolve());
      expect(
        screen.getAllByRole("link").map((link) => link.textContent)
      ).toEqual(["View"]);
    });

    it("does not look the username up for a private deck", async () => {
      const calls = ownUsername(null);
      renderWithProviders(
        <DeckVisibilityToggle deckId="deck-1" initialIsPublic={false} />
      );

      await act(() => Promise.resolve());
      expect(calls.asked).toBe(0);
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });

  it("offers no View link while the deck is private", () => {
    renderWithProviders(
      <DeckVisibilityToggle
        deckId="deck-1"
        initialIsPublic={false}
        username="kael"
      />
    );

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
